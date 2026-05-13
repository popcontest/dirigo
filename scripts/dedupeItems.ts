import fs from 'fs';
import path from 'path';

// ============================================================================
// Types
// ============================================================================

interface NormalizedStory {
  id: string;
  sourceHeadline: string;
  url: string;
  canonicalUrl: string;
  source: string;
  sourceId: string;
  sourceType: string;
  publishedAt?: string;
  fetchedAt: string;
  summary?: string;
  rawCategory?: string;
  initialSectionHint?: string;
  imageUrl?: string;
}

interface SourceConfig {
  id: string;
  name: string;
  homepage: string;
  feedUrl?: string;
  type: 'rss' | 'atom' | 'json' | 'weather_alert' | 'manual';
  defaultSection: string;
  trustLevel: number;
  enabled: boolean;
  paywallLikely: boolean;
  notes?: string;
}

interface SourcesJson {
  sources: SourceConfig[];
}

interface DedupedStory extends NormalizedStory {
  dedupeMetadata: {
    duplicatesRemoved: number;
    duplicateSources: string[];
    dedupeReason?: string;
    keptAs: 'primary' | 'alternate';
  };
}

interface DedupeStats {
  totalProcessed: number;
  uniqueCount: number;
  duplicatesRemoved: number;
  dedupeReasons: Record<string, number>;
}

// ============================================================================
// Constants
// ============================================================================

const CONTENT_DIR = path.join(process.cwd(), 'content');
const CONFIG_PATH = path.join(CONTENT_DIR, 'config', 'sources.json');
const INBOX_DIR = path.join(CONTENT_DIR, 'inbox');

// ============================================================================
// File Operations
// ============================================================================

function loadSources(): Record<string, SourceConfig> {
  try {
    const content = fs.readFileSync(CONFIG_PATH, 'utf-8');
    const data: SourcesJson = JSON.parse(content);

    // Create a map for easy lookup
    const sourceMap: Record<string, SourceConfig> = {};
    for (const source of data.sources) {
      sourceMap[source.id] = source;
    }

    return sourceMap;
  } catch (error) {
    throw new Error(`Failed to load sources from ${CONFIG_PATH}: ${error}`);
  }
}

function loadNormalizedItems(hourPath: string): NormalizedStory[] {
  try {
    const content = fs.readFileSync(hourPath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    throw new Error(`Failed to load normalized items from ${hourPath}: ${error}`);
  }
}

function saveDedupedItems(
  hourDir: string,
  hour: string,
  items: DedupedStory[]
): void {
  const filePath = path.join(hourDir, `${hour}-deduped.json`);

  try {
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2), 'utf-8');
    console.log(`✓ Saved ${items.length} deduped items to ${filePath}`);
  } catch (error) {
    throw new Error(`Failed to save deduped items: ${error}`);
  }
}

// ============================================================================
// Text Similarity
// ============================================================================

/**
 * Calculate string similarity using simple character matching
 * Returns a value between 0 and 1
 */
function calculateSimilarity(str1: string, str2: string): number {
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();

  // Quick check for exact match
  if (s1 === s2) return 1.0;

  // Quick check for one being substring of the other
  if (s1.includes(s2) || s2.includes(s1)) return 0.9;

  // Simple character overlap ratio
  const set1 = new Set(s1.split(''));
  const set2 = new Set(s2.split(''));

  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);

  return intersection.size / union.size;
}

/**
 * Check if two headlines are similar enough to be considered duplicates
 */
function areHeadlinesSimilar(headline1: string, headline2: string): boolean {
  const similarity = calculateSimilarity(headline1, headline2);
  return similarity > 0.85;
}

// ============================================================================
// Duplicate Detection
// ============================================================================

interface DuplicateGroup {
  canonicalUrl: string;
  items: NormalizedStory[];
}

/**
 * Group items by canonical URL
 */
function groupByCanonicalUrl(items: NormalizedStory[]): DuplicateGroup[] {
  const urlMap = new Map<string, NormalizedStory[]>();

  for (const item of items) {
    const url = item.canonicalUrl;
    if (!urlMap.has(url)) {
      urlMap.set(url, []);
    }
    urlMap.get(url)!.push(item);
  }

  return Array.from(urlMap.entries()).map(([canonicalUrl, items]) => ({
    canonicalUrl,
    items,
  }));
}

/**
 * Find headline-based duplicates across different URLs
 */
function findHeadlineDuplicates(items: NormalizedStory[]): Map<string, NormalizedStory[]> {
  const headlineMap = new Map<string, NormalizedStory[]>();
  const processed = new Set<string>();

  for (const item of items) {
    if (processed.has(item.id)) continue;

    const group: NormalizedStory[] = [item];
    processed.add(item.id);

    // Find similar headlines
    for (const other of items) {
      if (other.id === item.id) continue;
      if (processed.has(other.id)) continue;

      if (areHeadlinesSimilar(item.sourceHeadline, other.sourceHeadline)) {
        group.push(other);
        processed.add(other.id);
      }
    }

    if (group.length > 1) {
      const key = group[0].sourceHeadline;
      headlineMap.set(key, group);
    }
  }

  return headlineMap;
}

// ============================================================================
// Best Version Selection
// ============================================================================

/**
 * Calculate a score for an item based on quality metrics
 * Higher score = better version to keep
 */
function calculateItemScore(item: NormalizedStory, sources: Record<string, SourceConfig>): number {
  const sourceConfig = sources[item.sourceId];
  const trustLevel = sourceConfig?.trustLevel || 0;

  let score = 0;

  // Trust level is most important (0-5)
  score += trustLevel * 100;

  // Has published date
  if (item.publishedAt) {
    score += 20;
  }

  // Has summary
  if (item.summary && item.summary.length > 0) {
    score += 15;
  }

  // Has image
  if (item.imageUrl) {
    score += 10;
  }

  // Has category
  if (item.rawCategory) {
    score += 5;
  }

  // More recent fetch time (prefer fresher data)
  const fetchedAt = new Date(item.fetchedAt).getTime();
  score += Math.min(fetchedAt / 1000000000, 10); // Small bonus for recency

  return score;
}

/**
 * Select the best version from a group of duplicates
 */
function selectBestVersion(
  items: NormalizedStory[],
  sources: Record<string, SourceConfig>
): NormalizedStory {
  if (items.length === 1) {
    return items[0];
  }

  // Sort by score descending
  const sorted = [...items].sort((a, b) => {
    const scoreA = calculateItemScore(a, sources);
    const scoreB = calculateItemScore(b, sources);
    return scoreB - scoreA;
  });

  return sorted[0];
}

// ============================================================================
// Deduplication Logic
// ============================================================================

function deduplicateItems(
  items: NormalizedStory[],
  sources: Record<string, SourceConfig>
): { deduped: DedupedStory[]; stats: DedupeStats } {
  const deduped: DedupedStory[] = [];
  const stats: DedupeStats = {
    totalProcessed: items.length,
    uniqueCount: 0,
    duplicatesRemoved: 0,
    dedupeReasons: {
      url_duplicate: 0,
      headline_duplicate: 0,
    },
  };

  console.log(`\nProcessing ${items.length} normalized items...\n`);

  // Step 1: Group by canonical URL and deduplicate
  console.log('Step 1: Deduplicating by canonical URL...');
  const urlGroups = groupByCanonicalUrl(items);

  const urlDeduped: NormalizedStory[] = [];
  for (const group of urlGroups) {
    if (group.items.length === 1) {
      urlDeduped.push(group.items[0]);
    } else {
      console.log(
        `  Found ${group.items.length} items with same URL: ${group.canonicalUrl.substring(0, 60)}...`
      );

      // Select best version
      const best = selectBestVersion(group.items, sources);
      urlDeduped.push(best);

      const removed = group.items.length - 1;
      stats.duplicatesRemoved += removed;
      stats.dedupeReasons.url_duplicate += removed;

      console.log(
        `    → Kept: ${best.source} (${best.sourceHeadline.substring(0, 50)}...)`
      );
      console.log(
        `    → Removed ${removed} duplicate(s)`
      );
    }
  }

  // Step 2: Find headline-based duplicates
  console.log('\nStep 2: Finding headline-based duplicates...');
  const headlineGroups = findHeadlineDuplicates(urlDeduped);

  const processedIds = new Set<string>();

  // Add items that aren't part of headline duplicate groups
  for (const item of urlDeduped) {
    let isInGroup = false;
    for (const [_, group] of headlineGroups) {
      if (group.some(i => i.id === item.id)) {
        isInGroup = true;
        break;
      }
    }

    if (!isInGroup) {
      deduped.push({
        ...item,
        dedupeMetadata: {
          duplicatesRemoved: 0,
          duplicateSources: [],
          keptAs: 'primary',
        },
      });
      stats.uniqueCount++;
    }
  }

  // Process headline duplicate groups
  for (const [headline, group] of headlineGroups) {
    console.log(`  Found ${group.length} items with similar headlines:`);
    console.log(`    "${headline.substring(0, 60)}..."`);

    // Select best version
    const best = selectBestVersion(group, sources);
    const duplicateSources = group
      .filter(i => i.id !== best.id)
      .map(i => i.source);

    deduped.push({
      ...best,
      dedupeMetadata: {
        duplicatesRemoved: group.length - 1,
        duplicateSources,
        dedupeReason: 'headline_similarity',
        keptAs: 'primary',
      },
    });

    const removed = group.length - 1;
    stats.duplicatesRemoved += removed;
    stats.dedupeReasons.headline_duplicate += removed;
    stats.uniqueCount++;

    console.log(`    → Kept: ${best.source}`);
    console.log(`    → Removed ${removed} duplicate(s) from: ${duplicateSources.join(', ')}`);
  }

  return { deduped, stats };
}

// ============================================================================
// Command Line Interface
// ============================================================================

interface DedupeArgs {
  hour?: string;
}

function parseArgs(): DedupeArgs {
  const args = process.argv.slice(2);
  const result: DedupeArgs = {};

  for (const arg of args) {
    if (arg.startsWith('--hour=')) {
      result.hour = arg.split('=')[1];
    }
  }

  return result;
}

/**
 * Get the latest hour directory
 */
function getLatestHour(): { dateDir: string; hour: string; hourPath: string } {
  const dateDirs = fs.readdirSync(INBOX_DIR)
    .filter(name => name.match(/^\d{4}-\d{2}-\d{2}$/))
    .sort()
    .reverse();

  if (dateDirs.length === 0) {
    throw new Error('No date directories found in inbox');
  }

  const latestDate = dateDirs[0];
  const dateDir = path.join(INBOX_DIR, latestDate);

  const hourFiles = fs.readdirSync(dateDir)
    .filter(name => name.match(/^\d{2}-normalized\.json$/))
    .sort()
    .reverse();

  if (hourFiles.length === 0) {
    throw new Error(`No normalized files found in ${dateDir}`);
  }

  const latestHourFile = hourFiles[0];
  const hour = latestHourFile.split('-')[0];
  const hourPath = path.join(dateDir, latestHourFile);

  return { dateDir, hour, hourPath };
}

/**
 * Get a specific hour directory
 */
function getSpecificHour(hour: string): { dateDir: string; hour: string; hourPath: string } {
  // Parse hour format: YYYY-MM-DD-HH
  const match = hour.match(/^(\d{4}-\d{2}-\d{2})-(\d{2})$/);
  if (!match) {
    throw new Error(`Invalid hour format: ${hour}. Expected: YYYY-MM-DD-HH`);
  }

  const dateStr = match[1];
  const hourStr = match[2];
  const dateDir = path.join(INBOX_DIR, dateStr);
  const hourPath = path.join(dateDir, `${hourStr}-normalized.json`);

  if (!fs.existsSync(hourPath)) {
    throw new Error(`Normalized file not found: ${hourPath}`);
  }

  return { dateDir, hour: hourStr, hourPath };
}

// ============================================================================
// Main Function
// ============================================================================

async function dedupeItemsMain(): Promise<void> {
  console.log('=== Dirigo Item Deduplicator ===\n');

  try {
    // Parse command line arguments
    const args = parseArgs();

    // Determine which hour to process
    let { dateDir, hour, hourPath } = args.hour
      ? getSpecificHour(args.hour)
      : getLatestHour();

    console.log(`Processing: ${hourPath}\n`);

    // Load sources
    console.log('Loading source configuration...');
    const sources = loadSources();
    console.log(`✓ Loaded ${Object.keys(sources).length} sources\n`);

    // Load normalized items
    console.log('Loading normalized items...');
    const normalizedItems = loadNormalizedItems(hourPath);
    console.log(`✓ Loaded ${normalizedItems.length} normalized items\n`);

    // Deduplicate items
    const { deduped, stats } = deduplicateItems(normalizedItems, sources);

    // Save deduped items
    console.log('\nSaving deduped items...');
    saveDedupedItems(dateDir, hour, deduped);

    // Print statistics
    console.log('\n=== Deduplication Statistics ===');
    console.log(`Total processed: ${stats.totalProcessed}`);
    console.log(`Unique items: ${stats.uniqueCount}`);
    console.log(`Duplicates removed: ${stats.duplicatesRemoved}`);

    if (stats.duplicatesRemoved > 0) {
      console.log('\nDeduplication reasons:');
      for (const [reason, count] of Object.entries(stats.dedupeReasons)) {
        console.log(`  ${reason}: ${count}`);
      }
    }

    console.log('\n=== Deduplication Complete ===');

  } catch (error) {
    console.error('\n✗ Fatal error during deduplication:', error);
    process.exit(1);
  }
}

// ============================================================================
// Entry Point
// ============================================================================

if (require.main === module) {
  dedupeItemsMain().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

export {
  dedupeItemsMain,
  NormalizedStory,
  SourceConfig,
  DedupedStory,
  areHeadlinesSimilar,
  calculateItemScore,
};

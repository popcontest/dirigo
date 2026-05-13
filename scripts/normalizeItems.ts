import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { format, parse, isValid } from 'date-fns';

// ============================================================================
// Types
// ============================================================================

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

interface RawFetchedItem {
  sourceId: string;
  sourceName: string;
  sourceType: string;
  sourceUrl: string;
  headline: string;
  url: string;
  publishedAt?: string;
  fetchedAt: string;
  summary?: string;
  rawCategory?: string;
}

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

interface NormalizationStats {
  totalProcessed: number;
  normalizedCount: number;
  rejectedCount: number;
  rejectionReasons: Record<string, number>;
}

// ============================================================================
// Constants
// ============================================================================

const CONTENT_DIR = path.join(process.cwd(), 'content');
const CONFIG_PATH = path.join(CONTENT_DIR, 'config', 'sources.json');
const INBOX_DIR = path.join(CONTENT_DIR, 'inbox');

// Tracking parameters to remove from URLs
const TRACKING_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
  'gclid',
  'msclkid',
  '_ga',
  '_gl',
  'ref',
  'referrer',
  'source',
  'campaign',
];

// ============================================================================
// URL Normalization
// ============================================================================

/**
 * Remove tracking parameters from URL and canonicalize it
 */
function canonicalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);

    // Remove tracking parameters
    TRACKING_PARAMS.forEach(param => {
      parsed.searchParams.delete(param);
    });

    // Remove trailing slash from path unless it's the root
    let pathname = parsed.pathname;
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    }
    parsed.pathname = pathname;

    // Convert to lowercase protocol and host (URLs are case-insensitive for these)
    parsed.protocol = parsed.protocol.toLowerCase();
    parsed.hostname = parsed.hostname.toLowerCase();

    return parsed.toString();
  } catch (error) {
    // If URL is invalid, return as-is
    console.warn(`  ⚠ Invalid URL: ${url}`);
    return url;
  }
}

/**
 * Generate stable story ID from canonical URL
 */
function generateStoryId(canonicalUrl: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(canonicalUrl);
  const fullHash = hash.digest('hex');
  return fullHash.substring(0, 16);
}

// ============================================================================
// Date Normalization
// ============================================================================

/**
 * Parse and normalize date to ISO 8601 format
 */
function normalizeDate(dateString?: string): string | undefined {
  if (!dateString) {
    return undefined;
  }

  // Try parsing with date-fns
  const parsed = parse(dateString);
  if (isValid(parsed)) {
    return format(parsed, "yyyy-MM-dd'T'HH:mm:ss.SSSxxx");
  }

  // Try Date constructor as fallback
  const date = new Date(dateString);
  if (!isNaN(date.getTime())) {
    return date.toISOString();
  }

  console.warn(`  ⚠ Failed to parse date: ${dateString}`);
  return undefined;
}

// ============================================================================
// Text Normalization
// ============================================================================

/**
 * Decode HTML entities in text
 */
function decodeHtmlEntities(text: string): string {
  const entities: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
    '&mdash;': '—',
    '&ndash;': '–',
    '&ldquo;': '"',
    '&rdquo;': '"',
    '&lsquo;': "'",
    '&rsquo;': "'",
    '&hellip;': '...',
  };

  return text.replace(/&[a-z]+;/gi, entity => entities[entity] || entity);
}

/**
 * Strip HTML tags from text
 */
function stripHtmlTags(text: string): string {
  return text.replace(/<[^>]*>/g, '');
}

/**
 * Trim and normalize whitespace
 */
function trimWhitespace(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalize headline text
 */
function normalizeHeadline(headline: string): string {
  return trimWhitespace(decodeHtmlEntities(stripHtmlTags(headline)));
}

/**
 * Normalize summary text
 */
function normalizeSummary(summary?: string): string | undefined {
  if (!summary) {
    return undefined;
  }

  const cleaned = trimWhitespace(decodeHtmlEntities(stripHtmlTags(summary)));

  // Limit summary length
  if (cleaned.length > 500) {
    return cleaned.substring(0, 500) + '...';
  }

  return cleaned || undefined;
}

// ============================================================================
// Source Name Normalization
// ============================================================================

/**
 * Normalize source name to consistent format
 */
function normalizeSourceName(sourceName: string): string {
  return trimWhitespace(sourceName);
}

// ============================================================================
// Image URL Extraction
// ============================================================================

/**
 * Extract image URL from summary or content if present
 */
function extractImageUrl(summary?: string): string | undefined {
  if (!summary) {
    return undefined;
  }

  // Look for img tags with src attribute
  const imgMatch = summary.match(/<img[^>]+src=["']([^"']+)["']/i);
  return imgMatch ? imgMatch[1] : undefined;
}

// ============================================================================
// Validation
// ============================================================================

/**
 * Validate that an item has the minimum required fields
 */
function validateItem(item: RawFetchedItem): { valid: boolean; reason?: string } {
  if (!item.headline || item.headline.trim() === '') {
    return { valid: false, reason: 'missing_headline' };
  }

  if (!item.url || item.url.trim() === '') {
    return { valid: false, reason: 'missing_url' };
  }

  // Check if headline is just whitespace or special characters
  const cleanedHeadline = normalizeHeadline(item.headline);
  if (cleanedHeadline === '') {
    return { valid: false, reason: 'empty_headline' };
  }

  return { valid: true };
}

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

function loadRawItems(hourPath: string): RawFetchedItem[] {
  try {
    const content = fs.readFileSync(hourPath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    throw new Error(`Failed to load raw items from ${hourPath}: ${error}`);
  }
}

function saveNormalizedItems(
  hourDir: string,
  hour: string,
  items: NormalizedStory[]
): void {
  const filePath = path.join(hourDir, `${hour}-normalized.json`);

  try {
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2), 'utf-8');
    console.log(`✓ Saved ${items.length} normalized items to ${filePath}`);
  } catch (error) {
    throw new Error(`Failed to save normalized items: ${error}`);
  }
}

// ============================================================================
// Main Normalization Logic
// ============================================================================

function normalizeItem(
  rawItem: RawFetchedItem,
  sourceConfig: SourceConfig
): NormalizedStory {
  const canonicalUrl = canonicalizeUrl(rawItem.url);
  const normalizedHeadline = normalizeHeadline(rawItem.headline);
  const normalizedSummary = normalizeSummary(rawItem.summary);
  const normalizedPublishedAt = normalizeDate(rawItem.publishedAt);
  const normalizedSourceName = normalizeSourceName(rawItem.sourceName);
  const imageUrl = extractImageUrl(rawItem.summary);

  return {
    id: generateStoryId(canonicalUrl),
    sourceHeadline: normalizedHeadline,
    url: rawItem.url,
    canonicalUrl: canonicalUrl,
    source: normalizedSourceName,
    sourceId: rawItem.sourceId,
    sourceType: rawItem.sourceType,
    publishedAt: normalizedPublishedAt,
    fetchedAt: rawItem.fetchedAt,
    summary: normalizedSummary,
    rawCategory: rawItem.rawCategory,
    initialSectionHint: sourceConfig.defaultSection,
    imageUrl: imageUrl || undefined,
  };
}

function normalizeItems(
  rawItems: RawFetchedItem[],
  sources: Record<string, SourceConfig>
): { normalized: NormalizedStory[]; stats: NormalizationStats } {
  const normalized: NormalizedStory[] = [];
  const stats: NormalizationStats = {
    totalProcessed: rawItems.length,
    normalizedCount: 0,
    rejectedCount: 0,
    rejectionReasons: {},
  };

  console.log(`\nProcessing ${rawItems.length} raw items...\n`);

  for (const rawItem of rawItems) {
    // Validate item
    const validation = validateItem(rawItem);
    if (!validation.valid) {
      stats.rejectedCount++;
      stats.rejectionReasons[validation.reason || 'unknown'] =
        (stats.rejectionReasons[validation.reason || 'unknown'] || 0) + 1;
      console.log(
        `  ✗ Rejected: ${rawItem.headline?.substring(0, 50)}... (${validation.reason})`
      );
      continue;
    }

    // Get source configuration
    const sourceConfig = sources[rawItem.sourceId];
    if (!sourceConfig) {
      stats.rejectedCount++;
      stats.rejectionReasons['unknown_source'] =
        (stats.rejectionReasons['unknown_source'] || 0) + 1;
      console.log(
        `  ✗ Rejected: ${rawItem.headline.substring(0, 50)}... (unknown_source: ${rawItem.sourceId})`
      );
      continue;
    }

    // Normalize item
    try {
      const normalizedItem = normalizeItem(rawItem, sourceConfig);
      normalized.push(normalizedItem);
      stats.normalizedCount++;
      console.log(
        `  ✓ Normalized: ${normalizedItem.sourceHeadline.substring(0, 60)}...`
      );
    } catch (error) {
      stats.rejectedCount++;
      stats.rejectionReasons['normalization_error'] =
        (stats.rejectionReasons['normalization_error'] || 0) + 1;
      console.error(
        `  ✗ Error normalizing: ${rawItem.headline.substring(0, 50)}...`,
        error
      );
    }
  }

  return { normalized, stats };
}

// ============================================================================
// Command Line Interface
// ============================================================================

interface NormalizeArgs {
  hour?: string;
}

function parseArgs(): NormalizeArgs {
  const args = process.argv.slice(2);
  const result: NormalizeArgs = {};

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
    .filter(name => name.match(/^\d{2}-raw\.json$/))
    .sort()
    .reverse();

  if (hourFiles.length === 0) {
    throw new Error(`No raw files found in ${dateDir}`);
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
  const hourPath = path.join(dateDir, `${hourStr}-raw.json`);

  if (!fs.existsSync(hourPath)) {
    throw new Error(`Raw file not found: ${hourPath}`);
  }

  return { dateDir, hour: hourStr, hourPath };
}

// ============================================================================
// Main Function
// ============================================================================

async function normalizeItemsMain(): Promise<void> {
  console.log('=== Dirigo Item Normalizer ===\n');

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

    // Load raw items
    console.log('Loading raw items...');
    const rawItems = loadRawItems(hourPath);
    console.log(`✓ Loaded ${rawItems.length} raw items\n`);

    // Normalize items
    const { normalized, stats } = normalizeItems(rawItems, sources);

    // Save normalized items
    console.log('\nSaving normalized items...');
    saveNormalizedItems(dateDir, hour, normalized);

    // Print statistics
    console.log('\n=== Normalization Statistics ===');
    console.log(`Total processed: ${stats.totalProcessed}`);
    console.log(`Normalized: ${stats.normalizedCount}`);
    console.log(`Rejected: ${stats.rejectedCount}`);

    if (stats.rejectedCount > 0) {
      console.log('\nRejection reasons:');
      for (const [reason, count] of Object.entries(stats.rejectionReasons)) {
        console.log(`  ${reason}: ${count}`);
      }
    }

    console.log('\n=== Normalization Complete ===');

  } catch (error) {
    console.error('\n✗ Fatal error during normalization:', error);
    process.exit(1);
  }
}

// ============================================================================
// Entry Point
// ============================================================================

if (require.main === module) {
  normalizeItemsMain().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

export {
  normalizeItemsMain,
  NormalizedStory,
  RawFetchedItem,
  SourceConfig,
  canonicalizeUrl,
  generateStoryId,
  normalizeDate,
  normalizeHeadline,
};

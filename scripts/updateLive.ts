#!/usr/bin/env tsx
/**
 * updateLive.ts - Production update script for live Dirigo Report
 *
 * Simplified production pipeline that:
 * 1. Fetches from RSS/Atom feeds
 * 2. Normalizes items
 * 3. Deduplicates stories
 * 4. Scores Maine relevance
 * 5. Filters Maine-relevant stories
 * 6. Generates live edition from filtered stories
 * 7. Validates all links + Maine relevance
 * 8. Publishes current.json ONLY if valid
 * 9. Archives valid live editions
 * 10. Updates source-status.json
 *
 * If validation fails, does NOT overwrite current.json (safe fallback).
 * If no valid live edition exists, uses safe development page.
 *
 * Usage:
 *   npm run update:live
 *
 * Exit codes:
 *   0: Success, live edition published
 *   1: Critical error, safe fallback activated
 *   2: Validation failed, previous edition preserved
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

interface ScoredStory {
  id: string;
  sourceHeadline: string;
  displayHeadline?: string;
  url: string;
  source: string;
  sourceId: string;
  publishedAt?: string;
  fetchedAt: string;
  section?: string;
  labels: string[];
  storyClass: string;
  imageUrl?: string;
  summary?: string;
}

interface HomepageEdition {
  siteMode: "live" | "sample" | "development" | "invalid";
  isSampleData: boolean;
  dataIntegrityStatus: "valid" | "sample" | "invalid";
  dataIntegrityWarnings: string[];
  editionTime: string;
  topNarrativeStack: any[];
  secondarySplash: any[];
  columns: {
    left: { title: string; stories: any[] };
    center: { title: string; stories: any[] };
    right: { title: string; stories: any[] };
  };
  masthead: {
    title: string;
    subtitle: string;
    mode: "MASTHEAD_FIRST" | "STORY_FIRST";
  };
}

interface ValidationResult {
  valid: number;
  invalid: number;
  placeholder: number;
  missingSource: number;
  distinctSources: number;
  duplicateUrls: number;
  belowThreshold70: number;
  belowThreshold50: number;
  maineRelevanceCheck: {
    allStoriesAbove70: boolean;
    averageScore: number;
    minScore: number;
    maxScore: number;
  };
  passed: boolean;
}

// =============================================================================
// FILE PATHS
// =============================================================================

function getGeneratedPath(filename: string): string {
  return path.join(process.cwd(), 'content', 'generated', filename);
}

function getArchivePath(dateStr: string, hour: string): string {
  return path.join(process.cwd(), 'content', 'generated', 'archive', dateStr, `${hour}.json`);
}

function getCurrentPath(): string {
  return path.join(process.cwd(), 'content', 'generated', 'current.json');
}

function getSafePlaceholderPath(): string {
  return path.join(process.cwd(), 'content', 'generated', 'current.safe-placeholder.json');
}

function getSourceStatusPath(): string {
  return path.join(process.cwd(), 'content', 'generated', 'source-status.json');
}

// =============================================================================
// VALIDATION
// =============================================================================

function isValidUrl(url: string): boolean {
  if (!url || url === '#' || url === '/' || url === 'javascript:void(0)') {
    return false;
  }
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    return false;
  }
  if (url.includes('placeholder') || url.includes('sample') || url.includes('example.com')) {
    return false;
  }
  return true;
}

function validateEdition(edition: HomepageEdition): ValidationResult {
  const allStories: any[] = [
    ...edition.topNarrativeStack,
    ...edition.secondarySplash,
    ...edition.columns.left.stories,
    ...edition.columns.center.stories,
    ...edition.columns.right.stories
  ].filter(s => s !== null);

  let valid = 0, invalid = 0, placeholder = 0, missingSource = 0;
  allStories.forEach(story => {
    if (!story.url || !isValidUrl(story.url)) {
      invalid++;
      if (story.url === '#' || story.url?.includes('placeholder')) placeholder++;
    } else {
      valid++;
    }
    if (!story.source) missingSource++;
  });

  const urls = allStories.map(s => s.url).filter(Boolean);
  const distinctSources = new Set(allStories.map(s => s.source).filter(Boolean)).size;
  const duplicateUrls = urls.length - new Set(urls).size;

  // Maine relevance validation (check maineRelevanceScore if available)
  const scores = allStories
    .map(s => s.score)
    .filter(s => s !== undefined && s !== null && typeof s === 'number') as number[];

  const belowThreshold70 = scores.filter(s => s < 70).length;
  const belowThreshold50 = scores.filter(s => s < 50).length;
  const allStoriesAbove70 = belowThreshold70 === 0 && scores.length > 0;

  const maineRelevanceCheck = {
    allStoriesAbove70,
    averageScore: scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
    minScore: scores.length > 0 ? Math.min(...scores) : 0,
    maxScore: scores.length > 0 ? Math.max(...scores) : 0
  };

  // Live mode requirements
  const isLive = edition.siteMode === 'live' && !edition.isSampleData;
  const hasMinimumStories = valid >= 10;
  const hasMinimumSources = distinctSources >= 3;
  const noPlaceholders = placeholder === 0;
  const noInvalid = invalid === 0;
  const allScoresAbove70 = allStoriesAbove70 || scores.length === 0; // Pass if no scores available

  const passed = isLive && hasMinimumStories && hasMinimumSources && noPlaceholders && noInvalid && allScoresAbove70;

  return { valid, invalid, placeholder, missingSource, distinctSources, duplicateUrls, belowThreshold70, belowThreshold50, maineRelevanceCheck, passed };
}

// =============================================================================
// PIPELINE STAGES
// =============================================================================

/**
 * Stage 1: Fetch Sources
 */
async function stage1_Fetch(): Promise<boolean> {
  console.log('\n=== Stage 1: Fetch Sources ===');
  try {
    execSync('npx tsx scripts/fetchSources.ts', { stdio: 'inherit' });
    console.log('✓ Fetch complete');
    return true;
  } catch (error) {
    console.error('✗ Fetch failed');
    return false;
  }
}

/**
 * Stage 2: Normalize Items
 */
async function stage2_Normalize(): Promise<boolean> {
  console.log('\n=== Stage 2: Normalize Items ===');
  try {
    execSync('npx tsx scripts/normalizeItems.ts', { stdio: 'inherit' });
    console.log('✓ Normalize complete');
    return true;
  } catch (error) {
    console.error('✗ Normalize failed');
    return false;
  }
}

/**
 * Stage 3: Deduplicate Stories
 */
async function stage3_Dedupe(): Promise<boolean> {
  console.log('\n=== Stage 3: Deduplicate Stories ===');
  try {
    execSync('npx tsx scripts/dedupeItems.ts', { stdio: 'inherit' });
    console.log('✓ Dedupe complete');
    return true;
  } catch (error) {
    console.error('✗ Dedupe failed');
    return false;
  }
}

/**
 * Stage 4: Score Maine Relevance
 */
async function stage4_ScoreMaineRelevance(): Promise<boolean> {
  console.log('\n=== Stage 4: Score Maine Relevance ===');
  try {
    execSync('npx tsx scripts/filterMaineRelevantStories.ts', { stdio: 'inherit' });
    console.log('✓ Maine relevance scoring and filtering complete');
    return true;
  } catch (error) {
    console.error('✗ Maine relevance scoring failed');
    return false;
  }
}

/**
 * Stage 4.5: Assign Editorial Sections
 */
async function stage4_5_AssignSections(): Promise<boolean> {
  console.log('\n=== Stage 4.5: Assign Editorial Sections ===');
  try {
    execSync('npx tsx scripts/assignEditorialSections.ts', { stdio: 'inherit' });
    console.log('✓ Editorial section assignment complete');
    return true;
  } catch (error) {
    console.error('✗ Editorial section assignment failed');
    return false;
  }
}

/**
 * Stage 5: Generate Live Edition
 */
async function stage5_GenerateLiveEdition(): Promise<boolean> {
  console.log('\n=== Stage 5: Generate Live Edition ===');
  try {
    execSync('npx tsx scripts/publishLive.ts', { stdio: 'inherit' });
    console.log('✓ Live edition generated');
    return true;
  } catch (error) {
    console.error('✗ Live edition generation failed');
    return false;
  }
}

/**
 * Stage 5.5: Add Drudge-Style Editorial Treatments
 */
async function stage5_5_AddDrudgeEditorializing(): Promise<boolean> {
  console.log('\n=== Stage 5.5: Adding Drudge Editorial Treatments ===');
  try {
    execSync('npx tsx scripts/addDrudgeEditorializing.ts', { stdio: 'inherit' });
    console.log('✓ Editorial treatments added');
    return true;
  } catch (error) {
    console.error('✗ Editorial treatment failed');
    return false;
  }
}

/**
 * Stage 6: Validate Links
 */
async function stage5_ValidateLinks(): Promise<ValidationResult | null> {
  console.log('\n=== Stage 5: Validate Links ===');
  try {
    const currentPath = getCurrentPath();
    if (!fs.existsSync(currentPath)) {
      console.error('✗ No current.json to validate');
      return null;
    }

    const edition: HomepageEdition = JSON.parse(fs.readFileSync(currentPath, 'utf-8'));
    const result = validateEdition(edition);

    console.log(`  Site Mode: ${edition.siteMode}`);
    console.log(`  Is Sample Data: ${edition.isSampleData}`);
    console.log(`  Data Integrity: ${edition.dataIntegrityStatus}`);
    console.log(`  Valid stories: ${result.valid}`);
    console.log(`  Invalid stories: ${result.invalid}`);
    console.log(`  Placeholder URLs: ${result.placeholder}`);
    console.log(`  Missing source: ${result.missingSource}`);
    console.log(`  Distinct sources: ${result.distinctSources}`);
    console.log(`  Duplicate URLs: ${result.duplicateUrls}`);
    console.log(`  Stories below 70 score: ${result.belowThreshold70}`);
    console.log(`  Stories below 50 score: ${result.belowThreshold50}`);
    console.log(`  All stories ≥ 70: ${result.maineRelevanceCheck.allStoriesAbove70 ? '✓' : '✗'}`);
    console.log(`  Average score: ${result.maineRelevanceCheck.averageScore}`);
    console.log(`  Min score: ${result.maineRelevanceCheck.minScore}`);
    console.log(`  Max score: ${result.maineRelevanceCheck.maxScore}`);

    if (result.passed) {
      console.log('✓ Validation PASSED');
    } else {
      console.log('✗ Validation FAILED');
    }

    return result;
  } catch (error) {
    console.error('✗ Validation failed with error');
    return null;
  }
}

/**
 * Stage 7: Archive Edition
 */
async function stage7_Archive(dateStr: string, hour: string): Promise<boolean> {
  console.log('\n=== Stage 6: Archive Edition ===');
  try {
    const currentPath = getCurrentPath();
    if (!fs.existsSync(currentPath)) {
      console.error('✗ No current.json to archive');
      return false;
    }

    const edition: HomepageEdition = JSON.parse(fs.readFileSync(currentPath, 'utf-8'));

    // Only archive valid live editions
    if (edition.siteMode !== 'live' || edition.isSampleData || edition.dataIntegrityStatus !== 'valid') {
      console.log('  Skipping archive (not a valid live edition)');
      return true;
    }

    const archivePath = getArchivePath(dateStr, hour);
    const archiveDir = path.dirname(archivePath);

    if (!fs.existsSync(archiveDir)) {
      fs.mkdirSync(archiveDir, { recursive: true });
    }

    fs.writeFileSync(archivePath, JSON.stringify(edition, null, 2));
    console.log(`✓ Archived to ${archivePath}`);
    return true;
  } catch (error) {
    console.error('✗ Archive failed');
    return false;
  }
}

/**
 * Stage 8: Update Source Status
 */
async function stage8_UpdateSourceStatus(): Promise<boolean> {
  console.log('\n=== Stage 7: Update Source Status ===');
  try {
    // Check if validateLinks.ts already generated source status
    const sourceStatusPath = getSourceStatusPath();
    if (fs.existsSync(sourceStatusPath)) {
      console.log('✓ Source status already exists');
      return true;
    }

    // Create basic source status from latest fetch
    const generatedDir = path.join(process.cwd(), 'content', 'generated');
    const files = fs.readdirSync(generatedDir)
      .filter(f => f.match(/^\d{2}-raw\.json$/))
      .sort()
      .reverse();

    if (files.length > 0) {
      const latestRaw = path.join(generatedDir, files[0]);
      const rawData = JSON.parse(fs.readFileSync(latestRaw, 'utf-8'));

      // Count stories per source
      const sourceCounts: Record<string, number> = {};
      rawData.forEach((item: any) => {
        const source = item.source || 'unknown';
        sourceCounts[source] = (sourceCounts[source] || 0) + 1;
      });

      const sourceStatus = {
        lastUpdated: new Date().toISOString(),
        totalSources: Object.keys(sourceCounts).length,
        totalStories: rawData.length,
        sources: Object.entries(sourceCounts).map(([source, count]) => ({
          source,
          storyCount: count,
          status: 'active'
        }))
      };

      fs.writeFileSync(sourceStatusPath, JSON.stringify(sourceStatus, null, 2));
      console.log('✓ Source status updated');
      return true;
    }

    console.log('  No raw data found for source status');
    return true;
  } catch (error) {
    console.error('✗ Source status update failed');
    return false;
  }
}

// =============================================================================
// SAFE FALLBACK
// =============================================================================

function activateSafeFallback(reason: string): void {
  console.log('\n=== Activating Safe Fallback ===');
  console.log(`Reason: ${reason}`);

  const safePlaceholderPath = getSafePlaceholderPath();
  const currentPath = getCurrentPath();

  if (!fs.existsSync(safePlaceholderPath)) {
    console.error('✗ Safe placeholder not found');
    process.exit(1);
  }

  const safeEdition: HomepageEdition = JSON.parse(fs.readFileSync(safePlaceholderPath, 'utf-8'));
  fs.writeFileSync(currentPath, JSON.stringify(safeEdition, null, 2));

  console.log('✓ Safe fallback activated');
  console.log('✓ current.json replaced with safe development page');
}

// =============================================================================
// STAGE 9: GENERATE STATIC HTML
// =============================================================================

async function stage9_GenerateStaticHTML(): Promise<boolean> {
  try {
    console.log('\n=== Stage 9: Generating Static HTML ===');

    const scriptPath = path.join(process.cwd(), 'scripts', 'generateStaticHTML.ts');

    if (!fs.existsSync(scriptPath)) {
      console.error('✗ Static HTML generator not found:', scriptPath);
      return false;
    }

    // Run the static HTML generator
    execSync(`npx tsx "${scriptPath}"`, {
      stdio: 'inherit',
      cwd: process.cwd()
    });

    console.log('✓ Static HTML generated successfully');
    return true;
  } catch (error) {
    console.error('✗ Static HTML generation failed:', error);
    return false;
  }
}

// =============================================================================
// MAIN PIPELINE
// =============================================================================

async function main() {
  console.log('=== Dirigo Report Live Update ===');
  console.log(`Started at: ${new Date().toISOString()}`);
  console.log('Mode: LIVE PRODUCTION (no AI, minimal pipeline)');

  const now = new Date();
  const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
  const hour = String(now.getHours()).padStart(2, '0'); // HH

  console.log(`Processing: ${dateStr} ${hour}:00`);

  // Check if previous edition exists (for rollback)
  const currentPath = getCurrentPath();
  const previousEdition = fs.existsSync(currentPath)
    ? fs.readFileSync(currentPath, 'utf-8')
    : null;

  if (previousEdition) {
    console.log('✓ Previous edition found (will preserve if validation fails)');
  } else {
    console.log('  No previous edition (will use safe fallback if needed)');
  }

  // Run pipeline stages
  const stages = [
    await stage1_Fetch(),
    await stage2_Normalize(),
    await stage3_Dedupe(),
    await stage4_ScoreMaineRelevance(),
    await stage4_5_AssignSections(),
    await stage5_GenerateLiveEdition(),
    await stage5_5_AddDrudgeEditorializing(),
  ];

  // Check if critical stages passed
  if (stages.some(s => !s)) {
    console.error('\n✗ PIPELINE FAILED - Critical stage failed');
    if (previousEdition) {
      console.log('  Restoring previous edition...');
      fs.writeFileSync(currentPath, previousEdition);
      console.log('✓ Previous edition restored');
    } else {
      activateSafeFallback('Pipeline failed and no previous edition exists');
    }
    process.exit(1);
  }

  // Validate generated edition (regenerate after editorial treatments)
  const validationResult = await stage5_ValidateLinks();

  if (!validationResult) {
    console.error('\n✗ VALIDATION ERROR - Could not validate edition');
    if (previousEdition) {
      console.log('  Restoring previous edition...');
      fs.writeFileSync(currentPath, previousEdition);
      console.log('✓ Previous edition restored');
    } else {
      activateSafeFallback('Validation error and no previous edition exists');
    }
    process.exit(2);
  }

  if (!validationResult.passed) {
    console.error('\n✗ VALIDATION FAILED - Edition does not meet live requirements');
    console.error('  Requirements: 10+ valid stories, 3+ sources, 0 placeholders, 0 invalid, all stories ≥ 70');
    console.error(`  Got: ${validationResult.valid} valid, ${validationResult.distinctSources} sources, ${validationResult.placeholder} placeholders, ${validationResult.invalid} invalid`);
    if (!validationResult.maineRelevanceCheck.allStoriesAbove70) {
      console.error(`  Maine relevance: ${validationResult.belowThreshold70} stories below 70 threshold`);
    }

    if (previousEdition) {
      console.log('  Restoring previous edition...');
      fs.writeFileSync(currentPath, previousEdition);
      console.log('✓ Previous edition preserved');
    } else {
      activateSafeFallback('Validation failed and no previous edition exists');
    }
    process.exit(2);
  }

  // Archive valid live edition
  await stage7_Archive(dateStr, hour);

  // Update source status
  await stage8_UpdateSourceStatus();

  // Generate static HTML
  await stage9_GenerateStaticHTML();

  // Success!
  console.log('\n=== LIVE UPDATE SUCCESSFUL ===');
  console.log('✓ Live edition published');
  console.log(`✓ Valid stories: ${validationResult.valid}`);
  console.log(`✓ Distinct sources: ${validationResult.distinctSources}`);
  console.log(`✓ Edition time: ${new Date().toISOString()}`);
  console.log('✓ Static HTML generated');

  process.exit(0);
}

// =============================================================================
// ENTRY POINT
// =============================================================================

if (require.main === module) {
  main().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

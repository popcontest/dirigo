#!/usr/bin/env tsx
/**
 * runHourlyUpdate.ts - Hourly update orchestration script
 *
 * Main orchestration script that runs all 14 pipeline stages in sequence.
 * Called by cron every hour to update the Dirigo Report homepage.
 *
 * Stages:
 * 1. Fetch - Fetch from RSS/Atom feeds
 * 2. Normalize - Normalize and canonicalize
 * 3. Deduplicate - Remove duplicates
 * 4. Cluster - Group related stories
 * 5. Classify - Classify with three-layer model
 * 6. Score - Score with 19 dimensions
 * 7. Load Previous Edition + Editorial Memory - Load existing state
 * 8. AI Editorial Decision - Run AI editor
 * 9. Validate AI Decision - Validate AI output
 * 10. Apply Manual Overrides - Apply manual overrides
 * 11. Validate Final Edition - Final safety check
 * 12. Publish Current Edition - Write live homepage
 * 13. Archive Edition - Save for history
 * 14. Update Editorial Memory - Update state for next run
 *
 * Usage:
 *   tsx scripts/runHourlyUpdate.ts [--dry-run] [--hour=YYYY-MM-DD-HH]
 *
 * Exit codes:
 *   0: Success, edition published
 *   1: Critical error, edition not published
 *   2: Validation failed, edition not published
 */

import fs from 'fs';
import path from 'path';

// Pipeline helpers
import * as logPipeline from '../lib/pipeline/logPipelineStage';
import * as ensureDirectories from '../lib/pipeline/ensureDirectories';
import * as writeAtomic from '../lib/pipeline/writeAtomic';
import * as loadPreviousEdition from '../lib/pipeline/loadPreviousEdition';

// Pipeline stages (to be imported as modules)
import { fetchSources } from './fetchSources';
import { fetchGoogleTrends } from './fetchGoogleTrends';
import { normalizeItemsMain } from './normalizeItems';
import { dedupeItemsMain } from './dedupeItems';
import { clusterStoriesMain } from './clusterStories';
import { classifyStory } from './classifyStories';
import { scoreStories, ScoredStory } from './scoreStories';
import * as runAiEditor from '../lib/editor/runAiEditor';
import * as validateAiDecision from '../lib/editor/validateAiDecision';
import * as manualOverrides from '../lib/editor/manualOverrides';
import * as placeStories from '../lib/editor/placeStories';
import * as editorialMemory from '../lib/editor/editorialMemory';
import * as generateHeadline from '../lib/editor/generateHeadline';
import { validateEdition as validateFinalEdition } from './validateFinalEdition';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

interface PipelineOptions {
  dryRun: boolean;
  hour?: string; // Format: YYYY-MM-DD-HH
}

interface PipelineResult {
  success: boolean;
  exitCode: number;
  stages: StageResult[];
  totalTime: number;
}

interface StageResult {
  stageName: string;
  success: boolean;
  duration: number;
  errors: string[];
  warnings: string[];
}

// =============================================================================
// COMMAND LINE ARGUMENTS
// =============================================================================

function parseArgs(): PipelineOptions {
  const args = process.argv.slice(2);
  const options: PipelineOptions = {
    dryRun: false,
  };

  for (const arg of args) {
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg.startsWith('--hour=')) {
      options.hour = arg.split('=')[1];
    }
  }

  return options;
}

// =============================================================================
// FILE PATH HELPERS
// =============================================================================

function getDateHour(options: PipelineOptions): { dateStr: string; hour: string } {
  if (options.hour) {
    const match = options.hour.match(/^(\d{4}-\d{2}-\d{2})-(\d{2})$/);
    if (!match) {
      throw new Error(`Invalid hour format: ${options.hour}. Expected: YYYY-MM-DD-HH`);
    }
    return { dateStr: match[1], hour: match[2] };
  }

  const now = new Date();
  const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
  const hour = String(now.getHours()).padStart(2, '0'); // HH

  return { dateStr, hour };
}

function getInboxPath(dateStr: string, hour: string, stage: string): string {
  return path.join(process.cwd(), 'content', 'inbox', dateStr, `${hour}-${stage}.json`);
}

function getGeneratedPath(dateStr: string, hour: string, stage: string): string {
  return path.join(process.cwd(), 'content', 'generated', `${hour}-${stage}.json`);
}

function getEditorialDecisionPath(dateStr: string, hour: string): string {
  return path.join(process.cwd(), 'content', 'generated', 'editorial-decisions', dateStr, `${hour}.json`);
}

function getValidationPath(dateStr: string, hour: string, stage: string): string {
  return path.join(process.cwd(), 'content', 'generated', 'validation', dateStr, `${hour}-${stage}.json`);
}

function getArchivePath(dateStr: string, hour: string): string {
  return path.join(process.cwd(), 'content', 'generated', 'archive', dateStr, `${hour}.json`);
}

function getCurrentPath(): string {
  return path.join(process.cwd(), 'content', 'generated', 'current.json');
}

function getHomepageEditionPath(): string {
  return path.join(process.cwd(), 'content', 'generated', 'homepage-edition.json');
}

// =============================================================================
// PIPELINE STAGES
// =============================================================================

/**
 * Stage 1: Fetch Sources
 */
async function stage1_Fetch(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '1-Fetch';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    await fetchSources();
    // Verify output file exists
    const rawPath = getInboxPath(dateStr, hour, 'raw');
    if (!fs.existsSync(rawPath)) {
      throw new Error(`Fetch stage did not create expected output: ${rawPath}`);
    }
    const data = JSON.parse(fs.readFileSync(rawPath, 'utf-8'));
    return { itemCount: data.length };
  });
}

/**
 * Stage 1.5: Fetch Google Trends
 */
async function stage1_5_GoogleTrends(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '1.5-GoogleTrends';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    await fetchGoogleTrends();
    // Verify output file exists
    const trendsPath = getInboxPath(dateStr, hour, 'google-trends');
    if (!fs.existsSync(trendsPath)) {
      throw new Error(`Google Trends stage did not create expected output: ${trendsPath}`);
    }
    const data = JSON.parse(fs.readFileSync(trendsPath, 'utf-8'));
    return { itemCount: data.topics.length };
  });
}

/**
 * Stage 2: Normalize Items
 */
async function stage2_Normalize(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '2-Normalize';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    await normalizeItemsMain();
    // Verify output file exists
    const normalizedPath = getInboxPath(dateStr, hour, 'normalized');
    if (!fs.existsSync(normalizedPath)) {
      throw new Error(`Normalize stage did not create expected output: ${normalizedPath}`);
    }
    const data = JSON.parse(fs.readFileSync(normalizedPath, 'utf-8'));
    return { itemCount: data.length };
  });
}

/**
 * Stage 3: Deduplicate Items
 */
async function stage3_Dedupe(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '3-Dedupe';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    await dedupeItemsMain();
    // Verify output file exists
    const dedupedPath = getInboxPath(dateStr, hour, 'deduped');
    if (!fs.existsSync(dedupedPath)) {
      throw new Error(`Dedupe stage did not create expected output: ${dedupedPath}`);
    }
    const data = JSON.parse(fs.readFileSync(dedupedPath, 'utf-8'));
    return { itemCount: data.length };
  });
}

/**
 * Stage 4: Cluster Stories
 */
async function stage4_Cluster(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '4-Cluster';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    await clusterStoriesMain();
    // Verify output file exists
    const clusteredPath = getInboxPath(dateStr, hour, 'clustered');
    if (!fs.existsSync(clusteredPath)) {
      throw new Error(`Cluster stage did not create expected output: ${clusteredPath}`);
    }
    const data = JSON.parse(fs.readFileSync(clusteredPath, 'utf-8'));
    return { itemCount: data.length };
  });
}

/**
 * Stage 5: Classify Stories
 */
async function stage5_Classify(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '5-Classify';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    // Load clustered stories
    const clusteredPath = getInboxPath(dateStr, hour, 'clustered');
    if (!fs.existsSync(clusteredPath)) {
      throw new Error(`Clustered stories not found: ${clusteredPath}`);
    }
    const clusteredStories = JSON.parse(fs.readFileSync(clusteredPath, 'utf-8'));

    // Classify each story
    const classifiedStories = clusteredStories.map((story: any) => {
      return classifyStory(story, {}, []); // TODO: Load editorial rules and sources
    });

    // Save classified stories
    const classifiedPath = getGeneratedPath(dateStr, hour, 'classified');
    fs.writeFileSync(classifiedPath, JSON.stringify(classifiedStories, null, 2));

    return { itemCount: classifiedStories.length };
  });
}

/**
 * Stage 6: Score Stories
 */
async function stage6_Score(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '6-Score';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    // Load classified stories
    const classifiedPath = getGeneratedPath(dateStr, hour, 'classified');
    if (!fs.existsSync(classifiedPath)) {
      throw new Error(`Classified stories not found: ${classifiedPath}`);
    }
    const classifiedStories = JSON.parse(fs.readFileSync(classifiedPath, 'utf-8'));

    // Score stories
    const scoredStories = scoreStories(classifiedStories);

    // Save scored stories
    const scoredPath = getGeneratedPath(dateStr, hour, 'scored');
    fs.writeFileSync(scoredPath, JSON.stringify(scoredStories, null, 2));

    return { itemCount: scoredStories.length };
  });
}

/**
 * Stage 7: Load Previous Edition + Editorial Memory
 */
async function stage7_LoadState(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '7-LoadState';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    // Load current edition
    const currentEdition = loadPreviousEdition.loadCurrentEdition();
    if (currentEdition) {
      console.log(`[Stage 7] Loaded current edition from ${currentEdition.editionTime}`);
    } else {
      console.log('[Stage 7] No current edition (first run)');
    }

    // Load editorial memory
    const memory = editorialMemory.getEditorialMemory();
    console.log(`[Stage 7] Loaded editorial memory (last updated: ${memory.lastUpdatedAt})`);

    // Load manual overrides
    const overrides = manualOverrides.getOverrideConfig();
    console.log(`[Stage 7] Loaded manual overrides (${overrides.lastUpdated})`);

    return {
      itemCount: 1,
      data: { currentEdition: !!currentEdition, memory: true, overrides: true },
    };
  });
}

/**
 * Stage 8: AI Editorial Decision
 */
async function stage8_AiEditor(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '8-AiEditor';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    // Run AI editor
    const result = await runAiEditor.runAiEditor();

    // Save editorial decision
    const decisionPath = getEditorialDecisionPath(dateStr, hour);
    writeAtomic.writeAtomic(decisionPath, result.decision);

    console.log(`[Stage 8] AI editor ${result.usedAi ? 'used AI' : 'used deterministic fallback'}`);

    if (result.error) {
      console.log(`[Stage 8] AI error: ${result.error}`);
    }

    return { itemCount: 1 };
  });
}

/**
 * Stage 9: Validate AI Decision
 */
async function stage9_ValidateAi(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '9-ValidateAi';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    // Load editorial decision
    const decisionPath = getEditorialDecisionPath(dateStr, hour);
    if (!fs.existsSync(decisionPath)) {
      throw new Error(`Editorial decision not found: ${decisionPath}`);
    }
    const decision = JSON.parse(fs.readFileSync(decisionPath, 'utf-8'));

    // Validate AI decision
    const validationResult = validateAiDecision.validateAiDecision(decision);

    // Generate validation report
    const report = validateAiDecision.generateValidationReport(decision, validationResult);

    // Save validation report
    const reportPath = getValidationPath(dateStr, hour, 'ai-decision');
    validateAiDecision.saveValidationReport(report);

    console.log(`[Stage 9] AI decision validation ${validationResult.passed ? 'passed' : 'failed'}`);
    console.log(`[Stage 9] Applied ${validationResult.repairs.length} repairs`);

    if (validationResult.fallbackToDeterministic) {
      console.log('[Stage 9] Falling back to deterministic placement');

      // Run deterministic placement
      const placementResult = placeStories.placeStories();

      // Save placement result
      const placementPath = getHomepageEditionPath();
      writeAtomic.writeAtomic(placementPath, placementResult.edition);
    }

    return { itemCount: 1 };
  });
}

/**
 * Stage 10: Apply Manual Overrides
 */
async function stage10_ManualOverrides(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '10-ManualOverrides';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    // Load homepage edition
    const editionPath = getHomepageEditionPath();
    if (!fs.existsSync(editionPath)) {
      throw new Error(`Homepage edition not found: ${editionPath}`);
    }
    const edition = JSON.parse(fs.readFileSync(editionPath, 'utf-8'));

    // Load scored stories
    const scoredPath = getGeneratedPath(dateStr, hour, 'scored');
    if (!fs.existsSync(scoredPath)) {
      throw new Error(`Scored stories not found: ${scoredPath}`);
    }
    const scoredStories = JSON.parse(fs.readFileSync(scoredPath, 'utf-8'));

    // Apply manual overrides
    const result = manualOverrides.applyOverrides(edition, scoredStories);

    // Save overridden edition
    writeAtomic.writeAtomic(editionPath, result.edition);

    console.log(`[Stage 10] Applied ${result.actions.length} manual override actions`);

    return { itemCount: result.actions.length };
  });
}

/**
 * Stage 11: Validate Final Edition
 */
async function stage11_ValidateFinal(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '11-ValidateFinal';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    // Load homepage edition
    const editionPath = getHomepageEditionPath();
    if (!fs.existsSync(editionPath)) {
      throw new Error(`Homepage edition not found: ${editionPath}`);
    }
    const edition = JSON.parse(fs.readFileSync(editionPath, 'utf-8'));

    // Load scored stories
    const scoredPath = getGeneratedPath(dateStr, hour, 'scored');
    if (!fs.existsSync(scoredPath)) {
      throw new Error(`Scored stories not found: ${scoredPath}`);
    }
    const scoredStories = JSON.parse(fs.readFileSync(scoredPath, 'utf-8'));

    // Validate final edition
    const report = validateFinalEdition(edition, scoredStories);

    // Save validation report
    const reportPath = getValidationPath(dateStr, hour, 'final-edition');
    const reportDir = path.dirname(reportPath);
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    console.log(`[Stage 11] Final edition validation ${report.canPublish ? 'passed' : 'failed'}`);
    console.log(`[Stage 11] Validation score: ${report.score}/100`);

    if (!report.canPublish) {
      throw new Error('Final edition validation failed - cannot publish');
    }

    return { itemCount: 1 };
  });
}

/**
 * Stage 12: Publish Current Edition
 */
async function stage12_Publish(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '12-Publish';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    if (options.dryRun) {
      console.log('[Stage 12] Dry run - skipping publish');
      return { itemCount: 1 };
    }

    // Load homepage edition
    const editionPath = getHomepageEditionPath();
    if (!fs.existsSync(editionPath)) {
      throw new Error(`Homepage edition not found: ${editionPath}`);
    }
    const edition = JSON.parse(fs.readFileSync(editionPath, 'utf-8'));

    // Write atomically to current.json
    const currentPath = getCurrentPath();
    const success = writeAtomic.writeAtomic(currentPath, edition);

    if (!success) {
      throw new Error('Failed to write current.json atomically');
    }

    console.log(`[Stage 12] Published edition to ${currentPath}`);
    console.log(`[Stage 12] Edition time: ${edition.editionTime}`);

    return { itemCount: 1 };
  });
}

/**
 * Stage 13: Archive Edition
 */
async function stage13_Archive(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '13-Archive';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    if (options.dryRun) {
      console.log('[Stage 13] Dry run - skipping archive');
      return { itemCount: 1 };
    }

    // Load homepage edition
    const editionPath = getHomepageEditionPath();
    if (!fs.existsSync(editionPath)) {
      throw new Error(`Homepage edition not found: ${editionPath}`);
    }
    const edition = JSON.parse(fs.readFileSync(editionPath, 'utf-8'));

    // Save to archive
    const archivePath = getArchivePath(dateStr, hour);
    const success = writeAtomic.writeNonAtomic(archivePath, edition);

    if (!success) {
      throw new Error('Failed to archive edition');
    }

    console.log(`[Stage 13] Archived edition to ${archivePath}`);

    return { itemCount: 1 };
  });
}

/**
 * Stage 14: Update Editorial Memory
 */
async function stage14_UpdateMemory(
  options: PipelineOptions,
  dateStr: string,
  hour: string
): Promise<StageResult> {
  const stageName = '14-UpdateMemory';
  const startTime = Date.now();

  return await logPipeline.executeStage(stageName, dateStr, hour, async () => {
    if (options.dryRun) {
      console.log('[Stage 14] Dry run - skipping memory update');
      return { itemCount: 1 };
    }

    // Load homepage edition
    const editionPath = getHomepageEditionPath();
    if (!fs.existsSync(editionPath)) {
      throw new Error(`Homepage edition not found: ${editionPath}`);
    }
    const edition = JSON.parse(fs.readFileSync(editionPath, 'utf-8'));

    // Collect all placed stories
    const allStories: any[] = [
      ...(edition.aboveLogo ? [edition.aboveLogo] : []),
      ...(edition.topStrip ? [edition.topStrip] : []),
      ...(edition.splash ? [edition.splash] : []),
      ...edition.secondarySplash,
      ...edition.columns.left.flatMap((col: any) => col.stories),
      ...edition.columns.center.flatMap((col: any) => col.stories),
      ...edition.columns.right.flatMap((col: any) => col.stories),
    ];

    // Update editorial memory
    const updatedMemory = editorialMemory.updateEditorialMemory(
      edition,
      allStories,
      { archive: true }
    );

    console.log(`[Stage 14] Updated editorial memory`);
    console.log(`[Stage 14] Stories tracked: ${
      updatedMemory.splashedStories.length +
      updatedMemory.aboveLogoStories.length +
      updatedMemory.topStripStories.length
    }`);

    return { itemCount: 1 };
  });
}

// =============================================================================
// MAIN PIPELINE
// =============================================================================

async function runPipeline(options: PipelineOptions): Promise<PipelineResult> {
  const startTime = Date.now();
  const stages: StageResult[] = [];
  let exitCode = 0;

  try {
    console.log('=== Dirigo Report Hourly Update Pipeline ===');
    console.log(`Started at: ${new Date().toISOString()}`);
    console.log(`Options: ${JSON.stringify(options)}`);
    console.log('');

    // Get date/hour
    const { dateStr, hour } = getDateHour(options);
    console.log(`Processing: ${dateStr} ${hour}:00`);
    console.log('');

    // Ensure directories exist
    ensureDirectories.ensureDirectories(dateStr, hour);

    // Run stages
    stages.push(await stage1_Fetch(options, dateStr, hour));
    if (!stages[0].success) {
      exitCode = 1;
      throw new Error('Stage 1 (Fetch) failed - critical for pipeline');
    }

    stages.push(await stage1_5_GoogleTrends(options, dateStr, hour));
    // Google Trends failures are non-critical, just log warning

    stages.push(await stage2_Normalize(options, dateStr, hour));
    if (!stages[1].success) {
      exitCode = 1;
      throw new Error('Stage 2 (Normalize) failed - critical for pipeline');
    }

    stages.push(await stage3_Dedupe(options, dateStr, hour));
    if (!stages[2].success) {
      exitCode = 1;
      throw new Error('Stage 3 (Dedupe) failed - critical for pipeline');
    }

    stages.push(await stage4_Cluster(options, dateStr, hour));
    if (!stages[3].success) {
      exitCode = 1;
      throw new Error('Stage 4 (Cluster) failed - critical for pipeline');
    }

    stages.push(await stage5_Classify(options, dateStr, hour));
    if (!stages[4].success) {
      exitCode = 1;
      throw new Error('Stage 5 (Classify) failed - critical for pipeline');
    }

    stages.push(await stage6_Score(options, dateStr, hour));
    if (!stages[5].success) {
      exitCode = 1;
      throw new Error('Stage 6 (Score) failed - critical for pipeline');
    }

    stages.push(await stage7_LoadState(options, dateStr, hour));
    stages.push(await stage8_AiEditor(options, dateStr, hour));
    stages.push(await stage9_ValidateAi(options, dateStr, hour));
    stages.push(await stage10_ManualOverrides(options, dateStr, hour));
    stages.push(await stage11_ValidateFinal(options, dateStr, hour));

    if (!stages[10].success) {
      exitCode = 2;
      throw new Error('Stage 11 (Validate Final) failed - cannot publish unsafe edition');
    }

    stages.push(await stage12_Publish(options, dateStr, hour));
    stages.push(await stage13_Archive(options, dateStr, hour));
    stages.push(await stage14_UpdateMemory(options, dateStr, hour));

    const totalTime = Date.now() - startTime;

    // Print summary
    console.log('');
    console.log('=== PIPELINE SUMMARY ===');
    console.log(`Total time: ${totalTime}ms (${(totalTime / 1000).toFixed(2)}s)`);
    console.log(`Stages completed: ${stages.filter(s => s.success).length}/${stages.length}`);

    // Print stage details
    stages.forEach((stage, index) => {
      const status = stage.success ? '✓' : '✗';
      const duration = `${stage.duration}ms`;
      console.log(`  ${status} Stage ${index + 1}: ${stage.stageName} (${duration})`);

      if (stage.errors.length > 0) {
        stage.errors.forEach(error => {
          console.log(`      ERROR: ${error}`);
        });
      }

      if (stage.warnings.length > 0) {
        stage.warnings.forEach(warning => {
          console.log(`      WARNING: ${warning}`);
        });
      }
    });

    console.log('');
    console.log('=== PIPELINE COMPLETE ===');

    return {
      success: exitCode === 0,
      exitCode,
      stages,
      totalTime,
    };

  } catch (error) {
    const totalTime = Date.now() - startTime;

    console.error('');
    console.error('=== PIPELINE FAILED ===');
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    console.error(`Exit code: ${exitCode}`);
    console.error('');

    return {
      success: false,
      exitCode,
      stages,
      totalTime,
    };
  }
}

// =============================================================================
// ENTRY POINT
// =============================================================================

async function main() {
  const options = parseArgs();
  const result = await runPipeline(options);

  process.exit(result.exitCode);
}

if (require.main === module) {
  main().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

export { runPipeline, PipelineOptions, PipelineResult };

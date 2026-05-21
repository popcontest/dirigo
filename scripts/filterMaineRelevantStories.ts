#!/usr/bin/env tsx
/**
 * filterMaineRelevantStories.ts - Filter stories by Maine relevance
 *
 * Takes normalized stories, scores them for Maine relevance,
 * and filters to only Maine-relevant stories for homepage.
 *
 * Usage:
 *   npx tsx scripts/filterMaineRelevantStories.ts
 */

import fs from 'fs';
import path from 'path';
import { scoreStories } from '../lib/editor/scoreMaineRelevance';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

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
  section?: string;
  labels: string[];
}

interface RelevanceReport {
  editionTime: string;
  inputStoryCount: number;
  acceptedStoryCount: number;
  rejectedStoryCount: number;
  acceptedBySource: Record<string, number>;
  rejectedBySource: Record<string, number>;
  topRejectedStories: Array<{
    headline: string;
    source: string;
    url: string;
    maineRelevanceScore: number;
    reason: string;
  }>;
  warnings: string[];
}

// =============================================================================
// FILE PATHS
// =============================================================================

function getLatestNormalizedPath(): { dateStr: string; hour: string; inputPath: string; outputPath: string; reportPath: string } {
  const inboxDir = path.join(process.cwd(), 'content', 'inbox');

  const dateDirs = fs.readdirSync(inboxDir)
    .filter(name => name.match(/^\d{4}-\d{2}-\d{2}$/))
    .sort()
    .reverse();

  if (dateDirs.length === 0) {
    throw new Error('No date directories found in inbox');
  }

  const latestDate = dateDirs[0];
  const dateDir = path.join(inboxDir, latestDate);

  const hourFiles = fs.readdirSync(dateDir)
    .filter(name => name.match(/^\d{2}-normalized\.json$/))
    .sort()
    .reverse();

  if (hourFiles.length === 0) {
    throw new Error(`No normalized files found in ${dateDir}`);
  }

  const latestHourFile = hourFiles[0];
  const hour = latestHourFile.split('-')[0];

  const inputPath = path.join(dateDir, latestHourFile);
  const outputPath = path.join(dateDir, `${hour}-maine-filtered.json`);

  const reportDir = path.join(process.cwd(), 'content', 'generated', 'relevance-report', latestDate);
  const reportPath = path.join(reportDir, `${hour}.json`);

  return { dateStr: latestDate, hour, inputPath, outputPath, reportPath };
}

// =============================================================================
// FILTERING LOGIC
// =============================================================================

function filterMaineRelevantStories(
  stories: Array<NormalizedStory & ReturnType<typeof import('../lib/editor/scoreMaineRelevance').scoreMaineRelevance>>
): {
  accepted: typeof stories;
  rejected: typeof stories;
  reviewed: typeof stories;
  report: RelevanceReport;
} {
  const MIN_HOMEPAGE_SCORE = 70;  // Strict mode: only Maine-relevant stories
  const MIN_REVIEW_SCORE = 50;    // Stories 50-69 go to review (not homepage)

  const accepted: typeof stories = [];
  const rejected: typeof stories = [];
  const reviewed: typeof stories = [];

  const acceptedBySource: Record<string, number> = {};
  const rejectedBySource: Record<string, number> = {};
  const topRejectedStories: RelevanceReport["topRejectedStories"] = [];
  const warnings: string[] = [];

  for (const story of stories) {
    const source = story.source;
    const score = story.maineRelevanceScore;

    // Check if story meets thresholds
    if (score >= MIN_HOMEPAGE_SCORE) {
      // Maine-relevant: qualifies for homepage
      accepted.push(story);
      acceptedBySource[source] = (acceptedBySource[source] || 0) + 1;
    } else if (score >= MIN_REVIEW_SCORE) {
      // Borderline: 50-69 goes to review (not homepage)
      reviewed.push(story);
      rejectedBySource[source] = (rejectedBySource[source] || 0) + 1;

      // Track top reviewed for analysis
      if (topRejectedStories.length < 20) {
        topRejectedStories.push({
          headline: story.sourceHeadline,
          source: story.source,
          url: story.url,
          maineRelevanceScore: score,
          reason: story.maineRelevanceReason
        });
      }
    } else {
      // Rejected: below 50, no Maine relevance
      rejected.push(story);
      rejectedBySource[source] = (rejectedBySource[source] || 0) + 1;

      // Track top rejected for analysis
      if (topRejectedStories.length < 20) {
        topRejectedStories.push({
          headline: story.sourceHeadline,
          source: story.source,
          url: story.url,
          maineRelevanceScore: score,
          reason: story.maineRelevanceReason
        });
      }
    }
  }

  // Generate warnings if acceptance rate is low
  const acceptanceRate = accepted.length / stories.length;
  if (acceptanceRate < 0.3) {
    warnings.push(`Low acceptance rate: ${(acceptanceRate * 100).toFixed(1)}% (${accepted.length}/${stories.length} stories accepted at 70+ threshold)`);
  }

  if (accepted.length < 20) {
    warnings.push(`Fewer than 20 Maine-relevant stories found (${accepted.length} accepted at 70+ threshold)`);
  }

  if (reviewed.length > 0) {
    warnings.push(`${reviewed.length} stories scored 50-69 (reviewed but not homepage)`);
  }

  const report: RelevanceReport = {
    editionTime: new Date().toISOString(),
    inputStoryCount: stories.length,
    acceptedStoryCount: accepted.length,
    rejectedStoryCount: rejected.length + reviewed.length,
    acceptedBySource,
    rejectedBySource,
    topRejectedStories,
    warnings
  };

  return { accepted, rejected, reviewed, report };
}

// =============================================================================
// MAIN
// =============================================================================

function main() {
  console.log('=== Filtering Maine-Relevant Stories ===\n');

  // Get paths
  const { dateStr, hour, inputPath, outputPath, reportPath } = getLatestNormalizedPath();
  console.log(`Input: ${inputPath}`);
  console.log(`Output: ${outputPath}`);
  console.log(`Report: ${reportPath}`);
  console.log('');

  // Load normalized stories
  console.log('Loading normalized stories...');
  const normalizedStories: NormalizedStory[] = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
  console.log(`✓ Loaded ${normalizedStories.length} normalized stories\n`);

  // Score for Maine relevance
  console.log('Scoring for Maine relevance...\n');
  const scoredStories = scoreStories(normalizedStories);

  // Filter by Maine relevance
  console.log('\nFiltering by Maine relevance...\n');
  const { accepted, rejected, reviewed, report } = filterMaineRelevantStories(scoredStories);

  // Save filtered stories (only accepted for homepage)
  fs.writeFileSync(outputPath, JSON.stringify(accepted, null, 2));
  console.log(`✓ Saved ${accepted.length} accepted stories to ${outputPath}`);

  // Save relevance report
  const reportDir = path.dirname(reportPath);
  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`✓ Saved relevance report to ${reportPath}`);

  // Print summary
  console.log('\n=== Relevance Filter Summary ===');
  console.log(`Input stories: ${report.inputStoryCount}`);
  console.log(`Accepted (70+, homepage): ${report.acceptedStoryCount}`);
  console.log(`Reviewed (50-69, not homepage): ${reviewed.length}`);
  console.log(`Rejected (<50, not Maine): ${rejected.length}`);
  console.log(`Acceptance rate: ${((report.acceptedStoryCount / report.inputStoryCount) * 100).toFixed(1)}%`);

  console.log('\n=== Top Sources (Accepted) ===');
  const sortedAcceptedSources = Object.entries(report.acceptedBySource)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10);

  for (const [source, count] of sortedAcceptedSources) {
    console.log(`  ${source}: ${count}`);
  }

  if (report.topRejectedStories.length > 0) {
    console.log('\n=== Top Borderline/Rejected Stories (Below 70) ===');
    for (const story of report.topRejectedStories.slice(0, 10)) {
      console.log(`  [${story.maineRelevanceScore}] ${story.headline.substring(0, 70)}...`);
      console.log(`    Source: ${story.source}`);
      console.log(`    Reason: ${story.reason}`);
      console.log('');
    }
  }

  if (report.warnings.length > 0) {
    console.log('\n=== Warnings ===');
    for (const warning of report.warnings) {
      console.log(`  ⚠️  ${warning}`);
    }
  }

  console.log('\n=== Complete ===');
}

main();

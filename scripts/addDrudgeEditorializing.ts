#!/usr/bin/env tsx
/**
 * Add Drudge-Style Editorial Treatments
 *
 * Analyzes stories and assigns editorial treatments based on:
 * - Recency (breaking news)
 * - Score/prominence (importance)
 * - Content keywords (exclusives, developing stories)
 * - Source authority
 */

import fs from 'fs';
import path from 'path';

interface Story {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  url: string;
  source: string;
  publishedAt: string;
  score: number;
  linkTreatment: string;
  editorialNote?: string;
  publicNote?: string;
}

interface Edition {
  topNarrativeStack: Story[];
  secondarySplash: Story[];
  columns: {
    left: { title: string; stories: Story[] };
    center: { title: string; stories: Story[] };
    right: { title: string; stories: Story[] };
  };
}

const INPUT_PATH = path.join(process.cwd(), 'content', 'generated', 'current.json');
const OUTPUT_PATH = path.join(process.cwd(), 'content', 'generated', 'current.json');

// Editorial treatment types
const TREATMENTS = {
  EXCLUSIVE: 'EXCLUSIVE',
  BREAKING: 'BREAKING',
  DEVELOPING: 'DEVELOPING',
  MUST_READ: 'MUST READ',
  UPDATE: 'UPDATE',
  REPORT: 'REPORT',
  ANALYSIS: 'ANALYSIS',
  NORMAL: 'NORMAL'
};

// Keywords that trigger editorial treatments
const EXCLUSIVE_KEYWORDS = [
  'exclusive', 'first', 'only', 'reveals', 'unveils', 'breaking news',
  'scoop', 'first look', 'inside', 'behind the scenes'
];

const BREAKING_KEYWORDS = [
  'breaking', 'just in', 'alerts', 'emergency', 'urgent',
  'deadly', 'explosion', 'fire', 'crash', 'accident', 'shooting'
];

const DEVELOPING_KEYWORDS = [
  'developing', 'ongoing', 'continues', 'updates', 'more',
  'unfolding', 'latest', 'new'
];

const MUST_READ_KEYWORDS = [
  'must read', 'important', 'critical', 'essential', 'warning',
  'alert', 'investigation', 'expose'
];

/**
 * Determine if story is breaking news based on recency
 */
function isBreakingNews(story: Story): boolean {
  if (!story.publishedAt) return false;

  const published = new Date(story.publishedAt);
  const now = new Date();
  const hoursAgo = (now.getTime() - published.getTime()) / (1000 * 60 * 60);

  // Stories from last 24 hours with breaking keywords
  return hoursAgo < 24 && BREAKING_KEYWORDS.some(keyword =>
    story.sourceHeadline.toLowerCase().includes(keyword)
  );
}

/**
 * Determine if story is exclusive based on headline
 */
function isExclusive(story: Story): boolean {
  const headline = story.sourceHeadline.toLowerCase();
  return EXCLUSIVE_KEYWORDS.some(keyword => headline.includes(keyword));
}

/**
 * Determine if story is developing/ongoing
 */
function isDeveloping(story: Story): boolean {
  const headline = story.sourceHeadline.toLowerCase();
  return DEVELOPING_KEYWORDS.some(keyword => headline.includes(keyword));
}

/**
 * Determine if story is must-read
 */
function isMustRead(story: Story): boolean {
  const headline = story.sourceHeadline.toLowerCase();
  return MUST_READ_KEYWORDS.some(keyword => headline.includes(keyword));
}

/**
 * Assign editorial treatment based on story analysis
 */
function assignTreatment(story: Story): string {
  // Priority order for treatments
  if (isBreakingNews(story)) return TREATMENTS.BREAKING;
  if (isExclusive(story)) return TREATMENTS.EXCLUSIVE;
  if (isDeveloping(story)) return TREATMENTS.DEVELOPING;
  if (isMustRead(story)) return TREATMENTS.MUST_READ;

  // Check score for importance
  if (story.score >= 90) return TREATMENTS.MUST_READ;
  if (story.score >= 80) return TREATMENTS.REPORT;

  return TREATMENTS.NORMAL;
}

/**
 * Format headline with Drudge-style treatments
 */
function formatHeadline(story: Story, treatment: string): string {
  let headline = story.displayHeadline || story.sourceHeadline;

  // Add treatment prefix for display
  switch (treatment) {
    case TREATMENTS.EXCLUSIVE:
      return `EXCLUSIVE: ${headline}`;
    case TREATMENTS.BREAKING:
      return headline.toUpperCase(); // ALL CAPS for breaking
    case TREATMENTS.DEVELOPING:
      return `${headline}... Developing`;
    case TREATMENTS.MUST_READ:
      return `${headline} -- Must Read`;
    default:
      return headline;
  }
}

/**
 * Add editorial notes
 */
function addEditorialNote(story: Story, treatment: string): string | undefined {
  switch (treatment) {
    case TREATMENTS.DEVELOPING:
      return 'Check back for updates';
    case TREATMENTS.BREAKING:
      return 'Just in';
    default:
      return undefined;
  }
}

/**
 * Process a single story
 */
function processStory(story: Story): Story {
  const treatment = assignTreatment(story);
  const formattedHeadline = formatHeadline(story, treatment);
  const editorialNote = addEditorialNote(story, treatment);

  return {
    ...story,
    displayHeadline: formattedHeadline,
    linkTreatment: treatment,
    editorialNote,
    publicNote: editorialNote
  };
}

/**
 * Process all stories in edition
 */
function processEdition(edition: Edition): Edition {
  return {
    ...edition,
    topNarrativeStack: edition.topNarrativeStack.map(processStory),
    secondarySplash: edition.secondarySplash.map(processStory),
    columns: {
      left: {
        ...edition.columns.left,
        stories: edition.columns.left.stories.map(processStory)
      },
      center: {
        ...edition.columns.center,
        stories: edition.columns.center.stories.map(processStory)
      },
      right: {
        ...edition.columns.right,
        stories: edition.columns.right.stories.map(processStory)
      }
    }
  };
}

/**
 * Main execution
 */
async function main() {
  console.log('=== Adding Drudge-Style Editorial Treatments ===\n');

  // Read current edition
  if (!fs.existsSync(INPUT_PATH)) {
    console.error('Edition file not found:', INPUT_PATH);
    process.exit(1);
  }

  const editionContent = fs.readFileSync(INPUT_PATH, 'utf-8');
  const edition: Edition = JSON.parse(editionContent);

  // Process stories
  const processed = processEdition(edition);

  // Count treatments
  const allStories = [
    ...processed.topNarrativeStack,
    ...processed.secondarySplash,
    ...processed.columns.left.stories,
    ...processed.columns.center.stories,
    ...processed.columns.right.stories
  ];

  const treatmentCounts = allStories.reduce((acc, story) => {
    acc[story.linkTreatment] = (acc[story.linkTreatment] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  console.log('Treatment Summary:');
  Object.entries(treatmentCounts).forEach(([treatment, count]) => {
    console.log(`  ${treatment}: ${count}`);
  });

  // Write back
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(processed, null, 2));

  console.log('\n✓ Editorial treatments added');
}

main().catch(error => {
  console.error('Error:', error);
  process.exit(1);
});

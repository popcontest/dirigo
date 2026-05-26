#!/usr/bin/env tsx
/**
 * simplePublish.ts - Quick homepage generator
 *
 * Simple script to generate homepage from scored stories without full AI pipeline.
 */

import fs from 'fs';
import path from 'path';
import type { ScoredStory } from '../lib/editor/types';

interface ScoredStory {
  id: string;
  sourceHeadline: string;
  displayHeadline?: string;
  url: string;
  source: string;
  publishedAt?: string;
  fetchedAt: string;
  section?: string;
  labels: string[];
  headlineMode?: string;
  headlineIntensity?: number;
  score: number;
  storyClass: string;
  summary?: string;
  imageUrl?: string;
}

function loadScoredStories(): ScoredStory[] {
  // Try to find the latest hour-specific scored file first
  const generatedDir = path.join(process.cwd(), 'content', 'generated');
  const files = fs.readdirSync(generatedDir)
    .filter(f => f.match(/^\d{2}-scored\.json$/))
    .sort()
    .reverse();

  if (files.length > 0) {
    const latestFile = files[0];
    const scoredPath = path.join(generatedDir, latestFile);
    console.log(`Using latest scored file: ${latestFile}`);
    const data = fs.readFileSync(scoredPath, 'utf-8');
    return JSON.parse(data) as ScoredStory[];
  }

  // Fallback to HH-scored.json
  const scoredPath = path.join(process.cwd(), 'content', 'generated', 'HH-scored.json');
  if (fs.existsSync(scoredPath)) {
    console.log('Using HH-scored.json');
    const data = fs.readFileSync(scoredPath, 'utf-8');
    return JSON.parse(data) as ScoredStory[];
  }

  throw new Error(`No scored stories files found`);
}

function generateHeadline(story: ScoredStory): string {
  // Use existing displayHeadline if available
  if (story.displayHeadline) {
    return story.displayHeadline;
  }

  let headline = story.sourceHeadline;

  // Drudge-style headline transformations - punchy, urgent, dramatic
  headline = headline
    // Death/Obituary handling
    .replace(/death notice:/gi, 'DEATHS:')
    .replace(/obituary:?/gi, 'DEATHS:')
    .replace(/dies at/gi, 'DEAD AT')
    .replace(/has died/gi, 'DEAD')
    .replace(/died (from|after)/gi, 'DEAD:')
    .replace(/killed in/gi, 'DEAD:')
    .replace(/found dead/gi, 'BODY FOUND')
    // Crime/Legal
    .replace(/wanted for/gi, 'MANHUNT:')
    .replace(/wanted in/gi, 'MANHUNT:')
    .replace(/accused of/gi, 'ACCUSED:')
    .replace(/arrested for/gi, 'ARRESTED:')
    .replace(/arrested in/gi, 'ARRESTED:')
    .replace(/charged with/gi, 'CHARGED:')
    .replace(/indicted for/gi, 'INDICTED:')
    // Fires/Disasters
    .replace(/fire destroys/gi, 'INFERNO:')
    .replace(/blaze destroys/gi, 'INFERNO:')
    .replace(/massive fire/gi, 'INFERNO')
    .replace(/explosion/gi, 'BLAST')
    .replace(/collapsed/gi, 'COLLAPSES')
    // Violence
    .replace(/stabbing/gi, 'STABBING:')
    .replace(/shooting at/gi, 'SHOTS FIRED AT')
    .replace(/shooting/gi, 'SHOTS FIRED')
    // Politics/Power
    .replace(/investigating/gi, 'PROBE:')
    .replace(/investigation/gi, 'PROBE')
    .replace(/emergency/gi, 'EMERGENCY')
    .replace(/crisis/gi, 'CRISIS')
    .replace(/scandal/gi, 'SCANDAL')
    .replace(/controversy/gi, 'FIGHT')
    .replace(/approved/gi, 'OK\'D')
    .replace(/rejected/gi, 'KILLED')
    .replace(/shut down/gi, 'SHUTDOWN')
    .replace(/shutdown/gi, 'SHUTDOWN')
    .replace(/fired from/gi, 'OUT:')
    .replace(/fired/gi, 'OUT')
    .replace(/resigned/gi, 'QUITS')
    .replace(/resignation/gi, 'QUITS')
    .replace(/suspended/gi, 'BENCHING')
    // Business/Money
    .replace(/tax increase/gi, 'TAX HIKE')
    .replace(/budget cut/gi, 'BUDGET CUTS')
    .replace(/cuts to/gi, 'CUTS')
    .replace(/plan to/gi, 'PLANS')
    .replace(/proposal/gi, 'PLAN')
    // Politics
    .replace(/election/gi, 'VOTE')
    .replace(/campaign/gi, 'CAMPAIGN')
    .replace(/voted to/gi, 'VOTES')
    .replace(/warns/gi, 'WARNS')
    .replace(/threatens/gi, 'THREATENS')
    .replace(/failed/gi, 'FAILS')
    // Remove filler words
    .replace(/^(Here's|Here is|What|Why|How|The|A|An)\s+/gi, '')
    .replace(/says? (that )?/gi, ': ')
    .replace(/according to/gi, '')
    // Quotes - keep them dramatic
    .replace(/'/gi, '\'')
    // All caps
    .toUpperCase()
    // Clean up
    .replace(/\s+/g, ' ')
    .trim();

  return headline;
}

function buildHomepage(stories: ScoredStory[]): any {
  const now = new Date();
  const nextHour = new Date(now.getTime() + 60 * 60 * 1000);

  const editionTime = now.toISOString();
  const dateLabel = now.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const updateLabel = now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/New_York'
  }) + ' EDT';
  const nextUpdateLabel = 'Next update at ' + nextHour.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/New_York'
  }) + ' EDT';

  // Sort by score
  const sorted = stories.sort((a, b) => b.score - a.score);

  // Get splash (top story)
  const splash = sorted[0];

  // Get secondary splash (next 3 stories)
  const secondarySplash = sorted.slice(1, 4);

  // Get column leads
  const maineStories = sorted.filter(s =>
    s.labels.includes('MAINE') ||
    s.section?.includes('AUGUSTA') ||
    s.section?.includes('MAINE')
  );
  const leftLead = maineStories[0];
  const centerLead = sorted.find(s => s.storyClass === 'URGENT_PUBLIC_SAFETY' || s.storyClass === 'WEATHER_POWER_ALARM');
  const rightLead = sorted.find(s => s.labels.includes('CULTURE') || s.labels.includes('WEIRD'));

  // Build sections
  const augustaSection = maineStories.slice(0, 5).map(s => ({
    storyId: s.id,
    sourceHeadline: s.sourceHeadline,
    displayHeadline: generateHeadline(s),
    url: s.url,
    source: s.source,
    publishedAt: s.publishedAt,
    fetchedAt: s.fetchedAt,
    section: s.section || 'AUGUSTA',
    labels: s.labels,
    headlineMode: s.headlineMode || 'COMPRESSED',
    headlineIntensity: s.headlineIntensity || 2,
    score: s.score,
    storyClass: s.storyClass
  }));

  const schoolsSection = sorted.filter(s => s.labels.includes('SCHOOLS')).slice(0, 5).map(s => ({
    storyId: s.id,
    sourceHeadline: s.sourceHeadline,
    displayHeadline: generateHeadline(s),
    url: s.url,
    source: s.source,
    publishedAt: s.publishedAt,
    fetchedAt: s.fetchedAt,
    section: s.section || 'SCHOOLS',
    labels: s.labels,
    headlineMode: s.headlineMode || 'COMPRESSED',
    headlineIntensity: s.headlineIntensity || 2,
    score: s.score,
    storyClass: s.storyClass
  }));

  const weatherSection = sorted.filter(s => s.labels.includes('WEATHER')).slice(0, 5).map(s => ({
    storyId: s.id,
    sourceHeadline: s.sourceHeadline,
    displayHeadline: generateHeadline(s),
    url: s.url,
    source: s.source,
    publishedAt: s.publishedAt,
    fetchedAt: s.fetchedAt,
    section: s.section || 'WEATHER',
    labels: s.labels,
    headlineMode: s.headlineMode || 'COMPRESSED',
    headlineIntensity: s.headlineIntensity || 2,
    score: s.score,
    storyClass: s.storyClass
  }));

  const weirdSection = sorted.filter(s => s.labels.includes('WEIRD')).slice(0, 5).map(s => ({
    storyId: s.id,
    sourceHeadline: s.sourceHeadline,
    displayHeadline: generateHeadline(s),
    url: s.url,
    source: s.source,
    publishedAt: s.publishedAt,
    fetchedAt: s.fetchedAt,
    section: s.section || 'WEIRD',
    labels: s.labels,
    headlineMode: s.headlineMode || 'COMPRESSED',
    headlineIntensity: s.headlineIntensity || 2,
    score: s.score,
    storyClass: s.storyClass
  }));

  const sportsSection = sorted.filter(s => s.labels.includes('SPORTS')).slice(0, 5).map(s => ({
    storyId: s.id,
    sourceHeadline: s.sourceHeadline,
    displayHeadline: generateHeadline(s),
    url: s.url,
    source: s.source,
    publishedAt: s.publishedAt,
    fetchedAt: s.fetchedAt,
    section: s.section || 'SPORTS',
    labels: s.labels,
    headlineMode: s.headlineMode || 'COMPRESSED',
    headlineIntensity: s.headlineIntensity || 2,
    score: s.score,
    storyClass: s.storyClass
  }));

  return {
    editionTime,
    dateLabel,
    updateLabel,
    nextUpdateLabel,
    mastheadNote: null,
    aboveLogo: null, // Check for above-logo qualified story
    topStrip: null,
    splash: splash ? {
      storyId: splash.id,
      sourceHeadline: splash.sourceHeadline,
      displayHeadline: generateHeadline(splash),
      url: splash.url,
      source: splash.source,
      publishedAt: splash.publishedAt,
      fetchedAt: splash.fetchedAt,
      section: splash.section || 'FRONT PAGE',
      labels: splash.labels,
      headlineMode: splash.headlineMode || 'COMPRESSED',
      headlineIntensity: splash.headlineIntensity || 2,
      publicNote: null,
      imageUrl: splash.imageUrl,
      score: splash.score,
      storyClass: splash.storyClass
    } : null,
    secondarySplash: secondarySplash.map(s => ({
      storyId: s.id,
      sourceHeadline: s.sourceHeadline,
      displayHeadline: generateHeadline(s),
      url: s.url,
      source: s.source,
      publishedAt: s.publishedAt,
      fetchedAt: s.fetchedAt,
      section: s.section || 'FRONT PAGE',
      labels: s.labels,
      headlineMode: s.headlineMode || 'COMPRESSED',
      headlineIntensity: s.headlineIntensity || 2,
      publicNote: null,
      imageUrl: s.imageUrl,
      score: s.score,
      storyClass: s.storyClass
    })),
    columns: {
      left: [
        {
          title: '🏛️ AUGUSTA',
          stories: augustaSection
        },
        {
          title: '📰 SCHOOLS / TOWN HALLS',
          stories: schoolsSection
        }
      ],
      center: [
        {
          title: '📰 WEATHER / POWER',
          stories: weatherSection
        }
      ],
      right: [
        {
          title: '⚽ MAINE SPORTS',
          stories: sportsSection
        },
        {
          title: '📰 WEIRD MAINE',
          stories: weirdSection
        }
      ]
    }
  };
}

async function main() {
  console.log('=== Simple Homepage Publisher ===\n');

  try {
    // Load scored stories
    console.log('Loading scored stories...');
    const allStories = loadScoredStories();
    console.log(`✓ Loaded ${allStories.length} scored stories\n`);

    // Filter out mock stories and prioritize Maine content
    const maineSources = new Set([
      'Bangor Daily News',
      'Portland Press Herald',
      'Maine Public',
      'Sun Journal',
      'Times Record',
      'Journal Tribune',
      'The Forecaster',
      'The Weekly Packet',
      'Portland Press Herald Sports',
      'Bowdoin Orient',
      'The Bates Student',
      'University of Maine News',
      'Mainebiz',
      'Central Maine',
      'NH Public Radio',
      'MassLive',
      'Boston.com',
      'CBC Nova Scotia',
      'Natural Resources Council of Maine',
      'Appalachian Mountain Club',
      'Working Waterfront',
      'National Fisherman',
      'WorkBoat Magazine',
      'Maine Boats, Homes & Harbors',
      'Down East Magazine',
      'Portland Press Herald Things to Do',
      'Maine Hiking',
      'Portland Stage',
      'Colby College Museum of Art'
    ]);

    // Get Maine stories first
    const maineStories = allStories.filter(s =>
      !s.sourceHeadline.includes('[Mock]') && maineSources.has(s.source)
    );

    // Get non-Maine stories with Maine labels (very strict filtering)
    const nationalWithMaineRelevance = allStories.filter(s => {
      if (s.sourceHeadline.includes('[Mock]') || maineSources.has(s.source)) {
        return false;
      }

      // Must have MAINE label AND mention Maine in headline or summary
      const hasMaineLabel = s.labels.includes('MAINE');
      const mentionsMaineInHeadline = s.sourceHeadline.toLowerCase().includes('maine');
      const mentionsMaineInSummary = s.summary?.toLowerCase().includes('maine');

      return hasMaineLabel && (mentionsMaineInHeadline || mentionsMaineInSummary);
    });

    const stories = [...maineStories, ...nationalWithMaineRelevance];
    console.log(`✓ Filtered to ${stories.length} stories (${maineStories.length} Maine sources, ${nationalWithMaineRelevance.length} nationally-relevant)\n`);

    // Build homepage
    console.log('Building homepage...');
    const homepage = buildHomepage(stories);
    console.log('✓ Homepage built\n');

    // Save homepage
    const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');
    fs.writeFileSync(currentPath, JSON.stringify(homepage, null, 2));
    console.log(`✓ Saved homepage to ${currentPath}\n`);

    console.log('=== Publish Complete ===');
    console.log(`Edition: ${homepage.editionTime}`);
    console.log(`Splash: ${homepage.splash?.displayHeadline || 'None'}`);
    console.log(`Secondary Splash: ${homepage.secondarySplash.length} stories`);
    console.log(`Total Columns: ${Object.keys(homepage.columns).length}`);

  } catch (error) {
    console.error('\n✗ Fatal error:', error);
    process.exit(1);
  }
}

main();

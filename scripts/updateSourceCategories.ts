#!/usr/bin/env tsx
/**
 * updateSourceCategories.ts - Update sources with Maine relevance categories
 *
 * Adds sourceScope and requiresMaineEntityMatch to all sources.
 * Disables generic national feeds.
 */

import fs from 'fs';
import path from 'path';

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
  sourceScope?: "maine_local" | "maine_official" | "maine_weather" | "new_england" | "national" | "other";
  requiresMaineEntityMatch?: boolean;
  defaultColumn?: "left" | "center" | "right";
}

interface SourcesJson {
  sources: SourceConfig[];
}

// Maine local sources (high trust, always Maine)
const MAINE_LOCAL_SOURCES = new Set([
  'bangor-daily-news',
  'portland-press-herald',
  'sun-journal',
  'times-record',
  'journal-tribune',
  'forecaster',
  'weekly-packet',
  'portland-press-herald-sports',
  'bowdoin-orient',
  'bates-student',
  'university-of-maine-news',
  'mainebiz',
  'central-maine',
  'working-waterfront',
  'maine-boats-homes-harbors',
  'downeast-magazine',
  'maine-hiking',
  'portland-stage',
  'colby-college-museum',
  'portland-press-herald-thingstodo',
  'amc-outdoors',
  'natural-resources-council'
]);

// Maine official sources
const MAINE_OFFICIAL_SOURCES = new Set([
  // Add Maine government sources as they're configured
]);

// Maine weather sources
const MAINE_WEATHER_SOURCES = new Set([
  'nws-gray',
  'nws-caribou'
]);

// New England/regional sources
const NEW_ENGLAND_SOURCES = new Set([
  'nh-public-radio',
  'vt-digger',
  'boston-com'
]);

// National sources (require Maine entity match)
const NATIONAL_SOURCES = new Set([
  'washington-post',
  'cnn',
  'nbc-news',
  'cbs-news',
  'abc-news',
  'bbc-news',
  'politico',
  'the-hill',
  'wall-street-journal',
  'usa-today',
  'bloomberg',
  'axios',
  'cbc-nova-scotia'
]);

// Other/maritime industry sources
const OTHER_SOURCES = new Set([
  'national-fisherman',
  'workboat-magazine',
  'iso-new-england'
]);

function categorizeSource(source: SourceConfig): {
  sourceScope: SourceConfig["sourceScope"];
  requiresMaineEntityMatch: boolean;
  defaultColumn?: SourceConfig["defaultColumn"];
  shouldDisable: boolean;
} {
  const id = source.id;

  // Check if should be disabled (generic national feeds)
  if (NATIONAL_SOURCES.has(id)) {
    return {
      sourceScope: "national",
      requiresMaineEntityMatch: true,
      shouldDisable: true
    };
  }

  // Maine local
  if (MAINE_LOCAL_SOURCES.has(id)) {
    return {
      sourceScope: "maine_local",
      requiresMaineEntityMatch: false,
      defaultColumn: undefined,
      shouldDisable: false
    };
  }

  // Maine official
  if (MAINE_OFFICIAL_SOURCES.has(id)) {
    return {
      sourceScope: "maine_official",
      requiresMaineEntityMatch: false,
      shouldDisable: false
    };
  }

  // Maine weather
  if (MAINE_WEATHER_SOURCES.has(id)) {
    return {
      sourceScope: "maine_weather",
      requiresMaineEntityMatch: false,
      shouldDisable: false
    };
  }

  // New England/regional
  if (NEW_ENGLAND_SOURCES.has(id)) {
    return {
      sourceScope: "new_england",
      requiresMaineEntityMatch: true,
      shouldDisable: false
    };
  }

  // Other
  if (OTHER_SOURCES.has(id)) {
    return {
      sourceScope: "other",
      requiresMaineEntityMatch: true,
      shouldDisable: false
    };
  }

  // Default: treat as other with Maine entity requirement
  return {
    sourceScope: "other",
    requiresMaineEntityMatch: true,
    shouldDisable: false
  };
}

function main() {
  console.log('=== Updating Source Categories ===\n');

  const configPath = path.join(process.cwd(), 'content', 'config', 'sources.json');

  // Load current sources
  const content = fs.readFileSync(configPath, 'utf-8');
  const data: SourcesJson = JSON.parse(content);

  let updatedCount = 0;
  let disabledCount = 0;
  let enabledCount = 0;

  for (const source of data.sources) {
    const categorization = categorizeSource(source);

    // Update fields
    source.sourceScope = categorization.sourceScope;
    source.requiresMaineEntityMatch = categorization.requiresMaineEntityMatch;

    if (categorization.defaultColumn) {
      source.defaultColumn = categorization.defaultColumn;
    }

    // Handle disabling
    if (categorization.shouldDisable && source.enabled) {
      source.enabled = false;
      disabledCount++;
      console.log(`✗ DISABLED: ${source.name} (${source.id}) - ${categorization.sourceScope}`);
    } else if (!categorization.shouldDisable && source.enabled) {
      enabledCount++;
      console.log(`✓ ${source.name} (${source.id}) - ${categorization.sourceScope}${categorization.requiresMaineEntityMatch ? ' - requires Maine entity' : ''}`);
    }

    updatedCount++;
  }

  // Save updated config
  fs.writeFileSync(configPath, JSON.stringify(data, null, 2));

  console.log(`\n=== Update Complete ===`);
  console.log(`Total sources: ${updatedCount}`);
  console.log(`Enabled: ${enabledCount}`);
  console.log(`Disabled: ${disabledCount}`);
  console.log(`\n✓ Saved to ${configPath}`);
}

main();

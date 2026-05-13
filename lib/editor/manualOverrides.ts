/**
 * manualOverrides.ts - Manual editorial overrides system
 *
 * Provides human editorial control over automated decisions:
 * - Force stories into prime positions (splash, above-logo, top-strip)
 * - Block URLs and sources from appearing
 * - Override headlines with custom text
 * - Adjust source trust weights
 * - Track all manual actions for transparency
 */

import * as fs from 'fs';
import * as path from 'path';
import type {
  HomepageEdition,
  PlacedStory,
  ScoredStory,
  PageZone,
  ManualEditorialAction,
} from './types';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

interface PinnedStory {
  url: string;
  expiresAt: string; // ISO 8601 timestamp
  displayHeadline?: string;
  displayExcerpt?: string;
  displayImage?: string;
  reason: string;
  pinnedBy: string;
  pinnedAt: string;
}

interface PinnedColumnStory extends PinnedStory {
  column: 'left' | 'center' | 'right';
  position: number;
}

export interface ManualOverrideConfig {
  pinnedSplash: PinnedStory | null;
  pinnedAboveLogo: PinnedStory | null;
  pinnedTopStrip: PinnedStory | null;
  pinnedColumnStories: PinnedColumnStory[];
  blockedUrls: string[];
  blockedSources: string[];
  headlineOverrides: Record<string, string>; // url -> custom headline
  sourceWeights: Record<string, number>; // source-id -> multiplier (0.5-2.0)
  notes: string[];
  lastUpdated: string;
}

interface OverrideResult {
  applied: boolean;
  overrideType: string;
  reason: string;
  timestamp: string;
}

interface OverrideApplicationResult {
  originalStory?: PlacedStory;
  overriddenStory?: PlacedStory;
  blocked: boolean;
  headlineChanged: boolean;
  weightAdjusted: boolean;
  actions: ManualEditorialAction[];
}

// =============================================================================
// CONSTANTS
// =============================================================================

const CONFIG_FILE_PATH = path.join(process.cwd(), 'content', 'manual', 'overrides.json');
const PINNED_STORIES_FILE_PATH = path.join(process.cwd(), 'content', 'manual', 'pinnedStories.json');
const BLOCKED_URLS_FILE_PATH = path.join(process.cwd(), 'content', 'manual', 'blockedUrls.json');
const BLOCKED_SOURCES_FILE_PATH = path.join(process.cwd(), 'content', 'manual', 'blockedSources.json');
const HEADLINE_OVERRIDES_FILE_PATH = path.join(process.cwd(), 'content', 'manual', 'headlineOverrides.json');
const SOURCE_WEIGHTS_FILE_PATH = path.join(process.cwd(), 'content', 'manual', 'sourceWeights.json');

const MIN_SOURCE_WEIGHT = 0.5;
const MAX_SOURCE_WEIGHT = 2.0;

// =============================================================================
// CONFIG LOADING
// =============================================================================

function loadOverrideConfig(): ManualOverrideConfig {
  const defaultConfig: ManualOverrideConfig = {
    pinnedSplash: null,
    pinnedAboveLogo: null,
    pinnedTopStrip: null,
    pinnedColumnStories: [],
    blockedUrls: [],
    blockedSources: [],
    headlineOverrides: {},
    sourceWeights: {},
    notes: [],
    lastUpdated: new Date().toISOString(),
  };

  // Try loading from main config file
  if (fs.existsSync(CONFIG_FILE_PATH)) {
    try {
      const data = fs.readFileSync(CONFIG_FILE_PATH, 'utf-8');
      const config = JSON.parse(data) as ManualOverrideConfig;
      return { ...defaultConfig, ...config };
    } catch (error) {
      console.error('Error loading override config:', error);
    }
  }

  // Load from individual files if main config doesn't exist
  const config = { ...defaultConfig };

  if (fs.existsSync(PINNED_STORIES_FILE_PATH)) {
    try {
      const pinned = JSON.parse(fs.readFileSync(PINNED_STORIES_FILE_PATH, 'utf-8'));
      config.pinnedSplash = pinned.pinnedSplash || null;
      config.pinnedAboveLogo = pinned.pinnedAboveLogo || null;
      config.pinnedTopStrip = pinned.pinnedTopStrip || null;
      config.pinnedColumnStories = pinned.pinnedColumnStories || [];
    } catch (error) {
      console.error('Error loading pinned stories:', error);
    }
  }

  if (fs.existsSync(BLOCKED_URLS_FILE_PATH)) {
    try {
      const blocked = JSON.parse(fs.readFileSync(BLOCKED_URLS_FILE_PATH, 'utf-8'));
      config.blockedUrls = blocked.urls || [];
    } catch (error) {
      console.error('Error loading blocked URLs:', error);
    }
  }

  if (fs.existsSync(BLOCKED_SOURCES_FILE_PATH)) {
    try {
      const blocked = JSON.parse(fs.readFileSync(BLOCKED_SOURCES_FILE_PATH, 'utf-8'));
      config.blockedSources = blocked.sources || [];
    } catch (error) {
      console.error('Error loading blocked sources:', error);
    }
  }

  if (fs.existsSync(HEADLINE_OVERRIDES_FILE_PATH)) {
    try {
      const headlines = JSON.parse(fs.readFileSync(HEADLINE_OVERRIDES_FILE_PATH, 'utf-8'));
      config.headlineOverrides = headlines.overrides || {};
    } catch (error) {
      console.error('Error loading headline overrides:', error);
    }
  }

  if (fs.existsSync(SOURCE_WEIGHTS_FILE_PATH)) {
    try {
      const weights = JSON.parse(fs.readFileSync(SOURCE_WEIGHTS_FILE_PATH, 'utf-8'));
      config.sourceWeights = weights.weights || {};
    } catch (error) {
      console.error('Error loading source weights:', error);
    }
  }

  return config;
}

function saveOverrideConfig(config: ManualOverrideConfig): void {
  try {
    const dir = path.dirname(CONFIG_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    config.lastUpdated = new Date().toISOString();
    fs.writeFileSync(CONFIG_FILE_PATH, JSON.stringify(config, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error saving override config:', error);
    throw error;
  }
}

// =============================================================================
// EXPIRATION HANDLING
// =============================================================================

function isExpired(pinnedStory: PinnedStory): boolean {
  const now = new Date();
  const expiresAt = new Date(pinnedStory.expiresAt);
  return now >= expiresAt;
}

function removeExpiredPins(config: ManualOverrideConfig): ManualOverrideConfig {
  const cleaned = { ...config };
  let removed = false;

  if (cleaned.pinnedSplash && isExpired(cleaned.pinnedSplash)) {
    console.log(`[ManualOverrides] Expired splash pin removed: ${cleaned.pinnedSplash.url}`);
    cleaned.pinnedSplash = null;
    removed = true;
  }

  if (cleaned.pinnedAboveLogo && isExpired(cleaned.pinnedAboveLogo)) {
    console.log(`[ManualOverrides] Expired above-logo pin removed: ${cleaned.pinnedAboveLogo.url}`);
    cleaned.pinnedAboveLogo = null;
    removed = true;
  }

  if (cleaned.pinnedTopStrip && isExpired(cleaned.pinnedTopStrip)) {
    console.log(`[ManualOverrides] Expired top-strip pin removed: ${cleaned.pinnedTopStrip.url}`);
    cleaned.pinnedTopStrip = null;
    removed = true;
  }

  cleaned.pinnedColumnStories = cleaned.pinnedColumnStories.filter((pin) => {
    if (isExpired(pin)) {
      console.log(`[ManualOverrides] Expired column pin removed: ${pin.url}`);
      removed = true;
      return false;
    }
    return true;
  });

  if (removed) {
    saveOverrideConfig(cleaned);
  }

  return cleaned;
}

// =============================================================================
// OVERRIDE CHECK FUNCTIONS
// =============================================================================

/**
 * Check if a story URL is blocked
 */
export function checkBlockedUrl(url: string): boolean {
  const config = loadOverrideConfig();
  return config.blockedUrls.some((blockedUrl) => {
    // Exact match
    if (blockedUrl === url) return true;
    // Prefix match (for blocking domains)
    if (blockedUrl.endsWith('*') && url.startsWith(blockedUrl.slice(0, -1))) return true;
    return false;
  });
}

/**
 * Check if a source is blocked
 */
export function checkBlockedSource(sourceId: string): boolean {
  const config = loadOverrideConfig();
  return config.blockedSources.includes(sourceId);
}

/**
 * Check if a story is pinned to splash position
 */
export function checkPinnedSplash(url: string): PinnedStory | null {
  const config = loadOverrideConfig();
  const cleaned = removeExpiredPins(config);

  if (cleaned.pinnedSplash && cleaned.pinnedSplash.url === url) {
    return cleaned.pinnedSplash;
  }
  return null;
}

/**
 * Check if a story is pinned to above-logo position
 */
export function checkPinnedAboveLogo(url: string): PinnedStory | null {
  const config = loadOverrideConfig();
  const cleaned = removeExpiredPins(config);

  if (cleaned.pinnedAboveLogo && cleaned.pinnedAboveLogo.url === url) {
    return cleaned.pinnedAboveLogo;
  }
  return null;
}

/**
 * Check if a story is pinned to top-strip position
 */
export function checkPinnedTopStrip(url: string): PinnedStory | null {
  const config = loadOverrideConfig();
  const cleaned = removeExpiredPins(config);

  if (cleaned.pinnedTopStrip && cleaned.pinnedTopStrip.url === url) {
    return cleaned.pinnedTopStrip;
  }
  return null;
}

/**
 * Check if a story is pinned to a specific column position
 */
export function checkPinnedColumn(
  url: string,
  column: 'left' | 'center' | 'right',
  position: number
): PinnedStory | null {
  const config = loadOverrideConfig();
  const cleaned = removeExpiredPins(config);

  const pin = cleaned.pinnedColumnStories.find(
    (p) => p.url === url && p.column === column && p.position === position
  );

  return pin || null;
}

/**
 * Get headline override for a story URL
 */
export function getHeadlineOverride(url: string): string | null {
  const config = loadOverrideConfig();
  return config.headlineOverrides[url] || null;
}

/**
 * Get source weight multiplier
 */
export function getSourceWeight(sourceId: string): number {
  const config = loadOverrideConfig();
  const weight = config.sourceWeights[sourceId];

  if (weight === undefined) {
    return 1.0; // Default weight
  }

  // Clamp to valid range
  return Math.max(MIN_SOURCE_WEIGHT, Math.min(MAX_SOURCE_WEIGHT, weight));
}

// =============================================================================
// OVERRIDE APPLICATION FUNCTIONS
// =============================================================================

/**
 * Apply custom headline if specified
 */
export function applyHeadlineOverride(
  story: PlacedStory | ScoredStory
): PlacedStory | ScoredStory {
  // Get URL from story (storyId for PlacedStory, sourceUrl for ScoredStory)
  const url = 'sourceUrl' in story ? story.sourceUrl : story.storyId;
  const override = getHeadlineOverride(url);

  if (!override) {
    return story;
  }

  console.log(`[ManualOverrides] Applying headline override for ${url}: "${override}"`);

  // If it's a PlacedStory, update the headlineOverride field
  if ('headlineOverride' in story) {
    return {
      ...story,
      headlineOverride: override,
    };
  }

  // If it's a ScoredStory, we can't directly modify the headline
  // Return as-is - the override will be applied during placement
  return story;
}

/**
 * Apply adjusted source weight to story scores
 */
export function applySourceWeight(story: ScoredStory): ScoredStory {
  const weight = getSourceWeight(story.source);

  if (weight === 1.0) {
    return story; // No adjustment needed
  }

  console.log(`[ManualOverrides] Applying source weight ${weight} to ${story.source}`);

  // Create a new scores object with weighted values
  const weightedScores = { ...story.scores };

  // Apply weight to all scores
  Object.keys(weightedScores).forEach((key) => {
    const scoreKey = key as keyof typeof weightedScores;
    weightedScores[scoreKey] = Math.min(1.0, weightedScores[scoreKey] * weight);
  });

  return {
    ...story,
    scores: weightedScores,
  };
}

/**
 * Filter out blocked stories and sources from a story array
 */
export function filterBlockedStories(stories: ScoredStory[]): ScoredStory[] {
  const filtered = stories.filter((story) => {
    const url = story.sourceUrl;

    if (checkBlockedUrl(url)) {
      console.log(`[ManualOverrides] Blocked URL filtered: ${url}`);
      return false;
    }

    if (checkBlockedSource(story.source)) {
      console.log(`[ManualOverrides] Blocked source filtered: ${story.source}`);
      return false;
    }

    return true;
  });

  const blockedCount = stories.length - filtered.length;
  if (blockedCount > 0) {
    console.log(`[ManualOverrides] Filtered out ${blockedCount} blocked stories`);
  }

  return filtered;
}

/**
 * Create a placed story from a pinned story configuration
 */
function createPlacedStoryFromPin(
  pin: PinnedStory,
  zone: PageZone,
  position: number
): PlacedStory {
  return {
    storyId: pin.url, // Use URL as story ID for pinned stories
    zone,
    position,
    headlineOverride: pin.displayHeadline,
    excerptOverride: pin.displayExcerpt,
    imageOverride: pin.displayImage,
    placedAt: new Date(pin.pinnedAt),
    updatedAt: new Date(pin.pinnedAt),
  };
}

/**
 * Apply all manual overrides to a homepage edition
 */
export function applyOverrides(
  edition: HomepageEdition,
  allStories: ScoredStory[]
): {
  edition: HomepageEdition;
  actions: ManualEditorialAction[];
} {
  const config = loadOverrideConfig();
  const cleaned = removeExpiredPins(config);

  const actions: ManualEditorialAction[] = [];
  const updatedSections = [...edition.sections];
  const now = new Date().toISOString();

  // Helper function to create an action
  const createAction = (
    action: 'place' | 'remove' | 'reorder' | 'override',
    storyId: string,
    zone?: PageZone,
    position?: number,
    reason?: string
  ): ManualEditorialAction => ({
    id: `manual-override-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    action,
    storyId,
    zone,
    position,
    overrideData: {},
    reason: reason || 'Manual editorial override',
    editorId: 'manual-overrides-system',
    timestamp: new Date(),
  });

  // Apply splash pin
  if (cleaned.pinnedSplash) {
    console.log(`[ManualOverrides] Applying splash pin: ${cleaned.pinnedSplash.url}`);

    const splashStory = createPlacedStoryFromPin(
      cleaned.pinnedSplash,
      'ZONE_SPLASH',
      0
    );

    // Find and update splash section
    const splashIndex = updatedSections.findIndex((s) => s.zone === 'ZONE_SPLASH');
    if (splashIndex >= 0) {
      const oldStories = updatedSections[splashIndex].stories;
      updatedSections[splashIndex] = {
        ...updatedSections[splashIndex],
        stories: [splashStory],
      };

      actions.push(
        createAction(
          'place',
          cleaned.pinnedSplash.url,
          'ZONE_SPLASH',
          0,
          cleaned.pinnedSplash.reason
        )
      );

      console.log(`[ManualOverrides] Replaced ${oldStories.length} stories with pinned splash`);
    }
  }

  // Apply above-logo pin
  if (cleaned.pinnedAboveLogo) {
    console.log(`[ManualOverrides] Applying above-logo pin: ${cleaned.pinnedAboveLogo.url}`);

    const aboveLogoStory = createPlacedStoryFromPin(
      cleaned.pinnedAboveLogo,
      'ZONE_ABOVE_LOGO',
      0
    );

    // Find and update above-logo section
    const aboveLogoIndex = updatedSections.findIndex((s) => s.zone === 'ZONE_ABOVE_LOGO');
    if (aboveLogoIndex >= 0) {
      const oldStories = updatedSections[aboveLogoIndex].stories;
      updatedSections[aboveLogoIndex] = {
        ...updatedSections[aboveLogoIndex],
        stories: [aboveLogoStory],
      };

      actions.push(
        createAction(
          'place',
          cleaned.pinnedAboveLogo.url,
          'ZONE_ABOVE_LOGO',
          0,
          cleaned.pinnedAboveLogo.reason
        )
      );

      console.log(`[ManualOverrides] Replaced ${oldStories.length} stories with pinned above-logo`);
    }
  }

  // Apply top-strip pin
  if (cleaned.pinnedTopStrip) {
    console.log(`[ManualOverrides] Applying top-strip pin: ${cleaned.pinnedTopStrip.url}`);

    const topStripStory = createPlacedStoryFromPin(
      cleaned.pinnedTopStrip,
      'ZONE_TOP_STRIP',
      0
    );

    // Find and update top-strip section
    const topStripIndex = updatedSections.findIndex((s) => s.zone === 'ZONE_TOP_STRIP');
    if (topStripIndex >= 0) {
      const oldStories = updatedSections[topStripIndex].stories;
      updatedSections[topStripIndex] = {
        ...updatedSections[topStripIndex],
        stories: [topStripStory],
      };

      actions.push(
        createAction(
          'place',
          cleaned.pinnedTopStrip.url,
          'ZONE_TOP_STRIP',
          0,
          cleaned.pinnedTopStrip.reason
        )
      );

      console.log(`[ManualOverrides] Replaced ${oldStories.length} stories with pinned top-strip`);
    }
  }

  // Apply column pins
  cleaned.pinnedColumnStories.forEach((pin) => {
    console.log(`[ManualOverrides] Applying column pin: ${pin.column}[${pin.position}] - ${pin.url}`);

    const zoneMap = {
      left: 'ZONE_LEFT_COLUMN_LEAD',
      center: 'ZONE_CENTER_COLUMN_LEAD',
      right: 'ZONE_RIGHT_COLUMN_LEAD',
    } as const;

    const zone = zoneMap[pin.column];
    const columnStory = createPlacedStoryFromPin(pin, zone, pin.position);

    // Find and update column section
    const columnIndex = updatedSections.findIndex((s) => s.zone === zone);
    if (columnIndex >= 0) {
      const stories = [...updatedSections[columnIndex].stories];

      // Ensure array is long enough
      while (stories.length <= pin.position) {
        stories.push({
          storyId: '',
          zone,
          position: stories.length,
          placedAt: new Date(),
          updatedAt: new Date(),
        });
      }

      stories[pin.position] = columnStory;
      updatedSections[columnIndex] = {
        ...updatedSections[columnIndex],
        stories,
      };

      actions.push(
        createAction(
          'place',
          pin.url,
          zone,
          pin.position,
          pin.reason
        )
      );

      console.log(`[ManualOverrides] Pinned story to ${pin.column} column, position ${pin.position}`);
    }
  });

  // Apply headline overrides and source weights to all placed stories
  updatedSections.forEach((section) => {
    section.stories = section.stories.map((placedStory) => {
      let updated = { ...placedStory };

      // Find the original story to get its URL
      const originalStory = allStories.find((s) => {
        // ScoredStory has sourceUrl property
        return s.sourceUrl === placedStory.storyId || s.id === placedStory.storyId;
      });

      if (originalStory) {
        const url = originalStory.sourceUrl;

        // Apply headline override
        const headlineOverride = getHeadlineOverride(url);
        if (headlineOverride) {
          console.log(`[ManualOverrides] Applying headline override to ${url}`);
          updated.headlineOverride = headlineOverride;

          actions.push(
            createAction(
              'override',
              placedStory.storyId,
              section.zone,
              placedStory.position,
              `Headline override: "${headlineOverride}"`
            )
          );
        }
      }

      return updated;
    });
  });

  // Filter out blocked stories from all sections
  updatedSections.forEach((section) => {
    const originalCount = section.stories.length;
    section.stories = section.stories.filter((placedStory) => {
      // Check if story URL is blocked
      if (checkBlockedUrl(placedStory.storyId)) {
        console.log(`[ManualOverrides] Removing blocked URL from ${section.zone}: ${placedStory.storyId}`);
        actions.push(
          createAction(
            'remove',
            placedStory.storyId,
            section.zone,
            placedStory.position,
            'URL is in blocked list'
          )
        );
        return false;
      }

      // Check if story source is blocked
      const originalStory = allStories.find((s) => {
        // ScoredStory has sourceUrl property
        return s.sourceUrl === placedStory.storyId || s.id === placedStory.storyId;
      });

      if (originalStory && checkBlockedSource(originalStory.source)) {
        console.log(`[ManualOverrides] Removing blocked source from ${section.zone}: ${originalStory.source}`);
        actions.push(
          createAction(
            'remove',
            placedStory.storyId,
            section.zone,
            placedStory.position,
            `Source ${originalStory.source} is in blocked list`
          )
        );
        return false;
      }

      return true;
    });

    const removedCount = originalCount - section.stories.length;
    if (removedCount > 0) {
      console.log(`[ManualOverrides] Removed ${removedCount} blocked stories from ${section.zone}`);
    }
  });

  // Log summary
  console.log(`[ManualOverrides] Applied ${actions.length} manual override actions`);

  const updatedEdition: HomepageEdition = {
    ...edition,
    sections: updatedSections,
  };

  return {
    edition: updatedEdition,
    actions,
  };
}

// =============================================================================
// CONFIG MANAGEMENT FUNCTIONS
// =============================================================================

/**
 * Add a URL to the blocked list
 */
export function blockUrl(url: string, reason?: string): void {
  const config = loadOverrideConfig();

  if (!config.blockedUrls.includes(url)) {
    config.blockedUrls.push(url);
    if (reason) {
      config.notes.push(`Blocked URL: ${url} - ${reason}`);
    }
    saveOverrideConfig(config);
    console.log(`[ManualOverrides] Blocked URL: ${url}`);
  }
}

/**
 * Remove a URL from the blocked list
 */
export function unblockUrl(url: string): void {
  const config = loadOverrideConfig();
  config.blockedUrls = config.blockedUrls.filter((u) => u !== url);
  saveOverrideConfig(config);
  console.log(`[ManualOverrides] Unblocked URL: ${url}`);
}

/**
 * Add a source to the blocked list
 */
export function blockSource(sourceId: string, reason?: string): void {
  const config = loadOverrideConfig();

  if (!config.blockedSources.includes(sourceId)) {
    config.blockedSources.push(sourceId);
    if (reason) {
      config.notes.push(`Blocked source: ${sourceId} - ${reason}`);
    }
    saveOverrideConfig(config);
    console.log(`[ManualOverrides] Blocked source: ${sourceId}`);
  }
}

/**
 * Remove a source from the blocked list
 */
export function unblockSource(sourceId: string): void {
  const config = loadOverrideConfig();
  config.blockedSources = config.blockedSources.filter((s) => s !== sourceId);
  saveOverrideConfig(config);
  console.log(`[ManualOverrides] Unblocked source: ${sourceId}`);
}

/**
 * Set a headline override for a URL
 */
export function setHeadlineOverride(url: string, headline: string, reason?: string): void {
  const config = loadOverrideConfig();
  config.headlineOverrides[url] = headline;
  if (reason) {
    config.notes.push(`Headline override for ${url}: "${headline}" - ${reason}`);
  }
  saveOverrideConfig(config);
  console.log(`[ManualOverrides] Set headline override for ${url}: "${headline}"`);
}

/**
 * Remove a headline override
 */
export function removeHeadlineOverride(url: string): void {
  const config = loadOverrideConfig();
  delete config.headlineOverrides[url];
  saveOverrideConfig(config);
  console.log(`[ManualOverrides] Removed headline override for ${url}`);
}

/**
 * Set source weight multiplier
 */
export function setSourceWeight(sourceId: string, weight: number, reason?: string): void {
  const clampedWeight = Math.max(MIN_SOURCE_WEIGHT, Math.min(MAX_SOURCE_WEIGHT, weight));
  const config = loadOverrideConfig();
  config.sourceWeights[sourceId] = clampedWeight;
  if (reason) {
    config.notes.push(`Source weight for ${sourceId}: ${clampedWeight} - ${reason}`);
  }
  saveOverrideConfig(config);
  console.log(`[ManualOverrides] Set source weight for ${sourceId}: ${clampedWeight}`);
}

/**
 * Remove source weight (reset to default)
 */
export function removeSourceWeight(sourceId: string): void {
  const config = loadOverrideConfig();
  delete config.sourceWeights[sourceId];
  saveOverrideConfig(config);
  console.log(`[ManualOverrides] Removed source weight for ${sourceId}`);
}

/**
 * Pin a story to splash position
 */
export function pinSplash(
  url: string,
  expiresAt: Date,
  options?: {
    displayHeadline?: string;
    displayExcerpt?: string;
    displayImage?: string;
    reason?: string;
    pinnedBy?: string;
  }
): void {
  const config = loadOverrideConfig();
  config.pinnedSplash = {
    url,
    expiresAt: expiresAt.toISOString(),
    displayHeadline: options?.displayHeadline,
    displayExcerpt: options?.displayExcerpt,
    displayImage: options?.displayImage,
    reason: options?.reason || 'Manual splash pin',
    pinnedBy: options?.pinnedBy || 'editor',
    pinnedAt: new Date().toISOString(),
  };
  saveOverrideConfig(config);
  console.log(`[ManualOverrides] Pinned story to splash: ${url} (expires: ${expiresAt.toISOString()})`);
}

/**
 * Pin a story to above-logo position
 */
export function pinAboveLogo(
  url: string,
  expiresAt: Date,
  options?: {
    displayHeadline?: string;
    displayExcerpt?: string;
    displayImage?: string;
    reason?: string;
    pinnedBy?: string;
  }
): void {
  const config = loadOverrideConfig();
  config.pinnedAboveLogo = {
    url,
    expiresAt: expiresAt.toISOString(),
    displayHeadline: options?.displayHeadline,
    displayExcerpt: options?.displayExcerpt,
    displayImage: options?.displayImage,
    reason: options?.reason || 'Manual above-logo pin',
    pinnedBy: options?.pinnedBy || 'editor',
    pinnedAt: new Date().toISOString(),
  };
  saveOverrideConfig(config);
  console.log(`[ManualOverrides] Pinned story to above-logo: ${url} (expires: ${expiresAt.toISOString()})`);
}

/**
 * Pin a story to top-strip position
 */
export function pinTopStrip(
  url: string,
  expiresAt: Date,
  options?: {
    displayHeadline?: string;
    displayExcerpt?: string;
    displayImage?: string;
    reason?: string;
    pinnedBy?: string;
  }
): void {
  const config = loadOverrideConfig();
  config.pinnedTopStrip = {
    url,
    expiresAt: expiresAt.toISOString(),
    displayHeadline: options?.displayHeadline,
    displayExcerpt: options?.displayExcerpt,
    displayImage: options?.displayImage,
    reason: options?.reason || 'Manual top-strip pin',
    pinnedBy: options?.pinnedBy || 'editor',
    pinnedAt: new Date().toISOString(),
  };
  saveOverrideConfig(config);
  console.log(`[ManualOverrides] Pinned story to top-strip: ${url} (expires: ${expiresAt.toISOString()})`);
}

/**
 * Pin a story to a column position
 */
export function pinColumn(
  url: string,
  column: 'left' | 'center' | 'right',
  position: number,
  expiresAt: Date,
  options?: {
    displayHeadline?: string;
    displayExcerpt?: string;
    displayImage?: string;
    reason?: string;
    pinnedBy?: string;
  }
): void {
  const config = loadOverrideConfig();

  // Remove any existing pin for this column/position
  config.pinnedColumnStories = config.pinnedColumnStories.filter(
    (p) => !(p.column === column && p.position === position)
  );

  config.pinnedColumnStories.push({
    url,
    column,
    position,
    expiresAt: expiresAt.toISOString(),
    displayHeadline: options?.displayHeadline,
    displayExcerpt: options?.displayExcerpt,
    displayImage: options?.displayImage,
    reason: options?.reason || `Manual ${column} column pin at position ${position}`,
    pinnedBy: options?.pinnedBy || 'editor',
    pinnedAt: new Date().toISOString(),
  });

  saveOverrideConfig(config);
  console.log(`[ManualOverrides] Pinned story to ${column} column[${position}]: ${url} (expires: ${expiresAt.toISOString()})`);
}

/**
 * Remove splash pin
 */
export function unpinSplash(): void {
  const config = loadOverrideConfig();
  config.pinnedSplash = null;
  saveOverrideConfig(config);
  console.log('[ManualOverrides] Removed splash pin');
}

/**
 * Remove above-logo pin
 */
export function unpinAboveLogo(): void {
  const config = loadOverrideConfig();
  config.pinnedAboveLogo = null;
  saveOverrideConfig(config);
  console.log('[ManualOverrides] Removed above-logo pin');
}

/**
 * Remove top-strip pin
 */
export function unpinTopStrip(): void {
  const config = loadOverrideConfig();
  config.pinnedTopStrip = null;
  saveOverrideConfig(config);
  console.log('[ManualOverrides] Removed top-strip pin');
}

/**
 * Remove column pin
 */
export function unpinColumn(column: 'left' | 'center' | 'right', position: number): void {
  const config = loadOverrideConfig();
  const beforeLength = config.pinnedColumnStories.length;
  config.pinnedColumnStories = config.pinnedColumnStories.filter(
    (p) => !(p.column === column && p.position === position)
  );

  if (config.pinnedColumnStories.length < beforeLength) {
    saveOverrideConfig(config);
    console.log(`[ManualOverrides] Removed ${column} column[${position}] pin`);
  }
}

/**
 * Clear all pins
 */
export function clearAllPins(): void {
  const config = loadOverrideConfig();
  config.pinnedSplash = null;
  config.pinnedAboveLogo = null;
  config.pinnedTopStrip = null;
  config.pinnedColumnStories = [];
  saveOverrideConfig(config);
  console.log('[ManualOverrides] Cleared all pins');
}

/**
 * Clear all blocked URLs and sources
 */
export function clearAllBlocks(): void {
  const config = loadOverrideConfig();
  config.blockedUrls = [];
  config.blockedSources = [];
  saveOverrideConfig(config);
  console.log('[ManualOverrides] Cleared all blocks');
}

/**
 * Clear all headline overrides
 */
export function clearAllHeadlineOverrides(): void {
  const config = loadOverrideConfig();
  config.headlineOverrides = {};
  saveOverrideConfig(config);
  console.log('[ManualOverrides] Cleared all headline overrides');
}

/**
 * Clear all source weights
 */
export function clearAllSourceWeights(): void {
  const config = loadOverrideConfig();
  config.sourceWeights = {};
  saveOverrideConfig(config);
  console.log('[ManualOverrides] Cleared all source weights');
}

/**
 * Reset all overrides to defaults
 */
export function resetAllOverrides(): void {
  const defaultConfig: ManualOverrideConfig = {
    pinnedSplash: null,
    pinnedAboveLogo: null,
    pinnedTopStrip: null,
    pinnedColumnStories: [],
    blockedUrls: [],
    blockedSources: [],
    headlineOverrides: {},
    sourceWeights: {},
    notes: ['Reset all overrides at ' + new Date().toISOString()],
    lastUpdated: new Date().toISOString(),
  };
  saveOverrideConfig(defaultConfig);
  console.log('[ManualOverrides] Reset all overrides to defaults');
}

/**
 * Get current override configuration
 */
export function getOverrideConfig(): ManualOverrideConfig {
  const config = loadOverrideConfig();
  return removeExpiredPins(config);
}

/**
 * Get override statistics
 */
export function getOverrideStats(): {
  activePins: number;
  blockedUrls: number;
  blockedSources: number;
  headlineOverrides: number;
  sourceWeights: number;
  notes: number;
} {
  const config = getOverrideConfig();

  return {
    activePins:
      (config.pinnedSplash ? 1 : 0) +
      (config.pinnedAboveLogo ? 1 : 0) +
      (config.pinnedTopStrip ? 1 : 0) +
      config.pinnedColumnStories.length,
    blockedUrls: config.blockedUrls.length,
    blockedSources: config.blockedSources.length,
    headlineOverrides: Object.keys(config.headlineOverrides).length,
    sourceWeights: Object.keys(config.sourceWeights).length,
    notes: config.notes.length,
  };
}

// =============================================================================
// EXPORTS
// =============================================================================

export default {
  // Override application
  applyOverrides,
  applyHeadlineOverride,
  applySourceWeight,
  filterBlockedStories,

  // Override checks
  checkBlockedUrl,
  checkBlockedSource,
  checkPinnedSplash,
  checkPinnedAboveLogo,
  checkPinnedTopStrip,
  checkPinnedColumn,
  getHeadlineOverride,
  getSourceWeight,

  // Config management
  blockUrl,
  unblockUrl,
  blockSource,
  unblockSource,
  setHeadlineOverride,
  removeHeadlineOverride,
  setSourceWeight,
  removeSourceWeight,
  pinSplash,
  pinAboveLogo,
  pinTopStrip,
  pinColumn,
  unpinSplash,
  unpinAboveLogo,
  unpinTopStrip,
  unpinColumn,
  clearAllPins,
  clearAllBlocks,
  clearAllHeadlineOverrides,
  clearAllSourceWeights,
  resetAllOverrides,
  getOverrideConfig,
  getOverrideStats,
};

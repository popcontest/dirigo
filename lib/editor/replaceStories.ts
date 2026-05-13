/**
 * replaceStories.ts - Replacement and hold logic system
 *
 * Decides which stories stay and which get replaced based on:
 * - Displacement thresholds (prevent page jitter)
 * - Slot half-life (don't replace stories that haven't aged enough)
 * - Story relevance and scores
 * - Editorial memory (what's been splashed, held, etc.)
 * - Manual overrides (forced placements, blocks)
 *
 * This is the final step in Phase 3: prevent page jitter by only replacing
 * stories when new challengers clearly exceed the current occupants.
 */

import * as fs from 'fs';
import * as path from 'path';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

interface ScoredStory {
  id: string;
  sourceHeadline: string;
  url: string;
  canonicalUrl: string;
  source: string;
  publishedAt: string;
  fetchedAt: string;
  storyClass: string;
  labels: string[];
  scores: {
    finalEditorialScore: number;
    urgencyScore: number;
    impactScore: number;
  };
  storyClusterId?: string;
  bestFitZones: string[];
}

interface PlacedStory {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  url: string;
  source: string;
  publishedAt: string;
  fetchedAt: string;
  section: string;
  labels: string[];
  headlineMode: string;
  headlineIntensity: number;
  publicNote: string | null;
  imageUrl: string | null;
  score: number;
  storyClass: string;
}

interface CurrentEdition {
  editionTime: string;
  aboveLogo: PlacedStory | null;
  topStrip: PlacedStory | null;
  splash: PlacedStory | null;
  secondarySplash: PlacedStory[];
  columns: {
    left: Array<{ title: string; stories: PlacedStory[] }>;
    center: Array<{ title: string; stories: PlacedStory[] }>;
    right: Array<{ title: string; stories: PlacedStory[] }>;
  };
  footerLinks?: PlacedStory[];
}

interface PlacementRules {
  displacementThresholds: Record<string, number>;
  slotHalfLifeHours: Record<string, string>;
}

interface EditorialMemory {
  splashedStories: Array<{
    storyId: string;
    timestamp: string;
    score: number;
  }>;
  aboveLogoStories: Array<{
    storyId: string;
    timestamp: string;
    score: number;
  }>;
}

type StoryAction =
  | 'HELD'
  | 'REPLACED'
  | 'DOWNGRADED'
  | 'PROMOTED'
  | 'ARCHIVED'
  | 'MERGED_INTO_CLUSTER'
  | 'MANUALLY_OVERRIDDEN'
  | 'NEW_PLACEMENT';

interface ReplacementDecision {
  newStoryId: string;
  oldStoryId: string;
  zone: string;
  position: number;
  reason: string;
  improvementScore: number;
  previousScore: number;
  newScore: number;
  timestamp: string;
}

interface StoryActionDecision {
  storyId: string;
  action: StoryAction;
  previousZone?: string;
  newZone?: string;
  reason: string;
  score: number;
  timestamp: string;
}

interface ReplacementResult {
  replacements: ReplacementDecision[];
  storyActions: StoryActionDecision[];
  heldStories: PlacedStory[];
  summary: {
    totalReplacements: number;
    totalHeld: number;
    totalNew: number;
    zonesChanged: string[];
  };
}

// =============================================================================
// CONFIG LOADING
// =============================================================================

function loadCurrentEdition(): CurrentEdition | null {
  const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');
  if (!fs.existsSync(currentPath)) {
    return null;
  }
  const data = fs.readFileSync(currentPath, 'utf-8');
  return JSON.parse(data);
}

function loadPlacementRules(): PlacementRules {
  const rulesPath = path.join(process.cwd(), 'content', 'config', 'placementRules.json');
  const data = fs.readFileSync(rulesPath, 'utf-8');
  const config = JSON.parse(data);
  return {
    displacementThresholds: config.displacementThresholds,
    slotHalfLifeHours: config.slotHalfLifeHours,
  };
}

function loadEditorialMemory(): EditorialMemory {
  const memoryPath = path.join(process.cwd(), 'content', 'memory', 'editorialMemory.json');
  if (!fs.existsSync(memoryPath)) {
    return {
      splashedStories: [],
      aboveLogoStories: [],
    };
  }
  const data = fs.readFileSync(memoryPath, 'utf-8');
  const memory = JSON.parse(data);
  return {
    splashedStories: memory.splashedStories || [],
    aboveLogoStories: memory.aboveLogoStories || [],
  };
}

function loadNewStories(): ScoredStory[] {
  const scoredPath = path.join(process.cwd(), 'content', 'generated', 'HH-scored.json');
  if (!fs.existsSync(scoredPath)) {
    return [];
  }
  const data = fs.readFileSync(scoredPath, 'utf-8');
  return JSON.parse(data);
}

// =============================================================================
// REPLACEMENT LOGIC HELPERS
// =============================================================================

/**
 * Calculate the age of a story in hours
 */
function getStoryAgeHours(story: PlacedStory | ScoredStory): number {
  const placedTime = new Date(story.fetchedAt);
  const now = new Date();
  const ageMs = now.getTime() - placedTime.getTime();
  return ageMs / (1000 * 60 * 60);
}

/**
 * Check if a story has exceeded its slot half-life
 */
function hasExceededHalfLife(story: PlacedStory, zone: string, rules: PlacementRules): boolean {
  const halfLifeSpec = rules.slotHalfLifeHours[zone];

  // Above-logo: until resolved or replaced
  if (zone === 'ZONE_ABOVE_LOGO') {
    // Special handling: above-logo stories stay until resolved
    // or replaced by a bigger emergency
    return false;
  }

  // Parse half-life range (e.g., "2-6" becomes {min: 2, max: 6})
  const rangeMatch = halfLifeSpec.match(/(\d+)-(\d+)/);
  if (!rangeMatch) {
    // Single value or special handling
    if (halfLifeSpec === '1') {
      return getStoryAgeHours(story) >= 1;
    }
    return false;
  }

  const minHours = parseInt(rangeMatch[1], 10);
  const maxHours = parseInt(rangeMatch[2], 10);
  const age = getStoryAgeHours(story);

  // Story is eligible for replacement after min hours
  // But should definitely be replaced after max hours
  return age >= minHours;
}

/**
 * Check if new story exceeds displacement threshold
 */
function exceedsDisplacementThreshold(
  newStory: ScoredStory,
  currentStory: PlacedStory,
  zone: string,
  rules: PlacementRules
): boolean {
  const threshold = rules.displacementThresholds[zone];
  const newScore = newStory.scores.finalEditorialScore;
  const currentScore = currentStory.score;

  // Must beat current by threshold
  return newScore >= currentScore + threshold;
}

/**
 * Check if story is a developing story (should be refreshed, not replaced)
 */
function isDevelopingStory(story: PlacedStory | ScoredStory): boolean {
  // Stories with DEVELOPING or LIVE label are developing
  return story.labels.includes('DEVELOPING') || story.labels.includes('LIVE');
}

/**
 * Check if story was recently splashed (to prevent over-saturation)
 */
function wasRecentlySplashed(storyId: string, memory: EditorialMemory): boolean {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  return memory.splashedStories.some(
    (s) => s.storyId === storyId && s.timestamp >= oneDayAgo
  );
}

/**
 * Check if story was recently above-logo (to prevent repetition)
 */
function wasRecentlyAboveLogo(storyId: string, memory: EditorialMemory): boolean {
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  return memory.aboveLogoStories.some(
    (s) => s.storyId === storyId && s.timestamp >= oneWeekAgo
  );
}

// =============================================================================
// REPLACEMENT DECISION LOGIC
// =============================================================================

interface ZoneComparison {
  zone: string;
  currentStory: PlacedStory | null;
  position: number;
  challengers: ScoredStory[];
}

function findChallengersForZone(
  zone: string,
  currentStory: PlacedStory | null,
  newStories: ScoredStory[],
  memory: EditorialMemory
): ScoredStory[] {
  // Filter stories that are suitable for this zone
  return newStories.filter((story) => {
    // Story must want to be in this zone
    if (!story.bestFitZones.includes(zone)) {
      return false;
    }

    // Don't replace with stories that were recently splashed
    if (wasRecentlySplashed(story.id, memory)) {
      return false;
    }

    // Don't replace with stories that were recently above-logo
    if (zone !== 'ZONE_ABOVE_LOGO' && wasRecentlyAboveLogo(story.id, memory)) {
      return false;
    }

    return true;
  });
}

function decideZoneReplacement(
  comparison: ZoneComparison,
  rules: PlacementRules,
  memory: EditorialMemory
): {
  action: 'hold' | 'replace' | 'new_placement';
  selectedStory?: ScoredStory;
  reason: string;
} {
  const { zone, currentStory, challengers } = comparison;

  // No current story - place new one
  if (!currentStory) {
    if (challengers.length === 0) {
      return {
        action: 'hold',
        reason: 'No current story and no suitable challengers',
      };
    }

    // Select highest scorer
    const sorted = [...challengers].sort(
      (a, b) => b.scores.finalEditorialScore - a.scores.finalEditorialScore
    );
    return {
      action: 'new_placement',
      selectedStory: sorted[0],
      reason: `New placement in empty ${zone} (score: ${sorted[0].scores.finalEditorialScore.toFixed(1)})`,
    };
  }

  // Check half-life
  if (!hasExceededHalfLife(currentStory, zone, rules)) {
    // Story hasn't aged enough - hold unless challenger is dramatically better
    const age = getStoryAgeHours(currentStory);

    // Special exception: developing stories can be refreshed
    if (isDevelopingStory(currentStory)) {
      // Look for a cluster update
      const clusterUpdate = challengers.find(
        (c) => c.storyClusterId === currentStory.storyId || c.id === currentStory.storyId
      );

      if (clusterUpdate) {
        return {
          action: 'replace',
          selectedStory: clusterUpdate,
          reason: `Developing story refresh (age: ${age.toFixed(1)}h, new score: ${clusterUpdate.scores.finalEditorialScore.toFixed(1)})`,
        };
      }
    }

    return {
      action: 'hold',
      reason: `Story hasn't exceeded half-life for ${zone} (age: ${age.toFixed(1)}h)`,
    };
  }

  // Story has aged enough - check challengers
  if (challengers.length === 0) {
    return {
      action: 'hold',
      reason: 'No suitable challengers available',
    };
  }

  // Sort challengers by score
  const sorted = [...challengers].sort(
    (a, b) => b.scores.finalEditorialScore - a.scores.finalEditorialScore
  );
  const topChallenger = sorted[0];

  // Check displacement threshold
  if (exceedsDisplacementThreshold(topChallenger, currentStory, zone, rules)) {
    const improvement = topChallenger.scores.finalEditorialScore - currentStory.score;
    return {
      action: 'replace',
      selectedStory: topChallenger,
      reason: `Challenger exceeds displacement threshold (improvement: +${improvement.toFixed(1)}, threshold: +${rules.displacementThresholds[zone]})`,
    };
  }

  // Challenger doesn't exceed threshold - hold current story
  const scoreDiff = topChallenger.scores.finalEditorialScore - currentStory.score;
  return {
    action: 'hold',
    reason: `Challenger doesn't exceed displacement threshold (diff: ${scoreDiff.toFixed(1)}, needed: +${rules.displacementThresholds[zone]})`,
  };
}

// =============================================================================
// MAIN REPLACEMENT ENGINE
// =============================================================================

export function replaceStories(newStories: ScoredStory[]): ReplacementResult {
  const currentEdition = loadCurrentEdition();
  const rules = loadPlacementRules();
  const memory = loadEditorialMemory();

  const replacements: ReplacementDecision[] = [];
  const storyActions: StoryActionDecision[] = [];
  const heldStories: PlacedStory[] = [];
  const zonesChanged = new Set<string>();

  const now = new Date().toISOString();

  // If no current edition, all stories are new placements
  if (!currentEdition) {
    newStories.forEach((story) => {
      storyActions.push({
        storyId: story.id,
        action: 'NEW_PLACEMENT',
        reason: 'Initial placement - no previous edition',
        score: story.scores.finalEditorialScore,
        timestamp: now,
      });
    });

    return {
      replacements: [],
      storyActions,
      heldStories: [],
      summary: {
        totalReplacements: 0,
        totalHeld: 0,
        totalNew: newStories.length,
        zonesChanged: [],
      },
    };
  }

  // Process each zone
  const zones: Array<{
    zone: string;
    currentStory: PlacedStory | null;
    position: number;
  }> = [
    { zone: 'ZONE_ABOVE_LOGO', currentStory: currentEdition.aboveLogo, position: 0 },
    { zone: 'ZONE_TOP_STRIP', currentStory: currentEdition.topStrip, position: 0 },
    { zone: 'ZONE_SPLASH', currentStory: currentEdition.splash, position: 0 },
    // Secondary splash has multiple positions
    ...currentEdition.secondarySplash.map((story, idx) => ({
      zone: 'ZONE_SECONDARY_SPLASH',
      currentStory: story,
      position: idx,
    })),
    // Column leads
    ...(currentEdition.columns.left[0]?.stories[0]
      ? [{ zone: 'ZONE_LEFT_COLUMN_LEAD', currentStory: currentEdition.columns.left[0].stories[0], position: 0 }]
      : []),
    ...(currentEdition.columns.center[0]?.stories[0]
      ? [{ zone: 'ZONE_CENTER_COLUMN_LEAD', currentStory: currentEdition.columns.center[0].stories[0], position: 0 }]
      : []),
    ...(currentEdition.columns.right[0]?.stories[0]
      ? [{ zone: 'ZONE_RIGHT_COLUMN_LEAD', currentStory: currentEdition.columns.right[0].stories[0], position: 0 }]
      : []),
  ];

  // Process each zone
  zones.forEach(({ zone, currentStory, position }) => {
    const challengers = findChallengersForZone(zone, currentStory, newStories, memory);

    const decision = decideZoneReplacement(
      { zone, currentStory, position, challengers },
      rules,
      memory
    );

    if (decision.action === 'hold' && currentStory) {
      // Story stays
      heldStories.push(currentStory);
      storyActions.push({
        storyId: currentStory.storyId,
        action: 'HELD',
        previousZone: zone,
        newZone: zone,
        reason: decision.reason,
        score: currentStory.score,
        timestamp: now,
      });
    } else if ((decision.action === 'replace' || decision.action === 'new_placement') && decision.selectedStory) {
      // Story gets replaced or new placement
      if (currentStory) {
        // Track replacement
        const improvement = decision.selectedStory.scores.finalEditorialScore - currentStory.score;
        replacements.push({
          newStoryId: decision.selectedStory.id,
          oldStoryId: currentStory.storyId,
          zone,
          position,
          reason: decision.reason,
          improvementScore: improvement,
          previousScore: currentStory.score,
          newScore: decision.selectedStory.scores.finalEditorialScore,
          timestamp: now,
        });

        // Track old story action
        storyActions.push({
          storyId: currentStory.storyId,
          action: 'REPLACED',
          previousZone: zone,
          reason: `Replaced by ${decision.selectedStory.id}: ${decision.reason}`,
          score: currentStory.score,
          timestamp: now,
        });

        zonesChanged.add(zone);
      }

      // Track new story action
      storyActions.push({
        storyId: decision.selectedStory.id,
        action: decision.action === 'replace' ? 'PROMOTED' : 'NEW_PLACEMENT',
        newZone: zone,
        reason: decision.reason,
        score: decision.selectedStory.scores.finalEditorialScore,
        timestamp: now,
      });
    }
  });

  // Handle stories in current edition that weren't in prime zones
  // (column sections, footer links, etc.)
  const allCurrentPlaced = [
    currentEdition.aboveLogo,
    currentEdition.topStrip,
    currentEdition.splash,
    ...currentEdition.secondarySplash,
    ...currentEdition.columns.left.flatMap((section) => section.stories),
    ...currentEdition.columns.center.flatMap((section) => section.stories),
    ...currentEdition.columns.right.flatMap((section) => section.stories),
    ...(currentEdition.footerLinks ?? []),
  ].filter((s): s is PlacedStory => s !== null);

  const processedStoryIds = new Set([
    ...heldStories.map((s) => s.storyId),
    ...replacements.map((r) => r.oldStoryId),
  ]);

  // Stories that weren't processed are archived
  allCurrentPlaced.forEach((story) => {
    if (!processedStoryIds.has(story.storyId)) {
      storyActions.push({
        storyId: story.storyId,
        action: 'ARCHIVED',
        reason: 'Story no longer relevant for homepage',
        score: story.score,
        timestamp: now,
      });
    }
  });

  // New stories that weren't placed are marked as archived
  const placedStoryIds = new Set([
    ...heldStories.map((s) => s.storyId),
    ...replacements.map((r) => r.newStoryId),
  ]);

  newStories.forEach((story) => {
    if (!placedStoryIds.has(story.id)) {
      storyActions.push({
        storyId: story.id,
        action: 'ARCHIVED',
        reason: 'Story not selected for homepage placement',
        score: story.scores.finalEditorialScore,
        timestamp: now,
      });
    }
  });

  // Generate summary
  const summary = {
    totalReplacements: replacements.length,
    totalHeld: heldStories.length,
    totalNew: storyActions.filter((a) => a.action === 'NEW_PLACEMENT').length,
    zonesChanged: Array.from(zonesChanged),
  };

  return {
    replacements,
    storyActions,
    heldStories,
    summary,
  };
}

// =============================================================================
// EXPORTS
// =============================================================================

export default {
  replaceStories,
};

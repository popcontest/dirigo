/**
 * editorialMemory.ts - Editorial memory system for homepage continuity
 *
 * Maintains editorial context across editions to ensure:
 * - No story over-saturation (don't splash same story twice in one day)
 * - Source diversity (don't over-rely on one source)
 * - Topic balance (ensure diverse coverage)
 * - Story freshness tracking (age stories properly)
 * - Cluster freshness (detect stale clusters)
 * - Editorial decision learning
 */

import fs from 'fs';
import path from 'path';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

interface PlacedStory {
  storyId: string;
  source: string;
  score: number;
  storyClass: string;
  labels: string[];
  publishedAt: string;
  fetchedAt: string;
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
}

interface ManualEditorialAction {
  id: string;
  action: 'place' | 'remove' | 'reorder' | 'override';
  storyId: string;
  zone?: string;
  position?: number;
  overrideData?: Record<string, unknown>;
  reason: string;
  editorId: string;
  timestamp: string;
}

export interface EditorialMemoryState {
  date: string;
  splashedStories: StoryTimestamp[];
  aboveLogoStories: StoryTimestamp[];
  topStripStories: StoryTimestamp[];
  heldStories: StoryTimestamp[];
  buriedHighScorers: StoryTimestamp[];
  overusedSources: SourceUsage[];
  activeStoryClusters: ClusterTimestamp[];
  staleStoryClusters: ClusterTimestamp[];
  manualEditorialActions: ManualEditorialAction[];
  topicBalance: Record<string, number>;
  sourceBalance: Record<string, number>;
  lastUpdatedAt: string;
}

interface StoryTimestamp {
  storyId: string;
  timestamp: string;
  score: number;
  source: string;
  storyClass: string;
}

interface SourceUsage {
  source: string;
  count: number;
  lastUsed: string;
  topPlacements: number;
}

interface ClusterTimestamp {
  clusterId: string;
  timestamp: string;
  storyCount: number;
  lastStoryAdded: string;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const MEMORY_FILE_PATH = path.join(process.cwd(), 'content', 'memory', 'editorialMemory.json');
const ARCHIVE_DIR = path.join(process.cwd(), 'content', 'memory', 'archive');
const MEMORY_RETENTION_DAYS = 7;
const STALE_CLUSTER_HOURS = 6;
const OVERUSED_SOURCE_THRESHOLD = 5;
const HIGH_SCORE_THRESHOLD = 75;
const BURIED_SCORE_THRESHOLD = 65;

// =============================================================================
// MEMORY LOADING
// =============================================================================

function loadMemory(): EditorialMemoryState {
  if (!fs.existsSync(MEMORY_FILE_PATH)) {
    return createEmptyMemory();
  }

  try {
    const data = fs.readFileSync(MEMORY_FILE_PATH, 'utf-8');
    const memory = JSON.parse(data) as EditorialMemoryState;

    // Validate memory structure
    if (!isValidMemory(memory)) {
      console.warn('Invalid memory structure detected, creating new memory');
      return createEmptyMemory();
    }

    return memory;
  } catch (error) {
    console.error('Error loading memory:', error);
    return createEmptyMemory();
  }
}

function createEmptyMemory(): EditorialMemoryState {
  return {
    date: new Date().toISOString(),
    splashedStories: [],
    aboveLogoStories: [],
    topStripStories: [],
    heldStories: [],
    buriedHighScorers: [],
    overusedSources: [],
    activeStoryClusters: [],
    staleStoryClusters: [],
    manualEditorialActions: [],
    topicBalance: {},
    sourceBalance: {},
    lastUpdatedAt: new Date().toISOString(),
  };
}

function isValidMemory(memory: unknown): memory is EditorialMemoryState {
  if (typeof memory !== 'object' || memory === null) return false;

  const m = memory as Record<string, unknown>;
  return (
    typeof m.date === 'string' &&
    Array.isArray(m.splashedStories) &&
    Array.isArray(m.aboveLogoStories) &&
    Array.isArray(m.topStripStories) &&
    Array.isArray(m.heldStories) &&
    Array.isArray(m.buriedHighScorers) &&
    Array.isArray(m.overusedSources) &&
    Array.isArray(m.activeStoryClusters) &&
    Array.isArray(m.staleStoryClusters) &&
    Array.isArray(m.manualEditorialActions) &&
    typeof m.topicBalance === 'object' &&
    typeof m.sourceBalance === 'object' &&
    typeof m.lastUpdatedAt === 'string'
  );
}

// =============================================================================
// MEMORY SAVING
// =============================================================================

function saveMemory(memory: EditorialMemoryState): void {
  try {
    // Ensure directory exists
    const dir = path.dirname(MEMORY_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Update timestamp
    memory.lastUpdatedAt = new Date().toISOString();

    // Write to file with pretty formatting for readability
    fs.writeFileSync(MEMORY_FILE_PATH, JSON.stringify(memory, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error saving memory:', error);
    throw error;
  }
}

function archiveOldMemory(memory: EditorialMemoryState): void {
  try {
    // Ensure archive directory exists
    if (!fs.existsSync(ARCHIVE_DIR)) {
      fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
    }

    // Create archive filename with date
    const archiveDate = new Date().toISOString().split('T')[0];
    const archivePath = path.join(ARCHIVE_DIR, `editorialMemory-${archiveDate}.json`);

    // Archive if not already archived today
    if (!fs.existsSync(archivePath)) {
      fs.writeFileSync(archivePath, JSON.stringify(memory, null, 2), 'utf-8');
      console.log(`Archived memory to ${archivePath}`);
    }
  } catch (error) {
    console.error('Error archiving memory:', error);
    // Don't throw - archiving failure shouldn't break the system
  }
}

// =============================================================================
// MEMORY UPDATE FUNCTIONS
// =============================================================================

function updateMemoryWithEdition(
  memory: EditorialMemoryState,
  edition: CurrentEdition,
  allStories: PlacedStory[]
): EditorialMemoryState {
  const now = new Date();
  const today = now.toISOString().split('T')[0];

  // Track splashed stories
  if (edition.splash && !isStoryInMemory(memory.splashedStories, edition.splash.storyId, today)) {
    memory.splashedStories.push({
      storyId: edition.splash.storyId,
      timestamp: now.toISOString(),
      score: edition.splash.score,
      source: edition.splash.source,
      storyClass: edition.splash.storyClass,
    });
  }

  // Track above-logo stories
  if (edition.aboveLogo && !isStoryInMemory(memory.aboveLogoStories, edition.aboveLogo.storyId, getWeekStart())) {
    memory.aboveLogoStories.push({
      storyId: edition.aboveLogo.storyId,
      timestamp: now.toISOString(),
      score: edition.aboveLogo.score,
      source: edition.aboveLogo.source,
      storyClass: edition.aboveLogo.storyClass,
    });
  }

  // Track top strip stories
  if (edition.topStrip) {
    memory.topStripStories.push({
      storyId: edition.topStrip.storyId,
      timestamp: now.toISOString(),
      score: edition.topStrip.score,
      source: edition.topStrip.source,
      storyClass: edition.topStrip.storyClass,
    });
  }

  // Track secondary splash stories
  edition.secondarySplash.forEach((story) => {
    if (!isStoryInMemory(memory.splashedStories, story.storyId, today)) {
      memory.splashedStories.push({
        storyId: story.storyId,
        timestamp: now.toISOString(),
        score: story.score,
        source: story.source,
        storyClass: story.storyClass,
      });
    }
  });

  // Track all placed stories for source/topic balance
  allStories.forEach((story) => {
    // Update source balance
    memory.sourceBalance[story.source] = (memory.sourceBalance[story.source] || 0) + 1;

    // Update topic balance (based on story class)
    memory.topicBalance[story.storyClass] = (memory.topicBalance[story.storyClass] || 0) + 1;
  });

  // Detect overused sources
  updateOverusedSources(memory);

  // Detect buried high scorers
  updateBuriedHighScorers(memory, allStories);

  // Detect stale clusters
  updateStaleClusters(memory);

  // Age out old data
  ageOutOldData(memory);

  return memory;
}

function isStoryInMemory(stories: StoryTimestamp[], storyId: string, sinceDate: string): boolean {
  return stories.some((s) => s.storyId === storyId && s.timestamp >= sinceDate);
}

function getWeekStart(): string {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - dayOfWeek);
  weekStart.setHours(0, 0, 0, 0);
  return weekStart.toISOString();
}

function updateOverusedSources(memory: EditorialMemoryState): void {
  const today = new Date().toISOString().split('T')[0];
  const todayStories = [
    ...memory.splashedStories.filter((s) => s.timestamp.startsWith(today)),
    ...memory.aboveLogoStories.filter((s) => s.timestamp.startsWith(today)),
    ...memory.topStripStories.filter((s) => s.timestamp.startsWith(today)),
  ];

  // Count source usage today
  const sourceCounts: Record<string, { count: number; topPlacements: number }> = {};
  todayStories.forEach((story) => {
    if (!sourceCounts[story.source]) {
      sourceCounts[story.source] = { count: 0, topPlacements: 0 };
    }
    sourceCounts[story.source].count++;

    // Count top placements (above-logo, top-strip, splash)
    if (story.score >= 80) {
      sourceCounts[story.source].topPlacements++;
    }
  });

  // Update overused sources list
  memory.overusedSources = Object.entries(sourceCounts)
    .filter(([_, data]) => data.count >= OVERUSED_SOURCE_THRESHOLD)
    .map(([source, data]) => ({
      source,
      count: data.count,
      lastUsed: today,
      topPlacements: data.topPlacements,
    }));
}

function updateBuriedHighScorers(memory: EditorialMemoryState, allStories: PlacedStory[]): void {
  // Find high-scoring stories that aren't in prime positions
  const highScorers = allStories.filter(
    (s) => s.score >= HIGH_SCORE_THRESHOLD && s.score < BURIED_SCORE_THRESHOLD
  );

  // Track those that appear to be buried (not in top positions)
  highScorers.forEach((story) => {
    if (!memory.buriedHighScorers.find((b) => b.storyId === story.storyId)) {
      memory.buriedHighScorers.push({
        storyId: story.storyId,
        timestamp: new Date().toISOString(),
        score: story.score,
        source: story.source,
        storyClass: story.storyClass,
      });
    }
  });
}

function updateStaleClusters(memory: EditorialMemoryState): void {
  const sixHoursAgo = new Date(Date.now() - STALE_CLUSTER_HOURS * 60 * 60 * 1000);

  // Move clusters without recent updates to stale
  memory.activeStoryClusters.forEach((cluster) => {
    const lastUpdate = new Date(cluster.lastStoryAdded);
    if (lastUpdate < sixHoursAgo) {
      if (!memory.staleStoryClusters.find((s) => s.clusterId === cluster.clusterId)) {
        memory.staleStoryClusters.push(cluster);
      }
    }
  });

  // Remove stale clusters from active
  memory.activeStoryClusters = memory.activeStoryClusters.filter(
    (cluster) => !memory.staleStoryClusters.find((s) => s.clusterId === cluster.clusterId)
  );
}

function ageOutOldData(memory: EditorialMemoryState): void {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - MEMORY_RETENTION_DAYS);

  // Remove old story entries
  memory.splashedStories = memory.splashedStories.filter(
    (s) => new Date(s.timestamp) > cutoffDate
  );
  memory.aboveLogoStories = memory.aboveLogoStories.filter(
    (s) => new Date(s.timestamp) > cutoffDate
  );
  memory.topStripStories = memory.topStripStories.filter(
    (s) => new Date(s.timestamp) > cutoffDate
  );
  memory.heldStories = memory.heldStories.filter(
    (s) => new Date(s.timestamp) > cutoffDate
  );
  memory.buriedHighScorers = memory.buriedHighScorers.filter(
    (s) => new Date(s.timestamp) > cutoffDate
  );

  // Remove old editorial actions
  memory.manualEditorialActions = memory.manualEditorialActions.filter(
    (a) => new Date(a.timestamp) > cutoffDate
  );

  // Remove old stale clusters
  memory.staleStoryClusters = memory.staleStoryClusters.filter(
    (c) => new Date(c.lastStoryAdded) > cutoffDate
  );

  // Reset daily balances if date has changed
  const today = new Date().toISOString().split('T')[0];
  if (memory.date !== today) {
    memory.topicBalance = {};
    memory.sourceBalance = {};
    memory.date = today;
  }
}

// =============================================================================
// UTILITY QUERY FUNCTIONS
// =============================================================================

export function getStoryAge(storyId: string, memory: EditorialMemoryState): number {
  // Find story in memory and calculate age in hours
  const allStories = [
    ...memory.splashedStories,
    ...memory.aboveLogoStories,
    ...memory.topStripStories,
    ...memory.heldStories,
  ];

  const story = allStories.find((s) => s.storyId === storyId);
  if (!story) return -1; // Story not found in memory

  const storyTime = new Date(story.timestamp);
  const now = new Date();
  const ageMs = now.getTime() - storyTime.getTime();
  return ageMs / (1000 * 60 * 60); // Return age in hours
}

export function isSourceOverused(sourceId: string, memory: EditorialMemoryState): boolean {
  return memory.overusedSources.some((s) => s.source === sourceId);
}

export function isClusterStale(clusterId: string, memory: EditorialMemoryState): boolean {
  return memory.staleStoryClusters.some((c) => c.clusterId === clusterId);
}

export function shouldPromote(storyId: string, memory: EditorialMemoryState): boolean {
  const buried = memory.buriedHighScorers.find((b) => b.storyId === storyId);
  if (!buried) return false;

  // Check if story has been buried for more than 3 hours
  const buriedTime = new Date(buried.timestamp);
  const hoursBuried = (Date.now() - buriedTime.getTime()) / (1000 * 60 * 60);

  return hoursBuried > 3;
}

export function wasSplashedToday(storyId: string, memory: EditorialMemoryState): boolean {
  const today = new Date().toISOString().split('T')[0];
  return memory.splashedStories.some(
    (s) => s.storyId === storyId && s.timestamp.startsWith(today)
  );
}

export function wasAboveLogoThisWeek(storyId: string, memory: EditorialMemoryState): boolean {
  const weekStart = getWeekStart();
  return memory.aboveLogoStories.some(
    (s) => s.storyId === storyId && s.timestamp >= weekStart
  );
}

export function getSourceUsageCount(source: string, memory: EditorialMemoryState): number {
  return memory.sourceBalance[source] || 0;
}

export function getTopicUsageCount(topic: string, memory: EditorialMemoryState): number {
  return memory.topicBalance[topic] || 0;
}

export function getActiveClusters(memory: EditorialMemoryState): string[] {
  return memory.activeStoryClusters.map((c) => c.clusterId);
}

export function getStaleClusters(memory: EditorialMemoryState): string[] {
  return memory.staleStoryClusters.map((c) => c.clusterId);
}

// =============================================================================
// MANUAL EDITORIAL ACTIONS
// =============================================================================

export function addManualAction(
  memory: EditorialMemoryState,
  action: Omit<ManualEditorialAction, 'id' | 'timestamp'>
): EditorialMemoryState {
  const newAction: ManualEditorialAction = {
    ...action,
    id: `action-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    timestamp: new Date().toISOString(),
  };

  memory.manualEditorialActions.push(newAction);
  return memory;
}

export function getManualActions(
  memory: EditorialMemoryState,
  storyId?: string
): ManualEditorialAction[] {
  if (!storyId) {
    return memory.manualEditorialActions;
  }
  return memory.manualEditorialActions.filter((a) => a.storyId === storyId);
}

// =============================================================================
// CLUSTER MANAGEMENT
// =============================================================================

export function addStoryToCluster(
  memory: EditorialMemoryState,
  clusterId: string,
  storyId: string
): EditorialMemoryState {
  const existingCluster = memory.activeStoryClusters.find((c) => c.clusterId === clusterId);

  if (existingCluster) {
    // Update existing cluster
    existingCluster.storyCount++;
    existingCluster.lastStoryAdded = new Date().toISOString();
  } else {
    // Add new cluster
    memory.activeStoryClusters.push({
      clusterId,
      timestamp: new Date().toISOString(),
      storyCount: 1,
      lastStoryAdded: new Date().toISOString(),
    });

    // Remove from stale if it was there
    memory.staleStoryClusters = memory.staleStoryClusters.filter(
      (c) => c.clusterId !== clusterId
    );
  }

  return memory;
}

export function removeStoryFromCluster(
  memory: EditorialMemoryState,
  clusterId: string
): EditorialMemoryState {
  const cluster = memory.activeStoryClusters.find((c) => c.clusterId === clusterId);
  if (cluster) {
    cluster.storyCount = Math.max(0, cluster.storyCount - 1);

    // Remove cluster if no stories left
    if (cluster.storyCount === 0) {
      memory.activeStoryClusters = memory.activeStoryClusters.filter(
        (c) => c.clusterId !== clusterId
      );
    }
  }

  return memory;
}

// =============================================================================
// MAIN EXPORTED FUNCTIONS
// =============================================================================

export interface MemoryUpdateOptions {
  archive?: boolean;
}

export function updateEditorialMemory(
  edition: CurrentEdition,
  allStories: PlacedStory[],
  options: MemoryUpdateOptions = {}
): EditorialMemoryState {
  // Load current memory
  const memory = loadMemory();

  // Archive if requested
  if (options.archive) {
    archiveOldMemory(memory);
  }

  // Update with new edition
  const updatedMemory = updateMemoryWithEdition(memory, edition, allStories);

  // Save updated memory
  saveMemory(updatedMemory);

  return updatedMemory;
}

export function getEditorialMemory(): EditorialMemoryState {
  return loadMemory();
}

export function resetEditorialMemory(): void {
  const emptyMemory = createEmptyMemory();
  saveMemory(emptyMemory);
  console.log('Editorial memory has been reset');
}

// =============================================================================
// ANALYTICS AND REPORTING
// =============================================================================

export function generateMemoryReport(memory: EditorialMemoryState): string {
  const lines: string[] = [];
  const now = new Date();
  const today = now.toISOString().split('T')[0];

  lines.push('=== EDITORIAL MEMORY REPORT ===');
  lines.push(`Generated: ${now.toISOString()}`);
  lines.push('');

  // Today's splashes
  const todaySplashes = memory.splashedStories.filter((s) => s.timestamp.startsWith(today));
  lines.push(`Stories splashed today: ${todaySplashes.length}`);
  todaySplashes.forEach((s) => {
    lines.push(`  - ${s.storyId} (score: ${s.score}, source: ${s.source})`);
  });
  lines.push('');

  // This week's above-logo stories
  const weekStart = getWeekStart();
  const weekAboveLogo = memory.aboveLogoStories.filter((s) => s.timestamp >= weekStart);
  lines.push(`Above-logo stories this week: ${weekAboveLogo.length}`);
  weekAboveLogo.forEach((s) => {
    lines.push(`  - ${s.storyId} (score: ${s.score}, class: ${s.storyClass})`);
  });
  lines.push('');

  // Overused sources
  if (memory.overusedSources.length > 0) {
    lines.push('Overused sources today:');
    memory.overusedSources.forEach((s) => {
      lines.push(`  - ${s.source}: ${s.count} stories (${s.topPlacements} in top positions)`);
    });
    lines.push('');
  }

  // Buried high scorers
  if (memory.buriedHighScorers.length > 0) {
    lines.push(`Buried high scorers: ${memory.buriedHighScorers.length}`);
    memory.buriedHighScorers.forEach((s) => {
      const age = getStoryAge(s.storyId, memory);
      lines.push(`  - ${s.storyId} (score: ${s.score}, age: ${age.toFixed(1)}h)`);
    });
    lines.push('');
  }

  // Stale clusters
  if (memory.staleStoryClusters.length > 0) {
    lines.push(`Stale clusters: ${memory.staleStoryClusters.length}`);
    memory.staleStoryClusters.forEach((c) => {
      const lastUpdate = new Date(c.lastStoryAdded);
      lines.push(`  - ${c.clusterId} (${c.storyCount} stories, last: ${lastUpdate.toISOString()})`);
    });
    lines.push('');
  }

  // Topic balance
  lines.push('Topic balance today:');
  Object.entries(memory.topicBalance)
    .sort(([, a], [, b]) => b - a)
    .forEach(([topic, count]) => {
      lines.push(`  - ${topic}: ${count}`);
    });
  lines.push('');

  // Source balance
  lines.push('Source balance today:');
  Object.entries(memory.sourceBalance)
    .sort(([, a], [, b]) => b - a)
    .forEach(([source, count]) => {
      lines.push(`  - ${source}: ${count}`);
    });

  lines.push('');
  lines.push('=== END REPORT ===');

  return lines.join('\n');
}

export function getMemoryStats(memory: EditorialMemoryState): {
  totalStoriesTracked: number;
  splashedToday: number;
  aboveLogoThisWeek: number;
  overusedSourcesCount: number;
  buriedHighScorersCount: number;
  activeClustersCount: number;
  staleClustersCount: number;
  manualActionsCount: number;
} {
  const today = new Date().toISOString().split('T')[0];
  const weekStart = getWeekStart();

  return {
    totalStoriesTracked:
      memory.splashedStories.length +
      memory.aboveLogoStories.length +
      memory.topStripStories.length +
      memory.heldStories.length,
    splashedToday: memory.splashedStories.filter((s) => s.timestamp.startsWith(today)).length,
    aboveLogoThisWeek: memory.aboveLogoStories.filter((s) => s.timestamp >= weekStart).length,
    overusedSourcesCount: memory.overusedSources.length,
    buriedHighScorersCount: memory.buriedHighScorers.length,
    activeClustersCount: memory.activeStoryClusters.length,
    staleClustersCount: memory.staleStoryClusters.length,
    manualActionsCount: memory.manualEditorialActions.length,
  };
}

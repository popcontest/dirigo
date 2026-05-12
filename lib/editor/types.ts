/**
 * Dirigo Report Editorial Engine - Type Definitions
 *
 * This file defines all TypeScript types for the editorial engine, including:
 * - Story classifications and labels
 * - Data structures for stories, scores, and placements
 * - Editorial decision types
 * - Validation and memory types
 * - Configuration interfaces
 */

// =============================================================================
// STORY CLASSIFICATIONS
// =============================================================================

/**
 * The 15 story classes used for categorization
 * These represent the fundamental type or category of news story
 */
export type StoryClass =
  | 'breaking_news'
  | 'developing_story'
  | 'exclusive'
  | 'investigative'
  | 'analysis'
  | 'explainer'
  | 'opinion'
  | 'profile'
  | 'review'
  | 'listicle'
  | 'how_to'
  | 'q_and_a'
  | 'interview'
  | 'first_person'
  | 'photo_essay';

/**
 * The 15 editorial angles for story positioning
 * These represent the editorial approach or framing of the story
 */
export type EditorialAngle =
  | 'hard_news'
  | 'feature'
  | 'opinion'
  | 'analysis'
  | 'investigative'
  | 'explanatory'
  | 'trend_spotting'
  | 'human_interest'
  | 'controversy'
  | 'insider'
  | 'behind_the_scenes'
  | 'counter_intuitive'
  | 'predictive'
  | 'historical_parallel'
  | 'myth_busting';

/**
 * The 24 page labels for story organization
 * These represent content sections and story attributes
 */
export type StoryLabel =
  | 'top_story'
  | 'exclusive'
  | 'breaking'
  | 'trending'
  | 'must_read'
  | 'opinion'
  | 'analysis'
  | 'investigative'
  | 'explainer'
  | 'interview'
  | 'profile'
  | 'review'
  | 'listicle'
  | 'how_to'
  | 'q_and_a'
  | 'first_person'
  | 'photo_essay'
  | 'video'
  | 'interactive'
  | 'data_viz'
  | 'op_ed'
  | 'editorial'
  | 'letter'
  | 'correction';

/**
 * The 10 page zones for homepage placement
 * These represent the physical or logical zones on the homepage
 */
export type PageZone =
  | 'hero_lead'
  | 'hero_secondary'
  | 'above_fold'
  | 'middle'
  | 'below_fold'
  | 'sidebar'
  | 'footer'
  | 'trending'
  | 'opinion'
  | 'multimedia';

/**
 * The 10 headline modes for generation
 * These represent different styles or approaches to headline writing
 */
export type HeadlineMode =
  | 'straight'
  | 'punchy'
  | 'question'
  | 'how_to'
  | 'listicle'
  | 'quote'
  | 'surprise'
  | 'urgency'
  | 'emotional'
  | 'seo_optimized';

// =============================================================================
// DATA INTERFACES
// =============================================================================

/**
 * Raw story data fetched from external sources
 * This is the initial format before normalization
 */
export interface RawFetchedItem {
  id: string;
  source: string;
  url: string;
  title: string;
  excerpt: string;
  content?: string;
  author?: string;
  publishedAt: Date;
  fetchedAt: Date;
  images?: string[];
  tags?: string[];
  category?: string;
  rawData?: unknown;
}

/**
 * Normalized story with consistent structure
 * All stories are converted to this format after fetching
 */
export interface NormalizedStory {
  id: string;
  source: string;
  sourceUrl: string;
  headline: string;
  excerpt: string;
  content?: string;
  author?: string;
  publishedAt: Date;
  fetchedAt: Date;
  images: ImageInfo[];
  tags: string[];
  classification: StoryClassification;
  scores: StoryScores;
  metadata: Record<string, unknown>;
}

/**
 * Image information attached to stories
 */
export interface ImageInfo {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
  caption?: string;
  credit?: string;
}

/**
 * Story classification results
 * Contains determined story class and editorial angle
 */
export interface StoryClassification {
  storyClass: StoryClass;
  editorialAngle: EditorialAngle;
  confidence: number;
  labels: StoryLabel[];
  reasoning?: string;
  timestamp: Date;
}

/**
 * Story scores across 19 dimensions
 * All scores are normalized to 0-1 range
 */
export interface StoryScores {
  // News value scores
  timeliness: number;
  importance: number;
  impact: number;
  prominence: number;
  novelty: number;
  conflict: number;

  // Audience engagement scores
  humanInterest: number;
  shareability: number;
  conversationStartability: number;

  // Editorial quality scores
  credibility: number;
  depth: number;
  exclusivity: number;
  insightfulness: number;

  // Production quality scores
  completeness: number;
  clarity: number;
  visualQuality: number;

  // Placement suitability scores
  heroLeadSuitability: number;
  aboveFoldSuitability: number;
  trendingSuitability: number;
  overallScore: number;
}

/**
 * Story cluster for grouping related stories
 * Used to identify and group stories on the same topic
 */
export interface StoryCluster {
  id: string;
  primaryStoryId: string;
  storyIds: string[];
  topic: string;
  coherenceScore: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Generated headline with metadata
 * Contains the generated headline and associated information
 */
export interface GeneratedHeadline {
  headline: string;
  mode: HeadlineMode;
  score: number;
  reasoning?: string;
  length: number;
  wordCount: number;
  timestamp: Date;
}

/**
 * Scored story extends normalized story with computed scores
 * This is the primary story type used throughout the system
 */
export interface ScoredStory extends NormalizedStory {
  scores: StoryScores;
  generatedHeadlines: GeneratedHeadline[];
  recommendedHeadline: GeneratedHeadline;
  clusterId?: string;
  lastScoredAt: Date;
}

/**
 * Placed story with homepage position information
 * Stories that have been placed on the homepage
 */
export interface PlacedStory {
  storyId: string;
  zone: PageZone;
  position: number;
  headlineOverride?: string;
  excerptOverride?: string;
  imageOverride?: string;
  placedAt: Date;
  updatedAt: Date;
}

/**
 * Homepage section definition
 * Defines a section of the homepage (e.g., Top Stories, Opinion)
 */
export interface HomepageSection {
  id: string;
  name: string;
  zone: PageZone;
  capacity: number;
  stories: PlacedStory[];
  priority: number;
  constraints?: SectionConstraints;
}

/**
 * Homepage edition with timestamp
 * Represents a complete homepage at a point in time
 */
export interface HomepageEdition {
  id: string;
  edition: string;
  publishedAt: Date;
  sections: HomepageSection[];
  metadata: EditionMetadata;
}

/**
 * Section constraints for placement rules
 * Optional rules governing what stories can be placed in a section
 */
export interface SectionConstraints {
  minStories?: number;
  maxStories?: number;
  allowedLabels?: StoryLabel[];
  requiredLabels?: StoryLabel[];
  excludeLabels?: StoryLabel[];
  minScore?: number;
  freshnessHours?: number;
}

/**
 * Edition metadata
 * Additional information about the homepage edition
 */
export interface EditionMetadata {
  createdAt: Date;
  createdBy: string;
  totalStories: number;
  averageScore: number;
  validationPassed: boolean;
  notes?: string;
}

/**
 * Placement decision with reasoning
 * Records why a story was placed in a particular position
 */
export interface PlacementDecision {
  storyId: string;
  zone: PageZone;
  position: number;
  score: number;
  reasoning: string;
  alternatives: PlacementAlternative[];
  timestamp: Date;
}

/**
 * Alternative placement options
 * Other placement options that were considered
 */
export interface PlacementAlternative {
  zone: PageZone;
  position: number;
  score: number;
  reason: string;
}

/**
 * Story action decision
 * Decides what action to take on a story (place, replace, remove)
 */
export interface StoryActionDecision {
  storyId: string;
  action: 'place' | 'replace' | 'remove' | 'hold';
  reason: string;
  confidence: number;
  timestamp: Date;
}

/**
 * Replacement decision details
 * Details for replacing one story with another
 */
export interface ReplacementDecision {
  newStoryId: string;
  oldStoryId: string;
  zone: PageZone;
  position: number;
  reason: string;
  improvementScore: number;
  timestamp: Date;
}

/**
 * Rejected candidate story
 * Stories that were evaluated but not placed
 */
export interface RejectedCandidate {
  storyId: string;
  reason: string;
  score: number;
  timestamp: Date;
}

/**
 * Editorial decision with context
 * Comprehensive record of an editorial decision
 */
export interface EditorialDecision {
  id: string;
  type: 'placement' | 'replacement' | 'removal' | 'hold';
  storyIds: string[];
  zone?: PageZone;
  position?: number;
  reasoning: string;
  confidence: number;
  alternatives: string[];
  rejectedCandidates: RejectedCandidate[];
  timestamp: Date;
  madeBy: 'system' | 'human' | 'hybrid';
}

/**
 * Validation issue
 * Represents a problem found during validation
 */
export interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  zone?: PageZone;
  storyId?: string;
  context?: Record<string, unknown>;
}

/**
 * Validation repair suggestion
 * Suggested fix for a validation issue
 */
export interface ValidationRepair {
  issueCode: string;
  action: string;
  description: string;
  automated: boolean;
  confidence: number;
}

/**
 * Validation report
 * Complete report of homepage validation results
 */
export interface ValidationReport {
  editionId: string;
  passed: boolean;
  issues: ValidationIssue[];
  repairs: ValidationRepair[];
  score: number;
  validatedAt: Date;
  summary: string;
}

/**
 * Editorial memory entry
 * Records editorial context and learning
 */
export interface EditorialMemory {
  id: string;
  type: 'placement' | 'rejection' | 'preference' | 'pattern';
  storyId?: string;
  zone?: PageZone;
  data: Record<string, unknown>;
  confidence: number;
  expiresAt: Date;
  createdAt: Date;
}

/**
 * Manual editorial action
 * Records human editorial interventions
 */
export interface ManualEditorialAction {
  id: string;
  action: 'place' | 'remove' | 'reorder' | 'override';
  storyId: string;
  zone?: PageZone;
  position?: number;
  overrideData?: Record<string, unknown>;
  reason: string;
  editorId: string;
  timestamp: Date;
}

/**
 * Source fetch status
 * Tracks the status of fetching from a source
 */
export interface SourceFetchStatus {
  source: string;
  lastFetch: Date;
  success: boolean;
  itemCount: number;
  errorCount: number;
  lastError?: string;
  fetchDuration: number;
}

/**
 * Manual overrides for editorial decisions
 * Allows human editors to override system decisions
 */
export interface ManualOverrides {
  forcedPlacements: PlacedStory[];
  blockedStories: string[];
  preferredHeadlines: Record<string, string>;
  sectionWeights: Record<string, number>;
  notes: string[];
}

/**
 * Source configuration
 * Configuration for external story sources
 */
export interface SourceConfig {
  name: string;
  type: 'rss' | 'api' | 'webhook' | 'manual';
  url?: string;
  apiKey?: string;
  fetchInterval: number;
  active: boolean;
  weight: number;
  filters?: SourceFilter[];
}

/**
 * Source filter configuration
 * Filters for stories from a source
 */
export interface SourceFilter {
  field: string;
  operator: 'equals' | 'contains' | 'matches' | 'greater_than' | 'less_than';
  value: string | number | boolean;
}

/**
 * Section configuration
 * Configuration for homepage sections
 */
export interface SectionConfig {
  id: string;
  name: string;
  zone: PageZone;
  capacity: number;
  priority: number;
  constraints: SectionConstraints;
  headlineStyle: HeadlineMode;
  showImages: boolean;
  showExcerpts: boolean;
  layout?: string;
}

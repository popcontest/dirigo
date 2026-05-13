#!/usr/bin/env tsx
/**
 * classifyStories.ts - Three-layer story classification model
 *
 * Classifies stories using:
 * 1. Primary Story Class (one of 15)
 * 2. Editorial Angles (array of relevant angles)
 * 3. Page Labels (array: BREAKING, DEVELOPING, WEIRD, etc.)
 *
 * Input: HH-clustered.json
 * Output: HH-classified.json
 */

import fs from 'fs';
import path from 'path';

// ============================================================================
// Types
// ============================================================================

interface ClusteredStory {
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
  rawCategory?: string;
  initialSectionHint?: string;
  imageUrl?: string;
  dedupeMetadata: {
    duplicatesRemoved: number;
    duplicateSources: string[];
    dedupeReason?: string;
    keptAs: 'primary' | 'alternate';
  };
  storyClusterId?: string;
}

interface ClassifiedStory extends ClusteredStory {
  storyClass: StoryClass;
  editorialAngles: EditorialAngle[];
  labels: PageLabel[];
  confidence: number;
  likelySections: string[];
  bestFitZones: Zone[];
  classificationReason: string;
}

type StoryClass =
  | 'MAJOR_BREAKING'
  | 'URGENT_PUBLIC_SAFETY'
  | 'WEATHER_POWER_ALARM'
  | 'POLITICAL_CONFLICT'
  | 'INSTITUTIONAL_FAILURE'
  | 'TAXPAYER_MONEY'
  | 'COURTS_COPS'
  | 'SCHOOLS_TOWN_HALLS'
  | 'LOCAL_WEIRD'
  | 'MAINE_IDENTITY'
  | 'ELITE_CLASS_FRICTION'
  | 'SOFT_CLICKABLE'
  | 'OPINION'
  | 'DOCUMENTS_RECORDS'
  | 'FILLER';

type EditorialAngle =
  | 'SECRECY'
  | 'TAXPAYER_ANGER'
  | 'LOCAL_REBELLION'
  | 'DOCUMENT_TRAIL'
  | 'FOLLOW_THE_MONEY'
  | 'PUBLIC_SAFETY'
  | 'ENVIRONMENTAL'
  | 'HUMAN_INTEREST'
  | 'GOVERNMENT_OVERREACH'
  | 'ACCOUNTABILITY';

type PageLabel =
  | 'BREAKING'
  | 'DEVELOPING'
  | 'ALERT'
  | 'WEIRD'
  | 'STATEHOUSE'
  | 'INVESTIGATIVE'
  | 'EXPLAIN'
  | 'OPINION'
  | 'OBIT'
  | 'SPORTS'
  | 'CULTURE'
  | 'DOCUMENTS';

type Zone =
  | 'ZONE_ABOVE_LOGO'
  | 'ZONE_TOP_STRIP'
  | 'ZONE_SPLASH'
  | 'ZONE_SECONDARY_SPLASH'
  | 'ZONE_LEFT_COLUMN_LEAD'
  | 'ZONE_CENTER_COLUMN_LEAD'
  | 'ZONE_RIGHT_COLUMN_LEAD'
  | 'ZONE_SECTION_LEAD'
  | 'ZONE_NORMAL_LINK';

interface EditorialRules {
  classes: Record<string, string[]>;
  angles: Record<string, string[]>;
}

interface SourceConfig {
  id: string;
  name: string;
  defaultSection: string;
  type: string;
}

interface ClassificationStats {
  totalProcessed: number;
  classificationBreakdown: Record<StoryClass, number>;
  averageConfidence: number;
  labelDistribution: Record<PageLabel, number>;
  angleDistribution: Record<EditorialAngle, number>;
}

// ============================================================================
// Configuration
// ============================================================================

const STORY_CLASS_KEYWORDS: Record<StoryClass, string[]> = {
  MAJOR_BREAKING: [
    'breaking',
    'breaking news',
    'just in',
    'developing',
    'emergency',
    'major',
    'historic',
    'unprecedented',
    'crisis',
    'alert',
    'deadly',
    'fatal',
    'killed',
    'died',
    'death',
    'attack',
    'shooting',
    'explosion',
    'collapse',
    'shutdown',
    'scandal',
    'resigns',
    'arrested',
    'indicted'
  ],
  URGENT_PUBLIC_SAFETY: [
    'warning',
    'watch',
    'alert',
    'evacuation',
    'emergency',
    'public safety',
    'danger',
    'threat',
    'amber alert',
    'silver alert',
    'missing',
    'kidnapping',
    'assault',
    'murder',
    'homicide',
    'death investigation',
    'plane crash',
    'accident',
    'injured',
    'hospitalized',
    'critical condition'
  ],
  WEATHER_POWER_ALARM: [
    'warning',
    'watch',
    'storm',
    "nor'easter",
    'flood',
    'flash flood',
    'ice storm',
    'power outage',
    'outage',
    'power',
    'electricity',
    'cmp',
    'versant',
    'high wind',
    'wind',
    'coastal flooding',
    'blizzard',
    'snow',
    'winter storm',
    'tornado',
    'severe weather',
    'temperature',
    'heat advisory',
    'cold',
    'freeze'
  ],
  POLITICAL_CONFLICT: [
    'election',
    'vote',
    'ballot',
    'referendum',
    'campaign',
    'candidate',
    'debate',
    'rally',
    'endorsement',
    'primary',
    'general election',
    'voters',
    'poll',
    'republican',
    'democrat',
    'independent',
    'gop',
    'dnc',
    'susan collins',
    'angus king',
    'janet mills',
    'senate',
    'congress',
    'legislature',
    'governor',
    'mayor',
    'council',
    'partisan',
    'divided',
    'controversy'
  ],
  INSTITUTIONAL_FAILURE: [
    'resigns',
    'resignation',
    'stepping down',
    'ousted',
    'fired',
    'investigation',
    'audit',
    'lawsuit',
    'sued',
    'misconduct',
    'failed',
    'failure',
    'cover-up',
    'ethics',
    'conflict of interest',
    'backlog',
    'scandal',
    'corruption',
    'abuse',
    'harassment',
    'discrimination',
    'whistleblower',
    'mismanagement'
  ],
  TAXPAYER_MONEY: [
    'tax increase',
    'property tax',
    'tax hike',
    'taxes',
    'bond',
    'budget',
    'referendum',
    'school budget',
    'assessment',
    'shortfall',
    'deficit',
    'spending',
    'cost overrun',
    'million',
    'billion',
    'funding',
    'appropriation',
    'grant',
    'loan',
    'taxpayer',
    'municipal budget',
    'school spending',
    'city council'
  ],
  COURTS_COPS: [
    'arrest',
    'arrested',
    'charged',
    'indicted',
    'convicted',
    'sentenced',
    'pleaded guilty',
    'verdict',
    'trial',
    'court',
    'judge',
    'prosecutor',
    'defense',
    'lawsuit',
    'sued',
    'settlement',
    'police',
    'sheriff',
    'warden',
    'investigation',
    'evidence',
    'crime',
    'criminal',
    'felony',
    'misdemeanor',
    'prison',
    'jail'
  ],
  SCHOOLS_TOWN_HALLS: [
    'school board',
    'school committee',
    'town council',
    'city council',
    'selectboard',
    'select board',
    'town meeting',
    'public hearing',
    'budget',
    'tax',
    'school budget',
    ' superintendent',
    'principal',
    'teacher',
    'education',
    'school',
    'town hall',
    'city hall',
    'municipal',
    'ordinance',
    'zoning',
    'planning board',
    'councilor'
  ],
  LOCAL_WEIRD: [
    'moose',
    'lobster',
    'ufo',
    'ufos',
    'cryptid',
    'bigfoot',
    'naked',
    'bizarre',
    'strange',
    'mystery',
    'mysterious',
    'washed ashore',
    'found in',
    'bear',
    'odd',
    'weird',
    'unusual',
    'quirky',
    'offbeat',
    'strange',
    'bizarre',
    'viral',
    'surprising',
    'shocking',
    'baffling'
  ],
  MAINE_IDENTITY: [
    'maine',
    'mainer',
    'mainers',
    'vacationland',
    'down east',
    'downeast',
    'acadia',
    'mount desert island',
    'bar harbor',
    'portland',
    'bangor',
    'augusta',
    'lewiston',
    'auburn',
    'old port',
    'lobster',
    'blueberries',
    'potatoes',
    'potato',
    'lumber',
    'timber',
    'fishing',
    'sailing',
    'hiking',
    'camping',
    'wildlife',
    'coast',
    'coastal',
    'island',
    'islands'
  ],
  ELITE_CLASS_FRICTION: [
    'luxury',
    'wealthy',
    'millionaire',
    'billionaire',
    'developer',
    'real estate',
    'gentrification',
    'affordable housing',
    'housing crisis',
    'inequality',
    'disparity',
    'rich',
    'poor',
    'class',
    'elite',
    'upscale',
    'high-end',
    'exclusive',
    'private club',
    'country club',
    'yacht',
    'mansion',
    'estate'
  ],
  SOFT_CLICKABLE: [
    'best',
    'top',
    'guide',
    'how to',
    'tips',
    'tricks',
    'secrets',
    'hidden gems',
    'must-see',
    'must read',
    'check out',
    'you need to know',
    'revealed',
    'announced',
    'coming soon',
    'opens',
    'launching',
    'new',
    'features',
    'profile',
    'meet',
    'getting to know',
    'celebration',
    'festival',
    'concert',
    'event',
    'restaurant',
    'food',
    'recipe',
    'chef',
    'music',
    'art',
    'culture'
  ],
  OPINION: [
    'opinion',
    'editorial',
    'column',
    'commentary',
    'perspective',
    'viewpoint',
    'letter',
    'op-ed',
    'guest column',
    'analysis',
    'criticism',
    'praise',
    'endorsement',
    'argument',
    'case for',
    'case against',
    'should',
    'must',
    'ought to',
    'time to',
    'need to',
    'we need',
    'here\'s why',
    'why',
    'what',
    'how'
  ],
  DOCUMENTS_RECORDS: [
    'agenda',
    'minutes',
    'packet',
    'filing',
    'report',
    'records',
    'public notice',
    'audit',
    'contract',
    'court filing',
    'inspection',
    'foaa',
    'public records',
    'freedom of access',
    'meeting notice',
    'budget document',
    'financial statement',
    'transcript',
    'deposition',
    'affidavit',
    'docket',
    'brief'
  ],
  FILLER: [
    'obituary',
    'death notice',
    'in memoriam',
    'birth announcement',
    'wedding announcement',
    'engagement',
    'anniversary',
    'social brief',
    'club news',
    'reunion',
    'class notes',
    'alumni',
    'fundraiser',
    'benefit',
    'donation',
    'grant awarded',
    'hire',
    'hired',
    'appointed',
    'promotion',
    'retirement',
    'outlook',
    'forecast',
    'preview',
    'review'
  ]
};

const ANGLE_KEYWORDS: Record<EditorialAngle, string[]> = {
  SECRECY: [
    'closed-door',
    'executive session',
    'undisclosed',
    'secret',
    'hidden',
    'records request',
    'refused to release',
    'withheld',
    'confidential',
    'private',
    'not released',
    'declined to comment',
    'no comment',
    'behind closed doors'
  ],
  TAXPAYER_ANGER: [
    'property tax',
    'tax hike',
    'tax increase',
    'assessment',
    'bond',
    'budget increase',
    'cost overrun',
    'shortfall',
    'deficit',
    'taxpayer',
    'taxes',
    'spending',
    'waste',
    'overspending',
    'rate increase',
    'mill rate',
    'valuation'
  ],
  LOCAL_REBELLION: [
    'residents push back',
    'parents object',
    'voters reject',
    'petition',
    'packed meeting',
    'public backlash',
    'protest',
    'rally',
    'demonstration',
    'opposition',
    'concerns raised',
    'critics say',
    'opponents',
    'controversy',
    'pushback',
    'outcry'
  ],
  DOCUMENT_TRAIL: [
    'audit',
    'report',
    'filing',
    'agenda',
    'packet',
    'minutes',
    'contract',
    'public records',
    'foaa',
    'freedom of access',
    'court document',
    'inspection',
    'records',
    'transcript',
    'docket'
  ],
  FOLLOW_THE_MONEY: [
    'contract',
    'donor',
    'donation',
    'salary',
    'grant',
    'spending',
    'budget',
    'campaign finance',
    'developer',
    'funding',
    'investment',
    'million',
    'billion',
    'cost',
    'price',
    'paid',
    'pays',
    'financial',
    'revenue',
    'profit',
    'income'
  ],
  PUBLIC_SAFETY: [
    'safety',
    'danger',
    'threat',
    'risk',
    'hazard',
    'emergency',
    'warning',
    'alert',
    'accident',
    'crash',
    'collision',
    'injured',
    'killed',
    'died',
    'death',
    'crime',
    'arrest',
    'police',
    'investigation',
    'victim',
    'assault',
    'violence'
  ],
  ENVIRONMENTAL: [
    'environment',
    'climate',
    'pollution',
    'emissions',
    'conservation',
    'wildlife',
    'habitat',
    'water quality',
    'air quality',
    'dam',
    'river',
    'lake',
    'ocean',
    'coast',
    'forest',
    'wetland',
    'species',
    'endangered',
    'protected',
    'regulation',
    'permits'
  ],
  HUMAN_INTEREST: [
    'story',
    'journey',
    'struggle',
    'triumph',
    'overcoming',
    'inspiring',
    'heartbreaking',
    'heartwarming',
    'community',
    'neighbors',
    'family',
    'life',
    'lives',
    'love',
    'loss',
    'hope',
    'dream',
    'passion',
    'dedication',
    'volunteer',
    'helping'
  ],
  GOVERNMENT_OVERREACH: [
    'overreach',
    'mandate',
    'requirement',
    'forced',
    'ordered',
    'regulation',
    'banned',
    'prohibited',
    'fined',
    'penalty',
    'enforcement',
    'compliance',
    'inspection',
    'government',
    'state',
    'federal',
    'authority',
    'power'
  ],
  ACCOUNTABILITY: [
    'accountability',
    'responsible',
    'blame',
    'fault',
    'failed',
    'failure',
    'negligence',
    'misconduct',
    'ethics',
    'investigation',
    'audit',
    'review',
    'oversight',
    'monitoring',
    'transparency',
    'answer for',
    'explain',
    'justified'
  ]
};

const LABEL_TRIGGERS: Record<PageLabel, string[]> = {
  BREAKING: ['breaking', 'breaking news', 'just in', 'alert', 'emergency', 'developing'],
  DEVELOPING: ['developing', 'ongoing', 'continues', 'updated', 'update', 'more on'],
  ALERT: ['warning', 'watch', 'advisory', 'alert', 'urgent', 'immediate danger'],
  WEIRD: ['weird', 'bizarre', 'strange', 'odd', 'unusual', 'mystery', 'mysterious', 'ufo', 'moose', 'naked'],
  STATEHOUSE: ['senate', 'house', 'legislature', 'lawmaker', 'legislation', 'bill', 'augusta', 'state house', 'statehouse'],
  INVESTIGATIVE: ['investigation', 'investigated', 'reviewed', 'examined', 'found', 'revealed', 'uncovered', 'report'],
  EXPLAIN: ['explainer', 'explains', 'explained', 'what to know', 'what you need to know', 'guide', 'q&a', 'faq'],
  OPINION: ['opinion', 'editorial', 'column', 'commentary', 'letter', 'op-ed', 'viewpoint', 'perspective'],
  OBIT: ['obituary', 'died', 'death', 'passes away', 'passed away', 'survived by', 'memorial', 'remembers'],
  SPORTS: ['sports', 'game', 'team', 'score', 'wins', 'losses', 'playoff', 'championship', 'coach', 'player', 'season'],
  CULTURE: ['concert', 'festival', 'art', 'music', 'theater', 'film', 'movie', 'culture', 'food', 'restaurant', 'chef'],
  DOCUMENTS: ['agenda', 'minutes', 'packet', 'filing', 'records', 'report', 'audit', 'contract']
};

// ============================================================================
// Utility Functions
// ============================================================================

function createOutputDir(): void {
  const outputDir = path.join(process.cwd(), 'content', 'generated');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
}

function loadClusteredStories(): ClusteredStory[] {
  const inputPath = path.join(process.cwd(), 'content', 'inbox', '2026-05-12', '19-clustered.json');

  if (!fs.existsSync(inputPath)) {
    console.error(`Error: Clustered stories file not found at ${inputPath}`);
    process.exit(1);
  }

  const data = fs.readFileSync(inputPath, 'utf-8');
  return JSON.parse(data);
}

function loadEditorialRules(): EditorialRules {
  const rulesPath = path.join(process.cwd(), 'content', 'config', 'editorialRules.json');

  if (!fs.existsSync(rulesPath)) {
    console.warn(`Warning: Editorial rules not found at ${rulesPath}, using built-in rules`);
    return { classes: {}, angles: {} };
  }

  const data = fs.readFileSync(rulesPath, 'utf-8');
  return JSON.parse(data);
}

function loadSources(): SourceConfig[] {
  const sourcesPath = path.join(process.cwd(), 'content', 'config', 'sources.json');

  if (!fs.existsSync(sourcesPath)) {
    return [];
  }

  const data = fs.readFileSync(sourcesPath, 'utf-8');
  const config = JSON.parse(data);
  return config.sources || [];
}

function normalizeText(text: string): string {
  return text.toLowerCase().trim();
}

function countKeywordMatches(text: string, keywords: string[]): number {
  const normalized = normalizeText(text);
  let count = 0;

  for (const keyword of keywords) {
    const normalizedKeyword = normalizeText(keyword);
    // Count both whole word and partial matches
    const regex = new RegExp(normalizedKeyword, 'gi');
    const matches = normalized.match(regex);
    if (matches) {
      count += matches.length;
    }
  }

  return count;
}

// ============================================================================
// Classification Logic
// ============================================================================

function classifyStory(
  story: ClusteredStory,
  editorialRules: EditorialRules,
  sources: SourceConfig[]
): ClassifiedStory {
  const headline = story.sourceHeadline || '';
  const summary = story.summary || '';
  const category = story.rawCategory || '';
  const combinedText = `${headline} ${summary} ${category}`.toLowerCase();

  // Score each story class
  const classScores: Record<StoryClass, number> = {} as Record<StoryClass, number>;

  for (const [storyClass, keywords] of Object.entries(STORY_CLASS_KEYWORDS)) {
    let score = countKeywordMatches(combinedText, keywords);

    // Boost score based on keyword importance (exact matches get more weight)
    for (const keyword of keywords) {
      if (headline.toLowerCase().includes(keyword.toLowerCase())) {
        score += 2; // Headline matches are worth more
      }
    }

    classScores[storyClass as StoryClass] = score;
  }

  // Add rules from editorialRules.json if available
  if (editorialRules.classes) {
    for (const [className, keywords] of Object.entries(editorialRules.classes)) {
      const score = countKeywordMatches(combinedText, keywords);
      if (classScores[className as StoryClass] !== undefined) {
        classScores[className as StoryClass] += score;
      }
    }
  }

  // Select primary story class (highest score)
  let primaryClass: StoryClass = 'FILLER';
  let highestScore = 0;

  for (const [storyClass, score] of Object.entries(classScores)) {
    if (score > highestScore) {
      highestScore = score;
      primaryClass = storyClass as StoryClass;
    }
  }

  // Fallback to FILLER if no clear classification
  if (highestScore === 0) {
    primaryClass = 'FILLER';
  }

  // Detect editorial angles
  const angles: EditorialAngle[] = [];
  for (const [angle, keywords] of Object.entries(ANGLE_KEYWORDS)) {
    const matches = countKeywordMatches(combinedText, keywords);
    if (matches > 0) {
      angles.push(angle as EditorialAngle);
    }
  }

  // Add angles from editorialRules.json if available
  if (editorialRules.angles) {
    for (const [angleName, keywords] of Object.entries(editorialRules.angles)) {
      const matches = countKeywordMatches(combinedText, keywords);
      if (matches > 0 && !angles.includes(angleName as EditorialAngle)) {
        angles.push(angleName as EditorialAngle);
      }
    }
  }

  // Detect page labels
  const labels: PageLabel[] = [];
  for (const [label, triggers] of Object.entries(LABEL_TRIGGERS)) {
    for (const trigger of triggers) {
      if (combinedText.includes(trigger.toLowerCase())) {
        if (!labels.includes(label as PageLabel)) {
          labels.push(label as PageLabel);
        }
      }
    }
  }

  // Add opinion label based on category
  if (category.toLowerCase().includes('opinion') ||
      category.toLowerCase().includes('column') ||
      category.toLowerCase().includes('letter')) {
    if (!labels.includes('OPINION')) {
      labels.push('OPINION');
    }
  }

  // Add obit label
  if (category.toLowerCase().includes('obit') ||
      category.toLowerCase().includes('death')) {
    if (!labels.includes('OBIT')) {
      labels.push('OBIT');
    }
  }

  // Calculate confidence score (0-100)
  const confidence = Math.min(100, Math.round((highestScore / 5) * 100));

  // Determine likely sections based on source and class
  const likelySections: string[] = [];

  // Add source's default section
  const sourceConfig = sources.find(s => s.id === story.sourceId);
  if (sourceConfig?.defaultSection) {
    likelySections.push(sourceConfig.defaultSection);
  }

  // Add initial section hint if available
  if (story.initialSectionHint && !likelySections.includes(story.initialSectionHint)) {
    likelySections.push(story.initialSectionHint);
  }

  // Determine best-fit zones based on story class
  const bestFitZones: Zone[] = determineBestFitZones(primaryClass, confidence, labels);

  // Generate classification reason
  const topKeywords = Object.entries(STORY_CLASS_KEYWORDS[primaryClass] || [])
    .filter(([_, kw]) => combinedText.includes(kw.toLowerCase()))
    .slice(0, 3)
    .map(([_, kw]) => kw);

  const classificationReason = `Classified as ${primaryClass} (confidence: ${confidence}%) based on keywords: ${topKeywords.join(', ') || 'no clear matches'}`;

  return {
    ...story,
    storyClass: primaryClass,
    editorialAngles: angles,
    labels,
    confidence,
    likelySections,
    bestFitZones,
    classificationReason
  };
}

function determineBestFitZones(
  storyClass: StoryClass,
  confidence: number,
  labels: PageLabel[]
): Zone[] {
  const zones: Zone[] = [];

  // High-confidence major stories get premium placement
  if (confidence >= 80) {
    switch (storyClass) {
      case 'MAJOR_BREAKING':
      case 'URGENT_PUBLIC_SAFETY':
        zones.push('ZONE_ABOVE_LOGO', 'ZONE_TOP_STRIP', 'ZONE_SPLASH');
        break;
      case 'WEATHER_POWER_ALARM':
        zones.push('ZONE_TOP_STRIP', 'ZONE_SPLASH');
        break;
      case 'POLITICAL_CONFLICT':
      case 'INSTITUTIONAL_FAILURE':
        zones.push('ZONE_SPLASH', 'ZONE_LEFT_COLUMN_LEAD');
        break;
      default:
        zones.push('ZONE_LEFT_COLUMN_LEAD', 'ZONE_CENTER_COLUMN_LEAD');
    }
  } else if (confidence >= 60) {
    // Medium confidence
    zones.push('ZONE_SECTION_LEAD', 'ZONE_LEFT_COLUMN_LEAD');
  } else {
    // Lower confidence
    zones.push('ZONE_NORMAL_LINK');
  }

  // Adjust based on labels
  if (labels.includes('BREAKING') || labels.includes('ALERT')) {
    if (!zones.includes('ZONE_ABOVE_LOGO') && confidence >= 70) {
      zones.push('ZONE_ABOVE_LOGO');
    }
  }

  if (labels.includes('WEIRD')) {
    // Weird stories go to right column or normal links
    zones.filter(z => z !== 'ZONE_ABOVE_LOGO' && z !== 'ZONE_SPLASH');
    if (!zones.includes('ZONE_RIGHT_COLUMN_LEAD')) {
      zones.push('ZONE_RIGHT_COLUMN_LEAD');
    }
  }

  if (labels.includes('OPINION') || labels.includes('OBIT')) {
    // Opinion and obits stay in right column or normal
    return zones.filter(z =>
      z === 'ZONE_RIGHT_COLUMN_LEAD' ||
      z === 'ZONE_NORMAL_LINK'
    );
  }

  return zones;
}

function generateStats(stories: ClassifiedStory[]): ClassificationStats {
  const classificationBreakdown: Record<StoryClass, number> = {} as Record<StoryClass, number>;
  const labelDistribution: Record<PageLabel, number> = {} as Record<PageLabel, number>;
  const angleDistribution: Record<EditorialAngle, number> = {} as Record<EditorialAngle, number>;

  let totalConfidence = 0;

  for (const story of stories) {
    // Count story classes
    classificationBreakdown[story.storyClass] = (classificationBreakdown[story.storyClass] || 0) + 1;

    // Count labels
    for (const label of story.labels) {
      labelDistribution[label] = (labelDistribution[label] || 0) + 1;
    }

    // Count angles
    for (const angle of story.editorialAngles) {
      angleDistribution[angle] = (angleDistribution[angle] || 0) + 1;
    }

    totalConfidence += story.confidence;
  }

  return {
    totalProcessed: stories.length,
    classificationBreakdown,
    averageConfidence: Math.round(totalConfidence / stories.length),
    labelDistribution,
    angleDistribution
  };
}

// ============================================================================
// Main
// ============================================================================

function main() {
  console.log('📊 Story Classifier - Three-Layer Classification Model\n');

  // Load data
  console.log('Loading clustered stories...');
  const stories = loadClusteredStories();
  console.log(`  ✓ Loaded ${stories.length} stories`);

  console.log('Loading editorial rules...');
  const editorialRules = loadEditorialRules();
  console.log(`  ✓ Loaded editorial rules`);

  console.log('Loading source configuration...');
  const sources = loadSources();
  console.log(`  ✓ Loaded ${sources.length} source configurations`);

  // Classify stories
  console.log('\nClassifying stories...');
  const classifiedStories: ClassifiedStory[] = [];

  for (const story of stories) {
    const classified = classifyStory(story, editorialRules, sources);
    classifiedStories.push(classified);
  }

  console.log(`  ✓ Classified ${classifiedStories.length} stories`);

  // Generate statistics
  const stats = generateStats(classifiedStories);

  // Display results
  console.log('\n📈 Classification Results:');
  console.log(`  Total stories: ${stats.totalProcessed}`);
  console.log(`  Average confidence: ${stats.averageConfidence}%`);

  console.log('\n  Story Class Breakdown:');
  for (const [storyClass, count] of Object.entries(stats.classificationBreakdown).sort(
    (a, b) => b[1] - a[1]
  )) {
    const percentage = ((count / stats.totalProcessed) * 100).toFixed(1);
    console.log(`    ${storyClass}: ${count} (${percentage}%)`);
  }

  console.log('\n  Top Editorial Angles:');
  const topAngles = Object.entries(stats.angleDistribution)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  for (const [angle, count] of topAngles) {
    console.log(`    ${angle}: ${count}`);
  }

  console.log('\n  Top Page Labels:');
  const topLabels = Object.entries(stats.labelDistribution)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  for (const [label, count] of topLabels) {
    console.log(`    ${label}: ${count}`);
  }

  // Show examples
  console.log('\n📰 Classification Examples:');
  const examples = classifiedStories.slice(0, 5);
  for (const story of examples) {
    console.log(`\n  "${story.sourceHeadline.substring(0, 80)}..."`);
    console.log(`    Class: ${story.storyClass}`);
    console.log(`    Angles: ${story.editorialAngles.join(', ') || 'none'}`);
    console.log(`    Labels: ${story.labels.join(', ') || 'none'}`);
    console.log(`    Confidence: ${story.confidence}%`);
    console.log(`    Zones: ${story.bestFitZones.join(', ') || 'none'}`);
  }

  // Save results
  createOutputDir();
  const outputPath = path.join(process.cwd(), 'content', 'generated', 'HH-classified.json');
  fs.writeFileSync(outputPath, JSON.stringify(classifiedStories, null, 2));
  console.log(`\n✓ Saved classified stories to: ${outputPath}`);

  // Save stats
  const statsPath = path.join(process.cwd(), 'content', 'generated', 'classification-stats.json');
  fs.writeFileSync(statsPath, JSON.stringify(stats, null, 2));
  console.log(`✓ Saved classification stats to: ${statsPath}`);

  console.log('\n✅ Classification complete!');
}

// Run if called directly
if (require.main === module) {
  main();
}

export { classifyStory, ClassifiedStory, StoryClass, EditorialAngle, PageLabel, Zone };

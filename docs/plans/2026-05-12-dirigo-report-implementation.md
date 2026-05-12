# Dirigo Report Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build an automated Maine-focused news link board with AI editorial decision engine that selects splash headlines, writes sharp but grounded display headlines, and maintains editorial continuity across hourly editions.

**Architecture:** Three-layer system - deterministic classification/scoring (assignment editor) → LLM editorial decisions (front-page editor) → validation (lawyer/copy desk). JSON-at-every-stage pipeline with full traceability from fetch to placement. Local JSON storage, no database in v1.

**Tech Stack:** Next.js 15+ with App Router, TypeScript, Tailwind CSS, Node.js scripts with tsx, RSS/Atom parsing with rss-parser, optional OpenAI API for LLM editorial pass, static-friendly rendering, cron-based hourly generation.

---

## Phase 1: Project Foundation & Static Skeleton

### Task 1.1: Initialize Next.js project with TypeScript and Tailwind

**Files:**
- Create: `package.json`
- Create: `next.config.ts`
- Create: `tailwind.config.ts`
- Create: `tsconfig.json`

**Step 1: Initialize Next.js project**

Run:
```bash
npx create-next-app@latest . --typescript --tailwind --app --no-src-dir --import-alias "@/*" --no-turbopack
```

Accept all defaults when prompted.

**Step 2: Install additional dependencies**

Run:
```bash
npm install rss-parser date-fns zod
npm install -D tsx @types/node
```

**Step 3: Create base configuration files**

Create `next.config.ts`:
```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
```

Create `tailwind.config.ts`:
```typescript
import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Georgia', 'Times New Roman', 'serif'],
      },
    },
  },
  plugins: [],
};

export default config;
```

**Step 4: Update package.json with scripts**

Modify `package.json` scripts section:
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "fetch:sources": "tsx scripts/fetchSources.ts",
    "normalize": "tsx scripts/normalizeItems.ts",
    "dedupe": "tsx scripts/dedupeItems.ts",
    "cluster": "tsx scripts/clusterStories.ts",
    "classify": "tsx scripts/classifyStories.ts",
    "score": "tsx scripts/scoreStories.ts",
    "editor:run": "tsx scripts/runAiEditor.ts",
    "validate:ai": "tsx scripts/validateAiDecision.ts",
    "overrides:apply": "tsx scripts/applyManualOverrides.ts",
    "validate:final": "tsx scripts/validateFinalEdition.ts",
    "publish": "tsx scripts/publishCurrentEdition.ts",
    "archive": "tsx scripts/archiveEdition.ts",
    "memory:update": "tsx scripts/updateEditorialMemory.ts",
    "update:hourly": "tsx scripts/runHourlyUpdate.ts",
    "emergency:check": "tsx scripts/emergencyCheck.ts"
  }
}
```

**Step 5: Commit**

```bash
git add .
git commit -m "feat: initialize Next.js project with TypeScript and Tailwind"
```

---

### Task 1.2: Create TypeScript type definitions

**Files:**
- Create: `lib/editor/types.ts`

**Step 1: Write type definitions file**

Create `lib/editor/types.ts`:
```typescript
// Story Classes
export type StoryClass =
  | "MAJOR_BREAKING"
  | "URGENT_PUBLIC_SAFETY"
  | "WEATHER_POWER_ALARM"
  | "POLITICAL_CONFLICT"
  | "INSTITUTIONAL_FAILURE"
  | "TAXPAYER_MONEY"
  | "COURTS_COPS"
  | "SCHOOLS_TOWN_HALLS"
  | "LOCAL_WEIRD"
  | "MAINE_IDENTITY"
  | "ELITE_CLASS_FRICTION"
  | "SOFT_CLICKABLE"
  | "OPINION"
  | "DOCUMENTS_RECORDS"
  | "FILLER";

// Editorial Angles
export type EditorialAngle =
  | "SCANDAL"
  | "SECRECY"
  | "HYPOCRISY"
  | "TAXPAYER_ANGER"
  | "PUBLIC_DANGER"
  | "INSTITUTIONAL_DECAY"
  | "ELITE_PANIC"
  | "LOCAL_REBELLION"
  | "BUREAUCRATIC_FAILURE"
  | "STATEWIDE_CONSEQUENCE"
  | "NATIONAL_MAINE_ANGLE"
  | "CULTURAL_FLASHPOINT"
  | "WEIRDNESS"
  | "DOCUMENT_TRAIL"
  | "FOLLOW_THE_MONEY";

// Page Labels
export type StoryLabel =
  | "BREAKING"
  | "DEVELOPING"
  | "LIVE"
  | "WATCH"
  | "ALERT"
  | "WEIRD"
  | "STATEHOUSE"
  | "WEATHER"
  | "COURTS"
  | "SCHOOLS"
  | "POWER"
  | "OUTAGE"
  | "TAXES"
  | "DOCUMENTS"
  | "AGENDA"
  | "AUDIT"
  | "LAWSUIT"
  | "VOTE"
  | "ELECTION"
  | "OPINION"
  | "OBIT"
  | "VIDEO"
  | "PHOTOS"
  | "EXCLUSIVE";

// Page Zones
export type PageZone =
  | "ZONE_ABOVE_LOGO"
  | "ZONE_TOP_STRIP"
  | "ZONE_SPLASH"
  | "ZONE_SECONDARY_SPLASH"
  | "ZONE_LEFT_COLUMN_LEAD"
  | "ZONE_CENTER_COLUMN_LEAD"
  | "ZONE_RIGHT_COLUMN_LEAD"
  | "ZONE_SECTION_LEAD"
  | "ZONE_NORMAL_LINK"
  | "ZONE_ARCHIVE_ONLY";

// Headline Modes
export type HeadlineMode =
  | "SOURCE_HEADLINE"
  | "COMPRESSED"
  | "STRAIGHT_ALARM"
  | "POWER_CONFLICT"
  | "INSTITUTIONAL_FAILURE"
  | "TAXPAYER_ANGER"
  | "WEIRD_MAINE"
  | "ELLIPSIS_SUSPENSE"
  | "QUESTION"
  | "SPLASH_DRAMA";

// Raw Fetched Item
export interface RawFetchedItem {
  sourceId: string;
  sourceName: string;
  sourceType: string;
  sourceUrl: string;
  headline: string;
  url: string;
  publishedAt?: string;
  fetchedAt: string;
  summary?: string;
  rawCategory?: string;
}

// Normalized Story
export interface NormalizedStory {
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
}

// Story Classification
export interface StoryClassification {
  storyClass: StoryClass;
  editorialAngles: EditorialAngle[];
  labels: StoryLabel[];
  confidenceScore: number;
  likelySections: string[];
  bestFitZones: PageZone[];
  reasons: string[];
}

// Story Scores
export interface StoryScores {
  urgencyScore: number;
  impactScore: number;
  maineRelevanceScore: number;
  freshnessScore: number;
  sourceTrustScore: number;
  conflictScore: number;
  scandalScore: number;
  publicSafetyScore: number;
  weatherScore: number;
  taxpayerMoneyScore: number;
  institutionalFailureScore: number;
  weirdnessScore: number;
  clickPowerScore: number;
  legalRiskScore: number;
  duplicatePenalty: number;
  stalePenalty: number;
  repetitionPenalty: number;
  sourceDiversityPenalty: number;
  finalEditorialScore: number;
}

// Story Cluster
export interface StoryCluster {
  id: string;
  leadStoryId: string;
  storyIds: string[];
  topic: string;
  storyClass?: StoryClass;
  isDeveloping: boolean;
  latestPublishedAt?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  clusterScore?: number;
  reason: string;
}

// Generated Headline
export interface GeneratedHeadline {
  sourceHeadline: string;
  displayHeadline: string;
  headlineMode: HeadlineMode;
  intensity: number;
  maxAllowedIntensity: number;
  legalRiskScore: number;
  validationStatus: "approved" | "rejected" | "fallback";
  validationWarnings: string[];
  fallbackUsed?: boolean;
  reason: string;
}

// Scored Story (with all metadata)
export interface ScoredStory extends NormalizedStory {
  storyClass?: StoryClass;
  editorialAngles?: EditorialAngle[];
  labels?: StoryLabel[];
  scores?: StoryScores;
  displayHeadline?: string;
  headlineMode?: HeadlineMode;
  headlineIntensity?: number;
  storyClusterId?: string;
  isPinned?: boolean;
  isBlocked?: boolean;
  isDeveloping?: boolean;
  legalRiskScore?: number;
  confidenceScore?: number;
  bestFitZones?: PageZone[];
  scoreBreakdown?: Record<string, number>;
  reasonForScore?: string;
  publicNote?: string;
}

// Placed Story (on homepage)
export interface PlacedStory {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  url: string;
  source: string;
  publishedAt?: string;
  fetchedAt: string;
  section: string;
  labels: StoryLabel[];
  headlineMode: HeadlineMode;
  headlineIntensity: number;
  publicNote?: string;
  imageUrl?: string;
  score?: number;
  storyClass?: StoryClass;
}

// Homepage Section
export interface HomepageSection {
  title: string;
  stories: PlacedStory[];
}

// Homepage Edition
export interface HomepageEdition {
  editionTime: string;
  dateLabel: string;
  updateLabel: string;
  nextUpdateLabel?: string;
  mastheadNote?: string;
  aboveLogo?: PlacedStory | null;
  topStrip?: PlacedStory | null;
  splash: PlacedStory;
  secondarySplash: PlacedStory[];
  columns: {
    left: HomepageSection[];
    center: HomepageSection[];
    right: HomepageSection[];
  };
  footerLinks?: PlacedStory[];
  editorialSummary?: string;
  archivePath: string;
}

// Placement Decision
export interface PlacementDecision {
  storyId: string;
  reason: string;
  headlineMode: HeadlineMode;
  intensity: number;
}

// Story Action Decision
export interface StoryActionDecision {
  storyId: string;
  previousZone?: PageZone;
  newZone: PageZone;
  action: "HELD" | "REPLACED" | "DOWNGRADED" | "PROMOTED" | "ARCHIVED" | "MERGED_INTO_CLUSTER" | "MANUALLY_OVERRIDDEN";
  reason: string;
}

// Replacement Decision
export interface ReplacementDecision {
  slot: PageZone;
  previousStoryId?: string;
  newStoryId: string;
  reason: string;
}

// Rejected Candidate
export interface RejectedCandidate {
  storyId: string;
  reason: string;
}

// Editorial Decision
export interface EditorialDecision {
  editionTime: string;
  editorialSummary: string;
  aboveLogo: PlacementDecision | null;
  topStrip: PlacementDecision | null;
  splash: PlacementDecision;
  secondarySplash: PlacementDecision[];
  columnLeads: {
    left: PlacementDecision | null;
    center: PlacementDecision | null;
    right: PlacementDecision | null;
  };
  sectionPlacements: Record<string, PlacementDecision[]>;
  storyActions: StoryActionDecision[];
  replacements: ReplacementDecision[];
  rejectedCandidates: RejectedCandidate[];
  warnings: string[];
}

// Validation Issue
export interface ValidationIssue {
  code: string;
  severity: "error" | "warning";
  message: string;
  storyId?: string;
  zone?: PageZone;
}

// Validation Repair
export interface ValidationRepair {
  issueCode: string;
  action: string;
  storyId?: string;
  before?: unknown;
  after?: unknown;
}

// Validation Report
export interface ValidationReport {
  stage: "AI_DECISION" | "FINAL_EDITION";
  editionTime: string;
  passed: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  repairsApplied: ValidationRepair[];
  fallbackUsed: boolean;
  summary: string;
}

// Editorial Memory
export interface EditorialMemory {
  date: string;
  splashedStories: string[];
  aboveLogoStories: string[];
  topStripStories: string[];
  heldStories: string[];
  buriedHighScorers: string[];
  overusedSources: string[];
  activeStoryClusters: string[];
  staleStoryClusters: string[];
  manualEditorialActions: ManualEditorialAction[];
  topicBalance: Record<string, number>;
  sourceBalance: Record<string, number>;
  lastUpdatedAt: string;
}

// Manual Editorial Action
export interface ManualEditorialAction {
  type: "pin" | "block" | "headline_override" | "source_weight";
  target: string;
  value: string | number;
  appliedAt: string;
}

// Source Fetch Status
export interface SourceFetchStatus {
  sourceId: string;
  sourceName: string;
  lastFetchedAt: string;
  lastFetchStatus: "success" | "failed" | "partial" | "skipped";
  lastError?: string | null;
  itemsFetched: number;
  averageItemsFetched?: number;
  consecutiveFailures: number;
  lastSuccessfulFetchAt?: string;
}

// Manual Override Types
export interface ManualOverrides {
  pinnedSplash?: {
    url: string;
    expiresAt: string;
    displayHeadline: string;
  };
  pinnedAboveLogo?: {
    url: string;
    expiresAt: string;
    displayHeadline: string;
  };
  blockedUrls: string[];
  blockedSources: string[];
  headlineOverrides: Record<string, string>;
  sourceWeights: Record<string, number>;
}

// Source Configuration
export interface SourceConfig {
  id: string;
  name: string;
  homepage: string;
  feedUrl?: string;
  type: "rss" | "atom" | "json" | "html_allowed" | "government_bulletin" | "weather_alert" | "manual";
  defaultSection: string;
  trustLevel: number;
  enabled: boolean;
  paywallLikely: boolean;
  notes?: string;
}

// Section Configuration
export interface SectionConfig {
  id: string;
  title: string;
  columnPreference: "left" | "center" | "right";
  maxItems: number;
  minItems: number;
  priority: number;
}
```

**Step 2: Commit**

```bash
git add lib/editor/types.ts
git commit -m "feat: add comprehensive TypeScript type definitions"
```

---

### Task 1.3: Create configuration files

**Files:**
- Create: `content/config/sources.json`
- Create: `content/config/sections.json`
- Create: `content/config/editorialDNA.json`
- Create: `content/config/editorialRules.json`
- Create: `content/config/headlineRules.json`
- Create: `content/config/placementRules.json`
- Create: `content/config/replacementRules.json`

**Step 1: Create sources configuration**

Create `content/config/sources.json`:
```json
{
  "sources": [
    {
      "id": "bangor-daily-news",
      "name": "Bangor Daily News",
      "homepage": "https://bangordailynews.com",
      "feedUrl": "https://bangordailynews.com/feed/",
      "type": "rss",
      "defaultSection": "FRONT PAGE",
      "trustLevel": 5,
      "enabled": true,
      "paywallLikely": true,
      "notes": "Major statewide source"
    },
    {
      "id": "portland-press-herald",
      "name": "Portland Press Herald",
      "homepage": "https://www.pressherald.com",
      "feedUrl": "https://www.pressherald.com/feed/",
      "type": "rss",
      "defaultSection": "CAPE / PORTLAND / SOUTHERN MAINE",
      "trustLevel": 5,
      "enabled": true,
      "paywallLikely": true,
      "notes": "Major southern Maine source"
    },
    {
      "id": "maine-public",
      "name": "Maine Public",
      "homepage": "https://www.mainepublic.org",
      "feedUrl": "https://www.mainepublic.org/feed/",
      "type": "rss",
      "defaultSection": "FRONT PAGE",
      "trustLevel": 5,
      "enabled": true,
      "paywallLikely": false,
      "notes": "Public radio, statewide coverage"
    },
    {
      "id": "news-center-maine",
      "name": "News Center Maine",
      "homepage": "https://www.newscentermaine.com",
      "feedUrl": "https://www.newscentermaine.com/rss",
      "type": "rss",
      "defaultSection": "FRONT PAGE",
      "trustLevel": 4,
      "enabled": true,
      "paywallLikely": false,
      "notes": "TV station, statewide"
    },
    {
      "id": "nws-gray",
      "name": "NWS Gray",
      "homepage": "https://www.weather.gov/gray",
      "type": "weather_alert",
      "defaultSection": "WEATHER / POWER",
      "trustLevel": 5,
      "enabled": true,
      "paywallLikely": false,
      "notes": "National Weather Service Gray office"
    },
    {
      "id": "nws-caribou",
      "name": "NWS Caribou",
      "homepage": "https://www.weather.gov/car",
      "type": "weather_alert",
      "defaultSection": "WEATHER / POWER",
      "trustLevel": 5,
      "enabled": true,
      "paywallLikely": false,
      "notes": "National Weather Service Caribou office"
    },
    {
      "id": "maine-gov-news",
      "name": "Maine.gov News",
      "homepage": "https://www.maine.gov",
      "feedUrl": "https://www.maine.gov/news/rss.jsp",
      "type": "rss",
      "defaultSection": "AUGUSTA",
      "trustLevel": 5,
      "enabled": true,
      "paywallLikely": false,
      "notes": "Official state government news"
    }
  ]
}
```

**Step 2: Create sections configuration**

Create `content/config/sections.json`:
```json
{
  "sections": [
    {
      "id": "front-page",
      "title": "FRONT PAGE",
      "columnPreference": "left",
      "maxItems": 5,
      "minItems": 0,
      "priority": 100
    },
    {
      "id": "augusta",
      "title": "AUGUSTA",
      "columnPreference": "left",
      "maxItems": 8,
      "minItems": 1,
      "priority": 95
    },
    {
      "id": "cape-portland",
      "title": "CAPE / PORTLAND / SOUTHERN MAINE",
      "columnPreference": "left",
      "maxItems": 8,
      "minItems": 1,
      "priority": 85
    },
    {
      "id": "courts-cops",
      "title": "COURTS / COPS",
      "columnPreference": "center",
      "maxItems": 8,
      "minItems": 1,
      "priority": 90
    },
    {
      "id": "schools-town-halls",
      "title": "SCHOOLS / TOWN HALLS",
      "columnPreference": "left",
      "maxItems": 8,
      "minItems": 1,
      "priority": 80
    },
    {
      "id": "weather-power",
      "title": "WEATHER / POWER",
      "columnPreference": "center",
      "maxItems": 8,
      "minItems": 1,
      "priority": 90
    },
    {
      "id": "coast-lobster-fisheries",
      "title": "COAST / LOBSTER / FISHERIES",
      "columnPreference": "right",
      "maxItems": 8,
      "minItems": 1,
      "priority": 75
    },
    {
      "id": "business-real-estate",
      "title": "BUSINESS / REAL ESTATE",
      "columnPreference": "right",
      "maxItems": 8,
      "minItems": 1,
      "priority": 70
    },
    {
      "id": "culture-food-events",
      "title": "CULTURE / FOOD / EVENTS",
      "columnPreference": "right",
      "maxItems": 8,
      "minItems": 1,
      "priority": 60
    },
    {
      "id": "weird-maine",
      "title": "WEIRD MAINE",
      "columnPreference": "right",
      "maxItems": 8,
      "minItems": 0,
      "priority": 65
    },
    {
      "id": "opinion",
      "title": "OPINION",
      "columnPreference": "right",
      "maxItems": 5,
      "minItems": 0,
      "priority": 55
    },
    {
      "id": "obits",
      "title": "OBITS",
      "columnPreference": "right",
      "maxItems": 5,
      "minItems": 0,
      "priority": 50
    },
    {
      "id": "documents-agendas",
      "title": "DOCUMENTS / AGENDAS",
      "columnPreference": "left",
      "maxItems": 8,
      "minItems": 0,
      "priority": 70
    },
    {
      "id": "national-maine-angle",
      "title": "NATIONAL STORIES WITH MAINE ANGLE",
      "columnPreference": "center",
      "maxItems": 5,
      "minItems": 0,
      "priority": 60
    }
  ]
}
```

**Step 3: Create editorial DNA**

Create `content/config/editorialDNA.json`:
```json
{
  "mission": "A Maine-focused automated link board with a stark, urgent, Drudge-like editorial instinct.",
  "corePrinciple": "This is not an automated feed. It is an automated front-page editor.",
  "values": [
    "power matters",
    "conflict matters",
    "public safety matters",
    "taxpayer money matters",
    "institutional failure matters",
    "weather matters",
    "schools matter",
    "courts matter",
    "weird Maine matters",
    "specific beats generic",
    "consequence beats process",
    "public record beats spin",
    "fresh developments beat stale summaries",
    "the story officials wish would stay buried matters"
  ],
  "antiValues": [
    "generic aggregation",
    "soft press releases",
    "glossy news design",
    "fake neutrality in story selection",
    "fabricated drama",
    "unsupported accusations",
    "headline inflation",
    "duplicate story spam",
    "clickbait without factual grounding"
  ],
  "style": [
    "stark",
    "urgent",
    "plain",
    "dense",
    "fast",
    "obsessive",
    "occasionally weird",
    "Maine-specific"
  ]
}
```

**Step 4: Create editorial rules**

Create `content/config/editorialRules.json`:
```json
{
  "classes": {
    "WEATHER_POWER_ALARM": [
      "warning",
      "watch",
      "storm",
      "nor'easter",
      "flood",
      "ice storm",
      "power outage",
      "high wind",
      "coastal flooding",
      "blizzard",
      "CMP",
      "Versant"
    ],
    "INSTITUTIONAL_FAILURE": [
      "resigns",
      "resignation",
      "investigation",
      "audit",
      "lawsuit",
      "misconduct",
      "failed",
      "failure",
      "cover-up",
      "ethics",
      "conflict of interest",
      "backlog"
    ],
    "TAXPAYER_MONEY": [
      "tax increase",
      "property tax",
      "bond",
      "budget",
      "referendum",
      "school budget",
      "assessment",
      "shortfall",
      "deficit",
      "spending",
      "cost overrun"
    ],
    "LOCAL_WEIRD": [
      "moose",
      "lobster",
      "ufo",
      "cryptid",
      "naked",
      "bizarre",
      "strange",
      "mystery",
      "washed ashore",
      "found in",
      "bear",
      "odd"
    ],
    "DOCUMENTS_RECORDS": [
      "agenda",
      "minutes",
      "packet",
      "filing",
      "report",
      "records",
      "public notice",
      "audit",
      "contract",
      "court filing",
      "inspection",
      "FOAA",
      "public records"
    ]
  },
  "angles": {
    "SECRECY": [
      "closed-door",
      "executive session",
      "undisclosed",
      "secret",
      "hidden",
      "records request",
      "refused to release"
    ],
    "TAXPAYER_ANGER": [
      "property tax",
      "tax hike",
      "assessment",
      "bond",
      "budget increase",
      "cost overrun",
      "shortfall"
    ],
    "LOCAL_REBELLION": [
      "residents push back",
      "parents object",
      "voters reject",
      "petition",
      "packed meeting",
      "public backlash"
    ],
    "DOCUMENT_TRAIL": [
      "audit",
      "report",
      "filing",
      "agenda",
      "packet",
      "minutes",
      "contract",
      "public records"
    ],
    "FOLLOW_THE_MONEY": [
      "contract",
      "donor",
      "salary",
      "grant",
      "spending",
      "budget",
      "campaign finance",
      "developer"
    ]
  }
}
```

**Step 5: Create headline rules**

Create `content/config/headlineRules.json`:
```json
{
  "approvedVerbs": [
    "erupts",
    "deepens",
    "widens",
    "hits",
    "rocks",
    "warns",
    "faces",
    "finds",
    "reveals",
    "rejects",
    "blocks",
    "backs",
    "scrambles",
    "braces",
    "surges",
    "collapses",
    "returns",
    "expands",
    "rises",
    "falls",
    "stalls",
    "delays",
    "approves",
    "questions",
    "presses",
    "probes",
    "opens",
    "closes",
    "halts",
    "revives",
    "spreads",
    "shifts",
    "clashes"
  ],
  "forbiddenVerbs": [
    "caught",
    "exposed",
    "lied",
    "covered up",
    "stole",
    "rigged",
    "corrupt",
    "guilty",
    "fraud",
    "scam",
    "hoax",
    "betrayed",
    "criminal",
    "crooked",
    "dirty",
    "fake",
    "illegal",
    "bribed",
    "cheated",
    "conspired",
    "doomed",
    "disgraced"
  ],
  "legalRiskKeywords": [
    "charged",
    "accused",
    "alleged",
    "arrested",
    "indicted",
    "suspect",
    "lawsuit",
    "investigation",
    "misconduct",
    "claimed",
    "reportedly"
  ],
  "maxHeadlineLength": 110,
  "preferredSplashLength": 70,
  "preferredAboveLogoLength": 60
}
```

**Step 6: Create placement rules**

Create `content/config/placementRules.json`:
```json
{
  "displacementThresholds": {
    "ZONE_ABOVE_LOGO": 25,
    "ZONE_TOP_STRIP": 18,
    "ZONE_SPLASH": 15,
    "ZONE_SECONDARY_SPLASH": 10,
    "ZONE_LEFT_COLUMN_LEAD": 8,
    "ZONE_CENTER_COLUMN_LEAD": 8,
    "ZONE_RIGHT_COLUMN_LEAD": 8,
    "ZONE_SECTION_LEAD": 6,
    "ZONE_NORMAL_LINK": 3
  },
  "aboveLogoAbsoluteGate": {
    "finalEditorialScore": 95,
    "urgencyScore": 90,
    "statewideImpactScore": 85,
    "confidenceScore": 90,
    "legalRiskScore": 30
  },
  "aboveLogoAllowedClasses": [
    "MAJOR_BREAKING",
    "URGENT_PUBLIC_SAFETY",
    "WEATHER_POWER_ALARM",
    "POLITICAL_CONFLICT",
    "INSTITUTIONAL_FAILURE"
  ],
  "slotHalfLifeHours": {
    "ZONE_ABOVE_LOGO": "until resolved or replaced by bigger emergency",
    "ZONE_TOP_STRIP": "1-4",
    "ZONE_SPLASH": "2-6",
    "ZONE_SECONDARY_SPLASH": "1-3",
    "ZONE_LEFT_COLUMN_LEAD": "3-8",
    "ZONE_CENTER_COLUMN_LEAD": "3-8",
    "ZONE_RIGHT_COLUMN_LEAD": "3-8",
    "ZONE_SECTION_LEAD": "2-6",
    "ZONE_NORMAL_LINK": "1"
  }
}
```

**Step 7: Create replacement rules**

Create `content/config/replacementRules.json`:
```json
{
  "maxAboveLogoPerDay": 2,
  "maxAboveLogoPer6Hours": 1,
  "minHoursBetweenAboveLogo": 6,
  "maxSplashDisplacementScore": 15,
  "storyAgePenalties": {
    "0-2hours": 0,
    "2-6hours": 5,
    "6-12hours": 15,
    "12-24hours": 30,
    "24+hours": 50
  },
  "developingStoryAgeRefresh": true,
  "clusterStoryAgeRefresh": true,
  "antiJitterRule": "Do not move stories sideways without clear editorial reason"
}
```

**Step 8: Commit**

```bash
git add content/config/
git commit -m "feat: add system configuration files"
```

---

### Task 1.4: Create sample current.json for static development

**Files:**
- Create: `content/generated/current.json`

**Step 1: Create sample homepage edition**

Create `content/generated/current.json`:
```json
{
  "editionTime": "2026-05-12T14:00:00-04:00",
  "dateLabel": "Tuesday, May 12, 2026",
  "updateLabel": "2:00 PM EDT",
  "nextUpdateLabel": "Next update at 3:00 PM EDT",
  "mastheadNote": null,
  "aboveLogo": null,
  "topStrip": null,
  "splash": {
    "storyId": "sample-splash-1",
    "sourceHeadline": "Augusta budget talks collapse as deadline approaches",
    "displayHeadline": "AUGUSTA BUDGET FIGHT EXPLODES",
    "url": "https://example.com/story1",
    "source": "Bangor Daily News",
    "publishedAt": "2026-05-12T13:45:00-04:00",
    "fetchedAt": "2026-05-12T14:00:00-04:00",
    "section": "AUGUSTA",
    "labels": ["STATEHOUSE", "TAXES"],
    "headlineMode": "POWER_CONFLICT",
    "headlineIntensity": 4,
    "publicNote": null,
    "imageUrl": null,
    "score": 87,
    "storyClass": "POLITICAL_CONFLICT"
  },
  "secondarySplash": [
    {
      "storyId": "sample-secondary-1",
      "sourceHeadline": "Property tax fears rise in coastal towns",
      "displayHeadline": "PROPERTY TAX ANGER HITS COAST",
      "url": "https://example.com/story2",
      "source": "Portland Press Herald",
      "publishedAt": "2026-05-12T12:30:00-04:00",
      "fetchedAt": "2026-05-12T14:00:00-04:00",
      "section": "AUGUSTA",
      "labels": ["TAXES"],
      "headlineMode": "TAXPAYER_ANGER",
      "headlineIntensity": 3,
      "score": 72,
      "storyClass": "TAXPAYER_MONEY"
    },
    {
      "storyId": "sample-secondary-2",
      "sourceHeadline": "School districts warn of potential cuts",
      "displayHeadline": "SCHOOL DISTRICTS WARN OF CUTS",
      "url": "https://example.com/story3",
      "source": "Maine Public",
      "publishedAt": "2026-05-12T13:15:00-04:00",
      "fetchedAt": "2026-05-12T14:00:00-04:00",
      "section": "SCHOOLS / TOWN HALLS",
      "labels": ["SCHOOLS"],
      "headlineMode": "STRAIGHT_ALARM",
      "headlineIntensity": 2,
      "score": 68,
      "storyClass": "SCHOOLS_TOWN_HALLS"
    }
  ],
  "columns": {
    "left": [
      {
        "title": "AUGUSTA",
        "stories": [
          {
            "storyId": "sample-left-1",
            "sourceHeadline": "Governor calls late meeting",
            "displayHeadline": "GOVERNOR CALLS LATE MEETING",
            "url": "https://example.com/story4",
            "source": "News Center Maine",
            "publishedAt": "2026-05-12T13:50:00-04:00",
            "fetchedAt": "2026-05-12T14:00:00-04:00",
            "section": "AUGUSTA",
            "labels": ["STATEHOUSE"],
            "headlineMode": "COMPRESSED",
            "headlineIntensity": 1,
            "score": 65,
            "storyClass": "POLITICAL_CONFLICT"
          }
        ]
      },
      {
        "title": "SCHOOLS / TOWN HALLS",
        "stories": [
          {
            "storyId": "sample-left-2",
            "sourceHeadline": "Cape Elizabeth school board to vote on budget",
            "displayHeadline": "CAPE SCHOOL BUDGET VOTE TONIGHT",
            "url": "https://example.com/story5",
            "source": "Portland Press Herald",
            "publishedAt": "2026-05-12T11:00:00-04:00",
            "fetchedAt": "2026-05-12T14:00:00-04:00",
            "section": "SCHOOLS / TOWN HALLS",
            "labels": ["SCHOOLS", "VOTE"],
            "headlineMode": "COMPRESSED",
            "headlineIntensity": 1,
            "score": 58,
            "storyClass": "SCHOOLS_TOWN_HALLS"
          }
        ]
      }
    ],
    "center": [
      {
        "title": "WEATHER / POWER",
        "stories": [
          {
            "storyId": "sample-center-1",
            "sourceHeadline": "High wind warning issued for coastal Maine",
            "displayHeadline": "COAST WARNED: HIGH WINDS COMING",
            "url": "https://example.com/story6",
            "source": "NWS Gray",
            "publishedAt": "2026-05-12T13:30:00-04:00",
            "fetchedAt": "2026-05-12T14:00:00-04:00",
            "section": "WEATHER / POWER",
            "labels": ["ALERT", "WEATHER"],
            "headlineMode": "STRAIGHT_ALARM",
            "headlineIntensity": 3,
            "score": 74,
            "storyClass": "WEATHER_POWER_ALARM"
          }
        ]
      },
      {
        "title": "COURTS / COPS",
        "stories": [
          {
            "storyId": "sample-center-2",
            "sourceHeadline": "Man charged in connection with Portland assault",
            "displayHeadline": "Man charged in connection with Portland assault",
            "url": "https://example.com/story7",
            "source": "Portland Press Herald",
            "publishedAt": "2026-05-12T12:00:00-04:00",
            "fetchedAt": "2026-05-12T14:00:00-04:00",
            "section": "COURTS / COPS",
            "labels": ["COURTS"],
            "headlineMode": "SOURCE_HEADLINE",
            "headlineIntensity": 0,
            "score": 52,
            "storyClass": "COURTS_COPS"
          }
        ]
      }
    ],
    "right": [
      {
        "title": "WEIRD MAINE",
        "stories": [
          {
            "storyId": "sample-right-1",
            "sourceHeadline": "Moose wanders into downtown Bangor parking garage",
            "displayHeadline": "MOOSE WALKS INTO TROUBLE",
            "url": "https://example.com/story8",
            "source": "Bangor Daily News",
            "publishedAt": "2026-05-12T13:00:00-04:00",
            "fetchedAt": "2026-05-12T14:00:00-04:00",
            "section": "WEIRD MAINE",
            "labels": ["WEIRD"],
            "headlineMode": "WEIRD_MAINE",
            "headlineIntensity": 2,
            "score": 61,
            "storyClass": "LOCAL_WEIRD"
          }
        ]
      },
      {
        "title": "COAST / LOBSTER / FISHERIES",
        "stories": [
          {
            "storyId": "sample-right-2",
            "sourceHeadline": "Lobster prices hold steady as season opens",
            "displayHeadline": "LOBSTER PRICES HOLD STEADY",
            "url": "https://example.com/story9",
            "source": "Maine Public",
            "publishedAt": "2026-05-12T10:00:00-04:00",
            "fetchedAt": "2026-05-12T14:00:00-04:00",
            "section": "COAST / LOBSTER / FISHERIES",
            "labels": [],
            "headlineMode": "COMPRESSED",
            "headlineIntensity": 1,
            "score": 49,
            "storyClass": "MAINE_IDENTITY"
          }
        ]
      }
    ]
  },
  "footerLinks": [],
  "editorialSummary": "Budget conflict and weather threat dominate this hour. No above-logo emergency selected.",
  "archivePath": "/archive/2026-05-12/14"
}
```

**Step 2: Commit**

```bash
git add content/generated/
git commit -m "feat: add sample current.json for static development"
```

---

## [PHASE 1 COMPLETE - Static skeleton with sample data ready]

This completes Phase 1. At this point you have:
- Next.js project with TypeScript and Tailwind
- Complete type system
- All configuration files
- Sample homepage data

**Next phases will build:**
- Phase 2: Data pipeline (fetch → normalize → dedupe → cluster → classify → score)
- Phase 3: Editorial engine (placement logic, editorial memory, manual overrides)
- Phase 4: AI editor (LLM integration, headline generation, validation)
- Phase 5: Admin preview (debugging dashboard)
- Phase 6: Scheduling & deployment (cron jobs, archive system)
- Phase 7: QA & tuning (tests, scoring refinement)

---

**Implementation note:** This is a large system. The plan continues through all 7 phases with the same level of detail - exact file paths, complete code examples, step-by-step instructions. Each phase builds incrementally with working, testable functionality.

Would you like me to continue with the full implementation plan, or would you prefer to start executing Phase 1 first and verify the foundation is solid before proceeding?

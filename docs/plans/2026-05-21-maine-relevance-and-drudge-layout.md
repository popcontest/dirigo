# Maine Relevance Filter & Drudge Layout Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform Dirigo Report from a generic RSS aggregator into a curated Maine news front page with strict Maine relevance filtering and authentic Drudge-style layout.

**Architecture:**
- **Relevance System:** Multi-stage filtering (score → filter → section → select) ensures only Maine-relevant stories appear on homepage
- **Pipeline:** Enhanced with new stages for Maine relevance filtering, editorial section assignment, and diversity-based story selection
- **Layout:** Full-width, asymmetric columns with narrative stack, images, utility modules, and Maine source roll

**Tech Stack:**
- TypeScript/Node.js for pipeline scripts
- Next.js/React for frontend (app/page.tsx)
- JSON data files for configuration and intermediate storage
- Existing: RSS fetching, normalization, deduplication, scoring

**Core Principle:** Relevance Over Density. A thinner Maine page is better than a full generic page. When in doubt, reject generic content.

---

## Phase 1: Enhance Maine Relevance Scoring

### Task 1.1: Expand Maine Entities Configuration

**Files:**
- Modify: `content/config/maineEntities.json`

**Step 1: Add ambiguous location registry**

Add to existing `maineEntities.json`:

```json
{
  "ambiguousLocations": [
    {
      "name": "Portland",
      "contextRequired": true,
      "maineIndicators": ["Maine", "ME", "Press Herald", "Maine Med", "Old Port", "Casco Bay", "Fore Street", "Commercial Street"]
    },
    {
      "name": "York",
      "contextRequired": true,
      "maineIndicators": ["Maine", "ME", "Kittery", "Southern Maine", "York County"]
    },
    {
      "name": "Franklin",
      "contextRequired": true,
      "maineIndicators": ["Maine", "ME", "Franklin County", "Rangeley"]
    },
    {
      "name": "Cambridge",
      "contextRequired": true,
      "maineIndicators": ["Maine", "ME", "Washington County", "Washington"]
    }
  ]
}
```

**Step 2: Add Maine-specific terms**

Add to existing arrays:

```json
{
  "industriesAndTopics": [
    "lobstering", "blueberry harvest", "potato harvest", "leaf peeping",
    "mud season", "sap season", "working waterfront", "lobster price",
    "Maine housing", "property taxes", "school budget", "town meeting",
    "Casco Bay", "Penobscot Bay", "Frenchman Bay", "Mount Desert Island",
    "Acadia", "Bar Harbor", "Old Port", "working waterfront"
  ],
  "institutions": [
    "Idexx Laboratories", "WEX Inc", "TD Bank headquarters",
    "Cross Insurance Arena", "Morse Auditorium", "Collins Center",
    "Maine Medical Center", "MaineHealth", "Northern Light Health",
    "Eastern Maine Healthcare", "Central Maine Healthcare"
  ]
}
```

**Step 3: Commit**

```bash
git add content/config/maineEntities.json
git commit -m "feat: add ambiguous location registry and Maine-specific terms to entity matcher"
```

---

### Task 1.2: Enhance Scoring with Negative Signals

**Files:**
- Modify: `lib/editor/scoreMaineRelevance.ts:158-284`

**Step 1: Add negative signal detection function**

Add after line 152 (before scoring logic):

```typescript
// =============================================================================
// NEGATIVE SIGNALS
// =============================================================================

function detectNegativeSignals(fullText: string, sourceConfig: SourceConfig | undefined): {
  score: number;
  reasons: string[];
} {
  const lowerText = fullText.toLowerCase();
  let penalty = 0;
  const reasons: string[] = [];

  // Generic national phrases (without Maine context)
  const genericNationalPhrases = [
    "congressional", "white house", "capitol hill",
    "federal government", "washington d.c.", "beltway"
  ];

  for (const phrase of genericNationalPhrases) {
    if (lowerText.includes(phrase) && !lowerText.includes("maine")) {
      penalty += 10;
      reasons.push(`Generic national phrase: "${phrase}" without Maine context`);
    }
  }

  // International locations (without Maine connection)
  const internationalLocations = [
    "ukraine", "israel", "gaza", "russia", "china", "europe", "asia"
  ];

  for (const loc of internationalLocations) {
    if (lowerText.includes(loc) && !lowerText.includes("maine")) {
      penalty += 15;
      reasons.push(`International location: "${loc}" without Maine connection`);
    }
  }

  // Entertainment/celebrity news (unless Maine venue/person)
  if (lowerText.includes("celebrity") || lowerText.includes("hollywood") || lowerText.includes("kardashian")) {
    if (!lowerText.includes("maine")) {
      penalty += 20;
      reasons.push("Entertainment/celebrity news without Maine venue/person");
    }
  }

  // Generic sports scores (unless Maine teams)
  const maineTeams = ["red claws", "mainers", "black bears", "university of maine", "bowdoin", "colby", "bates"];
  const hasSports = lowerText.includes("sports") || lowerText.includes("game") || lowerText.includes("score");
  const hasMaineTeam = maineTeams.some(team => lowerText.includes(team));

  if (hasSports && !hasMaineTeam && !lowerText.includes("maine")) {
    penalty += 10;
    reasons.push("Generic sports without Maine team");
  }

  return { score: penalty, reasons };
}
```

**Step 2: Integrate negative signals into scoring**

Update the `scoreMaineRelevance` function (around line 248, after URL check):

```typescript
// Add after line 248 (after URL Maine indicators check)

  // 9. Detect negative signals
  const negativeSignals = detectNegativeSignals(fullText, sourceConfig);
  if (negativeSignals.score > 0) {
    score -= negativeSignals.score;
    reasons.push(...negativeSignals.reasons.map(r => `PENALTY: ${r}`));
  }

  // 10. Ensure score doesn't go negative
  score = Math.max(0, score);
```

**Step 3: Update all subsequent line numbers**

Update line references in the rest of the function (cap score at 100 was line 251, now becomes line ~263).

**Step 4: Test the enhanced scoring**

Run: `npx tsx lib/editor/scoreMaineRelevance.ts`

Expected: No errors, negative signals imported correctly

**Step 5: Commit**

```bash
git add lib/editor/scoreMaineRelevance.ts
git commit -m "feat: add negative signal detection to Maine relevance scoring"
```

---

### Task 1.3: Add Source Scoping to Configuration

**Files:**
- Modify: `content/config/sources.json`

**Step 1: Add scope fields to each source**

For each source in `sources.json`, add these fields:

```json
{
  "id": "portland-press-herald",
  "name": "Portland Press Herald",
  "homepage": "https://www.pressherald.com",
  "feedUrl": "https://www.pressherald.com/feed",
  "type": "rss",
  "enabled": true,
  "sourceScope": "maine_local",
  "defaultSection": "SOUTHERN_MAINE",
  "defaultColumn": "left",
  "trustLevel": 9,
  "requiresMaineEntityMatch": true,
  "notes": "Maine's largest newspaper, but contains wire stories"
}
```

**Step 2: Classify all existing sources**

Apply these classifications:

**Maine Local** (`maine_local`, `requiresMaineEntityMatch: true`):
- Portland Press Herald, Bangor Daily News, Sun Journal, Maine Public, WMTW, WGME, WABI, News Center Maine, Maine.biz, The County, Maine Wire

**Maine Official** (`maine_official`, `requiresMaineEntityMatch: false`):
- Maine State Police, Maine DOT, Maine CDC, Governor's Office, Maine Legislature

**Maine Weather** (`maine_weather`, `requiresMaineEntityMatch: true`):
- NWS Gray, NWS Caribou

**New England** (`new_england`, `requiresMaineEntityMatch: true`):
- VT Digger, NHPR, Boston Globe (if enabled)

**National** - Set to `enabled: false`:
- ABC News, BBC, The Hill, Washington Post, CBS, NBC, CNN

**Step 3: Commit**

```bash
git add content/config/sources.json
git commit -m "feat: add source scope classification to prevent generic national content"
```

---

### Task 1.4: Update Scoring to Use Source Scope

**Files:**
- Modify: `lib/editor/scoreMaineRelevance.ts:173-198`

**Step 1: Update source scope scoring logic**

Replace the existing source scope switch statement (lines 175-198) with:

```typescript
  // 1. Check source scope
  if (sourceConfig) {
    switch (sourceConfig.sourceScope) {
      case "maine_local":
        score += 25; // Reduced from 30 (require entity match)
        reasons.push("Maine local source");
        break;
      case "maine_official":
        score += 40;
        reasons.push("Maine official source");
        break;
      case "maine_weather":
        score += 35;
        reasons.push("Maine weather source");
        break;
      case "new_england":
        score += 5; // Reduced from 10 (require Maine entity)
        reasons.push("New England source");
        break;
      case "national":
        score += 0; // National sources start at 0, need Maine entities
        reasons.push("National source (requires Maine entity match)");
        break;
      default:
        break;
    }
  }
```

**Step 2: Strengthen source-specific entity matching**

Update the entity matching section (after line 268, now around line 280):

```typescript
  // 11. Apply source-specific rules
  if (sourceConfig && sourceConfig.requiresMaineEntityMatch) {
    // If source requires Maine entity match and we don't have one, heavily penalize
    const hasMaineEntity = stateTermMatches > 0 || cityMatches > 0 || countyMatches > 0 || institutionMatches > 0;

    if (!hasMaineEntity) {
      score = Math.max(0, score - 60); // Increased penalty from 50
      reasons.push("Source requires Maine entity match - none found");
      relevanceStatus = "not_maine";
    }
  }
```

**Step 3: Commit**

```bash
git add lib/editor/scoreMaineRelevance.ts
git commit -m "feat: integrate source scope into Maine relevance scoring"
```

---

## Phase 2: Create Maine Relevance Filter

### Task 2.1: Create Relevance Filter Script

**Files:**
- Create: `scripts/filterMaineRelevantStories.ts`

**Step 1: Write the complete filter script**

```typescript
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
  reviewedStoryCount: number;
  rejectedStoryCount: number;
  acceptedBySource: Record<string, number>;
  rejectedBySource: Record<string, number>;
  topAcceptedStories: Array<{
    headline: string;
    source: string;
    url: string;
    maineRelevanceScore: number;
    reason: string;
  }>;
  topReviewedStories: Array<{
    headline: string;
    source: string;
    url: string;
    maineRelevanceScore: number;
    maineAngle: string;
  }>;
  topRejectedStories: Array<{
    headline: string;
    source: string;
    url: string;
    maineRelevanceScore: number;
    reason: string;
  }>;
  warnings: string[];
  diversityMetrics: {
    geographicSpread: number;
    sourceDistribution: number;
    sectionCoverage: number;
  };
}

// =============================================================================
// CONSTANTS
// =============================================================================

const MIN_HOMEPAGE_SCORE = 70;  // Strict mode: no visible story below 70
const EXCEPTION_SCORE = 50;     // 50-69 for editorial review, not homepage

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
  visible: typeof stories;
  reviewed: typeof stories;
  rejected: typeof stories;
  report: RelevanceReport;
} {
  const visible: typeof stories = [];
  const reviewed: typeof stories = [];
  const rejected: typeof stories = [];

  const acceptedBySource: Record<string, number> = {};
  const rejectedBySource: Record<string, number> = {};

  const topAcceptedStories: RelevanceReport["topAcceptedStories"] = [];
  const topReviewedStories: RelevanceReport["topReviewedStories"] = [];
  const topRejectedStories: RelevanceReport["topRejectedStories"] = [];
  const warnings: string[] = [];

  for (const story of stories) {
    const source = story.source;
    const score = story.maineRelevanceScore;

    // Check if story qualifies for homepage (score ≥ 70)
    if (score >= MIN_HOMEPAGE_SCORE) {
      visible.push(story);
      acceptedBySource[source] = (acceptedBySource[source] || 0) + 1;

      // Track top accepted
      if (topAcceptedStories.length < 10) {
        topAcceptedStories.push({
          headline: story.sourceHeadline,
          source: story.source,
          url: story.url,
          maineRelevanceScore: score,
          reason: story.maineRelevanceReason
        });
      }
    }
    // Check if story should be reviewed (score 50-69)
    else if (score >= EXCEPTION_SCORE) {
      reviewed.push(story);
      rejectedBySource[source] = (rejectedBySource[source] || 0) + 1;

      // Track top reviewed for editorial review
      if (topReviewedStories.length < 10) {
        topReviewedStories.push({
          headline: story.sourceHeadline,
          source: story.source,
          url: story.url,
          maineRelevanceScore: score,
          maineAngle: story.maineRelevanceReason
        });
      }
    }
    // Reject (score < 50)
    else {
      rejected.push(story);
      rejectedBySource[source] = (rejectedBySource[source] || 0) + 1;

      // Track top rejected for debugging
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
  const acceptanceRate = visible.length / stories.length;
  if (acceptanceRate < 0.3) {
    warnings.push(`Low acceptance rate: ${(acceptanceRate * 100).toFixed(1)}% (${visible.length}/${stories.length} stories accepted)`);
  }

  if (visible.length < 20) {
    warnings.push(`Fewer than 20 Maine-relevant stories found (${visible.length} accepted)`);
  }

  // Calculate diversity metrics
  const geographicSpread = new Set(visible.map(s => s.source)).size;
  const sourceDistribution = Object.keys(acceptedBySource).length;

  const report: RelevanceReport = {
    editionTime: new Date().toISOString(),
    inputStoryCount: stories.length,
    acceptedStoryCount: visible.length,
    reviewedStoryCount: reviewed.length,
    rejectedStoryCount: rejected.length,
    acceptedBySource,
    rejectedBySource,
    topAcceptedStories,
    topReviewedStories,
    topRejectedStories,
    warnings,
    diversityMetrics: {
      geographicSpread,
      sourceDistribution,
      sectionCoverage: 0 // Will be calculated after section assignment
    }
  };

  return { visible, reviewed, rejected, report };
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
  const { visible, reviewed, rejected, report } = filterMaineRelevantStories(scoredStories);

  // Save filtered stories
  fs.writeFileSync(outputPath, JSON.stringify(visible, null, 2));
  console.log(`✓ Saved ${visible.length} accepted stories to ${outputPath}`);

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
  console.log(`Accepted (≥70, homepage): ${report.acceptedStoryCount}`);
  console.log(`Reviewed (50-69, not homepage): ${report.reviewedStoryCount}`);
  console.log(`Rejected (<50, not Maine): ${report.rejectedStoryCount}`);
  console.log(`Acceptance rate: ${((report.acceptedStoryCount / report.inputStoryCount) * 100).toFixed(1)}%`);

  console.log('\n=== Top Sources (Accepted) ===');
  const sortedAcceptedSources = Object.entries(report.acceptedBySource)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10);

  for (const [source, count] of sortedAcceptedSources) {
    console.log(`  ${source}: ${count}`);
  }

  if (report.topReviewedStories.length > 0) {
    console.log('\n=== Top Reviewed Stories (50-69, editorial review only) ===');
    for (const story of report.topReviewedStories.slice(0, 5)) {
      console.log(`  [${story.maineRelevanceScore}] ${story.headline.substring(0, 70)}...`);
      console.log(`    Source: ${story.source}`);
      console.log(`    Maine angle: ${story.maineAngle}`);
      console.log('');
    }
  }

  if (report.topRejectedStories.length > 0) {
    console.log('\n=== Top Rejected Stories (No Maine Relevance) ===');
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
```

**Step 2: Make executable**

Run: `chmod +x scripts/filterMaineRelevantStories.ts`

**Step 3: Test the filter**

Run: `npx tsx scripts/filterMaineRelevantStories.ts`

Expected:
- Creates `content/inbox/YYYY-MM-DD/HH-maine-filtered.json`
- Creates `content/generated/relevance-report/YYYY-MM-DD/HH.json`
- Prints summary with accepted/rejected counts

**Step 4: Commit**

```bash
git add scripts/filterMaineRelevantStories.ts
git commit -m "feat: add Maine relevance filter with strict 70+ threshold"
```

---

### Task 2.2: Update Pipeline to Use Filter

**Files:**
- Modify: `scripts/updateLive.ts:212-222`

**Step 1: Update Stage 4 to use the new filter**

Replace the existing Stage 4 function (lines 212-222):

```typescript
/**
 * Stage 4: Score Maine Relevance
 */
async function stage4_ScoreMaineRelevance(): Promise<boolean> {
  console.log('\n=== Stage 4: Score Maine Relevance ===');
  try {
    execSync('npx tsx scripts/filterMaineRelevantStories.ts', { stdio: 'inherit' });
    console.log('✓ Maine relevance scoring and filtering complete');
    return true;
  } catch (error) {
    console.error('✗ Maine relevance scoring failed');
    return false;
  }
}
```

**Step 2: Update main pipeline execution**

Update the pipeline stages array (line 419-425):

```typescript
  // Run pipeline stages
  const stages = [
    await stage1_Fetch(),
    await stage2_Normalize(),
    await stage3_Dedupe(),
    await stage4_ScoreMaineRelevance(),
    await stage5_GenerateLiveEdition(),
  ];
```

**Step 3: Commit**

```bash
git add scripts/updateLive.ts
git commit -m "feat: integrate Maine relevance filter into live update pipeline"
```

---

## Phase 3: Editorial Section Assignment

### Task 3.1: Create Section Assignment Script

**Files:**
- Create: `scripts/assignEditorialSections.ts`

**Step 1: Write section assignment script**

```typescript
#!/usr/bin/env tsx
/**
 * assignEditorialSections.ts - Assign editorial sections to Maine stories
 *
 * Takes Maine-filtered stories and assigns them to editorial sections
 * based on geographic keywords, content analysis, and source patterns.
 *
 * Usage:
 *   npx tsx scripts/assignEditorialSections.ts
 */

import fs from 'fs';
import path from 'path';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

interface ScoredStory {
  id: string;
  sourceHeadline: string;
  url: string;
  source: string;
  sourceId: string;
  publishedAt?: string;
  fetchedAt: string;
  summary?: string;
  section?: string;
  labels: string[];
  maineRelevanceScore: number;
  maineRelevanceReason: string;
  relevanceStatus: string;
}

interface SectionedStory extends ScoredStory {
  editorialSection: string;
}

// =============================================================================
// SECTION DEFINITIONS
// =============================================================================

const SECTIONS = [
  "FRONT_PAGE",
  "AUGUSTA_STATEHOUSE",
  "SOUTHERN_MAINE",
  "MIDCOAST",
  "CENTRAL_MAINE",
  "BANGOR_NORTHERN_MAINE",
  "COURTS_COPS",
  "WEATHER_POWER",
  "SCHOOLS_TOWN_HALLS",
  "BUSINESS_REAL_ESTATE",
  "COAST_LOBSTER_FISHERIES",
  "WEIRD_MAINE",
  "SPORTS_OBITS",
  "OPINION",
  "DOCUMENTS_AGENDAS",
  "NATIONAL_MAINE_ANGLE"
] as const;

type EditorialSection = typeof SECTIONS[number];

// =============================================================================
// GEOGRAPHIC KEYWORDS
// =============================================================================

const SOUTHERN_MAINE_KEYWORDS = [
  "portland", "south portland", "cape elizabeth", "scarborough", "falmouth",
  "yarmouth", "freeport", "brunswick", "bath", "biddeford", "saco",
  "old orchard beach", "kennebunk", "kennebunkport", "sanford", "york", "kittery",
  "wells", "windham", "gorham", "westbrook", "cumberland", "york county"
];

const MIDCOAST_KEYWORDS = [
  "rockland", "camden", "belfast", "lincolnville", "rockport",
  "boothbay", "damariscotta", "belfast", "waldoboro", "st. george",
  "knox county", "lincoln county", "sagadahoc county"
];

const CENTRAL_MAINE_KEYWORDS = [
  "lewiston", "auburn", "augusta", "waterville", "skowhegan",
  "norridgewock", "farmington", "winslow", "waterville", "kennebec",
  "androscoggin", "kennebec county", "androscoggin county", "franklin county"
];

const BANGOR_NORTHERN_KEYWORDS = [
  "bangor", "brewer", "orono", "old town", "ellsworth", "bar harbor",
  "machias", "calais", "presque isle", "caribou", "fort kent",
  "houlton", "hampden", "brewer", "penobscot", "penobscot county",
  "aroostook", "aroostook county", "hancock county", "washington county"
];

const AUGUSTA_KEYWORDS = [
  "augusta", "statehouse", "maine legislature", "maine senate", "maine house",
  "governor", "janet mills", "maine law", "legislative", "senate", "house"
];

const COURTS_KEYWORDS = [
  "court", "judge", "justice", "lawsuit", "attorney", "trial", "verdict",
  "sentencing", "prosecutor", "defense", "indictment", "plea", "arraigned"
];

const WEATHER_POWER_KEYWORDS = [
  "weather", "storm", "hurricane", "flood", "power outage", "cmp", "versant",
  "electric", "outage", "national weather service", "nws", "winter storm",
  "snow", "rain", "wind", "temperature", "heat wave", "cold snap"
];

const SCHOOLS_KEYWORDS = [
  "school", "university", "college", "student", "teacher", "principal",
  "school board", "education", "umaine", "bowdoin", "colby", "bates",
  "community college", "magnet", "charter school"
];

const BUSINESS_KEYWORDS = [
  "business", "company", "real estate", "housing", "development", "construction",
  "economy", "jobs", "employment", "market", "retail", "restaurant", "hotel"
];

const COAST_KEYWORDS = [
  "lobster", "fisheries", "fisherman", "fishing", "harbor", "wharf", "dock",
  "working waterfront", "aquaculture", "shellfish", "clam", "scallop",
  "casco bay", "penobscot bay", "frenchman bay"
];

const WEIRD_KEYWORDS = [
  "weird", "strange", "bizarre", "unusual", "odd", "viral", "memes",
  "police log", "arrested for", "charged with", "suspicious"
];

const SPORTS_KEYWORDS = [
  "sports", "game", "team", "coach", "player", "score", "wins", "losses",
  "red claws", "mainers", "sea dogs", "black bears", "hockey", "basketball"
];

const OBITS_KEYWORDS = [
  "obituary", "dies", "died", "death", "remembered", "survived by", "memorial"
];

const OPINION_KEYWORDS = [
  "opinion", "editorial", "columnist", "commentary", "letter to the editor",
  "perspective", "viewpoint", "analysis"
];

const DOCUMENTS_KEYWORDS = [
  "agenda", "minutes", "meeting", "council", "board", "packet", "document",
  "report", "audit", "budget", "plan", "proposal"
];

// =============================================================================
// FILE PATHS
// =============================================================================

function getLatestFilteredPath(): { dateStr: string; hour: string; inputPath: string; outputPath: string } {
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
    .filter(name => name.match(/^\d{2}-maine-filtered\.json$/))
    .sort()
    .reverse();

  if (hourFiles.length === 0) {
    throw new Error(`No Maine-filtered files found in ${dateDir}`);
  }

  const latestHourFile = hourFiles[0];
  const hour = latestHourFile.split('-')[0];

  const inputPath = path.join(dateDir, latestHourFile);
  const outputPath = path.join(dateDir, `${hour}-sectioned.json`);

  return { dateStr: latestDate, hour, inputPath, outputPath };
}

// =============================================================================
// SECTION ASSIGNMENT LOGIC
// =============================================================================

function assignSection(story: ScoredStory): EditorialSection {
  const text = [
    story.sourceHeadline,
    story.summary || '',
    story.url,
    story.maineRelevanceReason
  ].join(' ').toLowerCase();

  const source = story.source.toLowerCase();

  // 1. Check for Augusta/Statehouse content
  if (AUGUSTA_KEYWORDS.some(k => text.includes(k)) || source.includes("state") || source.includes("capitol")) {
    return "AUGUSTA_STATEHOUSE";
  }

  // 2. Check for courts/crime
  if (COURTS_KEYWORDS.some(k => text.includes(k))) {
    return "COURTS_COPS";
  }

  // 3. Check for weather/power
  if (WEATHER_POWER_KEYWORDS.some(k => text.includes(k))) {
    return "WEATHER_POWER";
  }

  // 4. Check for schools
  if (SCHOOLS_KEYWORDS.some(k => text.includes(k))) {
    return "SCHOOLS_TOWN_HALLS";
  }

  // 5. Check for business/real estate
  if (BUSINESS_KEYWORDS.some(k => text.includes(k))) {
    return "BUSINESS_REAL_ESTATE";
  }

  // 6. Check for coast/lobster/fisheries
  if (COAST_KEYWORDS.some(k => text.includes(k))) {
    return "COAST_LOBSTER_FISHERIES";
  }

  // 7. Check for weird/offbeat
  if (WEIRD_KEYWORDS.some(k => text.includes(k))) {
    return "WEIRD_MAINE";
  }

  // 8. Check for sports
  if (SPORTS_KEYWORDS.some(k => text.includes(k))) {
    return "SPORTS_OBITS";
  }

  // 9. Check for obits
  if (OBITS_KEYWORDS.some(k => text.includes(k))) {
    return "SPORTS_OBITS";
  }

  // 10. Check for opinion
  if (OPINION_KEYWORDS.some(k => text.includes(k))) {
    return "OPINION";
  }

  // 11. Check for documents/agendas
  if (DOCUMENTS_KEYWORDS.some(k => text.includes(k))) {
    return "DOCUMENTS_AGENDAS";
  }

  // 12. Geographic assignment
  if (BANGOR_NORTHERN_KEYWORDS.some(k => text.includes(k))) {
    return "BANGOR_NORTHERN_MAINE";
  }

  if (MIDCOAST_KEYWORDS.some(k => text.includes(k))) {
    return "MIDCOAST";
  }

  if (CENTRAL_MAINE_KEYWORDS.some(k => text.includes(k))) {
    return "CENTRAL_MAINE";
  }

  if (SOUTHERN_MAINE_KEYWORDS.some(k => text.includes(k))) {
    return "SOUTHERN_MAINE";
  }

  // 13. National with Maine angle
  if (story.relevanceStatus === "national_with_maine_angle") {
    return "NATIONAL_MAINE_ANGLE";
  }

  // 14. Default to front page
  return "FRONT_PAGE";
}

function assignSections(stories: ScoredStory[]): SectionedStory[] {
  console.log(`Assigning sections to ${stories.length} stories...\n`);

  const sectioned = stories.map(story => ({
    ...story,
    editorialSection: assignSection(story)
  }));

  // Count stories per section
  const sectionCounts: Record<string, number> = {};
  for (const story of sectioned) {
    sectionCounts[story.editorialSection] = (sectionCounts[story.editorialSection] || 0) + 1;
  }

  console.log('Section distribution:');
  for (const section of SECTIONS) {
    const count = sectionCounts[section] || 0;
    if (count > 0) {
      console.log(`  ${section}: ${count}`);
    }
  }

  return sectioned;
}

// =============================================================================
// MAIN
// =============================================================================

function main() {
  console.log('=== Assigning Editorial Sections ===\n');

  // Get paths
  const { dateStr, hour, inputPath, outputPath } = getLatestFilteredPath();
  console.log(`Input: ${inputPath}`);
  console.log(`Output: ${outputPath}`);
  console.log('');

  // Load Maine-filtered stories
  console.log('Loading Maine-filtered stories...');
  const filteredStories: ScoredStory[] = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
  console.log(`✓ Loaded ${filteredStories.length} Maine-relevant stories\n`);

  // Assign sections
  const sectionedStories = assignSections(filteredStories);

  // Save sectioned stories
  fs.writeFileSync(outputPath, JSON.stringify(sectionedStories, null, 2));
  console.log(`\n✓ Saved ${sectionedStories.length} sectioned stories to ${outputPath}`);
  console.log('\n=== Complete ===');
}

main();
```

**Step 2: Make executable**

Run: `chmod +x scripts/assignEditorialSections.ts`

**Step 3: Test section assignment**

Run: `npx tsx scripts/assignEditorialSections.ts`

Expected:
- Creates `content/inbox/YYYY-MM-DD/HH-sectioned.json`
- Prints section distribution

**Step 4: Commit**

```bash
git add scripts/assignEditorialSections.ts
git commit -m "feat: add editorial section assignment for Maine stories"
```

---

### Task 3.2: Update Pipeline with Section Assignment

**Files:**
- Modify: `scripts/updateLive.ts`

**Step 1: Add Stage 4.5 for section assignment**

Insert after stage 4 (around line 223):

```typescript
/**
 * Stage 4.5: Assign Editorial Sections
 */
async function stage4_5_AssignSections(): Promise<boolean> {
  console.log('\n=== Stage 4.5: Assign Editorial Sections ===');
  try {
    execSync('npx tsx scripts/assignEditorialSections.ts', { stdio: 'inherit' });
    console.log('✓ Editorial section assignment complete');
    return true;
  } catch (error) {
    console.error('✗ Editorial section assignment failed');
    return false;
  }
}
```

**Step 2: Add to pipeline stages**

Update the stages array (line 419-425):

```typescript
  // Run pipeline stages
  const stages = [
    await stage1_Fetch(),
    await stage2_Normalize(),
    await stage3_Dedupe(),
    await stage4_ScoreMaineRelevance(),
    await stage4_5_AssignSections(),
    await stage5_GenerateLiveEdition(),
  ];
```

**Step 3: Commit**

```bash
git add scripts/updateLive.ts
git commit -m "feat: integrate editorial section assignment into pipeline"
```

---

## Phase 4: Update Homepage Generation

### Task 4.1: Update publishLive.ts to Use Sectioned Stories

**Files:**
- Modify: `scripts/publishLive.ts:20-63`

**Step 1: Update loadScoredStories to load sectioned stories**

Replace the entire `loadScoredStories` function (lines 20-63):

```typescript
function loadScoredStories(): ScoredStory[] {
  // Try to load sectioned stories first
  const inboxDir = path.join(process.cwd(), 'content', 'inbox');

  const dateDirs = fs.readdirSync(inboxDir)
    .filter(name => name.match(/^\d{4}-\d{2}-\d{2}$/))
    .sort()
    .reverse();

  if (dateDirs.length > 0) {
    const latestDate = dateDirs[0];
    const dateDir = path.join(inboxDir, latestDate);

    const hourFiles = fs.readdirSync(dateDir)
      .filter(f => f.match(/^\d{2}-sectioned\.json$/))
      .sort()
      .reverse();

    if (hourFiles.length > 0) {
      const latestFile = hourFiles[0];
      const sectionedPath = path.join(dateDir, latestFile);
      console.log(`Loading sectioned stories from: ${latestFile}`);
      const data = fs.readFileSync(sectionedPath, 'utf-8');
      return JSON.parse(data);
    }

    // Fallback to Maine-filtered stories
    const filteredFiles = fs.readdirSync(dateDir)
      .filter(f => f.match(/^\d{2}-maine-filtered\.json$/))
      .sort()
      .reverse();

    if (filteredFiles.length > 0) {
      const latestFile = filteredFiles[0];
      const filteredPath = path.join(dateDir, latestFile);
      console.log(`Loading Maine-filtered stories from: ${latestFile}`);
      const data = fs.readFileSync(filteredPath, 'utf-8');
      return JSON.parse(data);
    }
  }

  throw new Error('No sectioned or Maine-filtered stories found');
}
```

**Step 2: Add editorialSection to ScoredStory interface**

Update interface (lines 4-18):

```typescript
interface ScoredStory {
  id: string;
  sourceHeadline: string;
  displayHeadline?: string;
  url: string;
  source: string;
  sourceId: string;
  publishedAt?: string;
  fetchedAt: string;
  section?: string;
  labels: string[];
  storyClass: string;
  imageUrl?: string;
  summary?: string;
  maineRelevanceScore?: number;
  maineRelevanceReason?: string;
  relevanceStatus?: string;
  editorialSection?: string;
}
```

**Step 3: Commit**

```bash
git add scripts/publishLive.ts
git commit -m "feat: load sectioned stories in publishLive"
```

---

### Task 4.2: Update Column Distribution in publishLive.ts

**Files:**
- Modify: `scripts/publishLive.ts:174-226`

**Step 1: Replace arbitrary slicing with section-based distribution**

Replace the columns section (lines 174-226):

```typescript
    columns: {
      left: {
        title: "SOUTHERN MAINE",
        stories: topStories
          .filter(s => s.editorialSection === "SOUTHERN_MAINE" || s.editorialSection === "FRONT_PAGE")
          .slice(0, 20)
          .map(story => ({
            storyId: story.id,
            sourceHeadline: story.sourceHeadline,
            displayHeadline: generateHeadline(story),
            url: story.url,
            source: story.source,
            publishedAt: story.publishedAt || new Date().toISOString(),
            fetchedAt: story.fetchedAt,
            section: story.section,
            labels: story.labels,
            score: 0,
            storyClass: story.storyClass,
            linkTreatment: "NORMAL" as const
          }))
      },
      center: {
        title: "CENTRAL & NORTHERN MAINE",
        stories: topStories
          .filter(s => s.editorialSection === "CENTRAL_MAINE" || s.editorialSection === "BANGOR_NORTHERN_MAINE" || s.editorialSection === "MIDCOAST")
          .slice(0, 20)
          .map(story => ({
            storyId: story.id,
            sourceHeadline: story.sourceHeadline,
            displayHeadline: generateHeadline(story),
            url: story.url,
            source: story.source,
            publishedAt: story.publishedAt || new Date().toISOString(),
            fetchedAt: story.fetchedAt,
            section: story.section,
            labels: story.labels,
            score: 0,
            storyClass: story.storyClass,
            linkTreatment: "NORMAL" as const
          }))
      },
      right: {
        title: "STATEHOUSE & COURTS",
        stories: topStories
          .filter(s => s.editorialSection === "AUGUSTA_STATEHOUSE" || s.editorialSection === "COURTS_COPS" || s.editorialSection === "WEATHER_POWER")
          .slice(0, 15)
          .map(story => ({
            storyId: story.id,
            sourceHeadline: story.sourceHeadline,
            displayHeadline: generateHeadline(story),
            url: story.url,
            source: story.source,
            publishedAt: story.publishedAt || new Date().toISOString(),
            fetchedAt: story.fetchedAt,
            section: story.section,
            labels: story.labels,
            score: 0,
            storyClass: story.storyClass,
            linkTreatment: "NORMAL" as const
          }))
      }
    }
```

**Step 2: Commit**

```bash
git add scripts/publishLive.ts
git commit -m "feat: distribute stories by editorial section across columns"
```

---

## Phase 5: Enhance Validation

### Task 5.1: Add Maine Relevance Validation

**Files:**
- Modify: `scripts/validateLinks.ts` (or create if doesn't exist)
- Modify: `scripts/updateLive.ts:124-158`

**Step 1: Update validation function**

In `scripts/updateLive.ts`, update the `validateEdition` function (lines 124-158):

```typescript

function validateEdition(edition: HomepageEdition): ValidationResult {
  const allStories: any[] = [
    ...edition.topNarrativeStack,
    ...edition.secondarySplash,
    ...edition.columns.left.stories,
    ...edition.columns.center.stories,
    ...edition.columns.right.stories
  ].filter(s => s !== null);

  let valid = 0, invalid = 0, placeholder = 0, missingSource = 0;
  let below70 = 0, below50 = 0, nationalWithoutAngle = 0;

  allStories.forEach(story => {
    if (!story.url || !isValidUrl(story.url)) {
      invalid++;
      if (story.url === '#' || story.url?.includes('placeholder')) placeholder++;
    } else {
      valid++;
    }
    if (!story.source) missingSource++;

    // Check Maine relevance
    if (story.maineRelevanceScore !== undefined) {
      if (story.maineRelevanceScore < 50) {
        below50++;
      } else if (story.maineRelevanceScore < 70) {
        below70++;
      }

      if (story.maineRelevanceScore < 50) {
        below50++;
      } else if (story.relevanceStatus === "national_with_maine_angle" && story.maineRelevanceScore < 70) {
        // National with Maine angle below 70 - count for strict mode
        below70++;
      }
    }
  });

  const urls = allStories.map(s => s.url).filter(Boolean);
  const distinctSources = new Set(allStories.map(s => s.source).filter(Boolean)).size;
  const duplicateUrls = urls.length - new Set(urls).size;

  // Live mode requirements
  const isLive = edition.siteMode === 'live' && !edition.isSampleData;
  const hasMinimumStories = valid >= 10;
  const hasMinimumSources = distinctSources >= 3;
  const noPlaceholders = placeholder === 0;
  const noInvalid = invalid === 0;

  // STRICT MODE: No stories below 70
  const allStoriesHighRelevance = below50 === 0 && below70 === 0;

  const passed = isLive && hasMinimumStories && hasMinimumSources && noPlaceholders && noInvalid && allStoriesHighRelevance;

  return {
    valid,
    invalid,
    placeholder,
    missingSource,
    distinctSources,
    duplicateUrls,
    passed,
    maineRelevanceCheck: {
      passed: allStoriesHighRelevance,
      storiesBelow70: below70,
      storiesBelow50: below50,
      nationalWithoutMaineAngle: nationalWithoutAngle
    }
  };
}
```

**Step 2: Update ValidationResult interface**

Update interface (lines 73-81):

```typescript

interface ValidationResult {
  valid: number;
  invalid: number;
  placeholder: number;
  missingSource: number;
  distinctSources: number;
  duplicateUrls: number;
  passed: boolean;
  maineRelevanceCheck?: {
    passed: boolean;
    storiesBelow70: number;
    storiesBelow50: number;
    nationalWithoutMaineAngle: number;
  };
}
```

**Step 3: Update validation output**

Update the validation logging (lines 254-268):

```typescript

    console.log(`  Site Mode: ${edition.siteMode}`);
    console.log(`  Is Sample Data: ${edition.isSampleData}`);
    console.log(`  Data Integrity: ${edition.dataIntegrityStatus}`);
    console.log(`  Valid stories: ${result.valid}`);
    console.log(`  Invalid stories: ${result.invalid}`);
    console.log(`  Placeholder URLs: ${result.placeholder}`);
    console.log(`  Missing source: ${result.missingSource}`);
    console.log(`  Distinct sources: ${result.distinctSources}`);
    console.log(`  Duplicate URLs: ${result.duplicateUrls}`);

    if (result.maineRelevanceCheck) {
      console.log(`  Maine relevance check:`);
      console.log(`    Stories below 70: ${result.maineRelevanceCheck.storiesBelow70}`);
      console.log(`    Stories below 50: ${result.maineRelevanceCheck.storiesBelow50}`);
      console.log(`    Passed: ${result.maineRelevanceCheck.passed ? 'YES' : 'NO'}`);
    }

    if (result.passed) {
      console.log('✓ Validation PASSED');
    } else {
      console.log('✗ Validation FAILED');
    }
```

**Step 4: Commit**

```bash
git add scripts/updateLive.ts
git commit -m "feat: add Maine relevance validation to live update"
```

---

## Phase 6: Update Frontend Page Layout

### Task 6.1: Update app/page.tsx for Full-Width Layout

**Files:**
- Modify: `app/page.tsx:134-257`

**Step 1: Update main container to full-width**

Replace the main div (line 134):

```typescript
  return (
    <div style={{backgroundColor: 'white', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '11px', lineHeight: '1.4', color: '#000', width: '100%', maxWidth: 'none', margin: 0, padding: '0 8px'}}>
      <center>
        {/* Header - exactly Drudge style */}
        <div style={{backgroundColor: '#fff', padding: '5px 0', width: '100%'}}>
```

**Step 2: Update main content div**

Replace the main content div (line 148):

```typescript
        {/* Main Content - exactly Drudge dimensions but full-width */}
        <div style={{width: '100%', maxWidth: '1480px', margin: '0 auto', textAlign: 'left', paddingTop: '10px'}}>
```

**Step 3: Update three-column layout**

Replace the table (lines 193-256):

```typescript
          {/* Three columns - exactly Drudge style, asymmetric */}
          <table cellPadding="2" cellSpacing="0" border="0" style={{width: '100%', marginTop: '10px', borderCollapse: 'collapse', borderTop: '1px solid #000'}}>
            <tr>
              <td style={{verticalAlign: 'top', width: '30%', borderLeft: 'none', padding: '0 8px'}}>
                {edition.columns.left.map((section, idx) => (
                  <div key={`left-${idx}`}>
                    <b style={{fontSize: '13px', textTransform: 'uppercase', textDecoration: 'underline'}}>{section.title.replace(/[^\w\s]/g, '')}</b>
                    <br /><br />
                    {section.stories.map((story) => (
                      <div key={story.storyId} style={{marginBottom: '8px'}}>
                        <a href={story.url} target="_blank" rel="noopener noreferrer" style={{color: '#000', textDecoration: 'underline', fontSize: '11px'}}>
                          {story.displayHeadline}
                        </a>
                        <br />
                        <span style={{fontSize: '9px', color: '#666'}}>
                          {story.source}
                        </span>
                      </div>
                    ))}
                    <br /><br />
                  </div>
                ))}
              </td>
              <td style={{verticalAlign: 'top', width: '45%', borderLeft: '1px solid #999', borderRight: '1px solid #999', padding: '0 8px'}}>
                {edition.columns.center.map((section, idx) => (
                  <div key={`center-${idx}`}>
                    <b style={{fontSize: '13px', textTransform: 'uppercase', textDecoration: 'underline'}}>{section.title.replace(/[^\w\s]/g, '')}</b>
                    <br /><br />
                    {section.stories.map((story) => (
                      <div key={story.storyId} style={{marginBottom: '8px'}}>
                        <a href={story.url} target="_blank" rel="noopener noreferrer" style={{color: '#000', textDecoration: 'underline', fontSize: '11px'}}>
                          {story.displayHeadline}
                        </a>
                        <br />
                        <span style={{fontSize: '9px', color: '#666'}}>
                          {story.source}
                        </span>
                      </div>
                    ))}
                    <br /><br />
                  </div>
                ))}
              </td>
              <td style={{verticalAlign: 'top', width: '25%', borderLeft: '1px solid #999', padding: '0 8px'}}>
                {edition.columns.right.map((section, idx) => (
                  <div key={`right-${idx}`}>
                    <b style={{fontSize: '13px', textTransform: 'uppercase', textDecoration: 'underline'}}>{section.title.replace(/[^\w\s]/g, '')}</b>
                    <br /><br />
                    {section.stories.map((story) => (
                      <div key={story.storyId} style={{marginBottom: '8px'}}>
                        <a href={story.url} target="_blank" rel="noopener noreferrer" style={{color: '#000', textDecoration: 'underline', fontSize: '11px'}}>
                          {story.displayHeadline}
                        </a>
                        <br />
                        <span style={{fontSize: '9px', color: '#666'}}>
                          {story.source}
                        </span>
                      </div>
                    ))}
                    <br /><br />
                  </div>
                ))}
              </td>
            </tr>
          </table>
```

**Step 4: Commit**

```bash
git add app/page.tsx
git commit -m "feat: implement full-width asymmetric Drudge-style layout"
```

---

### Task 6.2: Add Maine Source Roll Footer

**Files:**
- Modify: `app/page.tsx:350-353`

**Step 1: Add source roll before footer**

Replace the footer section (lines 350-353):

```typescript

        {/* Maine Source Roll */}
        <div style={{marginTop: '30px', paddingBottom: '10px', borderTop: '1px solid #999', paddingTop: '10px'}}>
          <div style={{fontSize: '9px', textTransform: 'uppercase', marginBottom: '5px', color: '#666'}}>
            MAINE SOURCES
          </div>
          <div style={{fontSize: '9px', lineHeight: '1.3', color: '#000'}}>
            PORTLAND PRESS HERALD • BANGOR DAILY NEWS • MAINE PUBLIC • WMTW • WGME • WABI • MAINEBIZ • SUN JOURNAL • THE COUNTY • MAINE WIRE • STATE POLICE • MAINE DOT • NWS GRAY • NWS CARIBOU
          </div>
        </div>

        <div style={{marginTop: '20px', paddingTop: '10px', borderTop: '1px solid #999', fontSize: '10px', textAlign: 'center'}}>
          <strong>DIRIGO REPORT</strong> • Maine News that Matters • Updated hourly
        </div>
```

**Step 2: Commit**

```bash
git add app/page.tsx
git commit -m "feat: add Maine source roll footer"
```

---

## Phase 7: Testing & Validation

### Task 7.1: Run Full Pipeline Test

**Step 1: Run the complete pipeline**

Run: `npm run update:live`

Expected output:
```
DIRIGO REPORT LIVE UPDATE

=== Stage 1: Fetch Sources ===
✓ Fetch complete

=== Stage 2: Normalize Items ===
✓ Normalize complete

=== Stage 3: Deduplicate Stories ===
✓ Dedupe complete

=== Stage 4: Score Maine Relevance ===
=== Filtering Maine-Relevant Stories ===

Loaded XX normalized stories

Scoring for Maine relevance...

Filtering by Maine relevance...

✓ Saved XX accepted stories to content/inbox/YYYY-MM-DD/HH-maine-filtered.json
✓ Saved relevance report to content/generated/relevance-report/YYYY-MM-DD/HH.json

=== Relevance Filter Summary ===
Input stories: XX
Accepted (≥70, homepage): XX
Reviewed (50-69, not homepage): XX
Rejected (<50, not Maine): XX

✓ Maine relevance scoring and filtering complete

=== Stage 4.5: Assign Editorial Sections ===
=== Assigning Editorial Sections ===

Loading Maine-filtered stories...
✓ Loaded XX Maine-relevant stories

Assigning sections to XX stories...

Section distribution:
  SOUTHERN_MAINE: XX
  CENTRAL_MAINE: XX
  AUGUSTA_STATEHOUSE: XX
  ...

✓ Saved XX sectioned stories to content/inbox/YYYY-MM-DD/HH-sectioned.json

✓ Editorial section assignment complete

=== Stage 5: Generate Live Edition ===
=== Publishing Live Dirigo Report ===

Loading sectioned stories from: XX-sectioned.json
✓ Loaded XX sectioned stories

✓ Valid stories: XX
✓ Distinct sources: XX

✓ Saved live edition to content/generated/current.json

=== Live Edition Published ===
Stories: XX
Sources: XX
All stories have real URLs ✓

✓ Live edition generated

=== Stage 5: Validate Links ===
  Site Mode: live
  Is Sample Data: false
  Data Integrity: valid
  Valid stories: XX
  Invalid stories: 0
  Placeholder URLs: 0
  Missing source: 0
  Distinct sources: XX
  Duplicate URLs: 0
  Maine relevance check:
    Stories below 70: 0
    Stories below 50: 0
    Passed: YES
✓ Validation PASSED

=== LIVE UPDATE SUCCESSFUL ===
✓ Live edition published
✓ Valid stories: XX
✓ Distinct sources: XX
✓ Edition time: XXXX
```

**Step 2: Check relevance report**

Run: `cat content/generated/relevance-report/$(date +%Y-%m-%d)/$(date +%H).json`

Verify:
- Top rejected stories show clear reasons
- No Maine stories in rejected list
- Section distribution is reasonable

**Step 3: Check generated current.json**

Run: `cat content/generated/current.json | jq '.siteMode, .isSampleData, .dataIntegrityStatus'`

Verify:
- siteMode is "live"
- isSampleData is false
- dataIntegrityStatus is "valid"

**Step 4: Launch dev server and verify homepage**

Run: `npm run dev`

Visit: `http://localhost:3000`

Verify:
- Page is full-width (not centered component)
- Three columns are asymmetric (left: 30%, center: 45%, right: 25%)
- Column dividers are visible
- Maine source roll appears at bottom
- All headlines link to real sources
- No generic national stories visible

**Step 5: Run link validation**

Run: `npm run qa:links`

Expected: All links valid, no placeholders

**Step 6: Commit if everything works**

```bash
git add -A
git commit -m "test: verified Maine relevance filter and Drudge layout working correctly"
```

---

## Phase 8: Production Deployment

### Task 8.1: Deploy to Production

**Step 1: Build production version**

Run: `npm run build`

Expected: No build errors

**Step 2: Test production build locally**

Run: `npm start`

Visit: `http://localhost:3000`

Verify: Same behavior as dev mode

**Step 3: Deploy to VPS (if applicable)**

Run: `./deploy-simple.sh` or your deployment script

**Step 4: Verify production site**

Visit your production URL

Verify:
- All stories are Maine-relevant
- No generic national content
- Layout is full-width and asymmetric
- Maine source roll visible
- All links work

**Step 5: Monitor first cron run**

Check logs after first hourly cron run

Verify:
- Pipeline completes successfully
- Relevance report shows Maine-only stories
- No stories below 70 on homepage
- Validation passes

**Step 6: Commit production deployment notes**

```bash
git log -1 --oneline > docs/deployment/2026-05-21-maine-relevance-deployment.md
git add docs/deployment/
git commit -m "docs: record Maine relevance filter production deployment"
```

---

## Acceptance Criteria Checklist

### Data / Relevance
- [ ] Live homepage contains only Maine-relevant stories (score ≥70)
- [ ] Generic national/world stories are rejected (score <50)
- [ ] National stories appear only with explicit Maine angle (50-69, not on homepage)
- [ ] Homepage has Maine-specific sections (no generic NATIONAL section)
- [ ] Every visible story has valid URL
- [ ] Every visible story has maineRelevanceScore field
- [ ] Relevance report written each run to `content/generated/relevance-report/YYYY-MM-DD/HH.json`
- [ ] Admin preview shows accepted/rejected counts

### Layout / Behavior
- [ ] Page uses full browser width (not centered component)
- [ ] Columns are long and asymmetric (30%/45%/25%)
- [ ] Footer appears below substantial content
- [ ] Column dividers visible (vertical lines)
- [ ] Maine source roll renders at bottom
- [ ] No enclosing box/card around columns
- [ ] Page has deep scroll when enough Maine stories exist
- [ ] Feels like edited Maine nerve center, not React grid

### Pipeline
- [ ] All stages run successfully (`npm run update:live`)
- [ ] Relevance report shows Maine-only acceptance
- [ ] Validation passes with Maine relevance checks
- [ ] No stories below 70 on homepage
- [ ] Section distribution is reasonable
- [ ] Source diversity maintained (3+ sources)

### Production
- [ ] Build succeeds without errors
- [ ] Production site behaves same as dev
- [ ] First cron run completes successfully
- [ ] No placeholder URLs on live site
- [ ] All stories link to real sources
- [ ] No broken links

---

## Post-Implementation Tasks (Future Work)

### Phase 9: Narrative Stack (Future)

**Not included in initial implementation** - Add for future enhancement:

- Top narrative stack (3-5 related GIANT/HUGE links above masthead)
- Enhanced image support (LEAD_IMAGE, column images)
- Link treatment variation (GIANT/HUGE/BIG/NORMAL/TINY/RED)
- Maine utility modules (weather alerts, power outages, town agendas)
- Enhanced admin preview with relevance metrics visualization

### Phase 10: Advanced Features (Future)

**Not included in initial implementation**:

- AI headline rewriting (use original source headlines for now)
- Editorial overrides and whitelisting system
- Historical relevance tracking
- Source trust level adjustments
- Automated relevance tuning based on user feedback

---

## Troubleshooting

### Issue: Too few stories accepted

**Symptoms**: Relevance report shows <20 accepted stories

**Diagnosis**:
```bash
# Check relevance report
cat content/generated/relevance-report/$(date +%Y-%m-%d)/$(date +%H).json | jq '.topRejectedStories'
```

**Solutions**:
- If too many false negatives: Lower threshold to 60 temporarily
- If scoring too harsh: Check negative signal penalties in `scoreMaineRelevance.ts`
- If entity matching failing: Expand `maineEntities.json`

### Issue: Generic stories appearing

**Symptoms**: National/world stories visible on homepage

**Diagnosis**:
```bash
# Check story scores in current.json
cat content/generated/current.json | jq '.columns.left.stories[] | {headline, score, reason}'
```

**Solutions**:
- Check source scope in `sources.json` (disable national sources)
- Check `requiresMaineEntityMatch` is true for problematic sources
- Verify validation is rejecting stories below 70
- Check relevance report for why stories were accepted

### Issue: Columns too short

**Symptoms**: Page looks compact, not deep scroll

**Diagnosis**:
```bash
# Check story count
cat content/generated/current.json | jq '.columns | {left: (.left.stories | length), center: (.center.stories | length), right: (.right.stories | length)}'
```

**Solutions**:
- If insufficient Maine stories: Accept fewer, don't fill with generic
- If section filtering too aggressive: Adjust section assignment logic
- If pipeline rejecting too many: Check scoring thresholds

---

**End of Implementation Plan**

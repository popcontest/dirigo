#!/usr/bin/env tsx
/**
 * assignEditorialSections.ts - Assign editorial sections to Maine-filtered stories
 *
 * Assigns stories to editorial sections based on:
 * - Geographic keywords (Southern Maine, Midcoast, Central, Bangor/Northern)
 * - Topic keywords (Statehouse, Courts/Cops, Weather/Power, Schools, Business, Coast/Fisheries, Weird, Sports/Obits, Opinion, Documents)
 * - National stories with Maine angle
 *
 * Usage:
 *   npx tsx scripts/assignEditorialSections.ts
 */

import fs from 'fs';
import path from 'path';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

type EditorialSection =
  | "FRONT_PAGE"
  | "AUGUSTA_STATEHOUSE"
  | "SOUTHERN_MAINE"
  | "MIDCOAST"
  | "CENTRAL_MAINE"
  | "BANGOR_NORTHERN_MAINE"
  | "COURTS_COPS"
  | "WEATHER_POWER"
  | "SCHOOLS_TOWN_HALLS"
  | "BUSINESS_REAL_ESTATE"
  | "COAST_LOBSTER_FISHERIES"
  | "WEIRD_MAINE"
  | "SPORTS_OBITS"
  | "OPINION"
  | "DOCUMENTS_AGENDAS"
  | "NATIONAL_MAINE_ANGLE";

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
  editorialSection?: EditorialSection;
}

// =============================================================================
// EDITORIAL SECTION KEYWORDS
// =============================================================================

const SECTION_KEYWORDS = {
  FRONT_PAGE: {
    keywords: ["breaking", "emergency", "major", "historic", "deadly", "crisis"],
    requires: { minScore: 85 }
  },

  AUGUSTA_STATEHOUSE: {
    keywords: [
      "governor", "legislature", "senate", "house", "statehouse", "capitol",
      "lawmaker", "senator", "representative", "bill", "legislation", "janet mills",
      "augusta", "kennebec", "state law", "federal delegation", "senate confirmed",
      "congressman", "representative maine", "pingree", "golden", "king", "collins"
    ],
    locations: ["Augusta"]
  },

  SOUTHERN_MAINE: {
    keywords: [
      "york county", "cumberland county", "southern maine", "portland",
      "south portland", "scarborough", "falmouth", "yarmouth", "cape elizabeth",
      "kittery", "york", "wells", "kennebunk", "kennebunkport", "old orchard beach",
      "biddeford", "saco", "sanford", "gorham", "westbrook", "windham"
    ],
    locations: [
      "Portland", "South Portland", "Scarborough", "Falmouth", "Yarmouth",
      "Cape Elizabeth", "Kittery", "York", "Wells", "Kennebunk", "Kennebunkport",
      "Old Orchard Beach", "Biddeford", "Saco", "Sanford", "Gorham", "Westbrook", "Windham"
    ]
  },

  MIDCOAST: {
    keywords: [
      "midcoast", "mid-coast", "brunswick", "bath", "freeport", "topsham",
      "harpswell", "boothbay", "boothbay harbor", "rockland", "camden", "belfast",
      "lincolnville", "searsport", "castine", "winterport", "wiscasset",
      "damariscotta", "newcastle", "boothbay", "knox county", "lincoln county",
      "sagadahoc county"
    ],
    locations: [
      "Brunswick", "Bath", "Freeport", "Topsham", "Harpswell", "Boothbay",
      "Rockland", "Camden", "Belfast", "Lincolnville", "Searsport", "Castine",
      "Winterport", "Wiscasset", "Damariscotta", "Newcastle"
    ]
  },

  CENTRAL_MAINE: {
    keywords: [
      "central maine", "lewiston", "auburn", "androscoggin", "waterville",
      "winslow", "fairfield", "skowhegan", "norridgewock", "farmington",
      "franklin county", "oxford county", "rumford", "paris", "norway",
      "bryant pond", "mexico", "rangeley", "kingfield", "madawaska"
    ],
    locations: [
      "Lewiston", "Auburn", "Waterville", "Winslow", "Fairfield", "Skowhegan",
      "Norridgewock", "Farmington", "Rumford", "Paris", "Norway", "Rangeley"
    ]
  },

  BANGOR_NORTHERN_MAINE: {
    keywords: [
      "bangor", "brewer", "oro", "old town", "old town", "veazie", "orono",
      "ellsworth", "bar harbor", "mount desert island", "acadia", "downeast",
      "hancock county", "washington county", "machias", "calais", "eastport",
      "presque isle", "caribou", "fort kent", "houlton", "aroostook county",
      "piscaquis county", "millinocket", "lincoln", "greenville", "monson"
    ],
    locations: [
      "Bangor", "Brewer", "Orono", "Ellsworth", "Bar Harbor", "Machias",
      "Calais", "Eastport", "Presque Isle", "Caribou", "Fort Kent", "Houlton",
      "Millinocket", "Lincoln", "Greenville"
    ]
  },

  COURTS_COPS: {
    keywords: [
      "court", "judge", "jury", "trial", "verdict", "sentencing", "arrest",
      "police", "sheriff", "attorney general", "da", "district attorney",
      "lawsuit", "charged", "indicted", "pleaded guilty", "convicted",
      "crime", "criminal", "investigation", "evidence", "warrant", "police chief",
      "state police", "drug bust", "assault", "murder", "homicide", "fraud"
    ],
    requires: { minScore: 60 }
  },

  WEATHER_POWER: {
    keywords: [
      "weather", "storm", "rain", "snow", "wind", "flood", "temperature",
      "power outage", "outage", "electricity", "cmp", "versant", "central maine power",
      "emergencyme", "heat wave", "cold snap", "blizzard", "hurricane", "tornado",
      "winter storm", "ice storm", "national weather service", "nws", "forecast"
    ],
    requires: { minScore: 60 }
  },

  SCHOOLS_TOWN_HALLS: {
    keywords: [
      "school", "education", "teacher", "student", "superintendent", "school board",
      "university", "college", "community college", "magnet", "charter school",
      "town meeting", "town council", "city council", "selectboard", "budget",
      "municipal", "zoning", "planning board", "school budget", "umaine", "bowdoin",
      "colby", "bates", "university of new england", "southern maine community college"
    ]
  },

  BUSINESS_REAL_ESTATE: {
    keywords: [
      "business", "economy", "economic", "company", "corporation", "startup",
      "real estate", "housing", "development", "commercial", "industrial",
      "employer", "jobs", "employment", "unemployment", "hiring", "expansion",
      "opening", "closed", "bankruptcy", "merger", "acquisition", "idexx", "wex",
      "td bank", "mainebiz", "port of portland", "tourism", "restaurant", "retail"
    ]
  },

  COAST_LOBSTER_FISHERIES: {
    keywords: [
      "lobster", "lobstering", "lobstermen", "fisheries", "fishing", "fisherman",
      "groundfish", "clams", "clamming", "aquaculture", "salmon", "oyster",
      "working waterfront", "marine", "ocean", "gulf of maine", "casco bay",
      "penobscot bay", "frenchman bay", "harbor", "pier", "dock", "boat",
      "trawler", "lobster price", "lobster season", "shellfish", "scallop"
    ]
  },

  WEIRD_MAINE: {
    keywords: [
      "weird", "bizarre", "strange", "odd", "unusual", "quirky", "oddity",
      "viral", "internet famous", "guinness world record", "world record",
      "festival", "contest", "competition", "maineiac", "only in maine"
    ]
  },

  SPORTS_OBITS: {
    keywords: [
      "sports", "game", "team", "coach", "player", "score", "wins", "losses",
      "red claws", "mainers", "black bears", "university of maine athletics",
      "bowdoin athletics", "colby athletics", "bates athletics", "high school sports",
      "obituary", "obit", "dies", "death", "died", "passed away", "memorial",
      "survived by", "remembered", "tributes"
    ]
  },

  OPINION: {
    keywords: [
      "opinion", "editorial", "columnist", "commentary", "letter to the editor",
      "viewpoint", "perspective", "analysis", "guest column", "op-ed", "voice"
    ]
  },

  DOCUMENTS_AGENDAS: {
    keywords: [
      "agenda", "minutes", "meeting notice", "public hearing", "document",
      "report", "study", "survey", "data", "statistics", "findings", "release",
      "announced", "statement", "press release", "declaration", "proclamation"
    ]
  },

  NATIONAL_MAINE_ANGLE: {
    requires: {
      minScore: 50,
      maxScore: 69,
      status: "national_with_maine_angle"
    }
  }
};

// =============================================================================
// TEXT ANALYSIS
// =============================================================================

function normalizeText(text: string): string {
  return text.toLowerCase().trim();
}

function matchesAnyKeyword(text: string, keywords: string[]): boolean {
  const normalized = normalizeText(text);
  return keywords.some(keyword => normalized.includes(keyword.toLowerCase()));
}

function matchesAnyLocation(text: string, locations: string[]): boolean {
  const normalized = normalizeText(text);
  return locations.some(location => {
    // Use word boundary matching for location names
    const regex = new RegExp(`\\b${location.toLowerCase()}\\b`, 'gi');
    return regex.test(normalized);
  });
}

// =============================================================================
// SECTION ASSIGNMENT LOGIC
// =============================================================================

function assignSection(story: ScoredStory): EditorialSection {
  const fullText = [
    story.sourceHeadline,
    story.summary || '',
    story.section || ''
  ].join(' ').toLowerCase();

  const score = story.maineRelevanceScore || 0;
  const status = story.relevanceStatus || '';

  // Check FRONT_PAGE first (highest threshold)
  const frontPage = SECTION_KEYWORDS.FRONT_PAGE;
  if (frontPage.requires && score >= frontPage.requires.minScore) {
    if (matchesAnyKeyword(fullText, frontPage.keywords)) {
      return "FRONT_PAGE";
    }
  }

  // Check AUGUSTA_STATEHOUSE (high priority)
  const statehouse = SECTION_KEYWORDS.AUGUSTA_STATEHOUSE;
  if (matchesAnyKeyword(fullText, statehouse.keywords) ||
      matchesAnyLocation(fullText, statehouse.locations)) {
    return "AUGUSTA_STATEHOUSE";
  }

  // Check COURTS_COPS
  const courts = SECTION_KEYWORDS.COURTS_COPS;
  if (courts.requires && score >= courts.requires.minScore) {
    if (matchesAnyKeyword(fullText, courts.keywords)) {
      return "COURTS_COPS";
    }
  }

  // Check WEATHER_POWER
  const weather = SECTION_KEYWORDS.WEATHER_POWER;
  if (weather.requires && score >= weather.requires.minScore) {
    if (matchesAnyKeyword(fullText, weather.keywords)) {
      return "WEATHER_POWER";
    }
  }

  // Check SOUTHERN_MAINE
  const southern = SECTION_KEYWORDS.SOUTHERN_MAINE;
  if (matchesAnyKeyword(fullText, southern.keywords) ||
      matchesAnyLocation(fullText, southern.locations)) {
    return "SOUTHERN_MAINE";
  }

  // Check MIDCOAST
  const midcoast = SECTION_KEYWORDS.MIDCOAST;
  if (matchesAnyKeyword(fullText, midcoast.keywords) ||
      matchesAnyLocation(fullText, midcoast.locations)) {
    return "MIDCOAST";
  }

  // Check CENTRAL_MAINE
  const central = SECTION_KEYWORDS.CENTRAL_MAINE;
  if (matchesAnyKeyword(fullText, central.keywords) ||
      matchesAnyLocation(fullText, central.locations)) {
    return "CENTRAL_MAINE";
  }

  // Check BANGOR_NORTHERN_MAINE
  const bangor = SECTION_KEYWORDS.BANGOR_NORTHERN_MAINE;
  if (matchesAnyKeyword(fullText, bangor.keywords) ||
      matchesAnyLocation(fullText, bangor.locations)) {
    return "BANGOR_NORTHERN_MAINE";
  }

  // Check COAST_LOBSTER_FISHERIES
  const coast = SECTION_KEYWORDS.COAST_LOBSTER_FISHERIES;
  if (matchesAnyKeyword(fullText, coast.keywords)) {
    return "COAST_LOBSTER_FISHERIES";
  }

  // Check BUSINESS_REAL_ESTATE
  const business = SECTION_KEYWORDS.BUSINESS_REAL_ESTATE;
  if (matchesAnyKeyword(fullText, business.keywords)) {
    return "BUSINESS_REAL_ESTATE";
  }

  // Check SCHOOLS_TOWN_HALLS
  const schools = SECTION_KEYWORDS.SCHOOLS_TOWN_HALLS;
  if (matchesAnyKeyword(fullText, schools.keywords)) {
    return "SCHOOLS_TOWN_HALLS";
  }

  // Check WEIRD_MAINE
  const weird = SECTION_KEYWORDS.WEIRD_MAINE;
  if (matchesAnyKeyword(fullText, weird.keywords)) {
    return "WEIRD_MAINE";
  }

  // Check SPORTS_OBITS
  const sports = SECTION_KEYWORDS.SPORTS_OBITS;
  if (matchesAnyKeyword(fullText, sports.keywords)) {
    return "SPORTS_OBITS";
  }

  // Check OPINION
  const opinion = SECTION_KEYWORDS.OPINION;
  if (matchesAnyKeyword(fullText, opinion.keywords)) {
    return "OPINION";
  }

  // Check DOCUMENTS_AGENDAS
  const documents = SECTION_KEYWORDS.DOCUMENTS_AGENDAS;
  if (matchesAnyKeyword(fullText, documents.keywords)) {
    return "DOCUMENTS_AGENDAS";
  }

  // Check NATIONAL_MAINE_ANGLE
  const national = SECTION_KEYWORDS.NATIONAL_MAINE_ANGLE;
  if (national.requires) {
    if (score >= national.requires.minScore && score <= national.requires.maxScore) {
      if (!national.requires.status || status === national.requires.status) {
        return "NATIONAL_MAINE_ANGLE";
      }
    }
  }

  // Default to FRONT_PAGE for high-scoring stories without specific section
  if (score >= 80) {
    return "FRONT_PAGE";
  }

  // Default to SOUTHERN_MAINE for other Maine stories
  return "SOUTHERN_MAINE";
}

function assignSections(stories: ScoredStory[]): Array<ScoredStory & { editorialSection: EditorialSection }> {
  console.log(`\n=== Assigning Editorial Sections to ${stories.length} stories ===\n`);

  const sectionCounts: Record<EditorialSection, number> = {
    FRONT_PAGE: 0,
    AUGUSTA_STATEHOUSE: 0,
    SOUTHERN_MAINE: 0,
    MIDCOAST: 0,
    CENTRAL_MAINE: 0,
    BANGOR_NORTHERN_MAINE: 0,
    COURTS_COPS: 0,
    WEATHER_POWER: 0,
    SCHOOLS_TOWN_HALLS: 0,
    BUSINESS_REAL_ESTATE: 0,
    COAST_LOBSTER_FISHERIES: 0,
    WEIRD_MAINE: 0,
    SPORTS_OBITS: 0,
    OPINION: 0,
    DOCUMENTS_AGENDAS: 0,
    NATIONAL_MAINE_ANGLE: 0
  };

  const results: Array<ScoredStory & { editorialSection: EditorialSection }> = [];

  for (const story of stories) {
    const section = assignSection(story);
    sectionCounts[section]++;

    results.push({
      ...story,
      editorialSection: section
    });

    // Log assignments for verification
    const headline = story.sourceHeadline.substring(0, 60);
    const score = story.maineRelevanceScore || 0;
    console.log(`[${section.padEnd(25)}] [${score.toString().padStart(3)}] ${headline}...`);
  }

  console.log(`\n=== Section Assignment Complete ===\n`);
  console.log('Section Distribution:');
  for (const [section, count] of Object.entries(sectionCounts)) {
    if (count > 0) {
      console.log(`  ${section}: ${count}`);
    }
  }
  console.log();

  return results;
}

// =============================================================================
// FILE I/O
// =============================================================================

function getLatestFilteredPath(): string | null {
  const inboxDir = path.join(process.cwd(), 'content', 'inbox');

  const dateDirs = fs.readdirSync(inboxDir)
    .filter(name => name.match(/^\d{4}-\d{2}-\d{2}$/))
    .sort()
    .reverse();

  if (dateDirs.length === 0) {
    console.error('No date directories found in content/inbox');
    return null;
  }

  const latestDate = dateDirs[0];
  const dateDir = path.join(inboxDir, latestDate);

  const hourFiles = fs.readdirSync(dateDir)
    .filter(f => f.match(/^\d{2}-maine-filtered\.json$/))
    .sort()
    .reverse();

  if (hourFiles.length === 0) {
    console.error(`No Maine-filtered files found in ${dateDir}`);
    return null;
  }

  const latestFile = hourFiles[0];
  return path.join(dateDir, latestFile);
}

function loadStories(filePath: string): ScoredStory[] {
  console.log(`Loading stories from: ${filePath}`);
  const content = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);
  console.log(`Loaded ${data.length} stories\n`);
  return data;
}

function saveSectionedStories(stories: Array<ScoredStory & { editorialSection: EditorialSection }>, outputPath: string): void {
  const outputDir = path.dirname(outputPath);

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  fs.writeFileSync(outputPath, JSON.stringify(stories, null, 2));
  console.log(`✓ Saved sectioned stories to: ${outputPath}`);
}

// =============================================================================
// MAIN
// =============================================================================

function main() {
  console.log('=== Dirigo Report Editorial Section Assignment ===\n');

  // Find latest Maine-filtered stories
  const filteredPath = getLatestFilteredPath();
  if (!filteredPath) {
    console.error('✗ No Maine-filtered stories found');
    console.error('  Run filterMaineRelevantStories.ts first');
    process.exit(1);
  }

  // Load stories
  const stories = loadStories(filteredPath);

  // Assign sections
  const sectioned = assignSections(stories);

  // Generate output filename (HH-sectioned.json)
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
  const hour = String(now.getHours()).padStart(2, '0'); // HH
  const outputDir = path.join(process.cwd(), 'content', 'inbox', dateStr);
  const outputFile = path.join(outputDir, `${hour}-sectioned.json`);

  // Save sectioned stories
  saveSectionedStories(sectioned, outputFile);

  console.log('✓ Editorial section assignment complete');
}

// =============================================================================
// ENTRY POINT
// =============================================================================

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error('Unhandled error:', error);
    process.exit(1);
  }
}

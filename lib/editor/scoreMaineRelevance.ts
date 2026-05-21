/**
 * scoreMaineRelevance.ts - Score stories for Maine relevance
 *
 * Scores stories on a 0-100 scale based on Maine entities, sources, and context.
 */

import fs from 'fs';
import path from 'path';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

interface MaineEntities {
  stateTerms: string[];
  citiesAndTowns: string[];
  counties: string[];
  institutions: string[];
  industriesAndTopics: string[];
  ambiguousLocations: Array<{
    name: string;
    contextRequired: boolean;
    maineIndicators: string[];
  }>;
}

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
}

interface MaineRelevanceResult {
  maineRelevanceScore: number;
  maineRelevanceReason: string;
  relevanceStatus: "maine" | "regional" | "national_with_maine_angle" | "not_maine";
}

interface SourceConfig {
  id: string;
  name: string;
  sourceScope: "maine_local" | "maine_official" | "maine_weather" | "new_england" | "national" | "other";
  requiresMaineEntityMatch: boolean;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

const MAINE_ENTITIES_PATH = path.join(process.cwd(), 'content', 'config', 'maineEntities.json');
const SOURCES_CONFIG_PATH = path.join(process.cwd(), 'content', 'config', 'sources.json');

// =============================================================================
// LOAD CONFIGURATION
// =============================================================================

function loadMaineEntities(): MaineEntities {
  try {
    const content = fs.readFileSync(MAINE_ENTITIES_PATH, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    console.error('Failed to load Maine entities:', error);
    return {
      stateTerms: ["Maine", "ME"],
      citiesAndTowns: [],
      counties: [],
      institutions: [],
      industriesAndTopics: [],
      ambiguousLocations: []
    };
  }
}

function loadSourcesConfig(): Record<string, SourceConfig> {
  try {
    const content = fs.readFileSync(SOURCES_CONFIG_PATH, 'utf-8');
    const data = JSON.parse(content);
    const sourceMap: Record<string, SourceConfig> = {};

    for (const source of data.sources) {
      sourceMap[source.id] = {
        id: source.id,
        name: source.name,
        sourceScope: source.sourceScope || "other",
        requiresMaineEntityMatch: source.requiresMaineEntityMatch || false
      };
    }

    return sourceMap;
  } catch (error) {
    console.error('Failed to load sources config:', error);
    return {};
  }
}

// =============================================================================
// TEXT ANALYSIS
// =============================================================================

function normalizeText(text: string): string {
  return text.toLowerCase().trim();
}

function countMatches(text: string, entities: string[]): number {
  const normalized = normalizeText(text);
  let count = 0;

  for (const entity of entities) {
    const normalizedEntity = normalizeText(entity);
    // Use word boundary matching to avoid false positives
    const regex = new RegExp(`\\b${normalizedEntity}\\b`, 'gi');
    const matches = normalized.match(regex);
    if (matches) {
      count += matches.length;
    }
  }

  return count;
}

function checkAmbiguousLocation(
  text: string,
  ambiguous: MaineEntities["ambiguousLocations"][0],
  entities: MaineEntities
): boolean {
  const normalized = normalizeText(text);

  // Check if the ambiguous location is mentioned
  if (!normalized.includes(ambiguous.name.toLowerCase())) {
    return false;
  }

  // If context is required, look for Maine indicators
  if (ambiguous.contextRequired) {
    const hasMaineIndicator = ambiguous.maineIndicators.some(indicator =>
      normalizeText(text).includes(indicator.toLowerCase())
    );

    if (!hasMaineIndicator) {
      return false;
    }
  }

  return true;
}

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

// =============================================================================
// SCORING LOGIC
// =============================================================================

function scoreMaineRelevance(story: ScoredStory): MaineRelevanceResult {
  const entities = loadMaineEntities();
  const sourcesConfig = loadSourcesConfig();
  const sourceConfig = sourcesConfig[story.sourceId];

  // Combine all text for analysis
  const fullText = [
    story.sourceHeadline,
    story.summary || '',
    story.url
  ].join(' ').toLowerCase();

  let score = 0;
  const reasons: string[] = [];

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

  // 2. Check for state terms (strong signal)
  const stateTermMatches = countMatches(fullText, entities.stateTerms);
  if (stateTermMatches > 0) {
    score += 25;
    reasons.push(`Mentions Maine (${stateTermMatches} times)`);
  }

  // 3. Check for cities/towns (strong signal)
  const cityMatches = countMatches(fullText, entities.citiesAndTowns);
  if (cityMatches > 0) {
    score += Math.min(30, cityMatches * 15); // Cap at 30 points
    reasons.push(`Mentions Maine cities/towns (${cityMatches} times)`);
  }

  // 4. Check for counties (moderate signal)
  const countyMatches = countMatches(fullText, entities.counties);
  if (countyMatches > 0) {
    score += Math.min(15, countyMatches * 8);
    reasons.push(`Mentions Maine counties (${countyMatches} times)`);
  }

  // 5. Check for institutions (moderate signal)
  const institutionMatches = countMatches(fullText, entities.institutions);
  if (institutionMatches > 0) {
    score += Math.min(20, institutionMatches * 10);
    reasons.push(`Mentions Maine institutions (${institutionMatches} times)`);
  }

  // 6. Check for industries/topics (moderate signal)
  const industryMatches = countMatches(fullText, entities.industriesAndTopics);
  if (industryMatches > 0) {
    score += Math.min(15, industryMatches * 8);
    reasons.push(`Mentions Maine industries/topics (${industryMatches} times)`);
  }

  // 7. Handle ambiguous locations
  for (const ambiguous of entities.ambiguousLocations) {
    if (checkAmbiguousLocation(fullText, ambiguous, entities)) {
      score += 10;
      reasons.push(`Mentions ${ambiguous.name} (with Maine context)`);
    }
  }

  // 8. Check URL for Maine indicators
  const urlLower = story.url.toLowerCase();
  if (urlLower.includes('maine') || urlLower.includes('/me/')) {
    score += 5;
    reasons.push("URL contains Maine indicators");
  }

  // 9. Detect negative signals
  const negativeSignals = detectNegativeSignals(fullText, sourceConfig);
  if (negativeSignals.score > 0) {
    score -= negativeSignals.score;
    reasons.push(...negativeSignals.reasons.map(r => `PENALTY: ${r}`));
  }

  // 10. Ensure score doesn't go negative
  score = Math.max(0, score);

  // 11. Cap score at 100
  score = Math.min(100, score);

  // 12. Determine relevance status
  let relevanceStatus: MaineRelevanceResult["relevanceStatus"];
  if (score >= 70) {
    relevanceStatus = "maine";
  } else if (score >= 50) {
    relevanceStatus = "national_with_maine_angle";
  } else if (score >= 30) {
    relevanceStatus = "regional";
  } else {
    relevanceStatus = "not_maine";
  }

  // 13. Apply source-specific rules
  if (sourceConfig && sourceConfig.requiresMaineEntityMatch) {
    // If source requires Maine entity match and we don't have one, heavily penalize
    const hasMaineEntity = stateTermMatches > 0 || cityMatches > 0 || countyMatches > 0 || institutionMatches > 0;

    if (!hasMaineEntity) {
      score = Math.max(0, score - 60); // Increased penalty from 50
      reasons.push("Source requires Maine entity match - none found");
      relevanceStatus = "not_maine";
    }
  }

  const reason = reasons.length > 0
    ? reasons.join('; ')
    : "No Maine relevance detected";

  return {
    maineRelevanceScore: score,
    maineRelevanceReason: reason,
    relevanceStatus
  };
}

// =============================================================================
// BATCH PROCESSING
// =============================================================================

function scoreStories(stories: ScoredStory[]): Array<ScoredStory & MaineRelevanceResult> {
  console.log(`\n=== Scoring ${stories.length} stories for Maine relevance ===\n`);

  const results: Array<ScoredStory & MaineRelevanceResult> = [];

  for (const story of stories) {
    const relevance = scoreMaineRelevance(story);

    // Only log interesting cases
    if (relevance.maineRelevanceScore >= 50 || relevance.maineRelevanceScore < 10) {
      const score = relevance.maineRelevanceScore;
      const status = relevance.relevanceStatus;
      const headline = story.sourceHeadline.substring(0, 60);

      if (score >= 70) {
        console.log(`✓ [${score}] ${headline}... (${status})`);
      } else if (score >= 50) {
        console.log(`~ [${score}] ${headline}... (${status})`);
      } else {
        console.log(`✗ [${score}] ${headline}... (${status})`);
      }
    }

    results.push({
      ...story,
      ...relevance
    });
  }

  console.log(`\n=== Scoring Complete ===\n`);

  return results;
}

// =============================================================================
// EXPORTS
// =============================================================================

export {
  scoreMaineRelevance,
  scoreStories,
  MaineRelevanceResult,
  ScoredStory
};

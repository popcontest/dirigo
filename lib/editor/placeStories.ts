/**
 * placeStories.ts - Story placement engine
 *
 * Decides which stories go where on the homepage based on:
 * - Editorial scores and classifications
 * - Placement rules and thresholds
 * - Zone suitability and section preferences
 * - Displacement thresholds to prevent churn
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
  canonicalUrl: string;
  source: string;
  sourceId: string;
  sourceType: string;
  publishedAt: string;
  fetchedAt: string;
  summary: string;
  rawCategory: string;
  initialSectionHint: string;
  dedupeMetadata: {
    duplicatesRemoved: number;
    duplicateSources: string[];
    keptAs: string;
    dedupeReason?: string;
  };
  storyClass: string;
  editorialAngles: string[];
  labels: string[];
  confidence: number;
  likelySections: string[];
  bestFitZones: string[];
  classificationReason: string;
  storyClusterId?: string;
  scores: {
    urgencyScore: number;
    impactScore: number;
    maineRelevanceScore: number;
    freshnessScore: number;
    sourceTrustScore: number;
    conflictScore: number;
    scandalScore: number;
    publicSafetyScore: number;
    weatherScore: number;
    institutionalFailureScore: number;
    taxpayerMoneyScore: number;
    weirdnessScore: number;
    clickPowerScore: number;
    legalRiskScore: number;
    duplicatePenalty: number;
    stalePenalty: number;
    repetitionPenalty: number;
    sourceDiversityPenalty: number;
    finalEditorialScore: number;
  };
  scoringReason: string;
}

interface PlacementRules {
  displacementThresholds: Record<string, number>;
  aboveLogoAbsoluteGate: {
    finalEditorialScore: number;
    urgencyScore: number;
    statewideImpactScore: number;
    confidenceScore: number;
    legalRiskScore: number;
  };
  aboveLogoAllowedClasses: string[];
  slotHalfLifeHours: Record<string, string>;
}

interface SectionConfig {
  id: string;
  title: string;
  columnPreference: 'left' | 'center' | 'right';
  maxItems: number;
  minItems: number;
  priority: number;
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

interface HomepageEdition {
  editionTime: string;
  dateLabel: string;
  updateLabel: string;
  nextUpdateLabel: string;
  mastheadNote: string | null;
  aboveLogo: PlacedStory | null;
  topStrip: PlacedStory | null;
  splash: PlacedStory | null;
  secondarySplash: PlacedStory[];
  columns: {
    left: Array<{
      title: string;
      stories: PlacedStory[];
    }>;
    center: Array<{
      title: string;
      stories: PlacedStory[];
    }>;
    right: Array<{
      title: string;
      stories: PlacedStory[];
    }>;
  };
  footerLinks: PlacedStory[];
  editorialSummary: string;
  archivePath: string;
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

export interface PlacementResult {
  edition: HomepageEdition;
  decisions: {
    aboveLogo: { story: ScoredStory | null; reason: string };
    topStrip: { story: ScoredStory | null; reason: string };
    splash: { story: ScoredStory | null; reason: string };
    secondarySplash: { stories: ScoredStory[]; reason: string };
    columnLeads: {
      left: { story: ScoredStory | null; reason: string };
      center: { story: ScoredStory | null; reason: string };
      right: { story: ScoredStory | null; reason: string };
    };
  };
}

// =============================================================================
// CONFIG LOADING
// =============================================================================

function loadScoredStories(): ScoredStory[] {
  const scoredPath = path.join(process.cwd(), 'content', 'generated', 'HH-scored.json');
  const data = fs.readFileSync(scoredPath, 'utf-8');
  return JSON.parse(data);
}

function loadPlacementRules(): PlacementRules {
  const rulesPath = path.join(process.cwd(), 'content', 'config', 'placementRules.json');
  const data = fs.readFileSync(rulesPath, 'utf-8');
  return JSON.parse(data);
}

function loadSectionConfig(): SectionConfig[] {
  const sectionsPath = path.join(process.cwd(), 'content', 'config', 'sections.json');
  const data = fs.readFileSync(sectionsPath, 'utf-8');
  return JSON.parse(data).sections;
}

function loadCurrentEdition(): CurrentEdition | null {
  const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');
  if (!fs.existsSync(currentPath)) {
    return null;
  }
  const data = fs.readFileSync(currentPath, 'utf-8');
  return JSON.parse(data);
}

// =============================================================================
// PLACEMENT HELPERS
// =============================================================================

function createPlacedStory(story: ScoredStory, section: string): PlacedStory {
  return {
    storyId: story.id,
    sourceHeadline: story.sourceHeadline,
    displayHeadline: generateDisplayHeadline(story),
    url: story.canonicalUrl || story.url,
    source: story.source,
    publishedAt: story.publishedAt,
    fetchedAt: story.fetchedAt,
    section,
    labels: story.labels,
    headlineMode: determineHeadlineMode(story),
    headlineIntensity: calculateHeadlineIntensity(story),
    publicNote: null,
    imageUrl: null,
    score: story.scores.finalEditorialScore,
    storyClass: story.storyClass,
  };
}

function generateDisplayHeadline(story: ScoredStory): string {
  // Start with source headline
  let headline = story.sourceHeadline;

  // Compress for space
  if (headline.length > 60) {
    // Remove common filler words
    headline = headline
      .replace(/\b(Maine|state|official|say|reports|according to)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Handle specific patterns
  if (story.storyClass === 'POLITICAL_CONFLICT' || story.storyClass === 'INSTITUTIONAL_FAILURE') {
    // Use power conflict or institutional failure mode
    if (headline.length > 50) {
      headline = headline.substring(0, 47) + '...';
    }
  }

  return headline;
}

function determineHeadlineMode(story: ScoredStory): string {
  if (story.labels.includes('ALERT') || story.labels.includes('BREAKING')) {
    return 'STRAIGHT_ALARM';
  }
  if (story.storyClass === 'POLITICAL_CONFLICT') {
    return 'POWER_CONFLICT';
  }
  if (story.storyClass === 'INSTITUTIONAL_FAILURE') {
    return 'INSTITUTIONAL_FAILURE';
  }
  if (story.storyClass === 'TAXPAYER_MONEY') {
    return 'TAXPAYER_ANGER';
  }
  if (story.storyClass === 'LOCAL_WEIRD') {
    return 'WEIRD_MAINE';
  }
  return 'COMPRESSED';
}

function calculateHeadlineIntensity(story: ScoredStory): number {
  const score = story.scores.finalEditorialScore;
  if (score >= 90) return 4;
  if (score >= 80) return 3;
  if (score >= 70) return 2;
  if (score >= 60) return 1;
  return 0;
}

function checkAboveLogoGate(story: ScoredStory, rules: PlacementRules): boolean {
  const gate = rules.aboveLogoAbsoluteGate;
  const scores = story.scores;

  // Must clear ALL thresholds
  if (scores.finalEditorialScore < gate.finalEditorialScore) return false;
  if (scores.urgencyScore < gate.urgencyScore) return false;
  if (scores.impactScore < gate.statewideImpactScore) return false;
  if (story.confidence < gate.confidenceScore) return false;
  if (scores.legalRiskScore > gate.legalRiskScore) return false;

  // Must be allowed class
  if (!rules.aboveLogoAllowedClasses.includes(story.storyClass)) {
    return false;
  }

  return true;
}

function passesDisplacementThreshold(
  newStory: ScoredStory,
  currentStory: PlacedStory | null,
  zone: string,
  rules: PlacementRules
): boolean {
  // No current story - place new one
  if (!currentStory) return true;

  const threshold = rules.displacementThresholds[zone];
  const newScore = newStory.scores.finalEditorialScore;
  const currentScore = currentStory.score;

  // Must beat current by threshold
  return newScore >= currentScore + threshold;
}

// =============================================================================
// PLACEMENT LOGIC
// =============================================================================

function selectAboveLogo(
  stories: ScoredStory[],
  currentAboveLogo: PlacedStory | null,
  rules: PlacementRules,
  usedIds: Set<string>
): { story: ScoredStory | null; reason: string } {
  // Filter candidates that clear absolute gate
  const gateCandidates = stories.filter((s) =>
    checkAboveLogoGate(s, rules) && !usedIds.has(s.id)
  );

  if (gateCandidates.length === 0) {
    return {
      story: null,
      reason: 'No story clears above-logo absolute gate (finalScore≥95, urgency≥90, impact≥85, confidence≥90, legalRisk≤30, and allowed class)',
    };
  }

  // Sort by final score
  gateCandidates.sort((a, b) => b.scores.finalEditorialScore - a.scores.finalEditorialScore);
  const topCandidate = gateCandidates[0];

  // Check displacement threshold
  if (!passesDisplacementThreshold(topCandidate, currentAboveLogo, 'ZONE_ABOVE_LOGO', rules)) {
    return {
      story: null,
      reason: `Top candidate "${topCandidate.sourceHeadline}" (score: ${topCandidate.scores.finalEditorialScore.toFixed(1)}) does not beat current above-logo by threshold (+${rules.displacementThresholds.ZONE_ABOVE_LOGO} points)`,
    };
  }

  return {
    story: topCandidate,
    reason: `Cleared absolute gate with score ${topCandidate.scores.finalEditorialScore.toFixed(1)} (urgency: ${topCandidate.scores.urgencyScore}, impact: ${topCandidate.scores.impactScore}, class: ${topCandidate.storyClass})`,
  };
}

function selectTopStrip(
  stories: ScoredStory[],
  currentTopStrip: PlacedStory | null,
  rules: PlacementRules,
  usedIds: Set<string>
): { story: ScoredStory | null; reason: string } {
  // Major alerts that don't clear above-logo gate
  const candidates = stories.filter(
    (s) =>
      s.scores.finalEditorialScore >= 80 &&
      s.scores.urgencyScore >= 75 &&
      (s.labels.includes('ALERT') ||
        s.labels.includes('BREAKING') ||
        s.storyClass === 'URGENT_PUBLIC_SAFETY' ||
        s.storyClass === 'WEATHER_POWER_ALARM') &&
      !usedIds.has(s.id)
  );

  if (candidates.length === 0) {
    return {
      story: null,
      reason: 'No story meets top-strip criteria (major alert with score≥80, urgency≥75)',
    };
  }

  candidates.sort((a, b) => b.scores.finalEditorialScore - a.scores.finalEditorialScore);
  const topCandidate = candidates[0];

  if (!passesDisplacementThreshold(topCandidate, currentTopStrip, 'ZONE_TOP_STRIP', rules)) {
    return {
      story: null,
      reason: `Top candidate "${topCandidate.sourceHeadline}" (score: ${topCandidate.scores.finalEditorialScore.toFixed(1)}) does not beat current top-strip by threshold (+${rules.displacementThresholds.ZONE_TOP_STRIP} points)`,
    };
  }

  return {
    story: topCandidate,
    reason: `Major alert with score ${topCandidate.scores.finalEditorialScore.toFixed(1)} (urgency: ${topCandidate.scores.urgencyScore})`,
  };
}

function selectSplash(
  stories: ScoredStory[],
  currentSplash: PlacedStory | null,
  rules: PlacementRules,
  usedIds: Set<string>
): { story: ScoredStory | null; reason: string } {
  // Splash must be story human editor would splash
  // Not just highest score - needs narrative power
  const candidates = stories.filter(
    (s) =>
      s.bestFitZones.includes('ZONE_SPLASH') &&
      s.scores.finalEditorialScore >= 70 &&
      s.scores.impactScore >= 65 &&
      !usedIds.has(s.id) &&
      // Exclude pure filler, opinion, docs
      !['FILLER', 'OPINION', 'DOCUMENTS_RECORDS'].includes(s.storyClass)
  );

  if (candidates.length === 0) {
    return {
      story: null,
      reason: 'No story meets splash criteria (ZONE_SPLASH best fit, score≥70, impact≥65, non-filler)',
    };
  }

  // Prioritize: conflict > failure > major breaking > urgency > money
  const classPriority: Record<string, number> = {
    POLITICAL_CONFLICT: 100,
    INSTITUTIONAL_FAILURE: 95,
    MAJOR_BREAKING: 90,
    URGENT_PUBLIC_SAFETY: 85,
    WEATHER_POWER_ALARM: 80,
    TAXPAYER_MONEY: 75,
    COURTS_COPS: 70,
    SCHOOLS_TOWN_HALLS: 65,
    ELITE_CLASS_FRICTION: 60,
    MAINE_IDENTITY: 55,
    LOCAL_WEIRD: 50,
    SOFT_CLICKABLE: 45,
  };

  candidates.sort((a, b) => {
    const priorityDiff = (classPriority[b.storyClass] || 0) - (classPriority[a.storyClass] || 0);
    if (priorityDiff !== 0) return priorityDiff;

    return b.scores.finalEditorialScore - a.scores.finalEditorialScore;
  });

  const topCandidate = candidates[0];

  if (!passesDisplacementThreshold(topCandidate, currentSplash, 'ZONE_SPLASH', rules)) {
    return {
      story: null,
      reason: `Top splash candidate "${topCandidate.sourceHeadline}" (score: ${topCandidate.scores.finalEditorialScore.toFixed(1)}) does not beat current splash by threshold (+${rules.displacementThresholds.ZONE_SPLASH} points)`,
    };
  }

  return {
    story: topCandidate,
    reason: `Splash-worthy ${topCandidate.storyClass} with score ${topCandidate.scores.finalEditorialScore.toFixed(1)} (impact: ${topCandidate.scores.impactScore})`,
  };
}

function selectSecondarySplash(
  stories: ScoredStory[],
  splashStory: ScoredStory | null,
  rules: PlacementRules,
  usedIds: Set<string>
): { stories: ScoredStory[]; reason: string } {
  const candidates = stories.filter(
    (s) =>
      s.scores.finalEditorialScore >= 60 &&
      !usedIds.has(s.id) &&
      s.id !== (splashStory?.id ?? '')
  );

  if (candidates.length === 0) {
    return {
      stories: [],
      reason: 'No stories available for secondary splash',
    };
  }

  // Look for related developments or second major story
  const selected: ScoredStory[] = [];
  const maxSecondary = 4;

  // If we have a splash, try to find related stories
  if (splashStory && splashStory.storyClusterId) {
    const related = candidates.filter(
      (s) => s.storyClusterId === splashStory.storyClusterId
    );
    related.sort((a, b) => b.scores.finalEditorialScore - a.scores.finalEditorialScore);
    selected.push(...related.slice(0, 2));
  }

  // Fill remaining with high-scoring stories
  const remaining = candidates.filter(
    (s) => !selected.find((sel) => sel.id === s.id)
  );
  remaining.sort((a, b) => b.scores.finalEditorialScore - a.scores.finalEditorialScore);

  const slotsAvailable = maxSecondary - selected.length;
  selected.push(...remaining.slice(0, slotsAvailable));

  return {
    stories: selected.slice(0, maxSecondary),
    reason: `Selected ${selected.length} secondary splash stories (${selected.map((s) => s.storyClass).join(', ')})`,
  };
}

function selectColumnLeads(
  stories: ScoredStory[],
  currentEdition: CurrentEdition | null,
  rules: PlacementRules,
  usedIds: Set<string>
): {
  left: { story: ScoredStory | null; reason: string };
  center: { story: ScoredStory | null; reason: string };
  right: { story: ScoredStory | null; reason: string };
} {
  // Left column: power/politics
  const leftCandidates = stories.filter(
    (s) =>
      (s.storyClass === 'POLITICAL_CONFLICT' ||
        s.storyClass === 'INSTITUTIONAL_FAILURE' ||
        s.storyClass === 'TAXPAYER_MONEY' ||
        s.storyClass === 'SCHOOLS_TOWN_HALLS' ||
        s.likelySections.some((sec) =>
          ['AUGUSTA', 'SCHOOLS / TOWN HALLS', 'FRONT PAGE'].includes(sec)
        )) &&
      s.bestFitZones.includes('ZONE_LEFT_COLUMN_LEAD') &&
      !usedIds.has(s.id)
  );

  // Center column: danger/weather
  const centerCandidates = stories.filter(
    (s) =>
      (s.storyClass === 'URGENT_PUBLIC_SAFETY' ||
        s.storyClass === 'WEATHER_POWER_ALARM' ||
        s.storyClass === 'COURTS_COPS' ||
        s.likelySections.some((sec) =>
          ['COURTS / COPS', 'WEATHER / POWER', 'NATIONAL STORIES WITH MAINE ANGLE'].includes(sec)
        )) &&
      s.bestFitZones.includes('ZONE_CENTER_COLUMN_LEAD') &&
      !usedIds.has(s.id)
  );

  // Right column: weird/culture
  const rightCandidates = stories.filter(
    (s) =>
      (s.storyClass === 'LOCAL_WEIRD' ||
        s.storyClass === 'MAINE_IDENTITY' ||
        s.storyClass === 'SOFT_CLICKABLE' ||
        s.likelySections.some((sec) =>
          ['WEIRD MAINE', 'CULTURE / FOOD / EVENTS', 'COAST / LOBSTER / FISHERIES', 'BUSINESS / REAL ESTATE'].includes(sec)
        )) &&
      s.bestFitZones.includes('ZONE_RIGHT_COLUMN_LEAD') &&
      !usedIds.has(s.id)
  );

  const currentLeftLead = currentEdition?.columns.left?.[0]?.stories?.[0] ?? null;
  const currentCenterLead = currentEdition?.columns.center?.[0]?.stories?.[0] ?? null;
  const currentRightLead = currentEdition?.columns.right?.[0]?.stories?.[0] ?? null;

  const selectLead = (
    candidates: ScoredStory[],
    current: PlacedStory | null,
    zone: string
  ): { story: ScoredStory | null; reason: string } => {
    if (candidates.length === 0) {
      return {
        story: null,
        reason: `No candidates available for ${zone}`,
      };
    }

    candidates.sort((a, b) => b.scores.finalEditorialScore - a.scores.finalEditorialScore);
    const topCandidate = candidates[0];

    if (!passesDisplacementThreshold(topCandidate, current, zone, rules)) {
      return {
        story: null,
        reason: `Top candidate "${topCandidate.sourceHeadline}" (score: ${topCandidate.scores.finalEditorialScore.toFixed(1)}) does not beat current by threshold (+${rules.displacementThresholds[zone]} points)`,
      };
    }

    return {
      story: topCandidate,
      reason: `Selected as ${zone} with score ${topCandidate.scores.finalEditorialScore.toFixed(1)} (${topCandidate.storyClass})`,
    };
  };

  return {
    left: selectLead(leftCandidates, currentLeftLead, 'ZONE_LEFT_COLUMN_LEAD'),
    center: selectLead(centerCandidates, currentCenterLead, 'ZONE_CENTER_COLUMN_LEAD'),
    right: selectLead(rightCandidates, currentRightLead, 'ZONE_RIGHT_COLUMN_LEAD'),
  };
}

interface SectionColumns {
  left: Array<{ title: string; stories: PlacedStory[] }>;
  center: Array<{ title: string; stories: PlacedStory[] }>;
  right: Array<{ title: string; stories: PlacedStory[] }>;
}

function fillSections(
  stories: ScoredStory[],
  sections: SectionConfig[],
  placedStories: PlacedStory[],
  usedIds: Set<string>
): SectionColumns {
  const result: SectionColumns = {
    left: [],
    center: [],
    right: [],
  };

  // Group by column
  const byColumn = {
    left: sections.filter((s) => s.columnPreference === 'left'),
    center: sections.filter((s) => s.columnPreference === 'center'),
    right: sections.filter((s) => s.columnPreference === 'right'),
  };

  const fillColumn = (
    sectionList: SectionConfig[],
    columnPlacements: PlacedStory[]
  ): Array<{
    title: string;
    stories: PlacedStory[];
  }> => {
    const result: Array<{
      title: string;
      stories: PlacedStory[];
    }> = [];

    for (const section of sectionList) {
      // Get stories for this section
      const sectionStories = stories.filter(
        (s) =>
          s.likelySections.includes(section.title) &&
          !usedIds.has(s.id)
      );

      // Sort by priority and score
      sectionStories.sort((a, b) => b.scores.finalEditorialScore - a.scores.finalEditorialScore);

      // Take up to maxItems
      const selected = sectionStories.slice(0, section.maxItems);

      if (selected.length >= section.minItems) {
        const placed = selected.map((s) => createPlacedStory(s, section.title));
        result.push({
          title: section.title,
          stories: placed,
        });

        // Mark as used
        selected.forEach((s) => usedIds.add(s.id));
      }
    }

    return result;
  };

  return {
    left: fillColumn(byColumn.left, []),
    center: fillColumn(byColumn.center, []),
    right: fillColumn(byColumn.right, []),
  };
}

// =============================================================================
// MAIN PLACEMENT FUNCTION
// =============================================================================

export function placeStories(): PlacementResult {
  // Load all data
  const stories = loadScoredStories();
  const rules = loadPlacementRules();
  const sections = loadSectionConfig();
  const currentEdition = loadCurrentEdition();

  const usedIds = new Set<string>();

  // Step 1: Above logo (only if clears absolute gate)
  const aboveLogoDecision = selectAboveLogo(
    stories,
    currentEdition?.aboveLogo ?? null,
    rules,
    usedIds
  );
  if (aboveLogoDecision.story) {
    usedIds.add(aboveLogoDecision.story.id);
  }

  // Step 2: Top strip (major alerts not meeting above-logo threshold)
  const topStripDecision = selectTopStrip(
    stories,
    currentEdition?.topStrip ?? null,
    rules,
    usedIds
  );
  if (topStripDecision.story) {
    usedIds.add(topStripDecision.story.id);
  }

  // Step 3: Splash headline
  const splashDecision = selectSplash(
    stories,
    currentEdition?.splash ?? null,
    rules,
    usedIds
  );
  if (splashDecision.story) {
    usedIds.add(splashDecision.story.id);
  }

  // Step 4: Secondary splash
  const secondarySplashDecision = selectSecondarySplash(
    stories,
    splashDecision.story,
    rules,
    usedIds
  );
  secondarySplashDecision.stories.forEach((s) => usedIds.add(s.id));

  // Step 5: Column leads
  const columnLeadsDecision = selectColumnLeads(
    stories,
    currentEdition,
    rules,
    usedIds
  );
  if (columnLeadsDecision.left.story) usedIds.add(columnLeadsDecision.left.story!.id);
  if (columnLeadsDecision.center.story) usedIds.add(columnLeadsDecision.center.story!.id);
  if (columnLeadsDecision.right.story) usedIds.add(columnLeadsDecision.right.story!.id);

  // Step 6: Fill sections
  const sectionColumns = fillSections(stories, sections, [], usedIds);

  // Build edition
  const now = new Date();
  const edition: HomepageEdition = {
    editionTime: now.toISOString(),
    dateLabel: now.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    updateLabel: now.toLocaleTimeString('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      minute: '2-digit',
    }) + ' EDT',
    nextUpdateLabel: 'Next update at ' + new Date(now.getTime() + 60 * 60 * 1000).toLocaleTimeString('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      minute: '2-digit',
    }) + ' EDT',
    mastheadNote: null,
    aboveLogo: aboveLogoDecision.story ? createPlacedStory(aboveLogoDecision.story, 'ABOVE LOGO') : null,
    topStrip: topStripDecision.story ? createPlacedStory(topStripDecision.story, 'TOP STRIP') : null,
    splash: splashDecision.story ? createPlacedStory(splashDecision.story, 'SPLASH') : null,
    secondarySplash: secondarySplashDecision.stories.map((s) => createPlacedStory(s, 'SECONDARY SPLASH')),
    columns: {
      left: [
        ...(columnLeadsDecision.left.story ? [{
          title: 'LEAD',
          stories: [createPlacedStory(columnLeadsDecision.left.story, 'LEFT COLUMN LEAD')],
        }] : []),
        ...sectionColumns.left,
      ],
      center: [
        ...(columnLeadsDecision.center.story ? [{
          title: 'LEAD',
          stories: [createPlacedStory(columnLeadsDecision.center.story, 'CENTER COLUMN LEAD')],
        }] : []),
        ...sectionColumns.center,
      ],
      right: [
        ...(columnLeadsDecision.right.story ? [{
          title: 'LEAD',
          stories: [createPlacedStory(columnLeadsDecision.right.story, 'RIGHT COLUMN LEAD')],
        }] : []),
        ...sectionColumns.right,
      ],
    },
    footerLinks: [],
    editorialSummary: generateEditorialSummary({
      aboveLogo: aboveLogoDecision,
      topStrip: topStripDecision,
      splash: splashDecision,
      secondarySplash: secondarySplashDecision,
      columnLeads: columnLeadsDecision,
    }),
    archivePath: `/archive/${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}/${now.getHours()}`,
  };

  return {
    edition,
    decisions: {
      aboveLogo: aboveLogoDecision,
      topStrip: topStripDecision,
      splash: splashDecision,
      secondarySplash: secondarySplashDecision,
      columnLeads: columnLeadsDecision,
    },
  };
}

function generateEditorialSummary(decisions: {
  aboveLogo: { story: ScoredStory | null; reason: string };
  topStrip: { story: ScoredStory | null; reason: string };
  splash: { story: ScoredStory | null; reason: string };
  secondarySplash: { stories: ScoredStory[]; reason: string };
  columnLeads: {
    left: { story: ScoredStory | null; reason: string };
    center: { story: ScoredStory | null; reason: string };
    right: { story: ScoredStory | null; reason: string };
  };
}): string {
  const parts: string[] = [];

  if (decisions.aboveLogo.story) {
    parts.push(`Above-logo emergency: "${decisions.aboveLogo.story.sourceHeadline}"`);
  } else {
    parts.push(`No above-logo emergency (${decisions.aboveLogo.reason})`);
  }

  if (decisions.topStrip.story) {
    parts.push(`Top-strip alert: "${decisions.topStrip.story.sourceHeadline}"`);
  } else {
    parts.push(`No top-strip (${decisions.topStrip.reason})`);
  }

  if (decisions.splash.story) {
    parts.push(`Splash: "${decisions.splash.story.sourceHeadline}" (${decisions.splash.story.storyClass})`);
  }

  if (decisions.secondarySplash.stories.length > 0) {
    parts.push(`${decisions.secondarySplash.stories.length} secondary splash stories`);
  }

  const columnLeads = [];
  if (decisions.columnLeads.left.story) columnLeads.push('left');
  if (decisions.columnLeads.center.story) columnLeads.push('center');
  if (decisions.columnLeads.right.story) columnLeads.push('right');

  if (columnLeads.length > 0) {
    parts.push(`Column leads: ${columnLeads.join(', ')}`);
  }

  return parts.join('. ') + '.';
}

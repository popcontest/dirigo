/**
 * runAiEditor.ts - AI editorial decision engine using LLM
 *
 * This module implements the AI editor that makes editorial decisions about
 * story placement using an LLM (OpenAI GPT-4 or mock for development).
 *
 * The AI editor:
 * - Loads scored stories and editorial context
 * - Prepares comprehensive context for the LLM
 * - Constructs a detailed prompt with editorial guidelines
 * - Calls the LLM API (or uses mock mode)
 * - Parses and validates the AI's decision
 * - Falls back to deterministic placement if AI fails
 */

import fs from 'fs';
import path from 'path';
import type {
  ScoredStory,
  HomepageEdition,
  EditorialDecision,
  EditorialMemory,
  ManualOverrides,
  PlacementDecision,
  StoryActionDecision,
  RejectedCandidate,
  PageZone,
  StoryCluster,
} from './types';
import * as placeStories from './placeStories';
import * as editorialMemory from './editorialMemory';
import * as manualOverrides from './manualOverrides';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

interface AiEditorContext {
  topCandidates: ScoredStory[];
  allStories: ScoredStory[];
  currentEdition: HomepageEdition | null;
  editorialMemory: editorialMemory.EditorialMemoryState;
  manualOverrides: manualOverrides.ManualOverrideConfig;
  clusters: StoryCluster[];
  placementRules: PlacementRules;
  sections: SectionConfig[];
  timestamp: string;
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

interface AiDecisionResponse {
  aboveLogo: {
    shouldPlace: boolean;
    storyId: string | null;
    reasoning: string;
  } | null;
  splash: {
    storyId: string;
    reasoning: string;
  } | null;
  secondarySplash: {
    storyIds: string[];
    reasoning: string;
  } | null;
  columnLeads: {
    left: { storyId: string | null; reasoning: string };
    center: { storyId: string | null; reasoning: string };
    right: { storyId: string | null; reasoning: string };
  };
  storyActions: Array<{
    storyId: string;
    action: 'place' | 'replace' | 'remove' | 'hold';
    zone?: PageZone;
    position?: number;
    reasoning: string;
  }>;
  overallReasoning: string;
  confidence: number;
}

interface AiEditorResult {
  decision: EditorialDecision;
  placementResult: placeStories.PlacementResult | null;
  usedAi: boolean;
  error?: string;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const AI_MODE = process.env.AI_EDITOR_MODE || 'mock'; // 'mock' | 'openai'
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const TOP_CANDIDATES_COUNT = 30;
const MIN_CONFIDENCE_THRESHOLD = 0.6;

// =============================================================================
// CONTEXT LOADING
// =============================================================================

function loadScoredStories(): ScoredStory[] {
  const scoredPath = path.join(process.cwd(), 'content', 'generated', 'HH-scored.json');

  if (!fs.existsSync(scoredPath)) {
    throw new Error(`Scored stories file not found: ${scoredPath}`);
  }

  const data = fs.readFileSync(scoredPath, 'utf-8');
  const stories = JSON.parse(data) as ScoredStory[];

  console.log(`[AiEditor] Loaded ${stories.length} scored stories`);

  return stories;
}

function loadCurrentEdition(): HomepageEdition | null {
  const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');

  if (!fs.existsSync(currentPath)) {
    console.log('[AiEditor] No current edition found');
    return null;
  }

  const data = fs.readFileSync(currentPath, 'utf-8');
  const edition = JSON.parse(data) as HomepageEdition & { editionTime?: string };

  console.log(`[AiEditor] Loaded current edition from ${edition.editionTime || edition.edition}`);

  return edition;
}

function loadPlacementRules(): PlacementRules {
  const rulesPath = path.join(process.cwd(), 'content', 'config', 'placementRules.json');

  if (!fs.existsSync(rulesPath)) {
    throw new Error(`Placement rules file not found: ${rulesPath}`);
  }

  const data = fs.readFileSync(rulesPath, 'utf-8');
  return JSON.parse(data) as PlacementRules;
}

function loadSectionConfig(): SectionConfig[] {
  const sectionsPath = path.join(process.cwd(), 'content', 'config', 'sections.json');

  if (!fs.existsSync(sectionsPath)) {
    throw new Error(`Sections config file not found: ${sectionsPath}`);
  }

  const data = fs.readFileSync(sectionsPath, 'utf-8');
  const config = JSON.parse(data) as { sections: SectionConfig[] };

  return config.sections;
}

function loadStoryClusters(): StoryCluster[] {
  // For now, return empty array - clustering will be implemented separately
  return [];
}

function buildAiEditorContext(): AiEditorContext {
  const allStories = loadScoredStories();
  const currentEdition = loadCurrentEdition();
  const editorialMemoryData = editorialMemory.getEditorialMemory();
  const manualOverridesData = manualOverrides.getOverrideConfig();
  const clusters = loadStoryClusters();
  const placementRules = loadPlacementRules();
  const sections = loadSectionConfig();

  // Filter out blocked stories
  const filteredStories = manualOverrides.filterBlockedStories(allStories);

  // Get top candidates by score
  const topCandidates = filteredStories
    .sort((a, b) => b.scores.finalEditorialScore - a.scores.finalEditorialScore)
    .slice(0, TOP_CANDIDATES_COUNT);

  console.log(`[AiEditor] Built context with ${topCandidates.length} top candidates from ${filteredStories.length} total stories`);

  return {
    topCandidates,
    allStories: filteredStories,
    currentEdition,
    editorialMemory: editorialMemoryData,
    manualOverrides: manualOverridesData,
    clusters,
    placementRules,
    sections,
    timestamp: new Date().toISOString(),
  };
}

// =============================================================================
// PROMPT CONSTRUCTION
// =============================================================================

function constructAiPrompt(context: AiEditorContext): string {
  const prompt: string[] = [];

  // Role definition
  prompt.push('You are the AI editor of the Dirigo Report, a Maine news aggregation homepage.');
  prompt.push('');
  prompt.push('Your editorial instinct:');
  prompt.push('- Power matters: political conflicts, institutional failures, scandals');
  prompt.push('- Conflict matters: public safety, weather emergencies, taxpayer money');
  prompt.push('- Danger matters: urgent threats, breaking news, live developments');
  prompt.push('- Local identity matters: Maine-specific stories, weird Maine, culture');
  prompt.push('');
  prompt.push('Your task: Decide story placement for the next homepage edition.');
  prompt.push('');

  // Placement rules
  prompt.push('## PLACEMENT RULES');
  prompt.push('');
  prompt.push('### Above-Logo Position');
  prompt.push('- ONLY use for extraordinary emergencies (score ≥95, urgency ≥90)');
  prompt.push('- Must be: MAJOR_BREAKING, URGENT_PUBLIC_SAFETY, WEATHER_POWER_ALARM, POLITICAL_CONFLICT, or INSTITUTIONAL_FAILURE');
  prompt.push('- Default to NULL unless truly exceptional');
  prompt.push('');
  prompt.push('### Splash Position');
  prompt.push('- Main headline story (score ≥70, impact ≥65)');
  prompt.push('- Story with narrative power and conflict');
  prompt.push('- Prioritize: POLITICAL_CONFLICT > INSTITUTIONAL_FAILURE > MAJOR_BREAKING > URGENT_PUBLIC_SAFETY');
  prompt.push('');
  prompt.push('### Secondary Splash');
  prompt.push('- 2-4 supporting stories (score ≥60)');
  prompt.push('- Related developments or second-tier major stories');
  prompt.push('');
  prompt.push('### Column Leads');
  prompt.push('- Left column: Power/politics (Augusta, schools, courts, documents)');
  prompt.push('- Center column: Danger/weather (public safety, weather power, courts cops)');
  prompt.push('- Right column: Culture/coast (weird Maine, coast lobster, business real estate)');
  prompt.push('');
  prompt.push('### Displacement Thresholds');
  prompt.push('- Above-logo: +25 points over current');
  prompt.push('- Splash: +15 points over current');
  prompt.push('- Top-strip: +18 points over current');
  prompt.push('- Column leads: +8 points over current');
  prompt.push('');

  // Headline rules
  prompt.push('## HEADLINE RULES');
  prompt.push('');
  prompt.push('- Use STRAIGHT_ALARM for alerts/breaking');
  prompt.push('- Use POWER_CONFLICT for political stories');
  prompt.push('- Use INSTITUTIONAL_FAILURE for government failures');
  prompt.push('- Use TAXPAYER_ANGER for money stories');
  prompt.push('- Use WEIRD_MAINE for quirky local stories');
  prompt.push('- Default to COMPRESSED for general stories');
  prompt.push('');
  prompt.push('## SAFETY CONSTRAINTS');
  prompt.push('');
  prompt.push('- No defamatory language');
  prompt.push('- Preserve legal protections (avoid "alleged" unless necessary)');
  prompt.push('- Maintain public safety tone for emergencies');
  prompt.push('- Respect privacy in crime/accident stories');
  prompt.push('');

  // Context: Current edition
  if (context.currentEdition) {
    prompt.push('## CURRENT HOMEPAGE EDITION');
    prompt.push('');
    prompt.push(`Edition time: ${context.currentEdition.editionTime}`);
    prompt.push('');

    if (context.currentEdition.aboveLogo) {
      prompt.push(`Above-logo: "${context.currentEdition.aboveLogo.headlineOverride || context.currentEdition.aboveLogo.displayHeadline}" (score: ${context.currentEdition.aboveLogo.score})`);
    } else {
      prompt.push('Above-logo: NULL');
    }

    if (context.currentEdition.sections.find(s => s.zone === 'ZONE_SPLASH')?.stories[0]) {
      const splash = context.currentEdition.sections.find(s => s.zone === 'ZONE_SPLASH')!.stories[0];
      prompt.push(`Splash: "${splash.headlineOverride || splash.displayHeadline}" (score: ${splash.score})`);
    }

    prompt.push('');
  }

  // Context: Editorial memory
  prompt.push('## EDITORIAL MEMORY');
  prompt.push('');
  const memory = context.editorialMemory;
  const today = new Date().toISOString().split('T')[0];

  const splashedToday = memory.splashedStories.filter(s => s.timestamp.startsWith(today));
  if (splashedToday.length > 0) {
    prompt.push(`Stories already splashed today (${splashedToday.length}):`);
    splashedToday.forEach(s => {
      prompt.push(`  - ${s.storyId} (score: ${s.score})`);
    });
    prompt.push('');
  }

  const aboveLogoThisWeek = memory.aboveLogoStories.filter(s => s.timestamp >= editorialMemory.getWeekStart ? editorialMemory.getWeekStart() : s.timestamp);
  if (aboveLogoThisWeek.length > 0) {
    prompt.push(`Above-logo stories this week (${aboveLogoThisWeek.length}):`);
    aboveLogoThisWeek.forEach(s => {
      prompt.push(`  - ${s.storyId} (score: ${s.score}, class: ${s.storyClass})`);
    });
    prompt.push('');
  }

  if (memory.overusedSources.length > 0) {
    prompt.push('Overused sources today:');
    memory.overusedSources.forEach(s => {
      prompt.push(`  - ${s.source}: ${s.count} stories (${s.topPlacements} in top positions)`);
    });
    prompt.push('');
  }

  // Context: Manual overrides
  if (context.manualOverrides.pinnedSplash ||
      context.manualOverrides.pinnedAboveLogo ||
      context.manualOverrides.pinnedTopStrip ||
      context.manualOverrides.blockedUrls.length > 0 ||
      context.manualOverrides.blockedSources.length > 0) {

    prompt.push('## MANUAL OVERRIDES');
    prompt.push('');

    if (context.manualOverrides.pinnedSplash) {
      prompt.push(`SPLASH PINNED: ${context.manualOverrides.pinnedSplash.url}`);
      prompt.push(`  Reason: ${context.manualOverrides.pinnedSplash.reason}`);
      prompt.push(`  Expires: ${context.manualOverrides.pinnedSplash.expiresAt}`);
      prompt.push('');
    }

    if (context.manualOverrides.pinnedAboveLogo) {
      prompt.push(`ABOVE-LOGO PINNED: ${context.manualOverrides.pinnedAboveLogo.url}`);
      prompt.push(`  Reason: ${context.manualOverrides.pinnedAboveLogo.reason}`);
      prompt.push(`  Expires: ${context.manualOverrides.pinnedAboveLogo.expiresAt}`);
      prompt.push('');
    }

    if (context.manualOverrides.pinnedTopStrip) {
      prompt.push(`TOP-STRIP PINNED: ${context.manualOverrides.pinnedTopStrip.url}`);
      prompt.push(`  Reason: ${context.manualOverrides.pinnedTopStrip.reason}`);
      prompt.push(`  Expires: ${context.manualOverrides.pinnedTopStrip.expiresAt}`);
      prompt.push('');
    }

    if (context.manualOverrides.blockedUrls.length > 0) {
      prompt.push(`Blocked URLs (${context.manualOverrides.blockedUrls.length}):`);
      context.manualOverrides.blockedUrls.slice(0, 5).forEach(url => {
        prompt.push(`  - ${url}`);
      });
      prompt.push('');
    }

    if (context.manualOverrides.blockedSources.length > 0) {
      prompt.push(`Blocked sources: ${context.manualOverrides.blockedSources.join(', ')}`);
      prompt.push('');
    }
  }

  // Context: Top story candidates
  prompt.push('## TOP STORY CANDIDATES');
  prompt.push('');
  prompt.push(`Showing top ${context.topCandidates.length} candidates by editorial score:`);
  prompt.push('');

  context.topCandidates.forEach((story, index) => {
    prompt.push(`### ${index + 1}. ${story.sourceHeadline}`);
    prompt.push(`ID: ${story.id}`);
    prompt.push(`URL: ${story.sourceUrl}`);
    prompt.push(`Source: ${story.source}`);
    prompt.push(`Score: ${story.scores.finalEditorialScore.toFixed(1)}`);
    prompt.push(`Class: ${story.storyClass}`);
    prompt.push(`Angles: ${story.editorialAngles.join(', ')}`);
    prompt.push(`Labels: ${story.labels.join(', ')}`);
    prompt.push(`Best zones: ${story.bestFitZones.join(', ')}`);
    prompt.push(`Likely sections: ${story.likelySections.join(', ')}`);
    prompt.push(`Summary: ${story.summary?.substring(0, 200)}...`);
    prompt.push('');
  });

  // Instructions
  prompt.push('## YOUR DECISION');
  prompt.push('');
  prompt.push('Provide a JSON response with this exact structure:');
  prompt.push('');
  prompt.push('{');
  prompt.push('  "aboveLogo": { "shouldPlace": boolean, "storyId": string|null, "reasoning": string } | null,');
  prompt.push('  "splash": { "storyId": string, "reasoning": string },');
  prompt.push('  "secondarySplash": { "storyIds": string[], "reasoning": string },');
  prompt.push('  "columnLeads": {');
  prompt.push('    "left": { "storyId": string|null, "reasoning": string },');
  prompt.push('    "center": { "storyId": string|null, "reasoning": string },');
  prompt.push('    "right": { "storyId": string|null, "reasoning": string }');
  prompt.push('  },');
  prompt.push('  "storyActions": [');
  prompt.push('    { "storyId": string, "action": "place|replace|remove|hold", "zone"?: string, "position"?: number, "reasoning": string }');
  prompt.push('  ],');
  prompt.push('  "overallReasoning": string,');
  prompt.push('  "confidence": number (0-1)');
  prompt.push('}');
  prompt.push('');
  prompt.push('IMPORTANT:');
  prompt.push('- Return ONLY valid JSON, no markdown formatting');
  prompt.push('- Use exact story IDs from the candidate list');
  prompt.push('- Default to conservative placement (don\'t reshuffle entire page)');
  prompt.push('- Respect manual pins and blocks');
  prompt.push('- Explain your reasoning clearly');
  prompt.push('');

  return prompt.join('\n');
}

// =============================================================================
// LLM API CALLS
// =============================================================================

async function callOpenAiApi(prompt: string): Promise<AiDecisionResponse> {
  if (!OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY environment variable not set');
  }

  console.log('[AiEditor] Calling OpenAI API...');

  // Dynamic import for OpenAI (only when needed)
  // @ts-ignore - OpenAI may not be installed in dev environment
  const OpenAI = (await import('openai')).default;

  const openai = new OpenAI({
    apiKey: OPENAI_API_KEY,
  });

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      {
        role: 'system',
        content: 'You are an expert news editor for a Maine news aggregation site. You always respond with valid JSON only, no markdown formatting.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    temperature: 0.7,
    max_tokens: 2000,
    response_format: { type: 'json_object' },
  });

  const content = response.choices[0].message.content;
  if (!content) {
    throw new Error('OpenAI API returned empty response');
  }

  console.log('[AiEditor] Received response from OpenAI');

  return JSON.parse(content) as AiDecisionResponse;
}

function generateMockDecision(context: AiEditorContext): AiDecisionResponse {
  console.log('[AiEditor] Using mock mode (deterministic placement)');

  // Sort candidates by score
  const sorted = [...context.topCandidates].sort((a, b) =>
    b.scores.finalEditorialScore - a.scores.finalEditorialScore
  );

  // Find above-logo candidate (must clear absolute gate)
  const aboveLogoCandidate = sorted.find(s => {
    const gate = context.placementRules.aboveLogoAbsoluteGate;
    return (
      s.scores.finalEditorialScore >= gate.finalEditorialScore &&
      s.scores.urgencyScore >= gate.urgencyScore &&
      s.scores.impactScore >= gate.statewideImpactScore &&
      context.placementRules.aboveLogoAllowedClasses.includes(s.storyClass)
    );
  });

  // Find splash candidate
  const splashCandidate = sorted.find(s =>
    s.bestFitZones.includes('ZONE_SPLASH') &&
    s.scores.finalEditorialScore >= 70 &&
    s.scores.impactScore >= 65 &&
    !['FILLER', 'OPINION', 'DOCUMENTS_RECORDS'].includes(s.storyClass)
  );

  // Find column leads
  const leftLead = sorted.find(s =>
    s.bestFitZones.includes('ZONE_LEFT_COLUMN_LEAD') &&
    ['POLITICAL_CONFLICT', 'INSTITUTIONAL_FAILURE', 'TAXPAYER_MONEY', 'SCHOOLS_TOWN_HALLS'].includes(s.storyClass)
  );

  const centerLead = sorted.find(s =>
    s.bestFitZones.includes('ZONE_CENTER_COLUMN_LEAD') &&
    ['URGENT_PUBLIC_SAFETY', 'WEATHER_POWER_ALARM', 'COURTS_COPS'].includes(s.storyClass)
  );

  const rightLead = sorted.find(s =>
    s.bestFitZones.includes('ZONE_RIGHT_COLUMN_LEAD') &&
    ['LOCAL_WEIRD', 'MAINE_IDENTITY', 'SOFT_CLICKABLE'].includes(s.storyClass)
  );

  // Secondary splash (next top stories)
  const secondarySplashIds = sorted
    .filter(s => s.id !== splashCandidate?.id && s.id !== aboveLogoCandidate?.id)
    .slice(0, 4)
    .map(s => s.id);

  const decision: AiDecisionResponse = {
    aboveLogo: aboveLogoCandidate ? {
      shouldPlace: true,
      storyId: aboveLogoCandidate.id,
      reasoning: `Cleared absolute gate with score ${aboveLogoCandidate.scores.finalEditorialScore.toFixed(1)} (${aboveLogoCandidate.storyClass})`,
    } : null,
    splash: splashCandidate ? {
      storyId: splashCandidate.id,
      reasoning: `Splash-worthy ${splashCandidate.storyClass} with score ${splashCandidate.scores.finalEditorialScore.toFixed(1)} (impact: ${splashCandidate.scores.impactScore})`,
    } : {
      storyId: sorted[0]?.id || '',
      reasoning: 'Top scoring story by default',
    },
    secondarySplash: {
      storyIds: secondarySplashIds,
      reasoning: `Selected ${secondarySplashIds.length} secondary splash stories by score`,
    },
    columnLeads: {
      left: {
        storyId: leftLead?.id || null,
        reasoning: leftLead ? `${leftLead.storyClass} story for left column` : 'No suitable left column lead found',
      },
      center: {
        storyId: centerLead?.id || null,
        reasoning: centerLead ? `${centerLead.storyClass} story for center column` : 'No suitable center column lead found',
      },
      right: {
        storyId: rightLead?.id || null,
        reasoning: rightLead ? `${rightLead.storyClass} story for right column` : 'No suitable right column lead found',
      },
    },
    storyActions: [],
    overallReasoning: 'Mock decision based on deterministic scoring rules',
    confidence: 0.8,
  };

  return decision;
}

// =============================================================================
// DECISION VALIDATION
// =============================================================================

function validateAiDecision(
  decision: AiDecisionResponse,
  context: AiEditorContext
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const storyIds = new Set(context.topCandidates.map(s => s.id));

  // Validate above-logo
  if (decision.aboveLogo?.shouldPlace) {
    if (!decision.aboveLogo.storyId) {
      errors.push('Above-logo marked for placement but no storyId provided');
    } else if (!storyIds.has(decision.aboveLogo.storyId)) {
      errors.push(`Above-logo storyId ${decision.aboveLogo.storyId} not in candidate list`);
    }
  }

  // Validate splash
  if (!decision.splash?.storyId) {
    errors.push('No splash story selected');
  } else if (!storyIds.has(decision.splash.storyId)) {
    errors.push(`Splash storyId ${decision.splash.storyId} not in candidate list`);
  }

  // Validate secondary splash
  if (decision.secondarySplash) {
    decision.secondarySplash.storyIds.forEach(id => {
      if (!storyIds.has(id)) {
        errors.push(`Secondary splash storyId ${id} not in candidate list`);
      }
    });
  }

  // Validate column leads
  if (decision.columnLeads.left?.storyId && !storyIds.has(decision.columnLeads.left.storyId)) {
    errors.push(`Left column lead storyId ${decision.columnLeads.left.storyId} not in candidate list`);
  }
  if (decision.columnLeads.center?.storyId && !storyIds.has(decision.columnLeads.center.storyId)) {
    errors.push(`Center column lead storyId ${decision.columnLeads.center.storyId} not in candidate list`);
  }
  if (decision.columnLeads.right?.storyId && !storyIds.has(decision.columnLeads.right.storyId)) {
    errors.push(`Right column lead storyId ${decision.columnLeads.right.storyId} not in candidate list`);
  }

  // Validate confidence
  if (decision.confidence < 0 || decision.confidence > 1) {
    errors.push(`Confidence ${decision.confidence} outside valid range [0, 1]`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// =============================================================================
// DECISION CONVERSION
// =============================================================================

function convertToEditorialDecision(
  aiDecision: AiDecisionResponse,
  context: AiEditorContext
): EditorialDecision {
  const storyIds: string[] = [];

  if (aiDecision.aboveLogo?.storyId) {
    storyIds.push(aiDecision.aboveLogo.storyId);
  }
  if (aiDecision.splash?.storyId) {
    storyIds.push(aiDecision.splash.storyId);
  }
  storyIds.push(...aiDecision.secondarySplash.storyIds);
  if (aiDecision.columnLeads.left?.storyId) {
    storyIds.push(aiDecision.columnLeads.left.storyId);
  }
  if (aiDecision.columnLeads.center?.storyId) {
    storyIds.push(aiDecision.columnLeads.center.storyId);
  }
  if (aiDecision.columnLeads.right?.storyId) {
    storyIds.push(aiDecision.columnLeads.right.storyId);
  }

  const rejectedCandidates: RejectedCandidate[] = context.topCandidates
    .filter(s => !storyIds.includes(s.id))
    .map(s => ({
      storyId: s.id,
      reason: 'Not selected for prime placement',
      score: s.scores.finalEditorialScore,
      timestamp: new Date(),
    }));

  return {
    id: `ai-decision-${Date.now()}`,
    type: 'placement',
    storyIds,
    zone: undefined,
    position: undefined,
    reasoning: aiDecision.overallReasoning,
    confidence: aiDecision.confidence,
    alternatives: [],
    rejectedCandidates,
    timestamp: new Date(),
    madeBy: 'hybrid',
  };
}

// =============================================================================
// MAIN AI EDITOR FUNCTION
// =============================================================================

export async function runAiEditor(): Promise<AiEditorResult> {
  console.log('[AiEditor] Starting AI editorial decision process...');

  try {
    // Build context
    const context = buildAiEditorContext();

    // Construct prompt
    const prompt = constructAiPrompt(context);
    console.log(`[AiEditor] Generated prompt (${prompt.length} characters)`);

    // Get decision from LLM (or mock)
    let aiDecision: AiDecisionResponse;

    if (AI_MODE === 'openai') {
      try {
        aiDecision = await callOpenAiApi(prompt);
        console.log('[AiEditor] Using OpenAI API decision');
      } catch (error) {
        console.error('[AiEditor] OpenAI API call failed, falling back to mock:', error);
        aiDecision = generateMockDecision(context);
      }
    } else {
      aiDecision = generateMockDecision(context);
      console.log('[AiEditor] Using mock decision');
    }

    // Validate decision
    const validation = validateAiDecision(aiDecision, context);

    if (!validation.valid) {
      console.error('[AiEditor] AI decision validation failed:', validation.errors);
      console.log('[AiEditor] Falling back to deterministic placement');

      // Fall back to deterministic placement
      const placementResult = placeStories.placeStories();
      const fallbackDecision: EditorialDecision = {
        id: `fallback-decision-${Date.now()}`,
        type: 'placement',
        storyIds: Array.from(placementResult.usedIds),
        reasoning: 'Fallback to deterministic placement due to AI validation failure',
        confidence: 0.5,
        alternatives: [],
        rejectedCandidates: [],
        timestamp: new Date(),
        madeBy: 'system',
      };

      return {
        decision: fallbackDecision,
        placementResult,
        usedAi: false,
        error: validation.errors.join(', '),
      };
    }

    // Convert to editorial decision
    const editorialDecision = convertToEditorialDecision(aiDecision, context);

    console.log(`[AiEditor] AI decision complete (confidence: ${aiDecision.confidence.toFixed(2)})`);
    console.log(`[AiEditor] Reasoning: ${aiDecision.overallReasoning}`);

    // Log decision for transparency
    logAiDecision(editorialDecision, aiDecision, context);

    return {
      decision: editorialDecision,
      placementResult: null, // AI decision will be applied separately
      usedAi: true,
    };

  } catch (error) {
    console.error('[AiEditor] Error in AI editor process:', error);

    // Fall back to deterministic placement
    console.log('[AiEditor] Falling back to deterministic placement');

    const placementResult = placeStories.placeStories();
    const fallbackDecision: EditorialDecision = {
      id: `fallback-decision-${Date.now()}`,
      type: 'placement',
      storyIds: Array.from(placementResult.usedIds),
      reasoning: 'Fallback to deterministic placement due to error',
      confidence: 0.5,
      alternatives: [],
      rejectedCandidates: [],
      timestamp: new Date(),
      madeBy: 'system',
    };

    return {
      decision: fallbackDecision,
      placementResult,
      usedAi: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// =============================================================================
// LOGGING
// =============================================================================

function logAiDecision(
  decision: EditorialDecision,
  aiDecision: AiDecisionResponse,
  context: AiEditorContext
): void {
  const logPath = path.join(process.cwd(), 'content', 'logs', 'ai-decisions.jsonl');

  try {
    const logDir = path.dirname(logPath);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    const logEntry = {
      timestamp: new Date().toISOString(),
      decision,
      aiDecision,
      contextSummary: {
        topCandidatesCount: context.topCandidates.length,
        totalStoriesCount: context.allStories.length,
        hasCurrentEdition: !!context.currentEdition,
        splashedTodayCount: context.editorialMemory.splashedStories.filter(
          s => s.timestamp.startsWith(new Date().toISOString().split('T')[0])
        ).length,
        manualPinsCount: [
          context.manualOverrides.pinnedSplash,
          context.manualOverrides.pinnedAboveLogo,
          context.manualOverrides.pinnedTopStrip,
        ].filter(p => p !== null).length,
      },
    };

    const logLine = JSON.stringify(logEntry) + '\n';
    fs.appendFileSync(logPath, logLine, 'utf-8');

    console.log(`[AiEditor] Logged decision to ${logPath}`);
  } catch (error) {
    console.error('[AiEditor] Error logging decision:', error);
    // Don't throw - logging failure shouldn't break the system
  }
}

// =============================================================================
// EXPORTS
// =============================================================================

export {
  buildAiEditorContext,
  constructAiPrompt,
  validateAiDecision,
  convertToEditorialDecision,
  type AiEditorContext,
  type AiDecisionResponse,
  type AiEditorResult,
};

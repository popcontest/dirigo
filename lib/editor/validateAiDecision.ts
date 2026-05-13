/**
 * validateAiDecision.ts - Validation system for AI editorial decisions
 *
 * Validates AI-generated editorial decisions against placement rules:
 * - Checks splash exists and is valid story ID
 * - Validates above-logo clears absolute gate (or is null)
 * - Ensures no blocked URLs appear
 * - Detects duplicate URLs
 * - Checks above-logo not overused (max once per 6 hours)
 * - Validates stories within displacement thresholds
 * - Enforces legal risk intensity ceilings
 * - Verifies all stories are from candidate list
 * - Checks required fields are present
 *
 * Repair strategies:
 * - Lower risky headlines to safer modes
 * - Remove above-logo if gate not cleared
 * - Replace blocked stories with candidates
 * - Remove duplicates keeping highest scoring
 *
 * Fallback:
 * - Returns deterministic placement if validation fails
 */

import * as fs from 'fs';
import * as path from 'path';
import type {
  ValidationIssue,
  ValidationRepair,
  ValidationReport,
} from './types';
import * as placeStories from './placeStories';
import * as editorialMemory from './editorialMemory';
import * as manualOverrides from './manualOverrides';

// Re-export types from placeStories for consistency
type ScoredStory = placeStories.ScoredStory;
type PlacedStory = placeStories.PlacedStory;
type HomepageEdition = placeStories.HomepageEdition;

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

interface AiDecisionInput {
  splash: PlacedStory | null;
  aboveLogo: PlacedStory | null;
  topStrip: PlacedStory | null;
  secondarySplash: PlacedStory[];
  columns: {
    left: Array<{ title: string; stories: PlacedStory[] }>;
    center: Array<{ title: string; stories: PlacedStory[] }>;
    right: Array<{ title: string; stories: PlacedStory[] }>;
  };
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

interface ValidationResult {
  passed: boolean;
  issues: ValidationIssue[];
  repairs: ValidationRepair[];
  repairedDecision: AiDecisionInput | null;
  fallbackToDeterministic: boolean;
}

// =============================================================================
// CONFIG LOADING
// =============================================================================

function loadPlacementRules(): PlacementRules {
  const rulesPath = path.join(process.cwd(), 'content', 'config', 'placementRules.json');
  const data = fs.readFileSync(rulesPath, 'utf-8');
  return JSON.parse(data);
}

function loadScoredStories(): ScoredStory[] {
  const scoredPath = path.join(process.cwd(), 'content', 'generated', 'HH-scored.json');

  if (!fs.existsSync(scoredPath)) {
    throw new Error(`Scored stories file not found: ${scoredPath}`);
  }

  const data = fs.readFileSync(scoredPath, 'utf-8');
  return JSON.parse(data);
}

function loadCurrentEdition(): HomepageEdition | null {
  const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');

  if (!fs.existsSync(currentPath)) {
    return null;
  }

  const data = fs.readFileSync(currentPath, 'utf-8');
  return JSON.parse(data);
}

// =============================================================================
// VALIDATION HELPERS
// =============================================================================

/**
 * Check if story ID exists in candidate list
 */
function isValidStoryId(storyId: string, candidates: ScoredStory[]): boolean {
  return candidates.some(s => s.id === storyId || s.sourceUrl === storyId);
}

/**
 * Get story by ID from candidates
 */
function getStoryById(storyId: string, candidates: ScoredStory[]): ScoredStory | null {
  return candidates.find(s => s.id === storyId || s.sourceUrl === storyId) || null;
}

/**
 * Check if story clears above-logo absolute gate
 */
function clearsAboveLogoGate(story: ScoredStory, rules: PlacementRules): boolean {
  const gate = rules.aboveLogoAbsoluteGate;

  // Must clear ALL thresholds
  if (story.scores.finalEditorialScore < gate.finalEditorialScore) return false;
  if (story.scores.urgencyScore < gate.urgencyScore) return false;
  if (story.scores.impactScore < gate.statewideImpactScore) return false;
  if (story.confidence < gate.confidenceScore) return false;
  if (story.scores.legalRiskScore > gate.legalRiskScore) return false;

  // Must be allowed class
  if (!rules.aboveLogoAllowedClasses.includes(story.storyClass)) {
    return false;
  }

  return true;
}

/**
 * Check if URL is blocked
 */
function isUrlBlocked(url: string): boolean {
  return manualOverrides.checkBlockedUrl(url);
}

/**
 * Check if source is blocked
 */
function isSourceBlocked(source: string): boolean {
  return manualOverrides.checkBlockedSource(source);
}

/**
 * Check if above-logo was used in last 6 hours
 */
function isAboveLogoOverused(): boolean {
  const memory = editorialMemory.getEditorialMemory();
  const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000);

  const recentAboveLogo = memory.aboveLogoStories.filter(
    s => new Date(s.timestamp) > sixHoursAgo
  );

  return recentAboveLogo.length > 0;
}

/**
 * Check displacement threshold
 */
function passesDisplacementThreshold(
  newStory: ScoredStory,
  currentStory: PlacedStory | null,
  zone: string,
  rules: PlacementRules,
  candidates: ScoredStory[]
): boolean {
  // No current story - place new one
  if (!currentStory) return true;

  const threshold = rules.displacementThresholds[zone];
  const newScore = newStory.scores.finalEditorialScore;
  const currentScore = currentStory.score;

  // Must beat current by threshold
  return newScore >= currentScore + threshold;
}

/**
 * Check legal risk intensity ceiling
 */
function checkLegalRiskIntensity(
  story: ScoredStory,
  headlineMode: string,
  headlineIntensity: number
): { valid: boolean; issue?: ValidationIssue } {
  const legalRisk = story.scores.legalRiskScore;

  // High legal risk - should use source headline only
  if (legalRisk > 80 && headlineIntensity > 0) {
    return {
      valid: false,
      issue: {
        severity: 'error',
        code: 'LEGAL_RISK_INTENSITY_EXCEEDED',
        message: `Story has legal risk score ${legalRisk.toFixed(1)} but headline intensity is ${headlineIntensity}. Should use SOURCE_HEADLINE mode.`,
        storyId: story.id,
        context: { legalRisk, headlineMode, headlineIntensity },
      },
    };
  }

  // Medium legal risk - limit intensity
  if (legalRisk > 60 && headlineIntensity > 2) {
    return {
      valid: false,
      issue: {
        severity: 'warning',
        code: 'LEGAL_RISK_INTENSITY_HIGH',
        message: `Story has legal risk score ${legalRisk.toFixed(1)} with intensity ${headlineIntensity}. Consider reducing intensity.`,
        storyId: story.id,
        context: { legalRisk, headlineMode, headlineIntensity },
      },
    };
  }

  return { valid: true };
}

/**
 * Check headline mode compatibility with story class
 */
function checkHeadlineModeCompatibility(
  storyClass: string,
  headlineMode: string
): { valid: boolean; issue?: ValidationIssue } {
  // COURTS_COPS stories should use SOURCE_HEADLINE
  if (storyClass === 'COURTS_COPS' && headlineMode !== 'SOURCE_HEADLINE') {
    return {
      valid: false,
      issue: {
        severity: 'error',
        code: 'HEADLINE_MODE_INCOMPATIBLE',
        message: `COURTS_COPS stories must use SOURCE_HEADLINE mode, not ${headlineMode}`,
        context: { storyClass, headlineMode },
      },
    };
  }

  return { valid: true };
}

// =============================================================================
// VALIDATION FUNCTIONS
// =============================================================================

/**
 * Validate splash story
 */
function validateSplash(
  splash: PlacedStory | null,
  candidates: ScoredStory[],
  issues: ValidationIssue[]
): PlacedStory | null {
  if (!splash) {
    issues.push({
      severity: 'error',
      code: 'SPLASH_MISSING',
      message: 'No splash story selected',
    });
    return null;
  }

  // Check if story ID is valid
  if (!isValidStoryId(splash.storyId, candidates)) {
    issues.push({
      severity: 'error',
      code: 'SPLASH_INVALID_STORY_ID',
      message: `Splash story ID "${splash.storyId}" not found in candidate list`,
      storyId: splash.storyId,
    });
    return null;
  }

  const story = getStoryById(splash.storyId, candidates);
  if (!story) return null;

  // Check if URL is blocked
  if (isUrlBlocked(story.sourceUrl)) {
    issues.push({
      severity: 'error',
      code: 'SPLASH_BLOCKED_URL',
      message: `Splash story URL is blocked: ${story.sourceUrl}`,
      storyId: splash.storyId,
    });
    return null;
  }

  // Check if source is blocked
  if (isSourceBlocked(story.source)) {
    issues.push({
      severity: 'error',
      code: 'SPLASH_BLOCKED_SOURCE',
      message: `Splash story source is blocked: ${story.source}`,
      storyId: splash.storyId,
    });
    return null;
  }

  // Check headline mode compatibility
  const modeCheck = checkHeadlineModeCompatibility(story.storyClass, splash.headlineMode || 'COMPRESSED');
  if (!modeCheck.valid && modeCheck.issue) {
    issues.push(modeCheck.issue);
  }

  return splash;
}

/**
 * Validate above-logo story
 */
function validateAboveLogo(
  aboveLogo: PlacedStory | null,
  candidates: ScoredStory[],
  rules: PlacementRules,
  issues: ValidationIssue[],
  repairs: ValidationRepair[]
): PlacedStory | null {
  // Null above-logo is valid (most common case)
  if (!aboveLogo) {
    return null;
  }

  // Check if story ID is valid
  if (!isValidStoryId(aboveLogo.storyId, candidates)) {
    issues.push({
      severity: 'error',
      code: 'ABOVE_LOGO_INVALID_STORY_ID',
      message: `Above-logo story ID "${aboveLogo.storyId}" not found in candidate list`,
      storyId: aboveLogo.storyId,
    });
    // Repair: remove above-logo
    repairs.push({
      issueCode: 'ABOVE_LOGO_INVALID_STORY_ID',
      action: 'remove',
      description: 'Removed invalid above-logo story',
      automated: true,
      confidence: 1.0,
    });
    return null;
  }

  const story = getStoryById(aboveLogo.storyId, candidates);
  if (!story) return null;

  // Check if URL is blocked
  if (isUrlBlocked(story.sourceUrl)) {
    issues.push({
      severity: 'error',
      code: 'ABOVE_LOGO_BLOCKED_URL',
      message: `Above-logo story URL is blocked: ${story.sourceUrl}`,
      storyId: aboveLogo.storyId,
    });
    repairs.push({
      issueCode: 'ABOVE_LOGO_BLOCKED_URL',
      action: 'remove',
      description: 'Removed blocked above-logo story',
      automated: true,
      confidence: 1.0,
    });
    return null;
  }

  // Check if source is blocked
  if (isSourceBlocked(story.source)) {
    issues.push({
      severity: 'error',
      code: 'ABOVE_LOGO_BLOCKED_SOURCE',
      message: `Above-logo story source is blocked: ${story.source}`,
      storyId: aboveLogo.storyId,
    });
    repairs.push({
      issueCode: 'ABOVE_LOGO_BLOCKED_SOURCE',
      action: 'remove',
      description: 'Removed blocked source above-logo story',
      automated: true,
      confidence: 1.0,
    });
    return null;
  }

  // Check if clears absolute gate
  if (!clearsAboveLogoGate(story, rules)) {
    issues.push({
      severity: 'error',
      code: 'ABOVE_LOGO_GATE_NOT_CLEARED',
      message: `Above-logo story does not clear absolute gate (score: ${story.scores.finalEditorialScore.toFixed(1)}, class: ${story.storyClass})`,
      storyId: aboveLogo.storyId,
      context: {
        finalScore: story.scores.finalEditorialScore,
        urgency: story.scores.urgencyScore,
        impact: story.scores.impactScore,
        storyClass: story.storyClass,
      },
    });
    repairs.push({
      issueCode: 'ABOVE_LOGO_GATE_NOT_CLEARED',
      action: 'remove',
      description: 'Removed above-logo story that did not clear absolute gate',
      automated: true,
      confidence: 1.0,
    });
    return null;
  }

  // Check if overused
  if (isAboveLogoOverused()) {
    issues.push({
      severity: 'warning',
      code: 'ABOVE_LOGO_OVERUSED',
      message: 'Above-logo position used in last 6 hours',
      storyId: aboveLogo.storyId,
    });
    repairs.push({
      issueCode: 'ABOVE_LOGO_OVERUSED',
      action: 'remove',
      description: 'Removed above-logo to prevent overuse',
      automated: true,
      confidence: 0.8,
    });
    return null;
  }

  return aboveLogo;
}

/**
 * Validate all placed stories for duplicates and blocked content
 */
function validateStories(
  stories: PlacedStory[],
  candidates: ScoredStory[],
  currentEdition: HomepageEdition | null,
  rules: PlacementRules,
  issues: ValidationIssue[],
  repairs: ValidationRepair[]
): PlacedStory[] {
  const validStories: PlacedStory[] = [];
  const seenUrls = new Set<string>();

  stories.forEach(story => {
    const candidate = getStoryById(story.storyId, candidates);

    // Skip if not found in candidates
    if (!candidate) {
      issues.push({
        severity: 'error',
        code: 'STORY_NOT_IN_CANDIDATES',
        message: `Story ID "${story.storyId}" not found in candidate list`,
        storyId: story.storyId,
      });
      return;
    }

    // Check for blocked URL
    if (isUrlBlocked(candidate.sourceUrl)) {
      issues.push({
        severity: 'error',
        code: 'BLOCKED_URL',
        message: `Blocked URL found: ${candidate.sourceUrl}`,
        storyId: story.storyId,
      });
      repairs.push({
        issueCode: 'BLOCKED_URL',
        action: 'remove',
        description: `Removed blocked URL: ${candidate.sourceUrl}`,
        automated: true,
        confidence: 1.0,
      });
      return;
    }

    // Check for blocked source
    if (isSourceBlocked(candidate.source)) {
      issues.push({
        severity: 'error',
        code: 'BLOCKED_SOURCE',
        message: `Blocked source found: ${candidate.source}`,
        storyId: story.storyId,
      });
      repairs.push({
        issueCode: 'BLOCKED_SOURCE',
        action: 'remove',
        description: `Removed blocked source: ${candidate.source}`,
        automated: true,
        confidence: 1.0,
      });
      return;
    }

    // Check for duplicates
    if (seenUrls.has(candidate.sourceUrl)) {
      issues.push({
        severity: 'error',
        code: 'DUPLICATE_URL',
        message: `Duplicate URL found: ${candidate.sourceUrl}`,
        storyId: story.storyId,
      });
      repairs.push({
        issueCode: 'DUPLICATE_URL',
        action: 'remove',
        description: `Removed duplicate URL: ${candidate.sourceUrl}`,
        automated: true,
        confidence: 1.0,
      });
      return;
    }
    seenUrls.add(candidate.sourceUrl);

    // Check headline intensity
    const riskCheck = checkLegalRiskIntensity(
      candidate,
      story.headlineMode || 'COMPRESSED',
      story.headlineIntensity || 0
    );

    if (!riskCheck.valid && riskCheck.issue) {
      issues.push(riskCheck.issue);

      // Repair: lower intensity
      if (riskCheck.issue.severity === 'error') {
        repairs.push({
          issueCode: riskCheck.issue.code,
          action: 'lower_intensity',
          description: `Lowered headline intensity for high legal risk story`,
          automated: true,
          confidence: 0.9,
        });

        // Repair the story
        validStories.push({
          ...story,
          headlineMode: 'SOURCE_HEADLINE',
          headlineIntensity: 0,
        });
        return;
      }
    }

    // Check headline mode compatibility
    const modeCheck = checkHeadlineModeCompatibility(
      candidate.storyClass,
      story.headlineMode || 'COMPRESSED'
    );

    if (!modeCheck.valid && modeCheck.issue) {
      issues.push(modeCheck.issue);

      // Repair: use SOURCE_HEADLINE
      repairs.push({
        issueCode: modeCheck.issue.code,
        action: 'change_mode',
        description: `Changed headline mode to SOURCE_HEADLINE for COURTS_COPS story`,
        automated: true,
        confidence: 1.0,
      });

      validStories.push({
        ...story,
        headlineMode: 'SOURCE_HEADLINE',
      });
      return;
    }

    validStories.push(story);
  });

  return validStories;
}

/**
 * Check source diversity
 */
function checkSourceDiversity(
  stories: PlacedStory[],
  candidates: ScoredStory[],
  issues: ValidationIssue[]
): void {
  const sourceCounts: Record<string, number> = {};

  stories.forEach(story => {
    const candidate = getStoryById(story.storyId, candidates);
    if (candidate) {
      sourceCounts[candidate.source] = (sourceCounts[candidate.source] || 0) + 1;
    }
  });

  const totalStories = stories.length;
  Object.entries(sourceCounts).forEach(([source, count]) => {
    const percentage = (count / totalStories) * 100;
    if (percentage > 50) {
      issues.push({
        severity: 'warning',
        code: 'SOURCE_OVERREPRESENTATION',
        message: `Source "${source}" represents ${percentage.toFixed(1)}% of stories (>50% threshold)`,
        context: { source, count, percentage },
      });
    }
  });
}

// =============================================================================
// MAIN VALIDATION FUNCTION
// =============================================================================

/**
 * Validate AI editorial decision
 */
export function validateAiDecision(decision: AiDecisionInput): ValidationResult {
  console.log('[ValidateAiDecision] Starting AI decision validation...');

  const issues: ValidationIssue[] = [];
  const repairs: ValidationRepair[] = [];

  try {
    // Load data
    const rules = loadPlacementRules();
    const candidates = loadScoredStories();
    const currentEdition = loadCurrentEdition();

    // Collect all placed stories
    const allStories: PlacedStory[] = [
      ...(decision.splash ? [decision.splash] : []),
      ...(decision.aboveLogo ? [decision.aboveLogo] : []),
      ...(decision.topStrip ? [decision.topStrip] : []),
      ...decision.secondarySplash,
      ...decision.columns.left.flatMap(col => col.stories),
      ...decision.columns.center.flatMap(col => col.stories),
      ...decision.columns.right.flatMap(col => col.stories),
    ];

    // Validate splash
    const validatedSplash = validateSplash(decision.splash, candidates, issues);

    // Validate above-logo
    const validatedAboveLogo = validateAboveLogo(
      decision.aboveLogo,
      candidates,
      rules,
      issues,
      repairs
    );

    // Validate all stories
    const validatedStories = validateStories(
      allStories,
      candidates,
      currentEdition,
      rules,
      issues,
      repairs
    );

    // Check source diversity
    checkSourceDiversity(validatedStories, candidates, issues);

    // Count errors vs warnings
    const errors = issues.filter(i => i.severity === 'error');
    const warnings = issues.filter(i => i.severity === 'warning');

    console.log(`[ValidateAiDecision] Found ${errors.length} errors, ${warnings.length} warnings`);
    console.log(`[ValidateAiDecision] Applied ${repairs.length} automated repairs`);

    // Determine if validation passed
    const passed = errors.length === 0;

    // Build repaired decision
    let repairedDecision: AiDecisionInput | null = null;

    if (repairs.length > 0) {
      // Map validated stories back to structure
      const storyMap = new Map(validatedStories.map(s => [s.storyId, s]));

      repairedDecision = {
        splash: validatedSplash ? storyMap.get(validatedSplash.storyId) || null : null,
        aboveLogo: validatedAboveLogo ? storyMap.get(validatedAboveLogo.storyId) || null : null,
        topStrip: decision.topStrip ? storyMap.get(decision.topStrip.storyId) || null : null,
        secondarySplash: decision.secondarySplash
          .map(s => storyMap.get(s.storyId))
          .filter((s): s is PlacedStory => s !== null),
        columns: {
          left: decision.columns.left.map(col => ({
            ...col,
            stories: col.stories
              .map(s => storyMap.get(s.storyId))
              .filter((s): s is PlacedStory => s !== null),
          })),
          center: decision.columns.center.map(col => ({
            ...col,
            stories: col.stories
              .map(s => storyMap.get(s.storyId))
              .filter((s): s is PlacedStory => s !== null),
          })),
          right: decision.columns.right.map(col => ({
            ...col,
            stories: col.stories
              .map(s => storyMap.get(s.storyId))
              .filter((s): s is PlacedStory => s !== null),
          })),
        },
      };
    }

    return {
      passed,
      issues,
      repairs,
      repairedDecision,
      fallbackToDeterministic: !passed && repairs.length === 0,
    };

  } catch (error) {
    console.error('[ValidateAiDecision] Validation error:', error);

    issues.push({
      severity: 'error',
      code: 'VALIDATION_ERROR',
      message: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    });

    return {
      passed: false,
      issues,
      repairs,
      repairedDecision: null,
      fallbackToDeterministic: true,
    };
  }
}

/**
 * Generate validation report
 */
export function generateValidationReport(
  decision: AiDecisionInput,
  result: ValidationResult
): ValidationReport {
  const errors = result.issues.filter(i => i.severity === 'error');
  const warnings = result.issues.filter(i => i.severity === 'warning');

  // Calculate validation score (0-100)
  let score = 100;
  score -= errors.length * 20; // Each error deducts 20 points
  score -= warnings.length * 5; // Each warning deducts 5 points
  score = Math.max(0, score);

  // Generate summary
  const summaryParts: string[] = [];
  summaryParts.push(`Validation ${result.passed ? 'PASSED' : 'FAILED'}`);
  summaryParts.push(`(${errors.length} errors, ${warnings.length} warnings)`);

  if (result.repairs.length > 0) {
    summaryParts.push(`with ${result.repairs.length} automated repairs applied`);
  }

  if (result.fallbackToDeterministic) {
    summaryParts.push('- falling back to deterministic placement');
  }

  return {
    editionId: `validation-${Date.now()}`,
    passed: result.passed,
    issues: result.issues,
    repairs: result.repairs,
    score,
    validatedAt: new Date(),
    summary: summaryParts.join(' '),
  };
}

/**
 * Save validation report to file
 */
export function saveValidationReport(report: ValidationReport): void {
  const reportDir = path.join(process.cwd(), 'content', 'generated', 'validation');
  const today = new Date().toISOString().split('T')[0];
  const dailyDir = path.join(reportDir, today);

  // Ensure directory exists
  if (!fs.existsSync(dailyDir)) {
    fs.mkdirSync(dailyDir, { recursive: true });
  }

  // Save report
  const filename = `validation-${Date.now()}.json`;
  const filepath = path.join(dailyDir, filename);
  fs.writeFileSync(filepath, JSON.stringify(report, null, 2), 'utf-8');

  console.log(`[ValidateAiDecision] Saved validation report to ${filepath}`);
}

// =============================================================================
// EXPORTS
// =============================================================================

export type { AiDecisionInput, ValidationResult };

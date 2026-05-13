/**
 * generateHeadline.ts - Headline generation with legal safety
 *
 * Generates sharp but grounded headlines that:
 * - Use approved verbs from headline rules
 * - Respect legal risk constraints
 * - Match story class and placement zone
 * - Validate safety before returning
 * - Check length limits
 */

import fs from 'fs';
import path from 'path';
import type { StoryClass, EditorialAngle, PageZone, HeadlineMode } from './types';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Story data needed for headline generation
 */
export interface StoryForHeadline {
  id: string;
  sourceHeadline: string;
  summary: string;
  storyClass: StoryClass;
  editorialAngles: EditorialAngle[];
  labels: string[];
  scores: {
    legalRiskScore: number;
    finalEditorialScore: number;
    urgencyScore: number;
    impactScore: number;
  };
}

/**
 * Placement context for headline generation
 */
export interface PlacementContext {
  zone: PageZone;
  position: number;
}

/**
 * Headline rules loaded from config
 */
interface HeadlineRules {
  approvedVerbs: string[];
  forbiddenVerbs: string[];
  legalRiskKeywords: string[];
  maxHeadlineLength: number;
  preferredSplashLength: number;
  preferredAboveLogoLength: number;
}

/**
 * Generated headline result
 */
export interface GeneratedHeadline {
  displayHeadline: string;
  mode: HeadlineMode;
  intensity: number;
  validationStatus: 'valid' | 'warning' | 'error';
  warnings: string[];
  reason: string;
  length: number;
  wordCount: number;
}

/**
 * Headline validation result
 */
interface ValidationResult {
  isValid: boolean;
  warnings: string[];
  errors: string[];
}

// =============================================================================
// CONFIG LOADING
// =============================================================================

/**
 * Load headline rules from config file
 */
function loadHeadlineRules(): HeadlineRules {
  const rulesPath = path.join(process.cwd(), 'content', 'config', 'headlineRules.json');
  const rulesData = JSON.parse(fs.readFileSync(rulesPath, 'utf-8'));
  return rulesData as HeadlineRules;
}

// =============================================================================
// HEADLINE MODE DETERMINATION
// =============================================================================

/**
 * Determine headline mode based on story class and placement zone
 */
function determineHeadlineMode(
  storyClass: StoryClass,
  zone: PageZone,
  editorialAngles: EditorialAngle[]
): HeadlineMode {
  // High legal risk classes use source headline only
  if (storyClass === 'COURTS_COPS') {
    return 'SOURCE_HEADLINE';
  }

  // Zone-specific modes
  if (zone === 'ZONE_SPLASH' || zone === 'ZONE_SECONDARY_SPLASH') {
    // Splash stories get drama treatment
    if (storyClass === 'WEATHER_POWER_ALARM' || storyClass === 'URGENT_PUBLIC_SAFETY') {
      return 'STRAIGHT_ALARM';
    }
    if (storyClass === 'LOCAL_WEIRD') {
      return 'WEIRD_MAINE';
    }
    if (editorialAngles.includes('SCANDAL') || editorialAngles.includes('SECRECY')) {
      return 'ELLIPSIS_SUSPENSE';
    }
    return 'SPLASH_DRAMA';
  }

  if (zone === 'ZONE_ABOVE_LOGO') {
    return 'COMPRESSED'; // Short for above-logo slot
  }

  // Class-based modes for normal zones
  if (storyClass === 'WEATHER_POWER_ALARM' || storyClass === 'URGENT_PUBLIC_SAFETY') {
    return 'STRAIGHT_ALARM';
  }

  if (storyClass === 'POLITICAL_CONFLICT') {
    return 'POWER_CONFLICT';
  }

  if (storyClass === 'INSTITUTIONAL_FAILURE') {
    return 'INSTITUTIONAL_FAILURE';
  }

  if (storyClass === 'TAXPAYER_MONEY') {
    return 'TAXPAYER_ANGER';
  }

  if (storyClass === 'LOCAL_WEIRD') {
    return 'WEIRD_MAINE';
  }

  // Angle-based fallbacks
  if (editorialAngles.includes('SCANDAL') || editorialAngles.includes('SECRECY')) {
    return 'ELLIPSIS_SUSPENSE';
  }

  if (editorialAngles.includes('STATEWIDE_CONSEQUENCE') || editorialAngles.includes('NATIONAL_MAINE_ANGLE')) {
    return 'QUESTION';
  }

  // Default to source headline
  return 'SOURCE_HEADLINE';
}

/**
 * Determine max intensity based on legal risk score
 * Higher legal risk = lower max intensity
 */
function determineMaxIntensity(legalRiskScore: number): number {
  if (legalRiskScore > 80) return 0; // SOURCE_HEADLINE only
  if (legalRiskScore > 60) return 1;
  if (legalRiskScore > 40) return 2;
  if (legalRiskScore > 20) return 4;
  return 5; // Full intensity allowed
}

// =============================================================================
// HEADLINE GENERATION
// =============================================================================

/**
 * Generate headline based on mode and intensity
 */
function generateHeadlineByMode(
  sourceHeadline: string,
  summary: string,
  mode: HeadlineMode,
  intensity: number,
  rules: HeadlineRules
): string {
  // If intensity is 0, always return source headline
  if (intensity === 0) {
    return sourceHeadline;
  }

  switch (mode) {
    case 'SOURCE_HEADLINE':
      return sourceHeadline;

    case 'COMPRESSED':
      return compressHeadline(sourceHeadline, rules);

    case 'STRAIGHT_ALARM':
      return generateAlarmHeadline(sourceHeadline, summary, intensity, rules);

    case 'POWER_CONFLICT':
      return generateConflictHeadline(sourceHeadline, summary, intensity, rules);

    case 'INSTITUTIONAL_FAILURE':
      return generateFailureHeadline(sourceHeadline, summary, intensity, rules);

    case 'TAXPAYER_ANGER':
      return generateTaxpayerHeadline(sourceHeadline, summary, intensity, rules);

    case 'WEIRD_MAINE':
      return generateWeirdHeadline(sourceHeadline, summary, intensity, rules);

    case 'ELLIPSIS_SUSPENSE':
      return generateEllipsisHeadline(sourceHeadline, summary, intensity, rules);

    case 'QUESTION':
      return generateQuestionHeadline(sourceHeadline, summary, intensity, rules);

    case 'SPLASH_DRAMA':
      return generateSplashHeadline(sourceHeadline, summary, intensity, rules);

    default:
      return sourceHeadline;
  }
}

/**
 * Compress headline to shorter length while keeping tone
 */
function compressHeadline(sourceHeadline: string, rules: HeadlineRules): string {
  let compressed = sourceHeadline;

  // Remove filler words at start
  compressed = compressed.replace(/^(What|Where|When|Why|How)\s+(is|are|was|were)\s+/i, '');
  compressed = compressed.replace(/^(There|Here)\s+(is|are|was|were)\s+/i, '');

  // Truncate to max length
  if (compressed.length > rules.preferredAboveLogoLength) {
    compressed = compressed.substring(0, rules.preferredAboveLogoLength - 3).trim() + '...';
  }

  return compressed;
}

/**
 * Generate alarm headline (weather, public safety)
 */
function generateAlarmHeadline(
  sourceHeadline: string,
  summary: string,
  intensity: number,
  rules: HeadlineRules
): string {
  // Extract key information
  const words = sourceHeadline.split(' ');
  const keyWords = words.filter(w => w.length > 3);

  // Use approved verbs based on intensity
  const alarmVerbs = ['hits', 'rocks', 'warns', 'braces', 'surges'];
  const verb = intensity > 3 ? alarmVerbs[Math.floor(Math.random() * alarmVerbs.length)] : 'affects';

  // Build headline
  let headline = '';
  if (keyWords.length > 0) {
    headline = `${verb.toUpperCase()}: ${keyWords.slice(0, 4).join(' ')}`;
  } else {
    headline = sourceHeadline;
  }

  return enforceLengthLimit(headline, rules);
}

/**
 * Generate conflict headline (politics, power struggles)
 */
function generateConflictHeadline(
  sourceHeadline: string,
  summary: string,
  intensity: number,
  rules: HeadlineRules
): string {
  const conflictVerbs = ['clashes', 'deepens', 'widens', 'rocks', 'rejects'];
  const verb = conflictVerbs[Math.floor(Math.random() * conflictVerbs.length)];

  // Extract key entities
  const words = sourceHeadline.split(' ');
  const entities = words.slice(0, 3);

  let headline = `${entities.join(' ')} ${verb.toUpperCase()}`;

  return enforceLengthLimit(headline, rules);
}

/**
 * Generate institutional failure headline
 */
function generateFailureHeadline(
  sourceHeadline: string,
  summary: string,
  intensity: number,
  rules: HeadlineRules
): string {
  const failureVerbs = ['fails', 'stalls', 'halts', 'collapses', 'faces'];
  const verb = failureVerbs[Math.floor(Math.random() * failureVerbs.length)];

  let headline = `${sourceHeadline.split(' ').slice(0, 4).join(' ')} ${verb.toUpperCase()}`;

  return enforceLengthLimit(headline, rules);
}

/**
 * Generate taxpayer anger headline
 */
function generateTaxpayerHeadline(
  sourceHeadline: string,
  summary: string,
  intensity: number,
  rules: HeadlineRules
): string {
  // Focus on money and impact
  const words = sourceHeadline.split(' ');
  const keyWords = words.filter(w =>
    w.toLowerCase().includes('tax') ||
    w.toLowerCase().includes('budget') ||
    w.toLowerCase().includes('million') ||
    w.toLowerCase().includes('billion')
  );

  if (keyWords.length > 0) {
    let headline = `TAXPAYERS: ${keyWords.slice(0, 3).join(' ')}`;
    return enforceLengthLimit(headline, rules);
  }

  return sourceHeadline;
}

/**
 * Generate weird Maine headline
 */
function generateWeirdHeadline(
  sourceHeadline: string,
  summary: string,
  intensity: number,
  rules: HeadlineRules
): string {
  // Keep it playful but factual
  const weirdPrefixes = ['Only in Maine:', 'Maine weirdness:', 'Wait, what?'];
  const prefix = weirdPrefixes[Math.floor(Math.random() * weirdPrefixes.length)];

  let headline = `${prefix} ${sourceHeadline}`;
  return enforceLengthLimit(headline, rules);
}

/**
 * Generate ellipsis suspense headline
 */
function generateEllipsisHeadline(
  sourceHeadline: string,
  summary: string,
  intensity: number,
  rules: HeadlineRules
): string {
  const words = sourceHeadline.split(' ').slice(0, 5);
  let headline = `${words.join(' ')}...`;

  return enforceLengthLimit(headline, rules);
}

/**
 * Generate question headline
 */
function generateQuestionHeadline(
  sourceHeadline: string,
  summary: string,
  intensity: number,
  rules: HeadlineRules
): string {
  const questionStarts = ['What happens when', 'Why', 'How', 'What'];
  const start = questionStarts[Math.floor(Math.random() * questionStarts.length)];

  let headline = `${start} ${sourceHeadline.split(' ').slice(0, 4).join(' ')}?`;

  return enforceLengthLimit(headline, rules);
}

/**
 * Generate splash drama headline
 */
function generateSplashHeadline(
  sourceHeadline: string,
  summary: string,
  intensity: number,
  rules: HeadlineRules
): string {
  const dramaVerbs = ['erupts', 'deepens', 'surges', 'expands', 'returns'];
  const verb = dramaVerbs[Math.floor(Math.random() * dramaVerbs.length)];

  const words = sourceHeadline.split(' ');
  let headline = `${words.slice(0, 3).join(' ')} ${verb.toUpperCase()}`;

  // Prefer shorter length for splash
  if (headline.length > rules.preferredSplashLength) {
    headline = headline.substring(0, rules.preferredSplashLength - 3).trim() + '...';
  }

  return headline;
}

/**
 * Enforce length limits on headline
 */
function enforceLengthLimit(headline: string, rules: HeadlineRules): string {
  if (headline.length <= rules.maxHeadlineLength) {
    return headline;
  }

  // Truncate to max length
  return headline.substring(0, rules.maxHeadlineLength - 3).trim() + '...';
}

// =============================================================================
// HEADLINE VALIDATION
// =============================================================================

/**
 * Validate headline for safety and legal compliance
 */
function validateHeadline(
  headline: string,
  sourceHeadline: string,
  rules: HeadlineRules
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const headlineLower = headline.toLowerCase();

  // Check for forbidden verbs
  for (const forbidden of rules.forbiddenVerbs) {
    if (headlineLower.includes(forbidden)) {
      errors.push(`Contains forbidden verb: "${forbidden}"`);
    }
  }

  // Check for new facts not in source
  // This is a simple heuristic - more sophisticated NLP could be used
  const headlineWords = new Set(headlineLower.split(/\s+/).filter(w => w.length > 3));
  const sourceWords = new Set(sourceHeadline.toLowerCase().split(/\s+/));

  for (const word of headlineWords) {
    if (!sourceWords.has(word) && !rules.approvedVerbs.includes(word)) {
      warnings.push(`Potential new fact: "${word}"`);
    }
  }

  // Check for implied guilt
  const guiltPatterns = [
    /\b(guilty|culpable|liable|responsible)\b/i,
    /\b(caused|killed|murdered|stabbed|shot)\b/i
  ];

  for (const pattern of guiltPatterns) {
    if (pattern.test(headline)) {
      errors.push('Implies guilt without legal qualification');
    }
  }

  // Check for preservation of uncertainty
  const needsUncertainty = rules.legalRiskKeywords.some(kw => sourceHeadline.toLowerCase().includes(kw));
  if (needsUncertainty) {
    const uncertaintyMarkers = ['alleged', 'accused', 'charged', 'reportedly', 'claims'];
    const hasUncertainty = uncertaintyMarkers.some(marker => headlineLower.includes(marker));

    if (!hasUncertainty) {
      warnings.push('May need uncertainty qualifier (alleged, accused, etc.)');
    }
  }

  return {
    isValid: errors.length === 0,
    warnings,
    errors
  };
}

// =============================================================================
// MAIN FUNCTION
// =============================================================================>

/**
 * Generate display headline with legal safety checks
 */
export function generateHeadline(
  story: StoryForHeadline,
  placement: PlacementContext
): GeneratedHeadline {
  // Load rules
  const rules = loadHeadlineRules();

  // Determine headline mode
  const mode = determineHeadlineMode(story.storyClass, placement.zone, story.editorialAngles);

  // Determine max intensity based on legal risk
  const maxIntensity = determineMaxIntensity(story.scores.legalRiskScore);

  // Generate headline
  let displayHeadline = generateHeadlineByMode(
    story.sourceHeadline,
    story.summary,
    mode,
    maxIntensity,
    rules
  );

  // Validate headline
  const validation = validateHeadline(displayHeadline, story.sourceHeadline, rules);

  // If validation failed, fall back to source headline
  if (!validation.isValid) {
    displayHeadline = story.sourceHeadline;
  }

  // Determine validation status
  let validationStatus: 'valid' | 'warning' | 'error';
  if (!validation.isValid) {
    validationStatus = 'error';
  } else if (validation.warnings.length > 0) {
    validationStatus = 'warning';
  } else {
    validationStatus = 'valid';
  }

  // Combine warnings and errors
  const allWarnings = [...validation.errors, ...validation.warnings];

  // Generate reason
  const reason = generateReason(mode, maxIntensity, story, placement);

  // Calculate word count
  const wordCount = displayHeadline.split(/\s+/).length;

  return {
    displayHeadline,
    mode,
    intensity: maxIntensity,
    validationStatus,
    warnings: allWarnings,
    reason,
    length: displayHeadline.length,
    wordCount
  };
}

/**
 * Generate reason for headline choice
 */
function generateReason(
  mode: HeadlineMode,
  intensity: number,
  story: StoryForHeadline,
  placement: PlacementContext
): string {
  const parts: string[] = [];

  parts.push(`Mode: ${mode}`);

  if (intensity === 0) {
    parts.push('Intensity: 0 (high legal risk)');
  } else {
    parts.push(`Intensity: ${intensity}/5`);
  }

  parts.push(`Zone: ${placement.zone}`);

  if (story.scores.legalRiskScore > 60) {
    parts.push('Conservative approach due to legal risk');
  }

  return parts.join('; ');
}

#!/usr/bin/env tsx
/**
 * validateFinalEdition.ts - Final homepage edition validation
 *
 * Validates the final homepage edition before publishing:
 * - Homepage has splash
 * - All URLs valid
 * - All sources valid
 * - No blocked content
 * - Headlines appropriate for story class
 * - Archive path can be written
 * - current.json can be written
 *
 * Generates validation report and publishes if valid,
 * falls back to safe edition if not.
 */

import * as fs from 'fs';
import * as path from 'path';

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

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
    left: Array<{ title: string; stories: PlacedStory[] }>;
    center: Array<{ title: string; stories: PlacedStory[] }>;
    right: Array<{ title: string; stories: PlacedStory[] }>;
  };
  footerLinks: PlacedStory[];
  editorialSummary: string;
  archivePath: string;
}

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
  storyClass: string;
  editorialAngles: string[];
  labels: string[];
  confidence: number;
  scores: {
    legalRiskScore: number;
    finalEditorialScore: number;
    urgencyScore: number;
    impactScore: number;
    [key: string]: number;
  };
}

interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  zone?: string;
  storyId?: string;
  context?: Record<string, unknown>;
}

interface ValidationReport {
  editionId: string;
  passed: boolean;
  issues: ValidationIssue[];
  score: number;
  validatedAt: Date;
  summary: string;
  canPublish: boolean;
  fallbackRequired: boolean;
}

interface BlocklistConfig {
  blockedUrls: string[];
  blockedSources: string[];
}

// =============================================================================
// CONFIG LOADING
// =============================================================================

function loadBlocklist(): BlocklistConfig {
  const blockedUrlsPath = path.join(process.cwd(), 'content', 'manual', 'blockedUrls.json');
  const blockedSourcesPath = path.join(process.cwd(), 'content', 'manual', 'blockedSources.json');

  let blockedUrls: string[] = [];
  let blockedSources: string[] = [];

  if (fs.existsSync(blockedUrlsPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(blockedUrlsPath, 'utf-8'));
      blockedUrls = data.urls || [];
    } catch (error) {
      console.error('Error loading blocked URLs:', error);
    }
  }

  if (fs.existsSync(blockedSourcesPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(blockedSourcesPath, 'utf-8'));
      blockedSources = data.sources || [];
    } catch (error) {
      console.error('Error loading blocked sources:', error);
    }
  }

  return { blockedUrls, blockedSources };
}

function loadScoredStories(): ScoredStory[] {
  const scoredPath = path.join(process.cwd(), 'content', 'generated', 'HH-scored.json');

  if (!fs.existsSync(scoredPath)) {
    throw new Error(`Scored stories file not found: ${scoredPath}`);
  }

  const data = fs.readFileSync(scoredPath, 'utf-8');
  return JSON.parse(data);
}

function loadHeadlineRules(): {
  forbiddenVerbs: string[];
  legalRiskKeywords: string[];
  maxHeadlineLength: number;
} {
  const rulesPath = path.join(process.cwd(), 'content', 'config', 'headlineRules.json');
  const data = fs.readFileSync(rulesPath, 'utf-8');
  return JSON.parse(data);
}

// =============================================================================
// VALIDATION FUNCTIONS
// =============================================================================

/**
 * Check if URL is valid
 */
function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if URL is blocked
 */
function isUrlBlocked(url: string, blocklist: BlocklistConfig): boolean {
  return blocklist.blockedUrls.some(blockedUrl => {
    // Exact match
    if (blockedUrl === url) return true;
    // Prefix match (for blocking domains)
    if (blockedUrl.endsWith('*') && url.startsWith(blockedUrl.slice(0, -1))) return true;
    return false;
  });
}

/**
 * Check if source is blocked
 */
function isSourceBlocked(source: string, blocklist: BlocklistConfig): boolean {
  return blocklist.blockedSources.includes(source);
}

/**
 * Check if story exists in scored stories
 */
function storyExists(storyId: string, scoredStories: ScoredStory[]): boolean {
  return scoredStories.some(s => s.id === storyId || s.sourceUrl === storyId || s.url === storyId);
}

/**
 * Get scored story by ID
 */
function getScoredStory(storyId: string, scoredStories: ScoredStory[]): ScoredStory | null {
  return scoredStories.find(s => s.id === storyId || s.sourceUrl === storyId || s.url === storyId) || null;
}

/**
 * Validate headline for forbidden content
 */
function validateHeadline(
  headline: string,
  storyClass: string,
  legalRiskScore: number,
  rules: { forbiddenVerbs: string[]; legalRiskKeywords: string[]; maxHeadlineLength: number }
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const headlineLower = headline.toLowerCase();

  // Check length
  if (headline.length > rules.maxHeadlineLength) {
    issues.push({
      severity: 'warning',
      code: 'HEADLINE_TOO_LONG',
      message: `Headline length ${headline.length} exceeds max ${rules.maxHeadlineLength}`,
      context: { length: headline.length, max: rules.maxHeadlineLength },
    });
  }

  // Check for forbidden verbs
  for (const forbidden of rules.forbiddenVerbs) {
    if (headlineLower.includes(forbidden)) {
      issues.push({
        severity: 'error',
        code: 'FORBIDDEN_VERB',
        message: `Headline contains forbidden verb: "${forbidden}"`,
        context: { forbidden, headline },
      });
    }
  }

  // COURTS_COPS stories should use source headline
  if (storyClass === 'COURTS_COPS' && legalRiskScore > 60) {
    const riskMarkers = ['guilty', 'culpable', 'liable', 'killed', 'murdered', 'stabbed', 'shot'];
    for (const marker of riskMarkers) {
      if (headlineLower.includes(marker)) {
        issues.push({
          severity: 'error',
          code: 'LEGAL_RISK_HEADLINE',
          message: `High legal risk story contains risky term: "${marker}"`,
          context: { storyClass, legalRiskScore, marker },
        });
      }
    }
  }

  return issues;
}

/**
 * Validate a single placed story
 */
function validateStory(
  story: PlacedStory,
  scoredStories: ScoredStory[],
  blocklist: BlocklistConfig,
  headlineRules: { forbiddenVerbs: string[]; legalRiskKeywords: string[]; maxHeadlineLength: number },
  zone: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // Check if story exists in scored stories
  if (!storyExists(story.storyId, scoredStories)) {
    issues.push({
      severity: 'error',
      code: 'STORY_NOT_FOUND',
      message: `Story ID "${story.storyId}" not found in scored stories`,
      storyId: story.storyId,
      zone,
    });
    return issues;
  }

  const scoredStory = getScoredStory(story.storyId, scoredStories);
  if (!scoredStory) return issues;

  // Validate URL
  if (!isValidUrl(story.url)) {
    issues.push({
      severity: 'error',
      code: 'INVALID_URL',
      message: `Invalid URL: ${story.url}`,
      storyId: story.storyId,
      zone,
    });
  }

  // Check if URL is blocked
  if (isUrlBlocked(story.url, blocklist)) {
    issues.push({
      severity: 'error',
      code: 'BLOCKED_URL',
      message: `URL is in blocklist: ${story.url}`,
      storyId: story.storyId,
      zone,
    });
  }

  // Check if source is blocked
  if (isSourceBlocked(story.source, blocklist)) {
    issues.push({
      severity: 'error',
      code: 'BLOCKED_SOURCE',
      message: `Source is in blocklist: ${story.source}`,
      storyId: story.storyId,
      zone,
    });
  }

  // Validate headline
  const headlineIssues = validateHeadline(
    story.displayHeadline,
    story.storyClass,
    scoredStory.scores.legalRiskScore,
    headlineRules
  );
  issues.push(...headlineIssues);

  // Check headline mode compatibility
  if (story.storyClass === 'COURTS_COPS' && story.headlineMode !== 'SOURCE_HEADLINE') {
    issues.push({
      severity: 'warning',
      code: 'HEADLINE_MODE_MISMATCH',
      message: `COURTS_COPS story should use SOURCE_HEADLINE mode, not ${story.headlineMode}`,
      storyId: story.storyId,
      zone,
      context: { storyClass, headlineMode: story.headlineMode },
    });
  }

  // Check legal risk intensity
  if (scoredStory.scores.legalRiskScore > 80 && story.headlineIntensity > 0) {
    issues.push({
      severity: 'error',
      code: 'LEGAL_RISK_INTENSITY',
      message: `Story has legal risk ${scoredStory.scores.legalRiskScore.toFixed(1)} but intensity is ${story.headlineIntensity}`,
      storyId: story.storyId,
      zone,
      context: { legalRisk: scoredStory.scores.legalRiskScore, intensity: story.headlineIntensity },
    });
  }

  return issues;
}

/**
 * Validate entire homepage edition
 */
function validateEdition(
  edition: HomepageEdition,
  scoredStories: ScoredStory[]
): ValidationReport {
  console.log('[ValidateFinalEdition] Starting final edition validation...');

  const issues: ValidationIssue[] = [];
  const blocklist = loadBlocklist();
  const headlineRules = loadHeadlineRules();

  // Check splash exists
  if (!edition.splash) {
    issues.push({
      severity: 'error',
      code: 'SPLASH_MISSING',
      message: 'Homepage must have a splash story',
    });
  } else {
    // Validate splash
    const splashIssues = validateStory(edition.splash, scoredStories, blocklist, headlineRules, 'ZONE_SPLASH');
    issues.push(...splashIssues);
  }

  // Validate above-logo (if present)
  if (edition.aboveLogo) {
    const aboveLogoIssues = validateStory(edition.aboveLogo, scoredStories, blocklist, headlineRules, 'ZONE_ABOVE_LOGO');
    issues.push(...aboveLogoIssues);
  }

  // Validate top-strip (if present)
  if (edition.topStrip) {
    const topStripIssues = validateStory(edition.topStrip, scoredStories, blocklist, headlineRules, 'ZONE_TOP_STRIP');
    issues.push(...topStripIssues);
  }

  // Validate secondary splash
  edition.secondarySplash.forEach((story, index) => {
    const storyIssues = validateStory(story, scoredStories, blocklist, headlineRules, `SECONDARY_SPLASH[${index}]`);
    issues.push(...storyIssues);
  });

  // Validate columns
  edition.columns.left.forEach((section, sectionIndex) => {
    section.stories.forEach((story, storyIndex) => {
      const zone = `LEFT_COLUMN[${sectionIndex}][${storyIndex}]`;
      const storyIssues = validateStory(story, scoredStories, blocklist, headlineRules, zone);
      issues.push(...storyIssues);
    });
  });

  edition.columns.center.forEach((section, sectionIndex) => {
    section.stories.forEach((story, storyIndex) => {
      const zone = `CENTER_COLUMN[${sectionIndex}][${storyIndex}]`;
      const storyIssues = validateStory(story, scoredStories, blocklist, headlineRules, zone);
      issues.push(...storyIssues);
    });
  });

  edition.columns.right.forEach((section, sectionIndex) => {
    section.stories.forEach((story, storyIndex) => {
      const zone = `RIGHT_COLUMN[${sectionIndex}][${storyIndex}]`;
      const storyIssues = validateStory(story, scoredStories, blocklist, headlineRules, zone);
      issues.push(...storyIssues);
    });
  });

  // Validate footer links
  edition.footerLinks.forEach((story, index) => {
    const zone = `FOOTER[${index}]`;
    const storyIssues = validateStory(story, scoredStories, blocklist, headlineRules, zone);
    issues.push(...storyIssues);
  });

  // Check for duplicate URLs
  const allUrls = new Map<string, string>(); // URL -> storyId
  const collectUrls = (stories: PlacedStory[]) => {
    stories.forEach(story => {
      if (allUrls.has(story.url)) {
        issues.push({
          severity: 'error',
          code: 'DUPLICATE_URL',
          message: `Duplicate URL found: ${story.url} (also used by ${allUrls.get(story.url)})`,
          storyId: story.storyId,
          context: { url: story.url, otherStory: allUrls.get(story.url) },
        });
      } else {
        allUrls.set(story.url, story.storyId);
      }
    });
  };

  if (edition.splash) collectUrls([edition.splash]);
  if (edition.aboveLogo) collectUrls([edition.aboveLogo]);
  if (edition.topStrip) collectUrls([edition.topStrip]);
  collectUrls(edition.secondarySplash);
  edition.columns.left.forEach(col => collectUrls(col.stories));
  edition.columns.center.forEach(col => collectUrls(col.stories));
  edition.columns.right.forEach(col => collectUrls(col.stories));
  collectUrls(edition.footerLinks);

  // Count errors and warnings
  const errors = issues.filter(i => i.severity === 'error');
  const warnings = issues.filter(i => i.severity === 'warning');
  const infos = issues.filter(i => i.severity === 'info');

  console.log(`[ValidateFinalEdition] Validation complete: ${errors.length} errors, ${warnings.length} warnings, ${infos.length} info`);

  // Calculate validation score
  let score = 100;
  score -= errors.length * 25; // Each error deducts 25 points
  score -= warnings.length * 10; // Each warning deducts 10 points
  score = Math.max(0, score);

  // Determine if can publish
  const canPublish = errors.length === 0;
  const passed = canPublish && warnings.length <= 5; // Allow up to 5 warnings
  const fallbackRequired = !canPublish;

  // Generate summary
  const summaryParts: string[] = [];
  summaryParts.push(`Final edition validation ${passed ? 'PASSED' : 'FAILED'}`);
  summaryParts.push(`(score: ${score}/100)`);
  summaryParts.push(`- ${errors.length} errors, ${warnings.length} warnings`);

  if (fallbackRequired) {
    summaryParts.push('- Fallback edition required');
  } else if (canPublish) {
    summaryParts.push('- Safe to publish');
  }

  return {
    editionId: `final-${Date.now()}`,
    passed,
    issues,
    score,
    validatedAt: new Date(),
    summary: summaryParts.join(' '),
    canPublish,
    fallbackRequired,
  };
}

/**
 * Validate archive path can be written
 */
function validateArchivePath(edition: HomepageEdition): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  try {
    const archivePath = path.join(process.cwd(), 'public', edition.archivePath);
    const archiveDir = path.dirname(archivePath);

    // Check if directory exists or can be created
    if (!fs.existsSync(archiveDir)) {
      try {
        fs.mkdirSync(archiveDir, { recursive: true });
      } catch (error) {
        issues.push({
          severity: 'error',
          code: 'ARCHIVE_PATH_NOT_WRITABLE',
          message: `Cannot create archive directory: ${archiveDir}`,
          context: { error: error instanceof Error ? error.message : 'Unknown error' },
        });
      }
    }

    // Test write a temporary file
    const testFile = path.join(archiveDir, '.test-write');
    try {
      fs.writeFileSync(testFile, 'test');
      fs.unlinkSync(testFile);
    } catch (error) {
      issues.push({
        severity: 'error',
        code: 'ARCHIVE_PATH_NOT_WRITABLE',
        message: `Cannot write to archive directory: ${archiveDir}`,
        context: { error: error instanceof Error ? error.message : 'Unknown error' },
      });
    }
  } catch (error) {
    issues.push({
      severity: 'error',
      code: 'ARCHIVE_PATH_VALIDATION_ERROR',
      message: `Error validating archive path: ${error instanceof Error ? error.message : 'Unknown error'}`,
    });
  }

  return issues;
}

/**
 * Validate current.json can be written
 */
function validateCurrentJsonPath(): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  try {
    const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');
    const currentDir = path.dirname(currentPath);

    // Check if directory exists or can be created
    if (!fs.existsSync(currentDir)) {
      try {
        fs.mkdirSync(currentDir, { recursive: true });
      } catch (error) {
        issues.push({
          severity: 'error',
          code: 'CURRENT_JSON_PATH_NOT_WRITABLE',
          message: `Cannot create current.json directory: ${currentDir}`,
          context: { error: error instanceof Error ? error.message : 'Unknown error' },
        });
      }
    }

    // Test write
    try {
      fs.writeFileSync(currentPath, JSON.stringify({ test: true }));
    } catch (error) {
      issues.push({
        severity: 'error',
        code: 'CURRENT_JSON_NOT_WRITABLE',
        message: `Cannot write to current.json: ${currentPath}`,
        context: { error: error instanceof Error ? error.message : 'Unknown error' },
      });
    }
  } catch (error) {
    issues.push({
      severity: 'error',
      code: 'CURRENT_JSON_VALIDATION_ERROR',
      message: `Error validating current.json path: ${error instanceof Error ? error.message : 'Unknown error'}`,
    });
  }

  return issues;
}

/**
 * Save validation report
 */
function saveValidationReport(report: ValidationReport): void {
  const reportDir = path.join(process.cwd(), 'content', 'generated', 'validation');
  const today = new Date().toISOString().split('T')[0];
  const dailyDir = path.join(reportDir, today);

  // Ensure directory exists
  if (!fs.existsSync(dailyDir)) {
    fs.mkdirSync(dailyDir, { recursive: true });
  }

  // Save report
  const filename = `final-validation-${Date.now()}.json`;
  const filepath = path.join(dailyDir, filename);
  fs.writeFileSync(filepath, JSON.stringify(report, null, 2), 'utf-8');

  console.log(`[ValidateFinalEdition] Saved validation report to ${filepath}`);
}

// =============================================================================
// MAIN SCRIPT
// =============================================================================

async function main() {
  console.log('[ValidateFinalEdition] Starting final edition validation...');

  try {
    // Load edition
    const editionPath = path.join(process.cwd(), 'content', 'generated', 'homepage-edition.json');

    if (!fs.existsSync(editionPath)) {
      throw new Error(`Homepage edition file not found: ${editionPath}`);
    }

    const editionData = fs.readFileSync(editionPath, 'utf-8');
    const edition = JSON.parse(editionData) as HomepageEdition;

    console.log(`[ValidateFinalEdition] Loaded edition from ${edition.editionTime}`);

    // Load scored stories
    const scoredStories = loadScoredStories();
    console.log(`[ValidateFinalEdition] Loaded ${scoredStories.length} scored stories`);

    // Validate edition
    const report = validateEdition(edition, scoredStories);

    // Validate paths
    const archiveIssues = validateArchivePath(edition);
    const currentJsonIssues = validateCurrentJsonPath();

    report.issues.push(...archiveIssues, ...currentJsonIssues);

    // Update report if path validation failed
    if (archiveIssues.length > 0 || currentJsonIssues.length > 0) {
      report.canPublish = false;
      report.fallbackRequired = true;
      report.passed = false;
    }

    // Save validation report
    saveValidationReport(report);

    // Print summary
    console.log('\n=== VALIDATION SUMMARY ===');
    console.log(report.summary);
    console.log(`Score: ${report.score}/100`);
    console.log(`Passed: ${report.passed}`);
    console.log(`Can Publish: ${report.canPublish}`);
    console.log(`Fallback Required: ${report.fallbackRequired}`);
    console.log('\n=== ISSUES ===');

    if (report.issues.length === 0) {
      console.log('No issues found!');
    } else {
      report.issues.forEach(issue => {
        const prefix = issue.severity.toUpperCase();
        const zone = issue.zone ? `[${issue.zone}] ` : '';
        const story = issue.storyId ? `(${issue.storyId}) ` : '';
        console.log(`  ${prefix}: ${zone}${story}${issue.message}`);
      });
    }

    console.log('\n=== RECOMMENDATION ===');

    if (report.canPublish) {
      console.log('✓ Edition is valid and safe to publish');
      console.log('  Proceed with publishing to current.json and archive');

      if (report.issues.length > 0) {
        console.log('  Note: Some warnings are present but do not block publishing');
      }

      process.exit(0);
    } else {
      console.log('✗ Edition has critical errors and cannot be published');
      console.log('  Please review errors and regenerate edition');
      console.log('  Consider running deterministic placement as fallback');

      process.exit(1);
    }

  } catch (error) {
    console.error('[ValidateFinalEdition] Fatal error:', error);

    // Create error report
    const errorReport: ValidationReport = {
      editionId: `error-${Date.now()}`,
      passed: false,
      issues: [{
        severity: 'error',
        code: 'VALIDATION_FATAL_ERROR',
        message: `Fatal validation error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      }],
      score: 0,
      validatedAt: new Date(),
      summary: 'Validation failed with fatal error',
      canPublish: false,
      fallbackRequired: true,
    };

    saveValidationReport(errorReport);

    process.exit(1);
  }
}

// Run script if executed directly
if (require.main === module) {
  main().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

// =============================================================================
// EXPORTS
// =============================================================================

export { validateEdition, validateStory, validateArchivePath, validateCurrentJsonPath };
export type { HomepageEdition, ScoredStory, ValidationIssue, ValidationReport, BlocklistConfig };

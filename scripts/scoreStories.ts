#!/usr/bin/env tsx
/**
 * scoreStories.ts - Multi-dimensional editorial scoring
 *
 * Calculates 19+ score dimensions for each classified story:
 * - Core scores: urgency, impact, Maine relevance, freshness, source trust
 * - Editorial scores: conflict, scandal, public safety, weather, taxpayer money,
 *   institutional failure, weirdness, click power
 * - Penalty scores: legal risk, duplicate penalty, stale penalty, repetition penalty,
 *   source diversity penalty
 * - Final editorial score: Weighted combination
 */

import fs from 'fs';
import path from 'path';

interface ClassifiedStory {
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
}

interface SourceConfig {
  id: string;
  name: string;
  trustLevel: number;
}

interface ScoredStory extends ClassifiedStory {
  scores: {
    // Core scores
    urgencyScore: number;
    impactScore: number;
    maineRelevanceScore: number;
    freshnessScore: number;
    sourceTrustScore: number;

    // Editorial scores
    conflictScore: number;
    scandalScore: number;
    publicSafetyScore: number;
    weatherScore: number;
    institutionalFailureScore: number;
    taxpayerMoneyScore: number;
    weirdnessScore: number;
    clickPowerScore: number;

    // Penalty scores
    legalRiskScore: number;
    duplicatePenalty: number;
    stalePenalty: number;
    repetitionPenalty: number;
    sourceDiversityPenalty: number;

    // Final score
    finalEditorialScore: number;
  };
  scoringReason: string;
}

// Load sources config for trust levels
function loadSources(): SourceConfig[] {
  const sourcesPath = path.join(process.cwd(), 'content', 'config', 'sources.json');
  const sourcesData = JSON.parse(fs.readFileSync(sourcesPath, 'utf-8'));
  return sourcesData.sources;
}

// Calculate story age in hours
function getStoryAgeInHours(publishedAt: string, fetchedAt: string): number {
  const published = new Date(publishedAt);
  const fetched = new Date(fetchedAt);
  const ageMs = fetched.getTime() - published.getTime();
  return ageMs / (1000 * 60 * 60);
}

// Calculate freshness score based on age
function calculateFreshnessScore(ageInHours: number): number {
  if (ageInHours <= 2) return 100;
  if (ageInHours <= 6) return 80;
  if (ageInHours <= 12) return 50;
  if (ageInHours <= 24) return 20;
  return 0;
}

// Calculate source trust score from trust level (1-5)
function calculateSourceTrustScore(trustLevel: number): number {
  return (trustLevel / 5) * 100;
}

// Check for legal risk keywords
function calculateLegalRiskScore(story: ClassifiedStory): number {
  const text = `${story.sourceHeadline} ${story.summary}`.toLowerCase();
  const legalRiskKeywords = [
    'charged',
    'alleged',
    'allegedly',
    'accused',
    'arrested',
    'indicted',
    'suspect',
    'lawsuit',
    'sued',
    'claim',
    'claims',
    'reportedly',
    'investigation',
    'investigating',
  ];

  let riskCount = 0;
  for (const keyword of legalRiskKeywords) {
    if (text.includes(keyword)) {
      riskCount++;
    }
  }

  // 0-3 keywords: low risk (0-30)
  // 4-6 keywords: medium risk (31-60)
  // 7+ keywords: high risk (61-100)
  if (riskCount <= 3) return riskCount * 10;
  if (riskCount <= 6) return 30 + (riskCount - 3) * 10;
  return Math.min(60 + (riskCount - 6) * 15, 100);
}

// Calculate urgency score based on story class and labels
function calculateUrgencyScore(story: ClassifiedStory): number {
  const urgentClasses = [
    'MAJOR_BREAKING',
    'URGENT_PUBLIC_SAFETY',
    'WEATHER_POWER_ALARM',
  ];

  const urgentLabels = ['BREAKING', 'DEVELOPING', 'ALERT', 'LIVE', 'WATCH'];

  let score = 30; // Base score

  if (urgentClasses.includes(story.storyClass)) {
    score += 50;
  }

  const hasUrgentLabel = story.labels.some(l => urgentLabels.includes(l));
  if (hasUrgentLabel) {
    score += 20;
  }

  return Math.min(score, 100);
}

// Calculate impact score based on story class and angles
function calculateImpactScore(story: ClassifiedStory): number {
  const highImpactClasses = [
    'MAJOR_BREAKING',
    'POLITICAL_CONFLICT',
    'INSTITUTIONAL_FAILURE',
    'TAXPAYER_MONEY',
  ];

  const highImpactAngles = [
    'STATEWIDE_CONSEQUENCE',
    'NATIONAL_MAINE_ANGLE',
    'PUBLIC_DANGER',
  ];

  let score = 30; // Base score

  if (highImpactClasses.includes(story.storyClass)) {
    score += 40;
  }

  const hasHighImpactAngle = story.editorialAngles.some(a => highImpactAngles.includes(a));
  if (hasHighImpactAngle) {
    score += 30;
  }

  return Math.min(score, 100);
}

// Calculate Maine relevance score
function calculateMaineRelevanceScore(story: ClassifiedStory): number {
  const text = `${story.sourceHeadline} ${story.summary}`.toLowerCase();

  // Check for Maine-specific keywords
  const maineKeywords = [
    'maine',
    'mainer',
    'mainers',
    'portland',
    'bangor',
    'augusta',
    'lewiston',
    'african',
    'biddeford',
    'sanford',
    'bra',
    'scarborough',
    'south portland',
    'cape elizabeth',
    'falmouth',
    'yarmouth',
    'freeport',
    'brunswick',
    'bath',
    'belfast',
    'bar harbor',
    'bangor',
    'presque isle',
    'caribou',
    'fort kent',
    'houlton',
    'ellsworth',
    'rockland',
    'camden',
    'waterville',
    'skowhegan',
    'farmington',
    'rumford',
    'auburn',
    'kittery',
    'york',
    'old orchard beach',
    'gorham',
    'windham',
    'standish',
    'cumberland',
    'north yarmouth',
    'yarmouth',
    'falmouth',
    'cape elizabeth',
    'saco',
    'old orchard beach',
    'biddeford',
    'kennebunk',
    'kennebunkport',
    'wells',
    'york',
    'kittery',
    'eliot',
    'south berwick',
    'berwick',
    'north berwick',
  ];

  const hasMaineKeyword = maineKeywords.some(k => text.includes(k));

  if (hasMaineKeyword) {
    return 100;
  }

  // Check if source is Maine-based
  const maineSources = ['bangor-daily-news', 'portland-press-herald', 'maine-public', 'maine-gov-news'];
  if (maineSources.includes(story.sourceId)) {
    return 80;
  }

  return 40;
}

// Calculate conflict score
function calculateConflictScore(story: ClassifiedStory): number {
  const conflictClasses = ['POLITICAL_CONFLICT', 'ELITE_CLASS_FRICTION'];
  const conflictAngles = ['SCANDAL', 'HYPOCRISY', 'LOCAL_REBELLION', 'ELITE_PANIC'];

  let score = 20; // Base score

  if (conflictClasses.includes(story.storyClass)) {
    score += 50;
  }

  const hasConflictAngle = story.editorialAngles.some(a => conflictAngles.includes(a));
  if (hasConflictAngle) {
    score += 30;
  }

  return Math.min(score, 100);
}

// Calculate scandal score
function calculateScandalScore(story: ClassifiedStory): number {
  const scandalAngles = ['SCANDAL', 'SECRECY', 'HYPOCRISY', 'FOLLOW_THE_MONEY'];
  const scandalKeywords = ['scandal', 'corruption', 'cover-up', 'misconduct', 'ethics'];

  const text = `${story.sourceHeadline} ${story.summary}`.toLowerCase();

  let score = 10; // Base score

  const hasScandalAngle = story.editorialAngles.some(a => scandalAngles.includes(a));
  if (hasScandalAngle) {
    score += 50;
  }

  const hasScandalKeyword = scandalKeywords.some(k => text.includes(k));
  if (hasScandalKeyword) {
    score += 40;
  }

  return Math.min(score, 100);
}

// Calculate public safety score
function calculatePublicSafetyScore(story: ClassifiedStory): number {
  const publicSafetyClasses = ['MAJOR_BREAKING', 'URGENT_PUBLIC_SAFETY', 'COURTS_COPS'];
  const publicSafetyAngles = ['PUBLIC_DANGER', 'PUBLIC_SAFETY'];
  const publicSafetyKeywords = [
    'crash',
    'fatal',
    'death',
    'died',
    'killed',
    'police',
    'arrest',
    ' evacuation',
    'warning',
    'danger',
    'threat',
    'emergency',
  ];

  const text = `${story.sourceHeadline} ${story.summary}`.toLowerCase();

  let score = 20; // Base score

  if (publicSafetyClasses.includes(story.storyClass)) {
    score += 50;
  }

  const hasPublicSafetyAngle = story.editorialAngles.some(a => publicSafetyAngles.includes(a));
  if (hasPublicSafetyAngle) {
    score += 30;
  }

  return Math.min(score, 100);
}

// Calculate weather score
function calculateWeatherScore(story: ClassifiedStory): number {
  const weatherClasses = ['WEATHER_POWER_ALARM'];
  const weatherKeywords = [
    'weather',
    'storm',
    'hurricane',
    'flood',
    'wind',
    'rain',
    'snow',
    'ice',
    'temperature',
    'nws',
    'national weather service',
  ];

  const text = `${story.sourceHeadline} ${story.summary} ${story.rawCategory}`.toLowerCase();

  let score = 0;

  if (weatherClasses.includes(story.storyClass)) {
    score = 100;
  } else if (weatherKeywords.some(k => text.includes(k))) {
    score = 60;
  }

  return score;
}

// Calculate institutional failure score
function calculateInstitutionalFailureScore(story: ClassifiedStory): number {
  const failureClasses = ['INSTITUTIONAL_FAILURE'];
  const failureAngles = [
    'INSTITUTIONAL_DECAY',
    'BUREAUCRATIC_FAILURE',
    'ACCOUNTABILITY',
  ];
  const failureKeywords = [
    'resignation',
    'resigns',
    'resigned',
    'audit',
    'investigation',
    'failure',
    'failed',
    'neglect',
    'mismanagement',
  ];

  const text = `${story.sourceHeadline} ${story.summary}`.toLowerCase();

  let score = 10; // Base score

  if (failureClasses.includes(story.storyClass)) {
    score += 60;
  }

  const hasFailureAngle = story.editorialAngles.some(a => failureAngles.includes(a));
  if (hasFailureAngle) {
    score += 30;
  }

  const hasFailureKeyword = failureKeywords.some(k => text.includes(k));
  if (hasFailureKeyword) {
    score += 20;
  }

  return Math.min(score, 100);
}

// Calculate taxpayer money score
function calculateTaxpayerMoneyScore(story: ClassifiedStory): number {
  const taxpayerClasses = ['TAXPAYER_MONEY'];
  const taxpayerAngles = ['TAXPAYER_ANGER', 'FOLLOW_THE_MONEY'];
  const taxpayerKeywords = [
    'tax',
    'budget',
    'million',
    'billion',
    'spending',
    'property tax',
    'tax hike',
    'tax increase',
    'funding',
    'bond',
    'assessment',
  ];

  const text = `${story.sourceHeadline} ${story.summary}`.toLowerCase();

  let score = 10; // Base score

  if (taxpayerClasses.includes(story.storyClass)) {
    score += 60;
  }

  const hasTaxpayerAngle = story.editorialAngles.some(a => taxpayerAngles.includes(a));
  if (hasTaxpayerAngle) {
    score += 30;
  }

  const hasTaxpayerKeyword = taxpayerKeywords.some(k => text.includes(k));
  if (hasTaxpayerKeyword) {
    score += 20;
  }

  return Math.min(score, 100);
}

// Calculate weirdness score
function calculateWeirdnessScore(story: ClassifiedStory): number {
  const weirdClasses = ['LOCAL_WEIRD'];
  const weirdAngles = ['WEIRDNESS'];
  const weirdKeywords = [
    'moose',
    'lobster',
    'odd',
    'strange',
    'bizarre',
    'weird',
    'unusual',
    'rare',
    'mystery',
  ];

  const text = `${story.sourceHeadline} ${story.summary}`.toLowerCase();

  let score = 5; // Base score

  if (weirdClasses.includes(story.storyClass)) {
    score += 70;
  }

  const hasWeirdAngle = story.editorialAngles.some(a => weirdAngles.includes(a));
  if (hasWeirdAngle) {
    score += 25;
  }

  const hasWeirdKeyword = weirdKeywords.some(k => text.includes(k));
  if (hasWeirdKeyword) {
    score += 20;
  }

  return Math.min(score, 100);
}

// Calculate click power score
function calculateClickPowerScore(story: ClassifiedStory): number {
  const clickableClasses = ['SOFT_CLICKABLE', 'MAINE_IDENTITY'];
  const clickAngles = ['HUMAN_INTEREST', 'CULTURAL_FLASHPOINT'];
  const clickKeywords = [
    'secret',
    'revealed',
    'hidden',
    'exclusive',
    'inside',
    'behind the scenes',
    'investigation',
    'exposed',
    'shocking',
    'surprising',
  ];

  const text = `${story.sourceHeadline} ${story.summary}`.toLowerCase();

  let score = 20; // Base score

  if (clickableClasses.includes(story.storyClass)) {
    score += 30;
  }

  const hasClickAngle = story.editorialAngles.some(a => clickAngles.includes(a));
  if (hasClickAngle) {
    score += 25;
  }

  const hasClickKeyword = clickKeywords.some(k => text.includes(k));
  if (hasClickKeyword) {
    score += 25;
  }

  return Math.min(score, 100);
}

// Calculate duplicate penalty
function calculateDuplicatePenalty(story: ClassifiedStory): number {
  const dupCount = story.dedupeMetadata.duplicatesRemoved;
  return dupCount * 5; // 5 points per duplicate
}

// Calculate stale penalty
function calculateStalePenalty(story: ClassifiedStory): number {
  const ageInHours = getStoryAgeInHours(story.publishedAt, story.fetchedAt);

  if (ageInHours > 48) {
    return Math.min((ageInHours - 48) * 2, 30); // Max 30 points penalty
  }

  return 0;
}

// Calculate repetition penalty (same story cluster already splashed)
function calculateRepetitionPenalty(story: ClassifiedStory, topStories: ScoredStory[]): number {
  if (!story.storyClusterId) {
    return 0;
  }

  // Check if this cluster is already in top 10 stories
  const clusterInTop = topStories.slice(0, 10).some(s => s.storyClusterId === story.storyClusterId);

  if (clusterInTop) {
    return 15; // Penalty for repetition
  }

  return 0;
}

// Calculate source diversity penalty
function calculateSourceDiversityPenalty(story: ClassifiedStory, topStories: ScoredStory[]): number {
  const sourceId = story.sourceId;

  // Count how many stories from this source are in top 15
  const sourceCount = topStories.slice(0, 15).filter(s => s.sourceId === sourceId).length;

  if (sourceCount >= 5) {
    return 20; // Heavy penalty for source dominance
  } else if (sourceCount >= 3) {
    return 10; // Moderate penalty
  } else if (sourceCount >= 2) {
    return 5; // Light penalty
  }

  return 0;
}

// Calculate final editorial score using weighted formula
function calculateFinalEditorialScore(scores: ScoredStory['scores']): number {
  const weightedSum =
    scores.urgencyScore * 0.18 +
    scores.impactScore * 0.18 +
    scores.maineRelevanceScore * 0.14 +
    scores.freshnessScore * 0.10 +
    scores.sourceTrustScore * 0.08 +
    scores.conflictScore * 0.08 +
    scores.publicSafetyScore * 0.08 +
    scores.weatherScore * 0.06 +
    scores.institutionalFailureScore * 0.06 +
    scores.taxpayerMoneyScore * 0.05 +
    scores.scandalScore * 0.05 +
    scores.weirdnessScore * 0.04 +
    scores.clickPowerScore * 0.04;

  const penalties =
    scores.duplicatePenalty +
    scores.stalePenalty +
    scores.repetitionPenalty +
    scores.sourceDiversityPenalty;

  const finalScore = Math.max(0, Math.min(100, weightedSum - penalties));

  return Math.round(finalScore * 100) / 100; // Round to 2 decimal places
}

// Generate scoring reason
function generateScoringReason(story: ClassifiedStory, scores: ScoredStory['scores']): string {
  const reasons: string[] = [];

  if (scores.urgencyScore >= 80) reasons.push('high urgency');
  if (scores.impactScore >= 80) reasons.push('high impact');
  if (scores.maineRelevanceScore >= 90) reasons.push('strong Maine relevance');
  if (scores.freshnessScore >= 80) reasons.push('very fresh');
  if (scores.conflictScore >= 70) reasons.push('conflict-driven');
  if (scores.publicSafetyScore >= 70) reasons.push('public safety');
  if (scores.scandalScore >= 70) reasons.push('scandal');
  if (scores.taxpayerMoneyScore >= 70) reasons.push('taxpayer money');
  if (scores.weatherScore >= 70) reasons.push('weather');
  if (scores.institutionalFailureScore >= 70) reasons.push('institutional failure');
  if (scores.weirdnessScore >= 70) reasons.push('weird');
  if (scores.legalRiskScore >= 60) reasons.push('legal risk caution');
  if (scores.duplicatePenalty > 0) reasons.push(`duplicate penalty (-${scores.duplicatePenalty})`);
  if (scores.stalePenalty > 0) reasons.push(`stale penalty (-${scores.stalePenalty})`);
  if (scores.repetitionPenalty > 0) reasons.push(`repetition penalty (-${scores.repetitionPenalty})`);
  if (scores.sourceDiversityPenalty > 0) reasons.push(`source diversity penalty (-${scores.sourceDiversityPenalty})`);

  if (reasons.length === 0) {
    return 'Moderate interest story';
  }

  return reasons.slice(0, 5).join(', ') + (reasons.length > 5 ? ',...' : '');
}

// Main scoring function
function scoreStories(stories: ClassifiedStory[]): ScoredStory[] {
  const sources = loadSources();
  const sourceMap = new Map(sources.map(s => [s.id, s]));

  const scoredStories: ScoredStory[] = [];

  // First pass: calculate scores without diversity/repetition penalties
  for (const story of stories) {
    const source = sourceMap.get(story.sourceId);
    const trustLevel = source?.trustLevel ?? 3;

    const ageInHours = getStoryAgeInHours(story.publishedAt, story.fetchedAt);

    const scores: ScoredStory['scores'] = {
      // Core scores
      urgencyScore: calculateUrgencyScore(story),
      impactScore: calculateImpactScore(story),
      maineRelevanceScore: calculateMaineRelevanceScore(story),
      freshnessScore: calculateFreshnessScore(ageInHours),
      sourceTrustScore: calculateSourceTrustScore(trustLevel),

      // Editorial scores
      conflictScore: calculateConflictScore(story),
      scandalScore: calculateScandalScore(story),
      publicSafetyScore: calculatePublicSafetyScore(story),
      weatherScore: calculateWeatherScore(story),
      institutionalFailureScore: calculateInstitutionalFailureScore(story),
      taxpayerMoneyScore: calculateTaxpayerMoneyScore(story),
      weirdnessScore: calculateWeirdnessScore(story),
      clickPowerScore: calculateClickPowerScore(story),

      // Penalty scores
      legalRiskScore: calculateLegalRiskScore(story),
      duplicatePenalty: calculateDuplicatePenalty(story),
      stalePenalty: calculateStalePenalty(story),
      repetitionPenalty: 0, // Calculated in second pass
      sourceDiversityPenalty: 0, // Calculated in second pass

      // Final score (calculated after penalties)
      finalEditorialScore: 0,
    };

    const scoredStory: ScoredStory = {
      ...story,
      scores,
      scoringReason: '', // Generated after final score
    };

    scoredStories.push(scoredStory);
  }

  // Sort by initial score for second pass
  scoredStories.sort((a, b) => {
    const aScore = calculateFinalEditorialScore({ ...a.scores, repetitionPenalty: 0, sourceDiversityPenalty: 0 });
    const bScore = calculateFinalEditorialScore({ ...b.scores, repetitionPenalty: 0, sourceDiversityPenalty: 0 });
    return bScore - aScore;
  });

  // Second pass: calculate diversity and repetition penalties
  for (const story of scoredStories) {
    story.scores.repetitionPenalty = calculateRepetitionPenalty(story, scoredStories);
    story.scores.sourceDiversityPenalty = calculateSourceDiversityPenalty(story, scoredStories);
    story.scores.finalEditorialScore = calculateFinalEditorialScore(story.scores);
    story.scoringReason = generateScoringReason(story, story.scores);
  }

  // Final sort by final editorial score
  scoredStories.sort((a, b) => b.scores.finalEditorialScore - a.scores.finalEditorialScore);

  return scoredStories;
}

// Main execution
function main() {
  console.log('Scoring stories...');

  // Read classified stories
  const classifiedPath = path.join(process.cwd(), 'content', 'generated', 'HH-classified.json');

  if (!fs.existsSync(classifiedPath)) {
    console.error(`Error: ${classifiedPath} not found. Run classifyStories first.`);
    process.exit(1);
  }

  const classifiedStories: ClassifiedStory[] = JSON.parse(fs.readFileSync(classifiedPath, 'utf-8'));
  console.log(`Loaded ${classifiedStories.length} classified stories`);

  // Score stories
  const scoredStories = scoreStories(classifiedStories);

  // Write scored stories
  const scoredPath = path.join(process.cwd(), 'content', 'generated', 'HH-scored.json');
  fs.writeFileSync(scoredPath, JSON.stringify(scoredStories, null, 2));
  console.log(`Wrote ${scoredStories.length} scored stories to ${scoredPath}`);

  // Print top 10 stories
  console.log('\n=== TOP 10 STORIES ===\n');
  for (let i = 0; i < Math.min(10, scoredStories.length); i++) {
    const story = scoredStories[i];
    console.log(`${i + 1}. [${story.scores.finalEditorialScore}] ${story.sourceHeadline}`);
    console.log(`   ${story.scoringReason}`);
    console.log(`   Class: ${story.storyClass} | Source: ${story.source}`);
    console.log('');
  }

  // Print score statistics
  const scores = scoredStories.map(s => s.scores.finalEditorialScore);
  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  const maxScore = Math.max(...scores);
  const minScore = Math.min(...scores);

  console.log('=== SCORE STATISTICS ===');
  console.log(`Total stories: ${scoredStories.length}`);
  console.log(`Average score: ${avgScore.toFixed(2)}`);
  console.log(`Max score: ${maxScore.toFixed(2)}`);
  console.log(`Min score: ${minScore.toFixed(2)}`);
  console.log('');

  // Count stories by class
  const classCounts: Record<string, number> = {};
  for (const story of scoredStories) {
    classCounts[story.storyClass] = (classCounts[story.storyClass] || 0) + 1;
  }

  console.log('=== STORIES BY CLASS ===');
  for (const [storyClass, count] of Object.entries(classCounts).sort((a, b) => b[1] - a[1])) {
    console.log(`${storyClass}: ${count}`);
  }

  console.log('\n✓ Scoring complete!');
}

if (require.main === module) {
  main();
}

export { scoreStories, ScoredStory, ClassifiedStory };

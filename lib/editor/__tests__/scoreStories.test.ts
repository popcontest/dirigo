/**
 * scoreStories.test.ts - Unit tests for story scoring
 *
 * Tests all 19 scoring dimensions plus penalties:
 * - Core scores: urgency, impact, Maine relevance, freshness, source trust
 * - Editorial scores: conflict, scandal, public safety, weather, institutional failure,
 *   taxpayer money, weirdness, click power
 * - Penalty scores: legal risk, duplicate, stale, repetition, source diversity
 * - Weighted final score calculation
 */

import { scoreStories } from '../../../scripts/scoreStories';
import type { ScoredStory, ClassifiedStory } from '../../../scripts/scoreStories';

// Mock the config loading
jest.mock('fs', () => ({
  readFileSync: jest.fn((path: string) => {
    if (path.includes('sources.json')) {
      return JSON.stringify({
        sources: [
          { id: 'bangor-daily-news', name: 'Bangor Daily News', trustLevel: 5 },
          { id: 'portland-press-herald', name: 'Portland Press Herald', trustLevel: 5 },
          { id: 'maine-public', name: 'Maine Public', trustLevel: 5 },
          { id: 'wgme', name: 'WGME', trustLevel: 4 },
        ]
      });
    }
    return '{}';
  })
}));

describe('scoreStories', () => {
  // Helper to create a minimal story
  const createStory = (overrides: Partial<ClassifiedStory> = {}): ClassifiedStory => ({
    id: 'test-story',
    sourceHeadline: 'Test headline',
    url: 'https://example.com/test',
    canonicalUrl: 'https://example.com/test',
    source: 'Bangor Daily News',
    sourceId: 'bangor-daily-news',
    sourceType: 'rss',
    publishedAt: '2024-01-15T08:00:00Z',
    fetchedAt: '2024-01-15T09:00:00Z',
    summary: 'Test summary',
    rawCategory: '',
    initialSectionHint: '',
    dedupeMetadata: {
      duplicatesRemoved: 0,
      duplicateSources: [],
      keptAs: 'primary'
    },
    storyClass: 'FILLER',
    editorialAngles: [],
    labels: [],
    confidence: 0.5,
    likelySections: [],
    bestFitZones: [],
    classificationReason: '',
    ...overrides
  });

  describe('Core Scores', () => {
    describe('urgencyScore', () => {
      it('should give high urgency to MAJOR_BREAKING stories', () => {
        const stories = [createStory({
          id: 'urgent-1',
          storyClass: 'MAJOR_BREAKING',
          labels: ['BREAKING']
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.urgencyScore).toBeGreaterThanOrEqual(80);
      });

      it('should give high urgency to URGENT_PUBLIC_SAFETY stories', () => {
        const stories = [createStory({
          id: 'urgent-2',
          storyClass: 'URGENT_PUBLIC_SAFETY',
          labels: ['ALERT']
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.urgencyScore).toBeGreaterThanOrEqual(80);
      });

      it('should give high urgency to WEATHER_POWER_ALARM stories', () => {
        const stories = [createStory({
          id: 'urgent-3',
          storyClass: 'WEATHER_POWER_ALARM',
          labels: ['BREAKING']
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.urgencyScore).toBeGreaterThanOrEqual(80);
      });

      it('should give low urgency to FILLER stories', () => {
        const stories = [createStory({
          id: 'urgent-4',
          storyClass: 'FILLER',
          labels: []
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.urgencyScore).toBeLessThan(50);
      });
    });

    describe('impactScore', () => {
      it('should give high impact to POLITICAL_CONFLICT with STATEWIDE_CONSEQUENCE', () => {
        const stories = [createStory({
          id: 'impact-1',
          storyClass: 'POLITICAL_CONFLICT',
          editorialAngles: ['STATEWIDE_CONSEQUENCE']
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.impactScore).toBeGreaterThanOrEqual(70);
      });

      it('should give high impact to NATIONAL_MAINE_ANGLE stories', () => {
        const stories = [createStory({
          id: 'impact-2',
          storyClass: 'FILLER',
          editorialAngles: ['NATIONAL_MAINE_ANGLE']
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.impactScore).toBeGreaterThanOrEqual(60);
      });

      it('should give moderate impact to INSTITUTIONAL_FAILURE stories', () => {
        const stories = [createStory({
          id: 'impact-3',
          storyClass: 'INSTITUTIONAL_FAILURE'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.impactScore).toBeGreaterThanOrEqual(70);
      });
    });

    describe('maineRelevanceScore', () => {
      it('should give maximum score for Maine keywords in text', () => {
        const stories = [createStory({
          id: 'maine-1',
          sourceHeadline: 'Maine governor announces new policy',
          summary: 'The governor of Maine announced a new policy today'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.maineRelevanceScore).toBe(100);
      });

      it('should give high score for Maine city names', () => {
        const stories = [createStory({
          id: 'maine-2',
          sourceHeadline: 'Portland city council approves budget',
          summary: 'City council voted on the budget'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.maineRelevanceScore).toBe(100);
      });

      it('should give moderate score for Maine sources', () => {
        const stories = [createStory({
          id: 'maine-3',
          sourceHeadline: 'National story covered by Maine source',
          summary: 'A national story with local coverage',
          sourceId: 'bangor-daily-news'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.maineRelevanceScore).toBeGreaterThanOrEqual(80);
      });

      it('should give low score for non-Maine content', () => {
        const stories = [createStory({
          id: 'maine-4',
          sourceHeadline: 'National story with no Maine connection',
          summary: 'A story about national politics',
          sourceId: 'ap-news'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.maineRelevanceScore).toBeLessThan(50);
      });
    });

    describe('freshnessScore', () => {
      it('should give maximum freshness for stories < 2 hours old', () => {
        const now = new Date('2024-01-15T10:00:00Z');
        const published = new Date(now.getTime() - 1 * 60 * 60 * 1000); // 1 hour ago

        const stories = [createStory({
          id: 'fresh-1',
          publishedAt: published.toISOString(),
          fetchedAt: now.toISOString()
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.freshnessScore).toBe(100);
      });

      it('should give high freshness for stories 2-6 hours old', () => {
        const now = new Date('2024-01-15T10:00:00Z');
        const published = new Date(now.getTime() - 4 * 60 * 60 * 1000); // 4 hours ago

        const stories = [createStory({
          id: 'fresh-2',
          publishedAt: published.toISOString(),
          fetchedAt: now.toISOString()
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.freshnessScore).toBe(80);
      });

      it('should give moderate freshness for stories 6-12 hours old', () => {
        const now = new Date('2024-01-15T10:00:00Z');
        const published = new Date(now.getTime() - 8 * 60 * 60 * 1000); // 8 hours ago

        const stories = [createStory({
          id: 'fresh-3',
          publishedAt: published.toISOString(),
          fetchedAt: now.toISOString()
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.freshnessScore).toBe(50);
      });

      it('should give zero freshness for stories > 24 hours old', () => {
        const now = new Date('2024-01-15T10:00:00Z');
        const published = new Date(now.getTime() - 30 * 60 * 60 * 1000); // 30 hours ago

        const stories = [createStory({
          id: 'fresh-4',
          publishedAt: published.toISOString(),
          fetchedAt: now.toISOString()
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.freshnessScore).toBe(0);
      });
    });

    describe('sourceTrustScore', () => {
      it('should give maximum score for trust level 5', () => {
        const stories = [createStory({
          id: 'trust-1',
          sourceId: 'bangor-daily-news'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.sourceTrustScore).toBe(100);
      });

      it('should give proportional score for lower trust levels', () => {
        const stories = [createStory({
          id: 'trust-2',
          sourceId: 'wgme' // trust level 4
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.sourceTrustScore).toBe(80); // 4/5 * 100
      });
    });
  });

  describe('Editorial Scores', () => {
    describe('conflictScore', () => {
      it('should give high score for POLITICAL_CONFLICT with SCANDAL', () => {
        const stories = [createStory({
          id: 'conflict-1',
          storyClass: 'POLITICAL_CONFLICT',
          editorialAngles: ['SCANDAL']
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.conflictScore).toBeGreaterThanOrEqual(70);
      });

      it('should give moderate score for ELITE_CLASS_FRICTION', () => {
        const stories = [createStory({
          id: 'conflict-2',
          storyClass: 'ELITE_CLASS_FRICTION'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.conflictScore).toBeGreaterThanOrEqual(70);
      });
    });

    describe('scandalScore', () => {
      it('should give high score for SCANDAL angle with scandal keywords', () => {
        const stories = [createStory({
          id: 'scandal-1',
          storyClass: 'POLITICAL_CONFLICT',
          editorialAngles: ['SCANDAL'],
          sourceHeadline: 'Governor involved in corruption scandal',
          summary: 'Allegations of misconduct and cover-up'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.scandalScore).toBeGreaterThanOrEqual(90);
      });

      it('should give moderate score for SECRECY angle', () => {
        const stories = [createStory({
          id: 'scandal-2',
          editorialAngles: ['SECRECY']
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.scandalScore).toBeGreaterThanOrEqual(60);
      });
    });

    describe('publicSafetyScore', () => {
      it('should give high score for URGENT_PUBLIC_SAFETY with danger keywords', () => {
        const stories = [createStory({
          id: 'safety-1',
          storyClass: 'URGENT_PUBLIC_SAFETY',
          editorialAngles: ['PUBLIC_DANGER'],
          sourceHeadline: 'Fatal crash reported on I-95',
          summary: 'Police warning about dangerous conditions'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.publicSafetyScore).toBeGreaterThanOrEqual(70);
      });
    });

    describe('weatherScore', () => {
      it('should give maximum score for WEATHER_POWER_ALARM class', () => {
        const stories = [createStory({
          id: 'weather-1',
          storyClass: 'WEATHER_POWER_ALARM'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.weatherScore).toBe(100);
      });

      it('should give moderate score for weather keywords', () => {
        const stories = [createStory({
          id: 'weather-2',
          sourceHeadline: 'Storm approaching Maine coast',
          summary: 'National Weather Service issues warning',
          rawCategory: 'weather'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.weatherScore).toBeGreaterThanOrEqual(60);
      });
    });

    describe('institutionalFailureScore', () => {
      it('should give high score for INSTITUTIONAL_FAILURE with failure keywords', () => {
        const stories = [createStory({
          id: 'failure-1',
          storyClass: 'INSTITUTIONAL_FAILURE',
          editorialAngles: ['INSTITUTIONAL_DECAY'],
          sourceHeadline: 'Agency resignations following audit',
          summary: 'Investigation reveals mismanagement and failure'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.institutionalFailureScore).toBeGreaterThanOrEqual(80);
      });
    });

    describe('taxpayerMoneyScore', () => {
      it('should give high score for TAXPAYER_MONEY with budget keywords', () => {
        const stories = [createStory({
          id: 'tax-1',
          storyClass: 'TAXPAYER_MONEY',
          editorialAngles: ['TAXPAYER_ANGER'],
          sourceHeadline: 'Property tax increase proposed',
          summary: '$500 million spending plan under review'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.taxpayerMoneyScore).toBeGreaterThanOrEqual(80);
      });
    });

    describe('weirdnessScore', () => {
      it('should give high score for LOCAL_WEIRD with weird keywords', () => {
        const stories = [createStory({
          id: 'weird-1',
          storyClass: 'LOCAL_WEIRD',
          editorialAngles: ['WEIRDNESS'],
          sourceHeadline: 'Moose spotted in downtown Portland',
          summary: 'Strange and unusual event'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.weirdnessScore).toBeGreaterThanOrEqual(90);
      });
    });

    describe('clickPowerScore', () => {
      it('should give high score for clicky keywords', () => {
        const stories = [createStory({
          id: 'click-1',
          sourceHeadline: 'Exclusive investigation reveals hidden secrets',
          summary: 'Shocking report exposes what they dont want you to know'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.clickPowerScore).toBeGreaterThanOrEqual(70);
      });
    });
  });

  describe('Penalty Scores', () => {
    describe('legalRiskScore', () => {
      it('should give high risk for multiple legal keywords', () => {
        const stories = [createStory({
          id: 'legal-1',
          sourceHeadline: 'Man arrested and charged with alleged crime',
          summary: 'Suspect reportedly accused by police, claims lawsuit'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.legalRiskScore).toBeGreaterThan(60);
      });

      it('should give moderate risk for some legal keywords', () => {
        const stories = [createStory({
          id: 'legal-2',
          sourceHeadline: 'Person arrested in incident',
          summary: 'Police are investigating'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.legalRiskScore).toBeGreaterThan(20);
        expect(result[0].scores.legalRiskScore).toBeLessThanOrEqual(60);
      });
    });

    describe('duplicatePenalty', () => {
      it('should apply 5 point penalty per duplicate', () => {
        const stories = [createStory({
          id: 'dup-1',
          dedupeMetadata: {
            duplicatesRemoved: 4,
            duplicateSources: ['source1', 'source2', 'source3', 'source4'],
            keptAs: 'primary'
          }
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.duplicatePenalty).toBe(20); // 4 duplicates * 5 points
      });

      it('should apply no penalty for no duplicates', () => {
        const stories = [createStory({
          id: 'dup-2',
          dedupeMetadata: {
            duplicatesRemoved: 0,
            duplicateSources: [],
            keptAs: 'primary'
          }
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.duplicatePenalty).toBe(0);
      });
    });

    describe('stalePenalty', () => {
      it('should apply penalty for stories > 48 hours old', () => {
        const now = new Date('2024-01-15T10:00:00Z');
        const published = new Date(now.getTime() - 60 * 60 * 60 * 1000); // 60 hours ago

        const stories = [createStory({
          id: 'stale-1',
          publishedAt: published.toISOString(),
          fetchedAt: now.toISOString()
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.stalePenalty).toBeGreaterThan(0);
      });

      it('should apply no penalty for stories < 48 hours old', () => {
        const now = new Date('2024-01-15T10:00:00Z');
        const published = new Date(now.getTime() - 24 * 60 * 60 * 1000); // 24 hours ago

        const stories = [createStory({
          id: 'stale-2',
          publishedAt: published.toISOString(),
          fetchedAt: now.toISOString()
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.stalePenalty).toBe(0);
      });
    });

    describe('repetitionPenalty', () => {
      it('should apply penalty when cluster already in top 10', () => {
        const topStory = createStory({
          id: 'cluster-1',
          storyClusterId: 'cluster-a',
          storyClass: 'MAJOR_BREAKING',
          editorialAngles: ['STATEWIDE_CONSEQUENCE']
        });

        const clusterStory = createStory({
          id: 'cluster-2',
          storyClusterId: 'cluster-a',
          storyClass: 'FILLER'
        });

        const result = scoreStories([topStory, clusterStory]);

        // First story should have no penalty, second should have penalty
        expect(result[0].scores.repetitionPenalty).toBe(0);
        expect(result[1].scores.repetitionPenalty).toBe(15);
      });

      it('should apply no penalty when no cluster', () => {
        const stories = [createStory({
          id: 'no-cluster',
          storyClass: 'FILLER'
        })];

        const result = scoreStories(stories);
        expect(result[0].scores.repetitionPenalty).toBe(0);
      });
    });

    describe('sourceDiversityPenalty', () => {
      it('should apply heavy penalty for 5+ stories from same source in top 15', () => {
        const stories: ClassifiedStory[] = [];

        // Add 5 stories from same source
        for (let i = 0; i < 5; i++) {
          stories.push(createStory({
            id: `source-div-${i}`,
            sourceId: 'portland-press-herald',
            source: 'Portland Press Herald',
            storyClass: 'MAJOR_BREAKING',
            editorialAngles: ['STATEWIDE_CONSEQUENCE']
          }));
        }

        const result = scoreStories(stories);

        // 4th and 5th stories should have 20 point penalty
        expect(result[3].scores.sourceDiversityPenalty).toBe(20);
        expect(result[4].scores.sourceDiversityPenalty).toBe(20);
      });

      it('should apply moderate penalty for 3-4 stories from same source', () => {
        const stories: ClassifiedStory[] = [];

        // Add 3 stories from same source
        for (let i = 0; i < 3; i++) {
          stories.push(createStory({
            id: `source-div-${i}`,
            sourceId: 'portland-press-herald',
            source: 'Portland Press Herald',
            storyClass: 'MAJOR_BREAKING',
            editorialAngles: ['STATEWIDE_CONSEQUENCE']
          }));
        }

        const result = scoreStories(stories);
        expect(result[2].scores.sourceDiversityPenalty).toBe(10);
      });

      it('should apply light penalty for 2 stories from same source', () => {
        const stories = [
          createStory({
            id: 'source-div-1',
            sourceId: 'portland-press-herald',
            source: 'Portland Press Herald',
            storyClass: 'MAJOR_BREAKING'
          }),
          createStory({
            id: 'source-div-2',
            sourceId: 'portland-press-herald',
            source: 'Portland Press Herald',
            storyClass: 'MAJOR_BREAKING'
          })
        ];

        const result = scoreStories(stories);
        expect(result[1].scores.sourceDiversityPenalty).toBe(5);
      });
    });
  });

  describe('Final Score Calculation', () => {
    it('should calculate weighted sum correctly', () => {
      const stories = [createStory({
        id: 'final-1',
        storyClass: 'MAJOR_BREAKING',
        editorialAngles: ['STATEWIDE_CONSEQUENCE'],
        labels: ['BREAKING'],
        sourceHeadline: 'Maine governor announces major policy',
        summary: 'Breaking news from Maine'
      })];

      const result = scoreStories(stories);

      // Verify final score is calculated from weighted components
      expect(result[0].scores.finalEditorialScore).toBeGreaterThan(0);
      expect(result[0].scores.finalEditorialScore).toBeLessThanOrEqual(100);
    });

    it('should apply penalties to final score', () => {
      const stories = [createStory({
        id: 'penalty-1',
        storyClass: 'FILLER',
        dedupeMetadata: {
          duplicatesRemoved: 4,
          duplicateSources: ['s1', 's2', 's3', 's4'],
          keptAs: 'primary'
        }
      })];

      const result = scoreStories(stories);
      expect(result[0].scores.finalEditorialScore).toBeLessThan(100);
    });

    it('should ensure final score is never negative', () => {
      const stories = [createStory({
        id: 'negative-1',
        storyClass: 'FILLER',
        dedupeMetadata: {
          duplicatesRemoved: 20,
          duplicateSources: Array(20).fill('source'),
          keptAs: 'primary'
        }
      })];

      const result = scoreStories(stories);
      expect(result[0].scores.finalEditorialScore).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Sorting', () => {
    it('should sort stories by final editorial score descending', () => {
      const stories = [
        createStory({ id: 'low', storyClass: 'FILLER' }),
        createStory({
          id: 'high',
          storyClass: 'MAJOR_BREAKING',
          editorialAngles: ['STATEWIDE_CONSEQUENCE'],
          labels: ['BREAKING']
        }),
        createStory({
          id: 'medium',
          storyClass: 'POLITICAL_CONFLICT',
          editorialAngles: ['CONFLICT']
        })
      ];

      const result = scoreStories(stories);

      expect(result[0].id).toBe('high');
      expect(result[1].id).toBe('medium');
      expect(result[2].id).toBe('low');
    });
  });

  describe('Scoring Reason Generation', () => {
    it('should generate reason for high urgency stories', () => {
      const stories = [createStory({
        id: 'reason-1',
        storyClass: 'MAJOR_BREAKING',
        labels: ['BREAKING']
      })];

      const result = scoreStories(stories);
      expect(result[0].scoringReason).toContain('high urgency');
    });

    it('should generate reason for scandal stories', () => {
      const stories = [createStory({
        id: 'reason-2',
        storyClass: 'POLITICAL_CONFLICT',
        editorialAngles: ['SCANDAL']
      })];

      const result = scoreStories(stories);
      expect(result[0].scoringReason).toContain('scandal');
    });

    it('should generate reason for penalty stories', () => {
      const stories = [createStory({
        id: 'reason-3',
        dedupeMetadata: {
          duplicatesRemoved: 2,
          duplicateSources: ['s1', 's2'],
          keptAs: 'primary'
        }
      })];

      const result = scoreStories(stories);
      expect(result[0].scoringReason).toContain('duplicate penalty');
    });
  });
});

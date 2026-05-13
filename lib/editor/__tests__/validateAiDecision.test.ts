/**
 * validateAiDecision.test.ts - Unit tests for AI decision validation
 *
 * Tests validation rules and repair strategies:
 * - Above-logo absolute gate enforcement
 * - Splash validation
 * - Blocked URL and source enforcement
 * - Duplicate detection
 * - Legal risk intensity ceilings
 * - Headline mode compatibility
 * - Source diversity checks
 */

import { validateAiDecision, generateValidationReport } from '../../validateAiDecision';
import type { AiDecisionInput } from '../../validateAiDecision';

// Mock fs.readFileSync
jest.mock('fs', () => ({
  readFileSync: jest.fn((path: string) => {
    if (path.includes('placementRules.json')) {
      return JSON.stringify({
        displacementThresholds: {
          ZONE_SPLASH: 15,
          ZONE_ABOVE_LOGO: 20,
          ZONE_SECONDARY_SPLASH: 10,
          ZONE_LEFT_COLUMN_LEAD: 8,
          ZONE_CENTER_COLUMN_LEAD: 8,
          ZONE_RIGHT_COLUMN_LEAD: 8,
        },
        aboveLogoAbsoluteGate: {
          finalEditorialScore: 90,
          urgencyScore: 85,
          statewideImpactScore: 80,
          confidenceScore: 0.90,
          legalRiskScore: 40,
        },
        aboveLogoAllowedClasses: [
          'MAJOR_BREAKING',
          'URGENT_PUBLIC_SAFETY',
          'WEATHER_POWER_ALARM'
        ],
        slotHalfLifeHours: {
          ZONE_SPLASH: '2-6',
          ZONE_ABOVE_LOGO: '1',
          ZONE_SECONDARY_SPLASH: '3-8',
        }
      });
    }
    if (path.includes('HH-scored.json')) {
      return JSON.stringify([
        {
          id: 'story-1',
          sourceUrl: 'https://example.com/story-1',
          source: 'Bangor Daily News',
          storyClass: 'MAJOR_BREAKING',
          scores: {
            finalEditorialScore: 92,
            urgencyScore: 90,
            impactScore: 85,
            legalRiskScore: 20
          },
          confidence: 0.95,
          editorialAngles: ['STATEWIDE_CONSEQUENCE'],
          labels: ['BREAKING']
        },
        {
          id: 'story-2',
          sourceUrl: 'https://blocked.com/blocked',
          source: 'Blocked Source',
          storyClass: 'MAJOR_BREAKING',
          scores: {
            finalEditorialScore: 95,
            urgencyScore: 95,
            impactScore: 90,
            legalRiskScore: 30
          },
          confidence: 0.90,
          editorialAngles: [],
          labels: []
        },
        {
          id: 'courts-1',
          sourceUrl: 'https://example.com/courts-1',
          source: 'Portland Press Herald',
          storyClass: 'COURTS_COPS',
          scores: {
            finalEditorialScore: 75,
            urgencyScore: 60,
            impactScore: 70,
            legalRiskScore: 85
          },
          confidence: 0.80,
          editorialAngles: [],
          labels: []
        }
      ]);
    }
    if (path.includes('current.json')) {
      return JSON.stringify({
        editionTime: '2024-01-15T10:00:00Z',
        aboveLogo: null,
        topStrip: null,
        splash: null,
        secondarySplash: [],
        columns: {
          left: [],
          center: [],
          right: []
        }
      });
    }
    return '{}';
  })
}));

// Mock editorial memory
jest.mock('../editorialMemory', () => ({
  getEditorialMemory: jest.fn(() => ({
    splashedStories: [],
    aboveLogoStories: [],
    rejectedStories: [],
    placementHistory: []
  }))
}));

// Mock manual overrides
jest.mock('../manualOverrides', () => ({
  checkBlockedUrl: jest.fn((url: string) => {
    return url.includes('blocked');
  }),
  checkBlockedSource: jest.fn((source: string) => {
    return source.includes('Blocked');
  })
}));

describe('validateAiDecision', () => {
  const createPlacedStory = (id: string, overrides: any = {}) => ({
    storyId: id,
    sourceHeadline: 'Test headline',
    displayHeadline: 'Test headline',
    url: `https://example.com/${id}`,
    source: 'Bangor Daily News',
    publishedAt: '2024-01-15T09:00:00Z',
    fetchedAt: '2024-01-15T10:00:00Z',
    section: 'Top Stories',
    labels: [],
    headlineMode: 'COMPRESSED',
    headlineIntensity: 2,
    publicNote: null,
    imageUrl: null,
    score: 85,
    storyClass: 'MAJOR_BREAKING',
    ...overrides
  });

  describe('Splash Validation', () => {
    it('should pass validation for valid splash story', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(true);
      expect(result.issues.filter(i => i.severity === 'error')).toHaveLength(0);
    });

    it('should fail validation for missing splash', () => {
      const decision: AiDecisionInput = {
        splash: null,
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(false);
      expect(result.issues.some(i => i.code === 'SPLASH_MISSING')).toBe(true);
    });

    it('should fail validation for invalid splash story ID', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('invalid-story-id'),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(false);
      expect(result.issues.some(i => i.code === 'SPLASH_INVALID_STORY_ID')).toBe(true);
    });
  });

  describe('Above-Logo Validation', () => {
    it('should pass validation for null above-logo', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(true);
    });

    it('should pass validation for above-logo that clears gate', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: createPlacedStory('story-1'),
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(true);
    });

    it('should fail validation for above-logo that does not clear gate', () => {
      const lowScoreStory = createPlacedStory('courts-1', {
        score: 75,
        storyClass: 'COURTS_COPS'
      });

      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: lowScoreStory,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(false);
      expect(result.issues.some(i => i.code === 'ABOVE_LOGO_GATE_NOT_CLEARED')).toBe(true);
      expect(result.repairs.some(r => r.action === 'remove')).toBe(true);
    });

    it('should fail validation for disallowed class in above-logo', () => {
      const fillerStory = createPlacedStory('story-1', {
        score: 95,
        storyClass: 'FILLER'
      });

      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: fillerStory,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(false);
      expect(result.issues.some(i => i.code === 'ABOVE_LOGO_GATE_NOT_CLEARED')).toBe(true);
    });
  });

  describe('Blocked Content Validation', () => {
    it('should remove blocked URL stories', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: {
          left: [{ title: 'Test', stories: [createPlacedStory('story-2', {
            url: 'https://blocked.com/blocked'
          })] }],
          center: [],
          right: []
        }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(false);
      expect(result.issues.some(i => i.code === 'BLOCKED_URL')).toBe(true);
      expect(result.repairs.some(r => r.action === 'remove')).toBe(true);
    });

    it('should remove blocked source stories', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: {
          left: [{ title: 'Test', stories: [createPlacedStory('story-2', {
            source: 'Blocked Source'
          })] }],
          center: [],
          right: []
        }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(false);
      expect(result.issues.some(i => i.code === 'BLOCKED_SOURCE')).toBe(true);
      expect(result.repairs.some(r => r.action === 'remove')).toBe(true);
    });
  });

  describe('Duplicate Detection', () => {
    it('should detect and remove duplicate URLs', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: {
          left: [{ title: 'Test', stories: [
            createPlacedStory('story-1', { url: 'https://example.com/same' }),
            createPlacedStory('story-2', { url: 'https://example.com/same' })
          ] }],
          center: [],
          right: []
        }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(false);
      expect(result.issues.some(i => i.code === 'DUPLICATE_URL')).toBe(true);
      expect(result.repairs.some(r => r.action === 'remove')).toBe(true);
    });
  });

  describe('Legal Risk Intensity Ceiling', () => {
    it('should enforce SOURCE_HEADLINE for high legal risk', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('courts-1', {
          headlineMode: 'SPLASH_DRAMA',
          headlineIntensity: 3,
          storyClass: 'COURTS_COPS'
        }),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(false);
      expect(result.issues.some(i => i.code === 'LEGAL_RISK_INTENSITY_EXCEEDED')).toBe(true);
      expect(result.repairs.some(r => r.action === 'lower_intensity')).toBe(true);
    });

    it('should warn for medium legal risk with high intensity', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1', {
          headlineIntensity: 3,
          scores: { legalRiskScore: 65 }
        } as any),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.issues.some(i => i.code === 'LEGAL_RISK_INTENSITY_HIGH')).toBe(true);
    });
  });

  describe('Headline Mode Compatibility', () => {
    it('should enforce SOURCE_HEADLINE for COURTS_COPS', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('courts-1', {
          headlineMode: 'POWER_CONFLICT',
          storyClass: 'COURTS_COPS'
        }),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.passed).toBe(false);
      expect(result.issues.some(i => i.code === 'HEADLINE_MODE_INCOMPATIBLE')).toBe(true);
      expect(result.repairs.some(r => r.action === 'change_mode')).toBe(true);
    });
  });

  describe('Source Diversity', () => {
    it('should warn when source represents >50% of stories', () => {
      const stories = Array(10).fill(null).map((_, i) =>
        createPlacedStory(`story-${i}`, {
          source: 'Bangor Daily News'
        })
      );

      const decision: AiDecisionInput = {
        splash: stories[0],
        aboveLogo: null,
        topStrip: null,
        secondarySplash: stories.slice(1, 3),
        columns: {
          left: [{ title: 'Test', stories: stories.slice(3) }],
          center: [],
          right: []
        }
      };

      const result = validateAiDecision(decision);

      expect(result.issues.some(i => i.code === 'SOURCE_OVERREPRESENTATION')).toBe(true);
      const overrepIssue = result.issues.find(i => i.code === 'SOURCE_OVERREPRESENTATION');
      expect(overrepIssue?.context?.percentage).toBeGreaterThan(50);
    });
  });

  describe('Validation Report Generation', () => {
    it('should generate comprehensive validation report', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const validationResult = validateAiDecision(decision);
      const report = generateValidationReport(decision, validationResult);

      expect(report).toHaveProperty('editionId');
      expect(report).toHaveProperty('passed');
      expect(report).toHaveProperty('issues');
      expect(report).toHaveProperty('repairs');
      expect(report).toHaveProperty('score');
      expect(report).toHaveProperty('validatedAt');
      expect(report).toHaveProperty('summary');
    });

    it('should calculate validation score correctly', () => {
      const decision: AiDecisionInput = {
        splash: null,
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const validationResult = validateAiDecision(decision);
      const report = generateValidationReport(decision, validationResult);

      // 1 error = 100 - 20 = 80
      expect(report.score).toBeLessThanOrEqual(80);
      expect(report.score).toBeGreaterThanOrEqual(0);
    });

    it('should generate summary with all relevant information', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const validationResult = validateAiDecision(decision);
      const report = generateValidationReport(decision, validationResult);

      expect(report.summary).toContain('Validation');
      expect(report.summary).toContain('errors');
      expect(report.summary).toContain('warnings');
    });
  });

  describe('Fallback Behavior', () => {
    it('should set fallback flag when validation fails with no repairs', () => {
      const decision: AiDecisionInput = {
        splash: null, // This will cause an error with no repair
        aboveLogo: null,
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      // Missing splash has no automatic repair
      expect(result.fallbackToDeterministic).toBe(true);
    });

    it('should not set fallback flag when repairs are available', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: createPlacedStory('courts-1', { score: 50 }), // Will trigger repair
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.fallbackToDeterministic).toBe(false);
    });
  });

  describe('Repaired Decision', () => {
    it('should include repaired decision when repairs applied', () => {
      const decision: AiDecisionInput = {
        splash: createPlacedStory('story-1'),
        aboveLogo: createPlacedStory('courts-1', { score: 50 }),
        topStrip: null,
        secondarySplash: [],
        columns: { left: [], center: [], right: [] }
      };

      const result = validateAiDecision(decision);

      expect(result.repairs.length).toBeGreaterThan(0);
      expect(result.repairedDecision).not.toBeNull();
      expect(result.repairedDecision?.aboveLogo).toBeNull(); // Should be removed
    });
  });
});

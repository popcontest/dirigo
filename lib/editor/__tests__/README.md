# Dirigo Report Test Suite

Comprehensive test suite for the Dirigo Report editorial engine, covering scoring, classification, placement, and validation systems.

## Test Structure

```
lib/editor/__tests__/
├── testScenarios/              # 15 comprehensive scenario fixtures
│   ├── 01-boring-news-day.fixture.json
│   ├── 02-major-storm-day.fixture.json
│   └── ...
├── integration/                # End-to-end pipeline tests
│   └── fullPipeline.test.ts
├── scoreStories.test.ts       # Unit tests for scoring system
├── validateAiDecision.test.ts # Unit tests for validation system
└── README.md                   # This file
```

## Running Tests

### Run All Tests
```bash
npm test
```

### Run Specific Test Suites
```bash
# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# Test scenarios only
npm run test:scenarios
```

### Coverage Report
```bash
npm run test:coverage
```

### Watch Mode (Development)
```bash
npm run test:watch
```

## Test Scenarios

The suite includes 15 comprehensive test scenarios from the original design specification:

1. **Boring News Day** - Low-scoring stories with no clear splash
2. **Major Storm Day** - WEATHER_POWER_ALARM stories dominate
3. **Governor Scandal Day** - POLITICAL_CONFLICT + SCANDAL stories
4. **School Budget Fight Day** - SCHOOLS_TOWN_HALLS + TAXPAYER_ANGER
5. **Weird Maine Story Day** - LOCAL_WEIRD + WEIRDNESS scores high
6. **Mass Public Safety Alert** - URGENT_PUBLIC_SAFETY triggers above-logo
7. **Multiple Duplicate Stories** - Test deduplication and clustering
8. **Old Story Trying to Remain Splash** - Test slot half-life logic
9. **Legally Sensitive Crime Story** - Test legal risk intensity ceiling
10. **Major National Story with Maine Angle** - NATIONAL_MAINE_ANGLE
11. **Emergency Overnight Update** - Test emergency checker
12. **Excessive Above-Logo Use** - Test maxAboveLogoPerDay gate
13. **Overrepresentation from One Source** - Test source diversity penalty
14. **Manual Pinned Splash** - Test manual override priority
15. **Blocked URL Trying to Appear** - Test blocked URL enforcement

Each scenario includes:
- Input fixture (raw stories)
- Expected output (placement, headlines, scores)
- Test assertions

## Unit Tests

### Scoring System (`scoreStories.test.ts`)

Tests all 19 scoring dimensions:

**Core Scores:**
- `urgencyScore` - Breaking news urgency
- `impactScore` - Story impact and consequence
- `maineRelevanceScore` - Maine connection strength
- `freshnessScore` - Story age-based freshness
- `sourceTrustScore` - Source credibility

**Editorial Scores:**
- `conflictScore` - Political and social conflict
- `scandalScore` - Scandal and misconduct
- `publicSafetyScore` - Public safety impact
- `weatherScore` - Weather urgency
- `institutionalFailureScore` - Institutional breakdown
- `taxpayerMoneyScore` - Public finance impact
- `weirdnessScore` - Weird Maine factor
- `clickPowerScore` - Audience engagement

**Penalty Scores:**
- `legalRiskScore` - Legal liability risk
- `duplicatePenalty` - Duplicate content penalty
- `stalePenalty` - Aging story penalty
- `repetitionPenalty` - Cluster repetition penalty
- `sourceDiversityPenalty` - Source dominance penalty

**Final Score:**
- Weighted combination of all scores
- Penalty application
- Sorting and ranking

### Validation System (`validateAiDecision.test.ts`)

Tests AI decision validation:

- Splash validation
- Above-logo absolute gate enforcement
- Blocked URL and source enforcement
- Duplicate detection
- Legal risk intensity ceilings
- Headline mode compatibility
- Source diversity checks
- Validation report generation
- Repair strategies
- Fallback behavior

## Coverage Goals

Minimum coverage thresholds (enforced):

- **Branches:** 70%
- **Functions:** 70%
- **Lines:** 70%
- **Statements:** 70%

Target coverage (ideal):

- **Branches:** 80%+
- **Functions:** 80%+
- **Lines:** 80%+
- **Statements:** 80%+

## Adding New Tests

### Add a New Unit Test

1. Create test file in `lib/editor/__tests__/`
2. Import the function to test
3. Mock dependencies (fs, external APIs)
4. Write test cases using `describe()` and `it()`
5. Run tests to verify

Example:
```typescript
import { myFunction } from '../../lib/editor/myModule';

describe('myFunction', () => {
  it('should do something', () => {
    const result = myFunction(input);
    expect(result).toBe(expected);
  });
});
```

### Add a New Test Scenario

1. Create fixture file in `lib/editor/__tests__/testScenarios/`
2. Define input stories with all required fields
3. Define expected output with placement and scores
4. Add scenario number and description
5. Run scenario tests to verify

Example:
```json
{
  "scenario": "My Scenario",
  "description": "What this scenario tests",
  "input": {
    "stories": [...]
  },
  "expected": {
    "splash": {...},
    "aboveLogo": null
  }
}
```

## Scoring Tuning

Scoring weights and thresholds are configured in:

**`content/config/scoringTuning.json`**

Key tuning parameters:

- **Score weights** - Relative importance of each score dimension
- **Penalty weights** - Severity of penalties
- **Thresholds** - Baseline scores for placement consideration
- **Scoring curves** - Non-linear scoring functions
- **Editorial angle scores** - Points for specific angles
- **Keyword boosts** - Additional points for keywords

### Tuning Process

1. Run scenarios and observe results
2. Identify scoring issues (e.g., splash not right)
3. Adjust relevant weights in `scoringTuning.json`
4. Re-run scenarios to verify
5. Document tuning rationale in comments

## Debugging Test Failures

### Enable Verbose Output
```bash
npm test -- --verbose
```

### Run Specific Test
```bash
npm test -- --testNamePattern="should calculate urgency score"
```

### Debug with Console Logs
```typescript
it('should do something', () => {
  console.log('Debug info:', myVariable);
  expect(result).toBe(expected);
});
```

### Check Mocked Dependencies
Ensure `fs.readFileSync` and other mocks are returning expected data.

## CI/CD Integration

Tests should run automatically in CI/CD pipeline:

```yaml
- name: Run tests
  run: npm test

- name: Check coverage
  run: npm run test:coverage
```

## Test Maintenance

### Regular Tasks

- **Monthly:** Review and update test scenarios
- **Quarterly:** Audit coverage and add tests for gaps
- **As needed:** Update tests when scoring logic changes

### Test Debt

Track areas needing better tests:

- [ ] Classification system unit tests
- [ ] Headline generation enhanced tests
- [ ] Replace stories unit tests
- [ ] More integration tests
- [ ] Property-based testing for scoring

## Known Issues

1. **Classification Tests Not Yet Implemented**
   - Need to mock OpenAI API for classification
   - Consider using stubbed responses

2. **Headline Tests Need Enhancement**
   - Basic tests exist but need more edge cases
   - Need tests for legal risk ceilings

3. **Integration Tests Mock Heavy**
   - Full pipeline tests mock most dependencies
   - Consider using test fixtures for realistic testing

## Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Testing best practices](https://github.com/goldbergyoni/javascript-testing-best-practices)
- [Dirigo Report Design Document](../../../DESIGN.md)
- [Scoring Tuning Guide](../../../content/config/scoringTuning.json)

## Questions or Issues?

Contact the development team or open an issue in the repository.

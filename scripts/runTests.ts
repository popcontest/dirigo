#!/usr/bin/env tsx
/**
 * runTests.ts - Run all tests with detailed reporting
 *
 * Executes all test suites in order:
 * 1. Unit tests
 * 2. Integration tests
 * 3. Test scenarios
 *
 * Provides detailed feedback and coverage reporting.
 */

import { execSync } from 'child_process';
import * as path from 'path';

interface TestResult {
  suite: string;
  passed: boolean;
  duration: number;
  output: string;
}

function runTestSuite(name: string, command: string): TestResult {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Running: ${name}`);
  console.log(`${'='.repeat(60)}\n`);

  const startTime = Date.now();

  try {
    const output = execSync(command, {
      stdio: 'inherit',
      encoding: 'utf-8'
    });

    const duration = Date.now() - startTime;

    return {
      suite: name,
      passed: true,
      duration,
      output: output || ''
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;

    return {
      suite: name,
      passed: false,
      duration,
      output: error.stdout || error.stderr || ''
    };
  }
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function printSummary(results: TestResult[]): void {
  console.log(`\n${'='.repeat(60)}`);
  console.log('TEST SUMMARY');
  console.log(`${'='.repeat(60)}\n`);

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);

  results.forEach(result => {
    const status = result.passed ? '✓ PASSED' : '✗ FAILED';
    const duration = formatDuration(result.duration);
    console.log(`${status}: ${result.suite} (${duration})`);
  });

  console.log(`\nTotal: ${results.length} test suites`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total Duration: ${formatDuration(totalDuration)}`);

  if (failed > 0) {
    console.log(`\n❌ ${failed} test suite(s) failed`);
    process.exit(1);
  } else {
    console.log(`\n✅ All tests passed!`);
  }
}

function main() {
  console.log('Dirigo Report Test Suite');
  console.log('========================\n');

  const results: TestResult[] = [];

  // Run unit tests
  results.push(runTestSuite(
    'Unit Tests',
    'npm run test:unit'
  ));

  // Run integration tests
  results.push(runTestSuite(
    'Integration Tests',
    'npm run test:integration'
  ));

  // Run test scenarios
  results.push(runTestSuite(
    'Test Scenarios',
    'npm run test:scenarios'
  ));

  // Print summary
  printSummary(results);
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error('Error running tests:', error);
    process.exit(1);
  }
}

export { runTestSuite, printSummary };

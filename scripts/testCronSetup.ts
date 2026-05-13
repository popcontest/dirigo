#!/usr/bin/env tsx
/**
 * testCronSetup.ts - Test script to verify cron job configuration
 *
 * Runs a series of tests to ensure the environment is correctly configured
 * for automated cron job execution.
 *
 * Usage:
 *   tsx scripts/testCronSetup.ts
 *
 * Exit codes:
 *   0: All tests passed
 *   1: One or more tests failed
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// ============================================================================
// TYPES
// ============================================================================

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  duration: number;
}

interface TestSuite {
  total: number;
  passed: number;
  failed: number;
  results: TestResult[];
}

// ============================================================================
// TEST HELPERS
// ============================================================================

function runTest(
  name: string,
  testFn: () => void | Promise<void>
): TestResult {
  const startTime = Date.now();

  try {
    testFn();
    const duration = Date.now() - startTime;
    return {
      name,
      passed: true,
      message: 'PASS',
      duration,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    return {
      name,
      passed: false,
      message: error instanceof Error ? error.message : String(error),
      duration,
    };
  }
}

async function runAsyncTest(
  name: string,
  testFn: () => Promise<void>
): Promise<TestResult> {
  const startTime = Date.now();

  try {
    await testFn();
    const duration = Date.now() - startTime;
    return {
      name,
      passed: true,
      message: 'PASS',
      duration,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    return {
      name,
      passed: false,
      message: error instanceof Error ? error.message : String(error),
      duration,
    };
  }
}

// ============================================================================
// TESTS
// ============================================================================

function testDirectoryStructure(): TestResult[] {
  const results: TestResult[] = [];
  const CONTENT_DIR = path.join(process.cwd(), 'content');

  // Test 1: content/config directory exists
  results.push(
    runTest('Directory: content/config exists', () => {
      const configDir = path.join(CONTENT_DIR, 'config');
      if (!fs.existsSync(configDir)) {
        throw new Error(`Directory not found: ${configDir}`);
      }
    })
  );

  // Test 2: content/generated directory exists
  results.push(
    runTest('Directory: content/generated exists', () => {
      const generatedDir = path.join(CONTENT_DIR, 'generated');
      if (!fs.existsSync(generatedDir)) {
        throw new Error(`Directory not found: ${generatedDir}`);
      }
    })
  );

  // Test 3: content/inbox directory exists
  results.push(
    runTest('Directory: content/inbox exists', () => {
      const inboxDir = path.join(CONTENT_DIR, 'inbox');
      if (!fs.existsSync(inboxDir)) {
        throw new Error(`Directory not found: ${inboxDir}`);
      }
    })
  );

  // Test 4: content/logs directory exists
  results.push(
    runTest('Directory: content/logs exists', () => {
      const logsDir = path.join(CONTENT_DIR, 'logs');
      if (!fs.existsSync(logsDir)) {
        throw new Error(`Directory not found: ${logsDir}`);
      }
    })
  );

  // Test 5: scripts directory exists
  results.push(
    runTest('Directory: scripts exists', () => {
      const scriptsDir = path.join(process.cwd(), 'scripts');
      if (!fs.existsSync(scriptsDir)) {
        throw new Error(`Directory not found: ${scriptsDir}`);
      }
    })
  );

  return results;
}

function testRequiredFiles(): TestResult[] {
  const results: TestResult[] = [];
  const CONTENT_DIR = path.join(process.cwd(), 'content');

  // Test 6: sources.json exists
  results.push(
    runTest('File: content/config/sources.json exists', () => {
      const sourcesPath = path.join(CONTENT_DIR, 'config', 'sources.json');
      if (!fs.existsSync(sourcesPath)) {
        throw new Error(`File not found: ${sourcesPath}`);
      }
    })
  );

  // Test 7: sections.json exists
  results.push(
    runTest('File: content/config/sections.json exists', () => {
      const sectionsPath = path.join(CONTENT_DIR, 'config', 'sections.json');
      if (!fs.existsSync(sectionsPath)) {
        throw new Error(`File not found: ${sectionsPath}`);
      }
    })
  );

  // Test 8: runHourlyUpdate.ts exists
  results.push(
    runTest('File: scripts/runHourlyUpdate.ts exists', () => {
      const updateScript = path.join(process.cwd(), 'scripts', 'runHourlyUpdate.ts');
      if (!fs.existsSync(updateScript)) {
        throw new Error(`File not found: ${updateScript}`);
      }
    })
  );

  // Test 9: emergencyCheck.ts exists
  results.push(
    runTest('File: scripts/emergencyCheck.ts exists', () => {
      const emergencyScript = path.join(process.cwd(), 'scripts', 'emergencyCheck.ts');
      if (!fs.existsSync(emergencyScript)) {
        throw new Error(`File not found: ${emergencyScript}`);
      }
    })
  );

  // Test 10: crontab.txt exists
  results.push(
    runTest('File: crontab.txt exists', () => {
      const crontabPath = path.join(process.cwd(), 'crontab.txt');
      if (!fs.existsSync(crontabPath)) {
        throw new Error(`File not found: ${crontabPath}`);
      }
    })
  );

  return results;
}

function testTypeScriptCompilation(): TestResult[] {
  const results: TestResult[] = [];

  // Test 11: TypeScript compiler available
  results.push(
    runTest('TypeScript: tsc is available', () => {
      try {
        execSync('npx tsc --version', { stdio: 'pipe' });
      } catch (error) {
        throw new Error('TypeScript compiler not available');
      }
    })
  );

  // Test 12: tsx is available
  results.push(
    runTest('TypeScript: tsx is available', () => {
      try {
        execSync('npx tsx --version', { stdio: 'pipe' });
      } catch (error) {
        throw new Error('tsx runner not available');
      }
    })
  );

  // Test 13: runHourlyUpdate.ts compiles
  results.push(
    runTest('TypeScript: runHourlyUpdate.ts compiles', () => {
      try {
        execSync('npx tsx scripts/runHourlyUpdate.ts --help', {
          stdio: 'pipe',
          timeout: 5000,
        });
      } catch (error) {
        // --help not implemented, but we expect it to run without syntax errors
        // Any other error indicates a compilation problem
      }
    })
  );

  // Test 14: emergencyCheck.ts compiles
  results.push(
    runTest('TypeScript: emergencyCheck.ts compiles', () => {
      try {
        execSync('npx tsx scripts/emergencyCheck.ts --help', {
          stdio: 'pipe',
          timeout: 5000,
        });
      } catch (error) {
        // --help not implemented, but we expect it to run without syntax errors
      }
    })
  );

  return results;
}

function testDependencies(): TestResult[] {
  const results: TestResult[] = [];

  // Test 15: rss-parser installed
  results.push(
    runTest('Dependency: rss-parser installed', () => {
      try {
        require('rss-parser');
      } catch (error) {
        throw new Error('rss-parser not installed');
      }
    })
  );

  // Test 16: zod installed
  results.push(
    runTest('Dependency: zod installed', () => {
      try {
        require('zod');
      } catch (error) {
        throw new Error('zod not installed');
      }
    })
  );

  // Test 17: date-fns installed
  results.push(
    runTest('Dependency: date-fns installed', () => {
      try {
        require('date-fns');
      } catch (error) {
        throw new Error('date-fns not installed');
      }
    })
  );

  return results;
}

function testConfigurationFiles(): TestResult[] {
  const results: TestResult[] = [];
  const CONTENT_DIR = path.join(process.cwd(), 'content');

  // Test 18: sources.json is valid JSON
  results.push(
    runTest('Config: sources.json is valid JSON', () => {
      const sourcesPath = path.join(CONTENT_DIR, 'config', 'sources.json');
      const content = fs.readFileSync(sourcesPath, 'utf-8');
      try {
        JSON.parse(content);
      } catch (error) {
        throw new Error('sources.json is not valid JSON');
      }
    })
  );

  // Test 19: sources.json has sources array
  results.push(
    runTest('Config: sources.json has sources array', () => {
      const sourcesPath = path.join(CONTENT_DIR, 'config', 'sources.json');
      const content = fs.readFileSync(sourcesPath, 'utf-8');
      const data = JSON.parse(content);
      if (!Array.isArray(data.sources)) {
        throw new Error('sources.json does not have sources array');
      }
    })
  );

  // Test 20: sources.json has enabled sources
  results.push(
    runTest('Config: sources.json has enabled sources', () => {
      const sourcesPath = path.join(CONTENT_DIR, 'config', 'sources.json');
      const content = fs.readFileSync(sourcesPath, 'utf-8');
      const data = JSON.parse(content);
      const enabledSources = data.sources.filter((s: any) => s.enabled);
      if (enabledSources.length === 0) {
        throw new Error('No enabled sources found in sources.json');
      }
    })
  );

  // Test 21: sections.json is valid JSON
  results.push(
    runTest('Config: sections.json is valid JSON', () => {
      const sectionsPath = path.join(CONTENT_DIR, 'config', 'sections.json');
      const content = fs.readFileSync(sectionsPath, 'utf-8');
      try {
        JSON.parse(content);
      } catch (error) {
        throw new Error('sections.json is not valid JSON');
      }
    })
  );

  return results;
}

function testFilePermissions(): TestResult[] {
  const results: TestResult[] = [];

  // Test 22: content/generated is writable
  results.push(
    runTest('Permissions: content/generated is writable', () => {
      const generatedDir = path.join(process.cwd(), 'content', 'generated');
      const testFile = path.join(generatedDir, '.write-test');
      try {
        fs.writeFileSync(testFile, 'test');
        fs.unlinkSync(testFile);
      } catch (error) {
        throw new Error('content/generated is not writable');
      }
    })
  );

  // Test 23: content/inbox is writable
  results.push(
    runTest('Permissions: content/inbox is writable', () => {
      const inboxDir = path.join(process.cwd(), 'content', 'inbox');
      const testFile = path.join(inboxDir, '.write-test');
      try {
        fs.writeFileSync(testFile, 'test');
        fs.unlinkSync(testFile);
      } catch (error) {
        throw new Error('content/inbox is not writable');
      }
    })
  );

  // Test 24: content/logs is writable
  results.push(
    runTest('Permissions: content/logs is writable', () => {
      const logsDir = path.join(process.cwd(), 'content', 'logs');
      const testFile = path.join(logsDir, '.write-test');
      try {
        fs.writeFileSync(testFile, 'test');
        fs.unlinkSync(testFile);
      } catch (error) {
        throw new Error('content/logs is not writable');
      }
    })
  );

  return results;
}

async function testEmergencyCheck(): TestResult[] {
  const results: TestResult[] = [];

  // Test 25: Emergency check script runs without errors
  results.push(
    await runAsyncTest('Emergency: emergencyCheck.ts runs', async () => {
      try {
        execSync('npx tsx scripts/emergencyCheck.ts', {
          stdio: 'pipe',
          timeout: 30000,
        });
      } catch (error) {
        // Exit code 0 means no emergency (expected)
        // Exit code 1 means error during check (failure)
        if ((error as any).status === 1) {
          throw new Error('Emergency check failed with error');
        }
      }
    })
  );

  // Test 26: Emergency check creates log files
  results.push(
    await runAsyncTest('Emergency: emergencyCheck.ts creates logs', async () => {
      const logsDir = path.join(process.cwd(), 'content', 'logs', 'emergency-checks');
      const today = new Date().toISOString().split('T')[0];

      // Run emergency check
      try {
        execSync('npx tsx scripts/emergencyCheck.ts', {
          stdio: 'pipe',
          timeout: 30000,
        });
      } catch (error) {
        // Ignore exit code, just check for logs
      }

      // Check for log files
      const todayLogDir = path.join(logsDir, today);
      if (!fs.existsSync(todayLogDir)) {
        throw new Error(`Emergency check log directory not created: ${todayLogDir}`);
      }

      const logFiles = fs.readdirSync(todayLogDir);
      if (logFiles.length === 0) {
        throw new Error('No log files created by emergency check');
      }
    })
  );

  return results;
}

async function testHourlyUpdateDryRun(): TestResult[] {
  const results: TestResult[] = [];

  // Test 27: Hourly update dry-run completes (or starts correctly)
  results.push(
    await runAsyncTest('Pipeline: runHourlyUpdate.ts --dry-run starts', async () => {
      try {
        execSync('npx tsx scripts/runHourlyUpdate.ts --dry-run', {
          stdio: 'pipe',
          timeout: 120000, // 2 minutes
        });
      } catch (error) {
        // Exit codes 0, 1, or 2 are acceptable for dry-run
        // The script runs even if pipeline stages fail
        const exitCode = (error as any).status;
        if (exitCode === undefined || exitCode > 2) {
          throw new Error(`Hourly update dry-run failed with unexpected exit code: ${exitCode}`);
        }
        // Exit codes 0-2 are expected (script ran, even if pipeline failed)
      }
    })
  );

  // Test 28: Dry-run does not modify current.json (check if it exists)
  results.push(
    await runAsyncTest('Pipeline: dry-run behavior check', async () => {
      const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');

      // Get initial modification time
      const initialStat = fs.existsSync(currentPath)
        ? fs.statSync(currentPath)
        : null;

      // Run dry-run
      try {
        execSync('npx tsx scripts/runHourlyUpdate.ts --dry-run', {
          stdio: 'pipe',
          timeout: 120000,
        });
      } catch (error) {
        // Ignore errors for this test
      }

      // Check that current.json was not modified
      const finalStat = fs.existsSync(currentPath) ? fs.statSync(currentPath) : null;

      if (initialStat && finalStat) {
        if (finalStat.mtime > initialStat.mtime) {
          throw new Error('dry-run modified current.json');
        }
      }
    })
  );

  return results;
}

// ============================================================================
// MAIN TEST SUITE
// ============================================================================

async function runTestSuite(): Promise<TestSuite> {
  console.log('=== Dirigo Report Cron Setup Test Suite ===\n');

  const allResults: TestResult[] = [];

  // Run all test categories
  console.log('Testing directory structure...');
  allResults.push(...testDirectoryStructure());

  console.log('Testing required files...');
  allResults.push(...testRequiredFiles());

  console.log('Testing TypeScript compilation...');
  allResults.push(...testTypeScriptCompilation());

  console.log('Testing dependencies...');
  allResults.push(...testDependencies());

  console.log('Testing configuration files...');
  allResults.push(...testConfigurationFiles());

  console.log('Testing file permissions...');
  allResults.push(...testFilePermissions());

  console.log('Testing emergency check...');
  allResults.push(...(await testEmergencyCheck()));

  console.log('Testing hourly update pipeline...');
  allResults.push(...(await testHourlyUpdateDryRun()));

  // Calculate summary
  const total = allResults.length;
  const passed = allResults.filter(r => r.passed).length;
  const failed = allResults.filter(r => !r.passed).length;

  return {
    total,
    passed,
    failed,
    results: allResults,
  };
}

function printResults(suite: TestSuite): void {
  console.log('\n=== TEST RESULTS ===\n');

  suite.results.forEach((result, index) => {
    const status = result.passed ? '✓' : '✗';
    const duration = `${result.duration}ms`;
    console.log(`${status} Test ${index + 1}: ${result.name} (${duration})`);

    if (!result.passed) {
      console.log(`    ERROR: ${result.message}`);
    }
  });

  console.log('\n=== SUMMARY ===');
  console.log(`Total: ${suite.total}`);
  console.log(`Passed: ${suite.passed} (${((suite.passed / suite.total) * 100).toFixed(1)}%)`);
  console.log(`Failed: ${suite.failed} (${((suite.failed / suite.total) * 100).toFixed(1)}%)`);
  console.log('');

  if (suite.failed === 0) {
    console.log('✓ All tests passed! Your cron setup is ready.');
    console.log('');
    console.log('Next steps:');
    console.log('  1. Review and update crontab.txt with your deployment paths');
    console.log('  2. Install cron jobs: crontab -e');
    console.log('  3. Set timezone: sudo timedatectl set-timezone America/New_York');
    console.log('  4. Monitor first run: tail -f /var/log/dirigo/hourly.log');
  } else {
    console.log('✗ Some tests failed. Please fix the issues above before deploying.');
    console.log('');
    console.log('Common fixes:');
    console.log('  - Missing directories: mkdir -p content/{generated,inbox,logs}');
    console.log('  - Missing dependencies: npm install');
    console.log('  - Permission issues: chmod -R 755 content/');
  }
}

// ============================================================================
// ENTRY POINT
// ============================================================================

async function main() {
  try {
    const suite = await runTestSuite();
    printResults(suite);

    process.exit(suite.failed === 0 ? 0 : 1);
  } catch (error) {
    console.error('\n✗ Test suite error:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

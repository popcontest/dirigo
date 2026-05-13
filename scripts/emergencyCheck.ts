#!/usr/bin/env tsx
/**
 * emergencyCheck.ts - Emergency overnight check script
 *
 * Runs every 15 minutes overnight (11 PM - 5 AM) to check for emergencies.
 * If emergency detected, runs full hourly update immediately.
 *
 * Emergency Types:
 * 1. WEATHER_WARNING - NWS warnings (tornado, severe thunderstorm, flash flood, blizzard, hurricane, coastal flood)
 * 2. EVACUATION - Maine.gov evacuation notices
 * 3. POWER_OUTAGE - Major power outages (>5,000 CMP or >2,000 Versant) - NOT IMPLEMENTED IN V1
 * 4. POLICE_ALERT - State police alerts (amber, missing persons, active shooter) - NOT IMPLEMENTED IN V1
 *
 * Usage:
 *   tsx scripts/emergencyCheck.ts [--verbose]
 *
 * Exit codes:
 *   0: No emergency detected (or emergency handled)
 *   1: Error during check
 */

import Parser from 'rss-parser';
import fs from 'fs';
import path from 'path';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface EmergencyCheck {
  hasEmergency: boolean;
  emergencyType: 'WEATHER_WARNING' | 'EVACUATION' | 'POWER_OUTAGE' | 'POLICE_ALERT' | 'NONE';
  reason: string;
  sources: string[];
  details: string[];
}

interface CheckOptions {
  verbose: boolean;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const CONTENT_DIR = path.join(process.cwd(), 'content');
const CONFIG_PATH = path.join(CONTENT_DIR, 'config', 'sources.json');
const LOGS_DIR = path.join(CONTENT_DIR, 'logs', 'emergency-checks');

// NWS Alert RSS Feed URLs (CAP/XML format)
const NWS_GRAY_ALERTS = 'https://www.weather.gov/alerts-beta/rss.php?x=0';
const NWS_CARIBOU_ALERTS = 'https://www.weather.gov/alerts-beta/rss.php?x=1';

// Weather warning keywords (emergency level - not watch or advisory)
const WEATHER_WARNING_KEYWORDS = [
  'Tornado Warning',
  'Severe Thunderstorm Warning',
  'Flash Flood Warning',
  'Blizzard Warning',
  'Hurricane Warning',
  'Coastal Flood Warning',
  'Ice Storm Warning',
  'Winter Storm Warning',
  'Flood Warning',
];

// Evacuation keywords
const EVACUATION_KEYWORDS = [
  'evacuation',
  'evacuate',
  'immediate danger',
  'seek shelter',
  'emergency evacuation',
];

// Parser for RSS feeds
const parser = new Parser({
  timeout: 10000,
  customFields: {
    item: [
      ['summary', 'summary'],
      ['content:encoded', 'content'],
      ['description', 'description'],
      ['title', 'title']
    ]
  }
});

// ============================================================================
// LOGGING
// ============================================================================

function getLogFilePath(): string {
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
  const timeStr = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`; // HHMM

  const logDir = path.join(LOGS_DIR, dateStr);
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }

  return path.join(logDir, `emergency-check-${timeStr}.log`);
}

function log(message: string, verbose: boolean): void {
  const timestamp = new Date().toISOString();
  const logLine = `[${timestamp}] ${message}`;

  console.log(logLine);

  // Also write to log file
  const logPath = getLogFilePath();
  fs.appendFileSync(logPath, logLine + '\n', 'utf-8');
}

// ============================================================================
// WEATHER ALERT CHECKING
// ============================================================================

async function checkNWSAlerts(feedUrl: string, officeName: string): Promise<{
  hasWarning: boolean;
  details: string[];
}> {
  try {
    const feed = await parser.parseURL(feedUrl);
    const warnings: string[] = [];

    for (const item of feed.items || []) {
      const title = item.title || '';
      const summary = (item.summary || item.description || '').toLowerCase();

      // Check if title contains any warning keyword
      const isWarning = WEATHER_WARNING_KEYWORDS.some(keyword =>
        title.toUpperCase().includes(keyword.toUpperCase())
      );

      if (isWarning) {
        warnings.push(`${officeName}: ${title}`);
      }
    }

    return {
      hasWarning: warnings.length > 0,
      details: warnings
    };
  } catch (error) {
    console.error(`  ✗ Failed to fetch ${officeName} alerts: ${error}`);
    return { hasWarning: false, details: [] };
  }
}

// ============================================================================
// EVACUATION CHECKING
// ============================================================================

async function checkMaineGovEvacuation(): Promise<{
  hasEvacuation: boolean;
  details: string[];
}> {
  try {
    // Load Maine.gov RSS feed
    const feedUrl = 'https://www.maine.gov/news/rss.jsp';
    const feed = await parser.parseURL(feedUrl);
    const evacuations: string[] = [];

    for (const item of feed.items || []) {
      const title = (item.title || '').toLowerCase();
      const summary = (item.summary || item.description || '').toLowerCase();

      // Check for evacuation keywords
      const hasEvacuationKeyword = EVACUATION_KEYWORDS.some(keyword =>
        title.includes(keyword) || summary.includes(keyword)
      );

      if (hasEvacuationKeyword) {
        evacuations.push(`Maine.gov: ${item.title}`);
      }
    }

    return {
      hasEvacuation: evacuations.length > 0,
      details: evacuations
    };
  } catch (error) {
    console.error(`  ✗ Failed to fetch Maine.gov alerts: ${error}`);
    return { hasEvacuation: false, details: [] };
  }
}

// ============================================================================
// POWER OUTAGE CHECKING (V1 - NOT IMPLEMENTED)
// ============================================================================

async function checkPowerOutages(): Promise<{
  hasOutage: boolean;
  details: string[];
}> {
  // V1: Not implemented - would require scraping utility outage maps or APIs
  // V2: Could add CMP outage API (if available) and Versant outage API
  log('  ⊘ Power outage checking not implemented in v1', false);
  return { hasOutage: false, details: ['Power outage checking not implemented in v1'] };
}

// ============================================================================
// POLICE ALERT CHECKING (V1 - NOT IMPLEMENTED)
// ============================================================================

async function checkPoliceAlerts(): Promise<{
  hasAlert: boolean;
  details: string[];
}> {
  // V1: Not implemented - would require Maine State Police RSS feed
  // V2: Could add MSP alerts if they provide RSS feed
  log('  ⊘ Police alert checking not implemented in v1', false);
  return { hasAlert: false, details: ['Police alert checking not implemented in v1'] };
}

// ============================================================================
// MAIN EMERGENCY CHECK
// ============================================================================

async function checkForEmergencies(options: CheckOptions): Promise<EmergencyCheck> {
  log('=== Starting Emergency Check ===', options.verbose);

  const sources: string[] = [];
  const details: string[] = [];

  // 1. Check NWS Gray alerts
  log('Checking NWS Gray weather alerts...', options.verbose);
  const grayResult = await checkNWSAlerts(NWS_GRAY_ALERTS, 'NWS Gray');
  if (grayResult.hasWarning) {
    sources.push('NWS Gray');
    details.push(...grayResult.details);
    log(`  ⚠ Found ${grayResult.details.length} weather warning(s)`, options.verbose);
    grayResult.details.forEach(d => log(`    - ${d}`, options.verbose));
  } else {
    log('  ✓ No weather warnings', options.verbose);
  }

  // 2. Check NWS Caribou alerts
  log('Checking NWS Caribou weather alerts...', options.verbose);
  const caribouResult = await checkNWSAlerts(NWS_CARIBOU_ALERTS, 'NWS Caribou');
  if (caribouResult.hasWarning) {
    sources.push('NWS Caribou');
    details.push(...caribouResult.details);
    log(`  ⚠ Found ${caribouResult.details.length} weather warning(s)`, options.verbose);
    caribouResult.details.forEach(d => log(`    - ${d}`, options.verbose));
  } else {
    log('  ✓ No weather warnings', options.verbose);
  }

  // 3. Check Maine.gov for evacuation notices
  log('Checking Maine.gov for evacuation notices...', options.verbose);
  const evacuationResult = await checkMaineGovEvacuation();
  if (evacuationResult.hasEvacuation) {
    sources.push('Maine.gov');
    details.push(...evacuationResult.details);
    log(`  ⚠ Found ${evacuationResult.details.length} evacuation notice(s)`, options.verbose);
    evacuationResult.details.forEach(d => log(`    - ${d}`, options.verbose));
  } else {
    log('  ✓ No evacuation notices', options.verbose);
  }

  // 4. Check power outages (V1 - not implemented)
  log('Checking power outage data...', options.verbose);
  const outageResult = await checkPowerOutages();
  if (outageResult.hasOutage) {
    sources.push('Power Outages');
    details.push(...outageResult.details);
  }

  // 5. Check police alerts (V1 - not implemented)
  log('Checking police alerts...', options.verbose);
  const policeResult = await checkPoliceAlerts();
  if (policeResult.hasAlert) {
    sources.push('Police Alerts');
    details.push(...policeResult.details);
  }

  // Determine if emergency detected
  const hasWeatherWarning = grayResult.hasWarning || caribouResult.hasWarning;
  const hasEvacuation = evacuationResult.hasEvacuation;
  const hasPowerOutage = outageResult.hasOutage;
  const hasPoliceAlert = policeResult.hasAlert;

  const hasEmergency = hasWeatherWarning || hasEvacuation || hasPowerOutage || hasPoliceAlert;

  let emergencyType: EmergencyCheck['emergencyType'] = 'NONE';
  let reason = 'No emergency detected';

  if (hasWeatherWarning) {
    emergencyType = 'WEATHER_WARNING';
    reason = `Weather warning(s) detected: ${details.join('; ')}`;
  } else if (hasEvacuation) {
    emergencyType = 'EVACUATION';
    reason = `Evacuation notice(s) detected: ${details.join('; ')}`;
  } else if (hasPowerOutage) {
    emergencyType = 'POWER_OUTAGE';
    reason = `Major power outage(s) detected: ${details.join('; ')}`;
  } else if (hasPoliceAlert) {
    emergencyType = 'POLICE_ALERT';
    reason = `Police alert(s) detected: ${details.join('; ')}`;
  }

  log('', options.verbose);
  log(`=== Emergency Check Complete ===`, options.verbose);
  log(`Result: ${hasEmergency ? 'EMERGENCY DETECTED' : 'No emergency'}`, options.verbose);
  log(`Type: ${emergencyType}`, options.verbose);
  if (hasEmergency) {
    log(`Reason: ${reason}`, options.verbose);
  }
  log('', options.verbose);

  return {
    hasEmergency,
    emergencyType,
    reason,
    sources,
    details
  };
}

// ============================================================================
// MAIN FUNCTION
// ============================================================================

async function main() {
  const args = process.argv.slice(2);
  const options: CheckOptions = {
    verbose: args.includes('--verbose')
  };

  try {
    // Run emergency check
    const check = await checkForEmergencies(options);

    if (check.hasEmergency) {
      log('🚨 EMERGENCY DETECTED - Running full hourly update...', options.verbose);

      // Import and run hourly update
      const { runHourlyUpdate } = await import('./runHourlyUpdate.js');
      const result = await runHourlyUpdate({ dryRun: false });

      if (result.success) {
        log('✓ Emergency update completed successfully', options.verbose);
        process.exit(0);
      } else {
        log('✗ Emergency update failed', options.verbose);
        process.exit(1);
      }
    } else {
      log('✓ No emergency detected. Skipping update.', options.verbose);
      process.exit(0);
    }
  } catch (error) {
    log(`✗ Error during emergency check: ${error}`, options.verbose);
    console.error(error);
    process.exit(1);
  }
}

// ============================================================================
// ENTRY POINT
// ============================================================================

if (require.main === module) {
  main().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

export { checkForEmergencies, EmergencyCheck, CheckOptions };

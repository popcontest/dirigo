/**
 * logPipelineStage.ts - Standard logging for pipeline stages
 *
 * Provides consistent logging format across all pipeline stages:
 * - Logs to console with timestamps
 * - Writes to log file
 * - Tracks stage timing
 * - Logs warnings and errors
 */

import fs from 'fs';
import path from 'path';

export interface PipelineStageResult {
  stageName: string;
  success: boolean;
  duration: number;
  itemCount?: number;
  warnings: string[];
  errors: string[];
}

export interface PipelineLogEntry {
  timestamp: string;
  stage: string;
  level: 'info' | 'warning' | 'error';
  message: string;
  data?: Record<string, unknown>;
}

const LOG_DIR = path.join(process.cwd(), 'content', 'logs', 'hourly-updates');

/**
 * Ensure log directory exists
 */
function ensureLogDir(dateStr: string): void {
  const dir = path.join(LOG_DIR, dateStr);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Format timestamp as ISO string
 */
function getTimestamp(): string {
  return new Date().toISOString();
}

/**
 * Write log entry to console
 */
function logToConsole(entry: PipelineLogEntry): void {
  const prefix = `[${entry.timestamp}] [${entry.stage}] [${entry.level.toUpperCase()}]`;
  const message = `${prefix} ${entry.message}`;

  switch (entry.level) {
    case 'error':
      console.error(message);
      break;
    case 'warning':
      console.warn(message);
      break;
    default:
      console.log(message);
  }
}

/**
 * Write log entry to file
 */
function logToFile(entry: PipelineLogEntry, logPath: string): void {
  try {
    const logLine = JSON.stringify(entry) + '\n';
    fs.appendFileSync(logPath, logLine, 'utf-8');
  } catch (error) {
    console.error(`Failed to write to log file ${logPath}:`, error);
  }
}

/**
 * Log a pipeline stage start
 */
export function logStageStart(stageName: string, dateStr: string, hour: string): void {
  ensureLogDir(dateStr);
  const logPath = path.join(LOG_DIR, dateStr, `${hour}.log`);

  const entry: PipelineLogEntry = {
    timestamp: getTimestamp(),
    stage: stageName,
    level: 'info',
    message: `Starting stage: ${stageName}`,
    data: { date: dateStr, hour },
  };

  logToConsole(entry);
  logToFile(entry, logPath);
}

/**
 * Log a pipeline stage completion
 */
export function logStageComplete(
  stageName: string,
  dateStr: string,
  hour: string,
  result: Omit<PipelineStageResult, 'stageName'>
): void {
  ensureLogDir(dateStr);
  const logPath = path.join(LOG_DIR, dateStr, `${hour}.log`);

  const entry: PipelineLogEntry = {
    timestamp: getTimestamp(),
    stage: stageName,
    level: result.success ? 'info' : 'error',
    message: `Stage ${stageName} ${result.success ? 'completed' : 'failed'}`,
    data: {
      duration: `${result.duration}ms`,
      itemCount: result.itemCount,
      warnings: result.warnings.length,
      errors: result.errors.length,
    },
  };

  logToConsole(entry);
  logToFile(entry, logPath);

  // Log warnings and errors separately
  result.warnings.forEach(warning => {
    const warningEntry: PipelineLogEntry = {
      timestamp: getTimestamp(),
      stage: stageName,
      level: 'warning',
      message: warning,
    };
    logToConsole(warningEntry);
    logToFile(warningEntry, logPath);
  });

  result.errors.forEach(error => {
    const errorEntry: PipelineLogEntry = {
      timestamp: getTimestamp(),
      stage: stageName,
      level: 'error',
      message: error,
    };
    logToConsole(errorEntry);
    logToFile(errorEntry, logPath);
  });
}

/**
 * Log a generic message
 */
export function logMessage(
  stageName: string,
  dateStr: string,
  hour: string,
  level: 'info' | 'warning' | 'error',
  message: string,
  data?: Record<string, unknown>
): void {
  ensureLogDir(dateStr);
  const logPath = path.join(LOG_DIR, dateStr, `${hour}.log`);

  const entry: PipelineLogEntry = {
    timestamp: getTimestamp(),
    stage: stageName,
    level,
    message,
    data,
  };

  logToConsole(entry);
  logToFile(entry, logPath);
}

/**
 * Execute a pipeline stage with timing and logging
 */
export async function executeStage<T>(
  stageName: string,
  dateStr: string,
  hour: string,
  fn: () => Promise<T>
): Promise<PipelineStageResult & { result?: T }> {
  const startTime = Date.now();
  const warnings: string[] = [];
  const errors: string[] = [];

  logStageStart(stageName, dateStr, hour);

  try {
    const result = await fn();
    const duration = Date.now() - startTime;

    // Alert if stage took too long
    if (duration > 5 * 60 * 1000) { // 5 minutes
      const warning = `Stage ${stageName} took ${duration}ms (> 5 minutes)`;
      warnings.push(warning);
      logMessage(stageName, dateStr, hour, 'warning', warning);
    }

    const stageResult: PipelineStageResult = {
      stageName,
      success: true,
      duration,
      warnings,
      errors,
    };

    logStageComplete(stageName, dateStr, hour, stageResult);

    return {
      ...stageResult,
      result,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);
    errors.push(errorMessage);

    const stageResult: PipelineStageResult = {
      stageName,
      success: false,
      duration,
      warnings,
      errors,
    };

    logStageComplete(stageName, dateStr, hour, stageResult);

    return {
      ...stageResult,
    };
  }
}

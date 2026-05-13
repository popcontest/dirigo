/**
 * ensureDirectories.ts - Directory management for pipeline
 *
 * Ensures all required directories exist for the pipeline:
 * - Inbox directories for raw data
 * - Generated directories for processed data
 * - Archive directories for published editions
 * - Log directories for pipeline logs
 * - Memory directories for editorial memory
 */

import fs from 'fs';
import path from 'path';

export interface DirectoryPaths {
  inbox: string;
  generated: string;
  editorialDecisions: string;
  validation: string;
  archive: string;
  logs: string;
  memory: string;
  manual: string;
}

/**
 * Get all directory paths
 */
export function getDirectoryPaths(dateStr?: string, hour?: string): DirectoryPaths {
  const contentDir = path.join(process.cwd(), 'content');

  return {
    inbox: path.join(contentDir, 'inbox'),
    generated: path.join(contentDir, 'generated'),
    editorialDecisions: path.join(contentDir, 'generated', 'editorial-decisions', dateStr || ''),
    validation: path.join(contentDir, 'generated', 'validation', dateStr || ''),
    archive: path.join(contentDir, 'generated', 'archive', dateStr || ''),
    logs: path.join(contentDir, 'logs', 'hourly-updates', dateStr || ''),
    memory: path.join(contentDir, 'memory'),
    manual: path.join(contentDir, 'manual'),
  };
}

/**
 * Ensure all required directories exist
 */
export function ensureDirectories(dateStr?: string, hour?: string): void {
  const paths = getDirectoryPaths(dateStr, hour);

  // Base directories
  ensureDir(paths.inbox);
  ensureDir(paths.generated);
  ensureDir(path.join(paths.generated, 'editorial-decisions'));
  ensureDir(path.join(paths.generated, 'validation'));
  ensureDir(path.join(paths.generated, 'archive'));
  ensureDir(paths.logs);
  ensureDir(path.join(paths.logs, 'hourly-updates'));
  ensureDir(paths.memory);
  ensureDir(paths.manual);

  // Date-specific directories
  if (dateStr) {
    ensureDir(paths.editorialDecisions);
    ensureDir(paths.validation);
    ensureDir(paths.archive);
    ensureDir(paths.logs);

    // Create date-specific inbox directory
    ensureDir(path.join(paths.inbox, dateStr));
  }
}

/**
 * Ensure a single directory exists
 */
function ensureDir(dirPath: string): void {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      console.log(`Created directory: ${dirPath}`);
    }
  } catch (error) {
    throw new Error(`Failed to create directory ${dirPath}: ${error}`);
  }
}

/**
 * Check if a directory exists
 */
export function directoryExists(dirPath: string): boolean {
  return fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory();
}

/**
 * Get latest hour directory
 */
export function getLatestHourDir(): { dateStr: string; hour: string } | null {
  const inboxPath = path.join(process.cwd(), 'content', 'inbox');

  if (!directoryExists(inboxPath)) {
    return null;
  }

  const dateDirs = fs.readdirSync(inboxPath)
    .map(name => path.join(inboxPath, name))
    .filter(p => directoryExists(p))
    .filter(p => path.basename(p).match(/^\d{4}-\d{2}-\d{2}$/))
    .sort()
    .reverse();

  if (dateDirs.length === 0) {
    return null;
  }

  const latestDate = dateDirs[0];
  const dateStr = path.basename(latestDate);

  const hourFiles = fs.readdirSync(latestDate)
    .filter(name => name.match(/^\d{2}-raw\.json$/))
    .sort()
    .reverse();

  if (hourFiles.length === 0) {
    return null;
  }

  const hour = hourFiles[0].split('-')[0];

  return { dateStr, hour };
}

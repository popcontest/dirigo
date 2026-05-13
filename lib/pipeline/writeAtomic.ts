/**
 * writeAtomic.ts - Atomic file writes
 *
 * Provides atomic file write operations to prevent partial reads:
 * - Write to temp file first
 * - Rename to final path (atomic on most filesystems)
 * - Used for current.json and other critical files
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

/**
 * Write data to file atomically
 *
 * @param filePath - Final file path
 * @param data - Data to write (will be JSON stringified)
 * @param options - Write options
 * @returns Success status
 */
export function writeAtomic(
  filePath: string,
  data: unknown,
  options: {
    pretty?: boolean;
    mode?: number;
  } = {}
): boolean {
  const { pretty = true, mode = 0o644 } = options;

  try {
    const dir = path.dirname(filePath);

    // Ensure directory exists
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Generate temp filename
    const randomSuffix = crypto.randomBytes(8).toString('hex');
    const tempPath = path.join(dir, `.${path.basename(filePath)}.${randomSuffix}.tmp`);

    // Write to temp file
    const content = typeof data === 'string' ? data : JSON.stringify(data, null, pretty ? 2 : 0);
    fs.writeFileSync(tempPath, content, { mode, encoding: 'utf-8' });

    // Atomic rename to final path
    fs.renameSync(tempPath, filePath);

    return true;
  } catch (error) {
    console.error(`Failed to write atomically to ${filePath}:`, error);
    return false;
  }
}

/**
 * Write file non-atomically (for non-critical files)
 *
 * @param filePath - File path
 * @param data - Data to write
 * @param options - Write options
 * @returns Success status
 */
export function writeNonAtomic(
  filePath: string,
  data: unknown,
  options: {
    pretty?: boolean;
    mode?: number;
  } = {}
): boolean {
  const { pretty = true, mode = 0o644 } = options;

  try {
    const dir = path.dirname(filePath);

    // Ensure directory exists
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Write directly to file
    const content = typeof data === 'string' ? data : JSON.stringify(data, null, pretty ? 2 : 0);
    fs.writeFileSync(filePath, content, { mode, encoding: 'utf-8' });

    return true;
  } catch (error) {
    console.error(`Failed to write to ${filePath}:`, error);
    return false;
  }
}

/**
 * Read file with error handling
 *
 * @param filePath - File path
 * @returns Parsed content or null if error
 */
export function readJsonFile<T = unknown>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) {
      return null;
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content) as T;
  } catch (error) {
    console.error(`Failed to read ${filePath}:`, error);
    return null;
  }
}

/**
 * Write and verify file (write, read back, verify)
 *
 * @param filePath - File path
 * @param data - Data to write
 * @param options - Write options
 * @returns Success status
 */
export function writeAndVerify<T>(
  filePath: string,
  data: T,
  options: {
    pretty?: boolean;
    mode?: number;
  } = {}
): boolean {
  // Write atomically
  const writeSuccess = writeAtomic(filePath, data, options);
  if (!writeSuccess) {
    return false;
  }

  // Verify by reading back
  try {
    const readBack = readJsonFile<T>(filePath);
    if (!readBack) {
      console.error(`Verification failed: could not read back ${filePath}`);
      return false;
    }

    // Basic verification (could be enhanced with deep comparison)
    return true;
  } catch (error) {
    console.error(`Verification failed for ${filePath}:`, error);
    return false;
  }
}

/**
 * loadPreviousEdition.ts - Load current homepage edition
 *
 * Loads the current edition for replacement logic and state tracking
 */

import * as fs from 'fs';
import * as path from 'path';
import type { HomepageEdition } from '../editor/types';

/**
 * Load current edition from current.json
 *
 * @returns Current edition or null if not found
 */
export function loadCurrentEdition(): HomepageEdition | null {
  const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');

  if (!fs.existsSync(currentPath)) {
    console.log('[LoadPreviousEdition] No current edition found (first run)');
    return null;
  }

  try {
    const data = fs.readFileSync(currentPath, 'utf-8');
    const edition = JSON.parse(data) as HomepageEdition;

    console.log(`[LoadPreviousEdition] Loaded current edition from ${edition.editionTime}`);

    return edition;
  } catch (error) {
    console.error('[LoadPreviousEdition] Error loading current edition:', error);
    return null;
  }
}

/**
 * Get current edition timestamp
 *
 * @returns Edition timestamp or null if not found
 */
export function getCurrentEditionTime(): Date | null {
  const edition = loadCurrentEdition();

  if (!edition) {
    return null;
  }

  return new Date(edition.editionTime);
}

/**
 * Check if current edition is stale (older than specified hours)
 *
 * @param hours - Hours to check
 * @returns True if edition is stale or doesn't exist
 */
export function isCurrentEditionStale(hours: number = 2): boolean {
  const editionTime = getCurrentEditionTime();

  if (!editionTime) {
    return true; // No edition means "stale"
  }

  const ageMs = Date.now() - editionTime.getTime();
  const ageHours = ageMs / (1000 * 60 * 60);

  return ageHours >= hours;
}

/**
 * Get list of stories currently in prime positions
 *
 * @returns Map of story IDs to their positions
 */
export function getCurrentPrimeStories(): Map<string, string> {
  const edition = loadCurrentEdition();
  const primeStories = new Map<string, string>();

  if (!edition) {
    return primeStories;
  }

  // Extract story IDs from prime positions
  const extractStories = (stories: any[], prefix: string) => {
    stories.forEach((story, index) => {
      const storyId = story.storyId || story.id;
      if (storyId) {
        primeStories.set(storyId, `${prefix}[${index}]`);
      }
    });
  };

  if (edition.aboveLogo) {
    primeStories.set(edition.aboveLogo.storyId, 'above-logo');
  }

  if (edition.topStrip) {
    primeStories.set(edition.topStrip.storyId, 'top-strip');
  }

  if (edition.splash) {
    primeStories.set(edition.splash.storyId, 'splash');
  }

  extractStories(edition.secondarySplash, 'secondary-splash');

  edition.columns.left.forEach((section) => {
    extractStories(section.stories.slice(0, 2), `left-${section.title}`);
  });

  edition.columns.center.forEach((section) => {
    extractStories(section.stories.slice(0, 2), `center-${section.title}`);
  });

  edition.columns.right.forEach((section) => {
    extractStories(section.stories.slice(0, 2), `right-${section.title}`);
  });

  return primeStories;
}

import fs from 'fs';
import path from 'path';

interface Story {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  url: string;
  source: string;
  publishedAt: string;
  fetchedAt: string;
  section?: string;
  labels: string[];
  publicNote?: string | null;
  imageUrl?: string | null;
  score: number;
  storyClass: string;
}

interface HomepageEdition {
  siteMode?: string;
  isSampleData?: boolean;
  dataIntegrityStatus?: string;
  dataIntegrityWarnings?: string[];
  topNarrativeStack: Story[];
  secondarySplash: Story[];
  columns: {
    left: { stories: Story[] };
    center: { stories: Story[] };
    right: { stories: Story[] };
  };
}

function isValidUrl(url: string): boolean {
  if (!url || url === '#' || url === '/' || url === 'javascript:void(0)') {
    return false;
  }
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    return false;
  }
  if (url.includes('placeholder') || url.includes('sample') || url.includes('example.com')) {
    return false;
  }
  return true;
}

function validateStory(story: Story | null): { valid: boolean; issues: string[] } {
  if (!story) {
    return { valid: false, issues: ['Story is null'] };
  }

  const issues: string[] = [];

  if (!story.url) {
    issues.push('URL missing');
  } else if (!isValidUrl(story.url)) {
    issues.push(`Invalid URL: "${story.url}"`);
  }

  if (!story.source) {
    issues.push('Source missing');
  }

  if (!story.sourceHeadline) {
    issues.push('sourceHeadline missing');
  }

  if (!story.displayHeadline) {
    issues.push('displayHeadline missing');
  }

  return {
    valid: issues.length === 0,
    issues
  };
}

async function main() {
  console.log('=== Validating Homepage Links ===\n');

  const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');

  if (!fs.existsSync(currentPath)) {
    console.error('✗ No current.json found');
    process.exit(1);
  }

  const data = fs.readFileSync(currentPath, 'utf-8');
  const edition: HomepageEdition = JSON.parse(data);

  console.log(`Site Mode: ${edition.siteMode || 'not set'}`);
  console.log(`Is Sample Data: ${edition.isSampleData || false}`);
  console.log(`Data Integrity: ${edition.dataIntegrityStatus || 'not set'}\n`);

  if (edition.dataIntegrityWarnings?.length) {
    console.log('Data Integrity Warnings:');
    edition.dataIntegrityWarnings.forEach(w => console.log(`  - ${w}`));
    console.log('');
  }

  const allStories: Story[] = [
    ...edition.topNarrativeStack,
    ...edition.secondarySplash,
    ...edition.columns.left.stories,
    ...edition.columns.center.stories,
    ...edition.columns.right.stories
  ].filter(s => s !== null);

  console.log(`Total visible stories: ${allStories.length}\n`);

  let validCount = 0;
  let invalidCount = 0;
  let placeholderCount = 0;
  let missingSourceCount = 0;
  const invalidStories: { story: Story; issues: string[] }[] = [];

  allStories.forEach(story => {
    const validation = validateStory(story);

    if (validation.valid) {
      validCount++;
    } else {
      invalidCount++;
      invalidStories.push({ story, issues: validation.issues });

      if (story.url === '#' || story.url?.includes('placeholder')) {
        placeholderCount++;
      }
      if (!story.source) {
        missingSourceCount++;
      }
    }
  });

  console.log(`✓ Valid stories: ${validCount}`);
  console.log(`✗ Invalid stories: ${invalidCount}`);
  console.log(`  - Placeholder URLs: ${placeholderCount}`);
  console.log(`  - Missing source: ${missingSourceCount}\n`);

  if (invalidStories.length > 0) {
    console.log('Invalid Stories:\n');
    invalidStories.slice(0, 10).forEach(({ story, issues }) => {
      console.log(`  ${story.displayHeadline}`);
      issues.forEach(issue => console.log(`    - ${issue}`));
      console.log(`    URL: ${story.url}`);
      console.log('');
    });

    if (invalidStories.length > 10) {
      console.log(`  ... and ${invalidStories.length - 10} more\n`);
    }
  }

  // Check for duplicate URLs
  const urls = allStories.map(s => s.url).filter(Boolean);
  const uniqueUrls = new Set(urls);
  const duplicateCount = urls.length - uniqueUrls.size;
  if (duplicateCount > 0) {
    console.log(`⚠️  Duplicate URLs: ${duplicateCount}\n`);
  }

  // Check for distinct sources
  const sources = allStories.map(s => s.source).filter(Boolean);
  const uniqueSources = new Set(sources);
  console.log(`Distinct sources: ${uniqueSources.size}\n`);

  // Final verdict
  const isLive = edition.siteMode === 'live' && !edition.isSampleData;
  const hasMinimumStories = validCount >= 10;
  const hasMinimumSources = uniqueSources.size >= 3;
  const noPlaceholders = placeholderCount === 0;
  const noInvalid = invalidCount === 0;

  if (isLive) {
    console.log('=== LIVE MODE REQUIREMENTS ===\n');

    if (!hasMinimumStories) {
      console.log('✗ FAIL: Need at least 10 valid stories (have ' + validCount + ')');
    }
    if (!hasMinimumSources) {
      console.log('✗ FAIL: Need at least 3 distinct sources (have ' + uniqueSources.size + ')');
    }
    if (!noPlaceholders) {
      console.log('✗ FAIL: Has placeholder URLs (count: ' + placeholderCount + ')');
    }
    if (!noInvalid) {
      console.log('✗ FAIL: Has invalid stories (count: ' + invalidCount + ')');
    }

    if (hasMinimumStories && hasMinimumSources && noPlaceholders && noInvalid) {
      console.log('\n✓ PASS: Live edition meets all requirements\n');
      process.exit(0);
    } else {
      console.log('\n✗ FAIL: Live edition does NOT meet requirements\n');
      console.log('DO NOT DEPLOY AS LIVE\n');
      process.exit(1);
    }
  } else {
    console.log('=== SAMPLE/DEVELOPMENT MODE ===\n');
    console.log('Sample mode - no live requirements enforced\n');
    process.exit(0);
  }
}

main();

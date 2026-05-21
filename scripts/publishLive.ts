import fs from 'fs';
import path from 'path';

interface ScoredStory {
  id: string;
  sourceHeadline: string;
  displayHeadline?: string;
  url: string;
  source: string;
  sourceId: string;
  publishedAt?: string;
  fetchedAt: string;
  section?: string;
  labels: string[];
  storyClass: string;
  imageUrl?: string;
  summary?: string;
  editorialSection?: string;
}

function loadScoredStories(): ScoredStory[] {
  // Try to load sectioned stories first
  const inboxDir = path.join(process.cwd(), 'content', 'inbox');

  const dateDirs = fs.readdirSync(inboxDir)
    .filter(name => name.match(/^\d{4}-\d{2}-\d{2}$/))
    .sort()
    .reverse();

  if (dateDirs.length > 0) {
    const latestDate = dateDirs[0];
    const dateDir = path.join(inboxDir, latestDate);

    // Try sectioned stories first
    const sectionedFiles = fs.readdirSync(dateDir)
      .filter(f => f.match(/^\d{2}-sectioned\.json$/))
      .sort()
      .reverse();

    if (sectionedFiles.length > 0) {
      const latestFile = sectionedFiles[0];
      const sectionedPath = path.join(dateDir, latestFile);
      console.log(`Loading sectioned stories from: ${latestFile}`);
      const data = fs.readFileSync(sectionedPath, 'utf-8');
      return JSON.parse(data);
    }

    // Fallback to Maine-filtered stories
    const filteredFiles = fs.readdirSync(dateDir)
      .filter(f => f.match(/^\d{2}-maine-filtered\.json$/))
      .sort()
      .reverse();

    if (filteredFiles.length > 0) {
      const latestFile = filteredFiles[0];
      const filteredPath = path.join(dateDir, latestFile);
      console.log(`Loading Maine-filtered stories from: ${latestFile}`);
      const data = fs.readFileSync(filteredPath, 'utf-8');
      return JSON.parse(data);
    }
  }

  throw new Error('No sectioned or Maine-filtered stories found');
}

function generateHeadline(story: ScoredStory): string {
  if (story.displayHeadline) {
    return story.displayHeadline;
  }
  return story.sourceHeadline;
}

function isValidStory(story: ScoredStory): boolean {
  if (!story.url || story.url === '#' || story.url === '/') {
    return false;
  }
  if (!story.url.startsWith('http://') && !story.url.startsWith('https://')) {
    return false;
  }
  if (story.url.includes('mock') || story.url.includes('sample') || story.url.includes('example.com')) {
    return false;
  }
  if (!story.source) {
    return false;
  }

  // Filter out stories older than 30 days
  if (story.publishedAt) {
    const pubDate = new Date(story.publishedAt);
    const now = new Date();
    const daysSincePublication = (now.getTime() - pubDate.getTime()) / (1000 * 60 * 60 * 24);

    if (daysSincePublication > 30) {
      return false;
    }
  }

  return true;
}

async function main() {
  console.log('=== Publishing Live Dirigo Report ===\n');

  const scoredStories = loadScoredStories();
  console.log(`Loaded ${scoredStories.length} scored stories`);

  // Filter out mock/invalid stories
  const validStories = scoredStories.filter(isValidStory);
  console.log(`✓ Valid stories: ${validStories.length}`);

  if (validStories.length < 10) {
    console.error('✗ Not enough valid stories for live publication');
    process.exit(1);
  }

  // Count distinct sources
  const sources = new Set(validStories.map(s => s.source));
  console.log(`✓ Distinct sources: ${sources.size}`);

  if (sources.size < 3) {
    console.error('✗ Not enough distinct sources for live publication');
    process.exit(1);
  }

  // Sort by score
  const sorted = validStories.sort((a, b) => {
    const aScore = a.summary ? 0 : 0; // Placeholder for score extraction
    const bScore = b.summary ? 0 : 0;
    return bScore - aScore;
  });

  // Take top 50 for homepage
  const topStories = sorted.slice(0, 50);

  // Create simple homepage edition
  const edition = {
    siteMode: "live" as const,
    isSampleData: false,
    dataIntegrityStatus: "valid" as const,
    dataIntegrityWarnings: [],
    editionTime: new Date().toISOString(),
    topNarrativeStack: topStories.slice(0, 5).map(story => ({
      storyId: story.id,
      sourceHeadline: story.sourceHeadline,
      displayHeadline: generateHeadline(story),
      url: story.url,
      source: story.source,
      publishedAt: story.publishedAt || new Date().toISOString(),
      fetchedAt: story.fetchedAt,
      section: story.section,
      labels: story.labels,
      score: 0,
      storyClass: story.storyClass,
      linkTreatment: "NORMAL" as const
    })),
    masthead: {
      title: "DIRIGO REPORT",
      subtitle: "Maine News that Matters • Updated hourly",
      mode: "STORY_FIRST" as const
    },
    secondarySplash: topStories.slice(5, 10).map(story => ({
      storyId: story.id,
      sourceHeadline: story.sourceHeadline,
      displayHeadline: generateHeadline(story),
      url: story.url,
      source: story.source,
      publishedAt: story.publishedAt || new Date().toISOString(),
      fetchedAt: story.fetchedAt,
      section: story.section,
      labels: story.labels,
      score: 0,
      storyClass: story.storyClass,
      linkTreatment: "NORMAL" as const
    })),
    columns: {
      left: {
        title: "SOUTHERN MAINE",
        stories: topStories
          .filter(s => s.editorialSection === "SOUTHERN_MAINE" || s.editorialSection === "FRONT_PAGE")
          .slice(0, 20)
          .map(story => ({
            storyId: story.id,
            sourceHeadline: story.sourceHeadline,
            displayHeadline: generateHeadline(story),
            url: story.url,
            source: story.source,
            publishedAt: story.publishedAt || new Date().toISOString(),
            fetchedAt: story.fetchedAt,
            section: story.section,
            labels: story.labels,
            score: 0,
            storyClass: story.storyClass,
            linkTreatment: "NORMAL" as const,
            editorialSection: story.editorialSection
          }))
      },
      center: {
        title: "CENTRAL & NORTHERN MAINE",
        stories: topStories
          .filter(s => s.editorialSection === "CENTRAL_MAINE" || s.editorialSection === "BANGOR_NORTHERN_MAINE" || s.editorialSection === "MIDCOAST")
          .slice(0, 20)
          .map(story => ({
            storyId: story.id,
            sourceHeadline: story.sourceHeadline,
            displayHeadline: generateHeadline(story),
            url: story.url,
            source: story.source,
            publishedAt: story.publishedAt || new Date().toISOString(),
            fetchedAt: story.fetchedAt,
            section: story.section,
            labels: story.labels,
            score: 0,
            storyClass: story.storyClass,
            linkTreatment: "NORMAL" as const,
            editorialSection: story.editorialSection
          }))
      },
      right: {
        title: "STATEHOUSE & COURTS",
        stories: topStories
          .filter(s => s.editorialSection === "AUGUSTA_STATEHOUSE" || s.editorialSection === "COURTS_COPS" || s.editorialSection === "WEATHER_POWER")
          .slice(0, 15)
          .map(story => ({
            storyId: story.id,
            sourceHeadline: story.sourceHeadline,
            displayHeadline: generateHeadline(story),
            url: story.url,
            source: story.source,
            publishedAt: story.publishedAt || new Date().toISOString(),
            fetchedAt: story.fetchedAt,
            section: story.section,
            labels: story.labels,
            score: 0,
            storyClass: story.storyClass,
            linkTreatment: "NORMAL" as const,
            editorialSection: story.editorialSection
          }))
      }
    }
  };

  // Write current.json
  const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');
  fs.writeFileSync(currentPath, JSON.stringify(edition, null, 2));
  console.log(`✓ Saved live edition to ${currentPath}`);

  console.log('\n=== Live Edition Published ===');
  console.log(`Stories: ${topStories.length}`);
  console.log(`Sources: ${sources.size}`);
  console.log(`All stories have real URLs ✓`);
}

main();

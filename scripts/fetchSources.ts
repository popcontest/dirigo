import Parser from 'rss-parser';
import fs from 'fs';
import path from 'path';

// ============================================================================
// Types
// ============================================================================

interface SourceConfig {
  id: string;
  name: string;
  homepage: string;
  feedUrl?: string;
  type: 'rss' | 'atom' | 'json' | 'weather_alert' | 'manual';
  defaultSection: string;
  trustLevel: number;
  enabled: boolean;
  paywallLikely: boolean;
  notes?: string;
}

interface SourcesJson {
  sources: SourceConfig[];
}

interface RawFetchedItem {
  sourceId: string;
  sourceName: string;
  sourceType: string;
  sourceUrl: string;
  headline: string;
  url: string;
  publishedAt?: string;
  fetchedAt: string;
  summary?: string;
  rawCategory?: string;
}

interface SourceStatus {
  lastFetchAt: string;
  lastSuccessAt?: string;
  consecutiveFailures: number;
  lastError?: string;
}

interface SourceStatusJson {
  sources: Record<string, SourceStatus>;
  updatedAt: string;
}

// ============================================================================
// Constants
// ============================================================================

const CONTENT_DIR = path.join(process.cwd(), 'content');
const CONFIG_PATH = path.join(CONTENT_DIR, 'config', 'sources.json');
const INBOX_DIR = path.join(CONTENT_DIR, 'inbox');
const GENERATED_DIR = path.join(CONTENT_DIR, 'generated');
const SOURCE_STATUS_PATH = path.join(GENERATED_DIR, 'source-status.json');

const parser = new Parser({
  timeout: 10000,
  customFields: {
    item: [
      ['summary', 'summary'],
      ['content:encoded', 'content'],
      ['description', 'description']
    ]
  }
});

// ============================================================================
// File Operations
// ============================================================================

function loadSources(): SourceConfig[] {
  try {
    const content = fs.readFileSync(CONFIG_PATH, 'utf-8');
    const data: SourcesJson = JSON.parse(content);
    return data.sources.filter(s => s.enabled);
  } catch (error) {
    throw new Error(`Failed to load sources from ${CONFIG_PATH}: ${error}`);
  }
}

function loadSourceStatus(): SourceStatusJson {
  try {
    if (fs.existsSync(SOURCE_STATUS_PATH)) {
      const content = fs.readFileSync(SOURCE_STATUS_PATH, 'utf-8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.warn(`Failed to load source status, starting fresh: ${error}`);
  }
  return {
    sources: {},
    updatedAt: new Date().toISOString()
  };
}

function saveSourceStatus(status: SourceStatusJson): void {
  try {
    fs.mkdirSync(GENERATED_DIR, { recursive: true });
    fs.writeFileSync(
      SOURCE_STATUS_PATH,
      JSON.stringify(status, null, 2),
      'utf-8'
    );
  } catch (error) {
    throw new Error(`Failed to save source status: ${error}`);
  }
}

function saveFetchedItems(items: RawFetchedItem[]): void {
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
  const hourStr = String(now.getHours()).padStart(2, '0'); // HH

  const hourDir = path.join(INBOX_DIR, dateStr);
  const filePath = path.join(hourDir, `${hourStr}-raw.json`);

  try {
    fs.mkdirSync(hourDir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2), 'utf-8');
    console.log(`✓ Saved ${items.length} items to ${filePath}`);
  } catch (error) {
    throw new Error(`Failed to save fetched items: ${error}`);
  }
}

// ============================================================================
// Source Fetching
// ============================================================================

async function fetchRssSource(source: SourceConfig): Promise<RawFetchedItem[]> {
  if (!source.feedUrl) {
    throw new Error('RSS source missing feedUrl');
  }

  const feed = await parser.parseURL(source.feedUrl);
  const items: RawFetchedItem[] = [];

  for (const item of feed.items) {
    // Extract summary from various fields
    let summary: string | undefined;
    if ('summary' in item && typeof item.summary === 'string') {
      summary = item.summary;
    } else if ('content' in item && typeof item.content === 'string') {
      summary = item.content;
    } else if ('description' in item && typeof item.description === 'string') {
      summary = item.description;
    }

    // Clean up HTML tags from summary
    if (summary) {
      summary = summary.replace(/<[^>]*>/g, '').trim();
      if (summary.length > 500) {
        summary = summary.substring(0, 500) + '...';
      }
    }

    items.push({
      sourceId: source.id,
      sourceName: source.name,
      sourceType: source.type,
      sourceUrl: source.homepage,
      headline: item.title || 'Untitled',
      url: item.link || source.homepage,
      publishedAt: item.pubDate || undefined,
      fetchedAt: new Date().toISOString(),
      summary: summary || undefined,
      rawCategory: item.categories?.join(', ') || undefined
    });
  }

  return items;
}

async function fetchWeatherAlertSource(source: SourceConfig): Promise<RawFetchedItem[]> {
  // Placeholder for weather alert sources
  // In v1, we'll return an empty array
  console.log(`  ⚠ Weather alert source not yet implemented: ${source.name}`);
  return [];
}

async function fetchJsonSource(source: SourceConfig): Promise<RawFetchedItem[]> {
  // Check if this is an AP source that needs special handling
  if (source.homepage.includes('apnews.com')) {
    return await fetchApNews(source);
  }

  // Placeholder for other JSON endpoint sources
  console.log(`  ⚠ JSON source not yet implemented: ${source.name}`);
  return [];
}

async function fetchApNews(source: SourceConfig): Promise<RawFetchedItem[]> {
  // For AP, we'll use mock data in v1 since their RSS requires authentication
  // In v2, we can implement web scraping of apnews.com/hub/maine
  console.log(`  ⊘ Skipping AP source (premium RSS): ${source.name}`);
  return [];
}

async function fetchSource(source: SourceConfig): Promise<{
  source: SourceConfig;
  items: RawFetchedItem[];
  error?: string;
}> {
  try {
    console.log(`\n  Fetching: ${source.name} (${source.type})`);

    let items: RawFetchedItem[] = [];

    switch (source.type) {
      case 'rss':
      case 'atom':
        items = await fetchRssSource(source);
        break;
      case 'weather_alert':
        items = await fetchWeatherAlertSource(source);
        break;
      case 'json':
        items = await fetchJsonSource(source);
        break;
      case 'manual':
        console.log(`  ⊘ Skipping manual source: ${source.name}`);
        return { source, items: [] };
      default:
        throw new Error(`Unknown source type: ${source.type}`);
    }

    console.log(`  ✓ Fetched ${items.length} items from ${source.name}`);
    return { source, items };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`  ✗ Failed to fetch ${source.name}: ${errorMessage}`);

    // For v1, return mock data on failure to allow development to continue
    console.log(`  → Using mock data for ${source.name} (v1 development mode)`);
    return {
      source,
      items: [{
        sourceId: source.id,
        sourceName: source.name,
        sourceType: source.type,
        sourceUrl: source.homepage,
        headline: `[Mock] Sample story from ${source.name}`,
        url: source.homepage,
        publishedAt: new Date().toISOString(),
        fetchedAt: new Date().toISOString(),
        summary: 'This is mock data for development purposes.',
        rawCategory: source.defaultSection
      }],
      error: errorMessage
    };
  }
}

// ============================================================================
// Main Function
// ============================================================================

async function fetchSources(): Promise<void> {
  console.log('=== Dirigo Source Fetcher ===\n');

  try {
    // Load configuration
    console.log('Loading source configuration...');
    const sources = loadSources();
    console.log(`✓ Found ${sources.length} enabled sources\n`);

    // Load source status
    const sourceStatus = loadSourceStatus();

    // Fetch all sources
    const allItems: RawFetchedItem[] = [];
    const now = new Date().toISOString();

    for (const source of sources) {
      const result = await fetchSource(source);
      allItems.push(...result.items);

      // Update source status
      const status: SourceStatus = {
        lastFetchAt: now,
        lastSuccessAt: result.error ? sourceStatus.sources[source.id]?.lastSuccessAt : now,
        consecutiveFailures: result.error
          ? (sourceStatus.sources[source.id]?.consecutiveFailures || 0) + 1
          : 0,
        lastError: result.error
      };

      sourceStatus.sources[source.id] = status;
    }

    // Save fetched items to inbox
    console.log(`\n✓ Total items fetched: ${allItems.length}`);
    saveFetchedItems(allItems);

    // Update source status
    sourceStatus.updatedAt = now;
    saveSourceStatus(sourceStatus);
    console.log(`✓ Updated source status`);

    console.log('\n=== Fetch Complete ===');

  } catch (error) {
    console.error('\n✗ Fatal error during fetch:', error);
    process.exit(1);
  }
}

// ============================================================================
// Entry Point
// ============================================================================

if (require.main === module) {
  fetchSources().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

export { fetchSources, RawFetchedItem, SourceConfig };

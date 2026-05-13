import fs from 'fs';
import path from 'path';

// ============================================================================
// Types
// ============================================================================

interface DedupedStory {
  id: string;
  sourceHeadline: string;
  url: string;
  canonicalUrl: string;
  source: string;
  sourceId: string;
  sourceType: string;
  publishedAt?: string;
  fetchedAt: string;
  summary?: string;
  rawCategory?: string;
  initialSectionHint?: string;
  imageUrl?: string;
  dedupeMetadata: {
    duplicatesRemoved: number;
    duplicateSources: string[];
    dedupeReason?: string;
    keptAs: 'primary' | 'alternate';
  };
}

interface ClusteredStory extends DedupedStory {
  storyClusterId?: string;
}

interface StoryCluster {
  clusterId: string;
  leadStoryId: string;
  storyIds: string[];
  topic: string;
  storyClass?: string;
  isDeveloping: boolean;
  clusterScore: number;
  reason: string;
}

interface ClusteringStats {
  totalProcessed: number;
  clustersCreated: number;
  storiesClustered: number;
  standaloneStories: number;
}

// ============================================================================
// Constants
// ============================================================================

const CONTENT_DIR = path.join(process.cwd(), 'content');
const INBOX_DIR = path.join(CONTENT_DIR, 'inbox');

// Maine locations for entity extraction
const MAINE_LOCATIONS = [
  'Augusta', 'Portland', 'Bangor', 'Lewiston', 'Auburn',
  'South Portland', 'Biddeford', 'Sanford', 'Brunswick', 'Scarborough',
  'Saco', ' Westbrook', 'Waterville', 'Winslow', 'Presque Isle',
  'Brewer', 'Ellsworth', 'Belfast', 'Camden', 'Rockport',
  'Rockland', 'Bar Harbor', 'Kittery', 'York', 'Old Orchard Beach',
  'Bangor', 'Orono', 'Farmington', 'Waterville', 'Augusta',
  'Cape Elizabeth', 'Falmouth', 'Cumberland', 'North Yarmouth', 'Yarmouth',
  'Freeport', 'Brunswick', 'Topsham', 'Bath', 'Wiscasset',
  'Boothbay', 'Rockport', 'Camden', 'Lincoln', 'Jackman',
  'Rangeley', 'Kingfield', 'Sugarloaf', 'Sunday River', 'Bethel',
  'Gorham', 'Windham', 'Standish', 'Buxton', 'Hollis',
  'Ken nebunk', 'Kennebunkport', 'Wells', 'Ogunquit', 'York',
  'Ellsworth', 'Bar Harbor', 'Mount Desert Island', 'Acadia',
  'Aroostook', 'Penobscot', 'Hancock', 'Washington', 'Knox',
  'Lincoln', 'Kennebec', 'Somerset', 'Piscataquis', 'Franklin',
  'Oxford', 'Androscoggin', 'Sagadahoc', 'York', 'Cumberland',
];

// Maine organizations and government bodies
const MAINE_ORGANIZATIONS = [
  'City Council', 'Town Council', 'School Board', 'Board of Education',
  'Maine Legislature', 'Maine House', 'Maine Senate', 'Governor',
  'Maine Congress', 'Senate', 'House of Representatives',
  'Maine Department of', 'Maine DOT', 'Maine CDC', 'Maine CDC',
  'Maine Public', 'Maine Public Broadcasting', 'MPBN',
  'University of Maine', 'UMaine', 'Maine Maritime Academy',
  'Bowdoin College', 'Bates College', 'Colby College',
  'Community College', 'Maine Community College System',
  'Maine Medical Center', 'Northern Light Health', 'MaineHealth',
  'Bangor Savings Bank', 'Bank of America', 'TD Bank',
  'Idexx', 'WEX Inc', 'L.L.Bean', 'Hannaford', 'Bangor Daily News',
  'Portland Press Herald', 'Forecaster', 'Mainebiz',
];

// Topic keywords
const TOPIC_KEYWORDS = {
  politics: [
    'election', 'campaign', 'vote', 'ballot', 'candidate', 'referendum',
    'senator', 'representative', 'congress', 'legislature', 'governor',
    'mayor', 'councilor', 'primary', 'general election', 'poll',
  ],
  government: [
    'budget', 'tax', 'funding', 'appropriation', 'municipal', 'town meeting',
    'city council', 'town council', 'school board', 'ordinance', 'resolution',
    'policy', 'regulation', 'zoning', 'permit', 'license',
  ],
  education: [
    'school', 'teacher', 'student', 'education', 'university', 'college',
    'school board', 'superintendent', 'principal', 'classroom', 'curriculum',
    'tuition', 'graduation', 'diploma', 'semester', 'academic',
  ],
  crime: [
    'arrest', 'charge', 'court', 'judge', 'jury', 'verdict', 'sentencing',
    'plea', 'indictment', 'investigation', 'police', 'sheriff', 'drug',
    'assault', 'theft', 'fraud', 'homicide', 'murder', 'manslaughter',
  ],
  environment: [
    'environment', 'climate', 'pollution', 'conservation', 'wildlife',
    'forest', 'river', 'lake', 'ocean', 'coast', 'bay', 'mountain',
    'emissions', 'renewable energy', 'solar', 'wind', 'dam',
  ],
  weather: [
    'storm', 'hurricane', 'flood', 'blizzard', 'snow', 'rain', 'wind',
    'temperature', 'forecast', 'weather service', 'national weather service',
  ],
  economy: [
    'economy', 'economic', 'business', 'company', 'industry', 'market',
    'employment', 'unemployment', 'jobs', 'wage', 'salary', 'inflation',
    'housing market', 'real estate', 'development', 'construction',
  ],
  health: [
    'health', 'hospital', 'medical', 'doctor', 'nurse', 'patient',
    'treatment', 'vaccine', 'vaccination', 'disease', 'virus',
    'opioid', 'overdose', 'mental health', 'healthcare',
  ],
  sports: [
    'sports', 'game', 'team', 'player', 'coach', 'season', 'tournament',
    'championship', 'league', 'basketball', 'baseball', 'football',
    'hockey', 'soccer', 'lacrosse', 'track', 'field',
  ],
  transportation: [
    'road', 'highway', 'bridge', 'intersection', 'traffic', 'accident',
    'crash', 'collision', 'department of transportation', 'DOT',
    'plane', 'airport', 'flight', 'pilot', 'airline',
  ],
};

// ============================================================================
// File Operations
// ============================================================================

function loadDedupedItems(hourPath: string): DedupedStory[] {
  try {
    const content = fs.readFileSync(hourPath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    throw new Error(`Failed to load deduped items from ${hourPath}: ${error}`);
  }
}

function saveClusteredItems(
  hourDir: string,
  hour: string,
  items: ClusteredStory[]
): void {
  const filePath = path.join(hourDir, `${hour}-clustered.json`);

  try {
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2), 'utf-8');
    console.log(`✓ Saved ${items.length} clustered items to ${filePath}`);
  } catch (error) {
    throw new Error(`Failed to save clustered items: ${error}`);
  }
}

function saveClusters(
  hourDir: string,
  hour: string,
  clusters: StoryCluster[]
): void {
  const filePath = path.join(hourDir, `${hour}-clusters.json`);

  try {
    fs.writeFileSync(filePath, JSON.stringify(clusters, null, 2), 'utf-8');
    console.log(`✓ Saved ${clusters.length} clusters to ${filePath}`);
  } catch (error) {
    throw new Error(`Failed to save clusters: ${error}`);
  }
}

// ============================================================================
// Entity and Keyword Extraction
// ============================================================================

/**
 * Extract Maine locations from text
 */
function extractLocations(text: string): string[] {
  const found: string[] = [];
  const lowerText = text.toLowerCase();

  for (const location of MAINE_LOCATIONS) {
    if (lowerText.includes(location.toLowerCase())) {
      found.push(location);
    }
  }

  return found;
}

/**
 * Extract organizations from text
 */
function extractOrganizations(text: string): string[] {
  const found: string[] = [];
  const lowerText = text.toLowerCase();

  for (const org of MAINE_ORGANIZATIONS) {
    if (lowerText.includes(org.toLowerCase())) {
      found.push(org);
    }
  }

  return found;
}

/**
 * Extract topic keywords from text
 */
function extractTopics(text: string): string[] {
  const found: string[] = [];
  const lowerText = text.toLowerCase();

  for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS)) {
    for (const keyword of keywords) {
      if (lowerText.includes(keyword.toLowerCase())) {
        found.push(topic);
        break; // Only count each topic once
      }
    }
  }

  return found;
}

/**
 * Extract named entities from a story
 */
function extractEntities(story: DedupedStory): {
  locations: string[];
  organizations: string[];
  topics: string[];
} {
  const text = `${story.sourceHeadline} ${story.summary || ''}`.toLowerCase();

  return {
    locations: extractLocations(text),
    organizations: extractOrganizations(text),
    topics: extractTopics(text),
  };
}

// ============================================================================
// Similarity Calculation
// ============================================================================

/**
 * Calculate entity overlap between two stories
 */
function calculateEntityOverlap(
  entities1: ReturnType<typeof extractEntities>,
  entities2: ReturnType<typeof extractEntities>
): number {
  let overlap = 0;

  // Location overlap
  const locationIntersection = entities1.locations.filter(l =>
    entities2.locations.some(l2 => l2.toLowerCase() === l.toLowerCase())
  );
  overlap += locationIntersection.length * 3; // Weight locations heavily

  // Organization overlap
  const orgIntersection = entities1.organizations.filter(o =>
    entities2.organizations.some(o2 => o2.toLowerCase() === o.toLowerCase())
  );
  overlap += orgIntersection.length * 4; // Weight organizations most heavily

  // Topic overlap
  const topicIntersection = entities1.topics.filter(t =>
    entities2.topics.some(t2 => t2 === t)
  );
  overlap += topicIntersection.length * 2; // Weight topics moderately

  return overlap;
}

/**
 * Calculate headline similarity (simple word overlap)
 */
function calculateHeadlineSimilarity(headline1: string, headline2: string): number {
  const words1 = new Set(headline1.toLowerCase().split(/\s+/));
  const words2 = new Set(headline2.toLowerCase().split(/\s+/));

  const intersection = new Set([...words1].filter(w => words2.has(w)));
  const union = new Set([...words1, ...words2]);

  if (union.size === 0) return 0;

  return intersection.size / union.size;
}

/**
 * Check if two stories should be clustered together
 */
function shouldCluster(
  story1: DedupedStory,
  story2: DedupedStory,
  entities1: ReturnType<typeof extractEntities>,
  entities2: ReturnType<typeof extractEntities>
): boolean {
  // High entity overlap (same event/location/people)
  const entityOverlap = calculateEntityOverlap(entities1, entities2);
  if (entityOverlap >= 5) {
    return true;
  }

  // Same location + same topic
  const locationOverlap = entities1.locations.filter(l =>
    entities2.locations.some(l2 => l2.toLowerCase() === l.toLowerCase())
  );
  const topicOverlap = entities1.topics.filter(t =>
    entities2.topics.some(t2 => t2 === t)
  );

  if (locationOverlap.length > 0 && topicOverlap.length > 0) {
    return true;
  }

  // High headline similarity
  const headlineSimilarity = calculateHeadlineSimilarity(
    story1.sourceHeadline,
    story2.sourceHeadline
  );
  if (headlineSimilarity > 0.6) {
    return true;
  }

  return false;
}

// ============================================================================
// Lead Story Selection
// ============================================================================

/**
 * Select the lead story from a cluster
 * Prefers stories from higher-trust sources with more complete metadata
 */
function selectLeadStory(stories: DedupedStory[]): DedupedStory {
  if (stories.length === 1) {
    return stories[0];
  }

  // Score stories based on multiple factors
  const scored = stories.map(story => {
    let score = 0;

    // Prefer stories with published date
    if (story.publishedAt) {
      score += 20;
    }

    // Prefer stories with summary
    if (story.summary && story.summary.length > 50) {
      score += 15;
    }

    // Prefer stories with image
    if (story.imageUrl) {
      score += 10;
    }

    // Prefer stories with more sources covering (dedupeMetadata)
    score += story.dedupeMetadata.duplicatesRemoved * 5;

    // Prefer stories from certain sources (simple heuristic)
    const highTrustSources = ['Bangor Daily News', 'Portland Press Herald', 'Maine Public'];
    if (highTrustSources.includes(story.source)) {
      score += 10;
    }

    // Prefer more recent stories
    if (story.publishedAt) {
      const pubDate = new Date(story.publishedAt).getTime();
      score += Math.max(0, 10000 - (Date.now() - pubDate) / 1000 / 60); // Decay over minutes
    }

    return { story, score };
  });

  // Sort by score descending and return the top story
  scored.sort((a, b) => b.score - a.score);
  return scored[0].story;
}

// ============================================================================
// Cluster Reason Generation
// ============================================================================

/**
 * Generate a human-readable reason for clustering
 */
function generateClusterReason(
  stories: DedupedStory[],
  entities: ReturnType<typeof extractEntities>[]
): string {
  const reasons: string[] = [];

  // Check for location overlap
  const allLocations = new Set(entities.flatMap(e => e.locations));
  if (allLocations.size > 0) {
    const locations = Array.from(allLocations).slice(0, 2).join(', ');
    reasons.push(`shared location${allLocations.size > 1 ? 's' : ''}: ${locations}`);
  }

  // Check for organization overlap
  const allOrgs = new Set(entities.flatMap(e => e.organizations));
  if (allOrgs.size > 0) {
    const orgs = Array.from(allOrgs).slice(0, 2).join(', ');
    reasons.push(`shared organization${allOrgs.size > 1 ? 's' : ''}: ${orgs}`);
  }

  // Check for topic overlap
  const allTopics = new Set(entities.flatMap(e => e.topics));
  if (allTopics.size > 0) {
    const topics = Array.from(allTopics).slice(0, 2).join(', ');
    reasons.push(`shared topic${allTopics.size > 1 ? 's' : ''}: ${topics}`);
  }

  if (reasons.length === 0) {
    return 'similar headline content';
  }

  return reasons.join('; ');
}

/**
 * Extract cluster topic from headlines
 */
function extractClusterTopic(stories: DedupedStory[]): string {
  // Combine headlines and extract most common significant words
  const allHeadlines = stories.map(s => s.sourceHeadline).join(' ').toLowerCase();
  const words = allHeadlines.split(/\s+/);

  // Filter out common words
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'be',
    'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will',
    'would', 'should', 'could', 'may', 'might', 'must', 'shall', 'can',
    'maine', 'new', 'old', 'first', 'last', 'after', 'before', 'more', 'less',
  ]);

  const significantWords = words.filter(w => w.length > 3 && !stopWords.has(w));

  // Count word frequency
  const wordCounts = new Map<string, number>();
  for (const word of significantWords) {
    wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
  }

  // Get most common word
  let topWord = '';
  let maxCount = 0;
  for (const [word, count] of wordCounts.entries()) {
    if (count > maxCount) {
      maxCount = count;
      topWord = word;
    }
  }

  return topWord || 'general';
}

/**
 * Determine if cluster is developing (breaking news)
 */
function isDevelopingCluster(stories: DedupedStory[]): boolean {
  // 3+ stories indicates active/developing situation
  if (stories.length >= 3) {
    return true;
  }

  // Recent updates within last hour
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;

  const recentStories = stories.filter(s => {
    if (s.publishedAt) {
      const pubTime = new Date(s.publishedAt).getTime();
      return pubTime > oneHourAgo;
    }
    return false;
  });

  return recentStories.length >= 2;
}

// ============================================================================
// Clustering Logic
// ============================================================================

function clusterStories(
  items: DedupedStory[]
): { clustered: ClusteredStory[]; clusters: StoryCluster[]; stats: ClusteringStats } {
  const clustered: ClusteredStory[] = [];
  const clusters: StoryCluster[] = [];
  const processed = new Set<string>();
  const stats: ClusteringStats = {
    totalProcessed: items.length,
    clustersCreated: 0,
    storiesClustered: 0,
    standaloneStories: 0,
  };

  console.log(`\nProcessing ${items.length} deduped items...\n`);

  // Extract entities for all items once
  const entityMap = new Map<string, ReturnType<typeof extractEntities>>();
  for (const item of items) {
    entityMap.set(item.id, extractEntities(item));
  }

  // Build clusters
  for (const item of items) {
    if (processed.has(item.id)) {
      continue;
    }

    const entities = entityMap.get(item.id)!;
    const clusterMembers: DedupedStory[] = [item];
    processed.add(item.id);

    // Find related stories
    for (const other of items) {
      if (other.id === item.id || processed.has(other.id)) {
        continue;
      }

      const otherEntities = entityMap.get(other.id)!;

      if (shouldCluster(item, other, entities, otherEntities)) {
        clusterMembers.push(other);
        processed.add(other.id);
      }
    }

    // Create cluster if we have multiple stories
    if (clusterMembers.length > 1) {
      const leadStory = selectLeadStory(clusterMembers);
      const clusterId = leadStory.id;
      const memberEntities = clusterMembers.map(m => entityMap.get(m.id)!);

      const cluster: StoryCluster = {
        clusterId,
        leadStoryId: leadStory.id,
        storyIds: clusterMembers.map(s => s.id),
        topic: extractClusterTopic(clusterMembers),
        storyClass: undefined, // Will be determined in Task 2.5
        isDeveloping: isDevelopingCluster(clusterMembers),
        clusterScore: 0, // Will be calculated in Task 2.6
        reason: generateClusterReason(clusterMembers, memberEntities),
      };

      clusters.push(cluster);
      stats.clustersCreated++;
      stats.storiesClustered += clusterMembers.length;

      console.log(
        `  → Cluster ${clusterId}: ${clusterMembers.length} stories about "${cluster.topic}"`
      );
      console.log(`    Reason: ${cluster.reason}`);

      // Add clustered stories with clusterId
      for (const member of clusterMembers) {
        clustered.push({
          ...member,
          storyClusterId: clusterId,
        });
      }
    } else {
      // Standalone story
      clustered.push({
        ...item,
        storyClusterId: undefined,
      });
      stats.standaloneStories++;
    }
  }

  return { clustered, clusters, stats };
}

// ============================================================================
// Command Line Interface
// ============================================================================

interface ClusterArgs {
  hour?: string;
}

function parseArgs(): ClusterArgs {
  const args = process.argv.slice(2);
  const result: ClusterArgs = {};

  for (const arg of args) {
    if (arg.startsWith('--hour=')) {
      result.hour = arg.split('=')[1];
    }
  }

  return result;
}

/**
 * Get the latest hour directory
 */
function getLatestHour(): { dateDir: string; hour: string; hourPath: string } {
  const dateDirs = fs.readdirSync(INBOX_DIR)
    .filter(name => name.match(/^\d{4}-\d{2}-\d{2}$/))
    .sort()
    .reverse();

  if (dateDirs.length === 0) {
    throw new Error('No date directories found in inbox');
  }

  const latestDate = dateDirs[0];
  const dateDir = path.join(INBOX_DIR, latestDate);

  const hourFiles = fs.readdirSync(dateDir)
    .filter(name => name.match(/^\d{2}-deduped\.json$/))
    .sort()
    .reverse();

  if (hourFiles.length === 0) {
    throw new Error(`No deduped files found in ${dateDir}`);
  }

  const latestHourFile = hourFiles[0];
  const hour = latestHourFile.split('-')[0];
  const hourPath = path.join(dateDir, latestHourFile);

  return { dateDir, hour, hourPath };
}

/**
 * Get a specific hour directory
 */
function getSpecificHour(hour: string): { dateDir: string; hour: string; hourPath: string } {
  // Parse hour format: YYYY-MM-DD-HH
  const match = hour.match(/^(\d{4}-\d{2}-\d{2})-(\d{2})$/);
  if (!match) {
    throw new Error(`Invalid hour format: ${hour}. Expected: YYYY-MM-DD-HH`);
  }

  const dateStr = match[1];
  const hourStr = match[2];
  const dateDir = path.join(INBOX_DIR, dateStr);
  const hourPath = path.join(dateDir, `${hourStr}-deduped.json`);

  if (!fs.existsSync(hourPath)) {
    throw new Error(`Deduped file not found: ${hourPath}`);
  }

  return { dateDir, hour: hourStr, hourPath };
}

// ============================================================================
// Main Function
// ============================================================================

async function clusterStoriesMain(): Promise<void> {
  console.log('=== Dirigo Story Clusterer ===\n');

  try {
    // Parse command line arguments
    const args = parseArgs();

    // Determine which hour to process
    let { dateDir, hour, hourPath } = args.hour
      ? getSpecificHour(args.hour)
      : getLatestHour();

    console.log(`Processing: ${hourPath}\n`);

    // Load deduped items
    console.log('Loading deduped items...');
    const dedupedItems = loadDedupedItems(hourPath);
    console.log(`✓ Loaded ${dedupedItems.length} deduped items\n`);

    // Cluster stories
    const { clustered, clusters, stats } = clusterStories(dedupedItems);

    // Save clustered items
    console.log('\nSaving clustered items...');
    saveClusteredItems(dateDir, hour, clustered);

    // Save clusters
    console.log('\nSaving clusters...');
    saveClusters(dateDir, hour, clusters);

    // Print statistics
    console.log('\n=== Clustering Statistics ===');
    console.log(`Total processed: ${stats.totalProcessed}`);
    console.log(`Clusters created: ${stats.clustersCreated}`);
    console.log(`Stories in clusters: ${stats.storiesClustered}`);
    console.log(`Standalone stories: ${stats.standaloneStories}`);

    console.log('\n=== Clustering Complete ===');

  } catch (error) {
    console.error('\n✗ Fatal error during clustering:', error);
    process.exit(1);
  }
}

// ============================================================================
// Entry Point
// ============================================================================

if (require.main === module) {
  clusterStoriesMain().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

export {
  clusterStoriesMain,
  ClusteredStory,
  StoryCluster,
  extractEntities,
  shouldCluster,
};

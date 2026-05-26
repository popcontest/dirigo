import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface ScoredStory {
  id: string;
  sourceHeadline: string;
  displayHeadline?: string;
  url: string;
  source: string;
  publishedAt?: string;
  fetchedAt: string;
  section?: string;
  labels: string[];
  score: number;
  storyClass: string;
  summary?: string;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q')?.toLowerCase() || '';
    const limit = parseInt(searchParams.get('limit') || '20');

    if (!query || query.length < 2) {
      return NextResponse.json({ stories: [], error: 'Query too short' }, { status: 400 });
    }

    const fs = await import('fs');
    const path = await import('path');

    // Get current edition stories
    const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');
    let allStories: ScoredStory[] = [];

    if (fs.existsSync(currentPath)) {
      const currentData = fs.readFileSync(currentPath, 'utf8');
      const current = JSON.parse(currentData);

      // Extract stories from splash and secondary splash
      if (current.splash) {
        allStories.push({
          id: current.splash.storyId,
          sourceHeadline: current.splash.sourceHeadline,
          displayHeadline: current.splash.displayHeadline,
          url: current.splash.url,
          source: current.splash.source,
          publishedAt: current.splash.publishedAt,
          fetchedAt: current.splash.fetchedAt,
          section: current.splash.section,
          labels: current.splash.labels || [],
          score: current.splash.score,
          storyClass: current.splash.storyClass,
          summary: current.splash.summary
        });
      }

      if (current.secondarySplash) {
        current.secondarySplash.forEach((story: any) => {
          allStories.push({
            id: story.storyId,
            sourceHeadline: story.sourceHeadline,
            displayHeadline: story.displayHeadline,
            url: story.url,
            source: story.source,
            publishedAt: story.publishedAt,
            fetchedAt: story.fetchedAt,
            section: story.section,
            labels: story.labels || [],
            score: story.score,
            storyClass: story.storyClass,
            summary: story.summary
          });
        });
      }

      // Extract from columns
      if (current.columns) {
        ['left', 'center', 'right'].forEach(col => {
          current.columns[col].forEach((section: any) => {
            section.stories.forEach((story: any) => {
              allStories.push({
                id: story.storyId,
                sourceHeadline: story.sourceHeadline,
                displayHeadline: story.displayHeadline,
                url: story.url,
                source: story.source,
                publishedAt: story.publishedAt,
                fetchedAt: story.fetchedAt,
                section: story.section,
                labels: story.labels || [],
                score: story.score,
                storyClass: story.storyClass,
                summary: story.summary
              });
            });
          });
        });
      }
    }

    // Search through stories
    const results = allStories
      .filter(story => {
        const headlineMatch = story.displayHeadline?.toLowerCase().includes(query) ||
                            story.sourceHeadline.toLowerCase().includes(query);
        const sourceMatch = story.source.toLowerCase().includes(query);
        const labelMatch = story.labels.some((label: string) => label.toLowerCase().includes(query));
        const summaryMatch = story.summary?.toLowerCase().includes(query);

        return headlineMatch || sourceMatch || labelMatch || summaryMatch;
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return NextResponse.json({
      stories: results,
      query,
      total: results.length
    }, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    });
  } catch (error) {
    console.error('Error searching stories:', error);
    return NextResponse.json({ error: 'Search failed', stories: [] }, { status: 500 });
  }
}

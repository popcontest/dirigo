import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface AnalyticsEvent {
  type: 'pageview' | 'story_click' | 'search';
  timestamp: string;
  data: {
    path?: string;
    storyId?: string;
    source?: string;
    query?: string;
  };
}

const ANALYTICS_FILE = path.join(process.cwd(), 'content', 'generated', 'analytics.jsonl');
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

async function appendEvent(event: AnalyticsEvent) {
  try {
    // Check file size
    try {
      const stats = await fs.stat(ANALYTICS_FILE);
      if (stats.size > MAX_FILE_SIZE) {
        // Archive old file and start new
        const archivePath = ANALYTICS_FILE.replace('.jsonl', `-${Date.now()}.jsonl`);
        await fs.rename(ANALYTICS_FILE, archivePath);
      }
    } catch (e) {
      // File doesn't exist yet, that's fine
    }

    // Append event
    const line = JSON.stringify(event) + '\n';
    await fs.appendFile(ANALYTICS_FILE, line);
  } catch (error) {
    console.error('Error writing analytics:', error);
  }
}

export async function POST(request: Request) {
  try {
    const event: AnalyticsEvent = await request.json();

    // Validate event
    if (!event.type || !event.timestamp) {
      return NextResponse.json({ error: 'Invalid event' }, { status: 400 });
    }

    // Append to analytics log
    await appendEvent(event);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Analytics error:', error);
    return NextResponse.json({ error: 'Analytics failed' }, { status: 500 });
  }
}

export async function GET() {
  try {
    // Return basic analytics stats (for admin use)
    const data = await fs.readFile(ANALYTICS_FILE, 'utf-8');
    const lines = data.split('\n').filter(Boolean);

    const stats = {
      totalEvents: lines.length,
      pageviews: 0,
      storyClicks: 0,
      searches: 0
    };

    lines.forEach(line => {
      try {
        const event: AnalyticsEvent = JSON.parse(line);
        switch (event.type) {
          case 'pageview':
            stats.pageviews++;
            break;
          case 'story_click':
            stats.storyClicks++;
            break;
          case 'search':
            stats.searches++;
            break;
        }
      } catch (e) {
        // Skip invalid lines
      }
    });

    return NextResponse.json(stats);
  } catch (error) {
    return NextResponse.json({ error: 'No analytics data' }, { status: 404 });
  }
}

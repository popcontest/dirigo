import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { join } from 'path';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Try to find the most recent hourly scored file
    const contentDir = join(process.cwd(), 'content');
    const scoredPath = join(contentDir, 'generated', 'HH-scored.json');

    const data = await readFile(scoredPath, 'utf-8');
    const stories = JSON.parse(data);

    return NextResponse.json(stories);
  } catch (error) {
    console.error('Error loading scored stories:', error);
    return NextResponse.json(
      { error: 'Failed to load scored stories', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

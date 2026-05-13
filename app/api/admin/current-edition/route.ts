import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { join } from 'path';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const contentDir = join(process.cwd(), 'content');
    const currentPath = join(contentDir, 'generated', 'current.json');

    const data = await readFile(currentPath, 'utf-8');
    const edition = JSON.parse(data);

    return NextResponse.json(edition);
  } catch (error) {
    console.error('Error loading current edition:', error);
    return NextResponse.json(
      { error: 'Failed to load current edition', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

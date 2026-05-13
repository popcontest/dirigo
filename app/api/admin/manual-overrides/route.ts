import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { join } from 'path';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const contentDir = join(process.cwd(), 'content');
    const overridesPath = join(contentDir, 'manual', 'overrides.json');

    const data = await readFile(overridesPath, 'utf-8');
    const overrides = JSON.parse(data);

    return NextResponse.json(overrides);
  } catch (error) {
    console.error('Error loading manual overrides:', error);
    return NextResponse.json(
      { error: 'Failed to load manual overrides', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

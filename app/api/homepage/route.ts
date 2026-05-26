import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const fs = await import('fs');
    const path = await import('path');

    const filePath = path.join(process.cwd(), 'content', 'generated', 'current.json');
    const fileContents = fs.readFileSync(filePath, 'utf8');
    const edition = JSON.parse(fileContents);

    return NextResponse.json(edition, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    });
  } catch (error) {
    console.error('Error reading homepage edition:', error);
    return NextResponse.json({ error: 'Failed to load edition' }, { status: 500 });
  }
}

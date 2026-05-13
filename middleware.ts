import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  const url = request.nextUrl;

  // Restrict admin-preview to localhost only
  if (url.pathname.startsWith('/admin-preview')) {
    const host = request.headers.get('host') || '';
    const isLocalhost = host.startsWith('localhost') ||
                        host.startsWith('127.0.0.1') ||
                        host.startsWith('[::1]');

    if (!isLocalhost) {
      return new NextResponse(
        'Access Denied: This page is only accessible from localhost for security reasons.',
        { status: 403 }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/admin-preview/:path*',
};

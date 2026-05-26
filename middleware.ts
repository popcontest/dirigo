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

  // Force dynamic rendering for homepage - prevent static caching
  if (url.pathname === '/') {
    const response = NextResponse.next();
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin-preview/:path*', '/'],
};

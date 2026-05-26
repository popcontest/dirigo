/**
 * Simple analytics tracking
 * Logs page views and story clicks without external dependencies
 */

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

// Track page view
export function trackPageView() {
  if (typeof window === 'undefined') return;

  const event: AnalyticsEvent = {
    type: 'pageview',
    timestamp: new Date().toISOString(),
    data: {
      path: window.location.pathname
    }
  };

  // Send to analytics endpoint (fire and forget)
  fetch('/api/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event)
  }).catch(() => {
    // Silently fail - analytics shouldn't break the app
  });
}

// Track story click
export function trackStoryClick(storyId: string, source: string) {
  if (typeof window === 'undefined') return;

  const event: AnalyticsEvent = {
    type: 'story_click',
    timestamp: new Date().toISOString(),
    data: {
      storyId,
      source
    }
  };

  fetch('/api/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event)
  }).catch(() => {});
}

// Track search
export function trackSearch(query: string, resultCount: number) {
  if (typeof window === 'undefined') return;

  const event: AnalyticsEvent = {
    type: 'search',
    timestamp: new Date().toISOString(),
    data: {
      query
    }
  };

  fetch('/api/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event)
  }).catch(() => {});
}

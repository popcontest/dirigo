'use client';

import { useEffect, useState } from 'react';
import { trackPageView, trackStoryClick, trackSearch } from '../lib/analytics';

interface Story {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  url: string;
  source: string;
  publishedAt: string;
  section?: string;
  labels?: string[];
  publicNote?: string | null;
  imageUrl?: string | null;
  score: number;
}

interface Section {
  title: string;
  stories: Story[];
}

interface Columns {
  left: Section[];
  center: Section[];
  right: Section[];
}

interface HomepageEdition {
  editionTime: string;
  dateLabel: string;
  updateLabel: string;
  nextUpdateLabel: string;
  mastheadNote: string | null;
  aboveLogo: string | null;
  topStrip: string | null;
  splash: Story;
  secondarySplash: Story[];
  columns: Columns;
}

export default function Home() {
  const [edition, setEdition] = useState<HomepageEdition | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Story[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    async function fetchEdition() {
      try {
        const response = await fetch(`/api/homepage/?_t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache',
          },
        });

        if (!response.ok) throw new Error('Failed to fetch edition');

        const data = await response.json();
        setEdition(data);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching edition:', err);
        setError('Failed to load edition');
        setLoading(false);
      }
    }

    fetchEdition();
    // Refresh every 5 minutes
    const interval = setInterval(fetchEdition, 5 * 60 * 1000);

    // Track page view
    trackPageView();

    return () => clearInterval(interval);
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || searchQuery.length < 2) return;

    setSearchLoading(true);
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
      const data = await response.json();
      setSearchResults(data.stories || []);
      setShowSearch(true);

      // Track search
      trackSearch(searchQuery, data.stories?.length || 0);
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setSearchLoading(false);
    }
  };

  const closeSearch = () => {
    setShowSearch(false);
    setSearchResults([]);
    setSearchQuery('');
  };

  if (loading) {
    return (
      <div style={{minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'white', fontFamily: 'Arial, sans-serif'}}>
        <div style={{textAlign: 'center'}}>
          <h1 style={{fontSize: '32px', fontWeight: 'bold', margin: '10px 0'}}>Dirigo Report</h1>
          <p style={{fontSize: '14px', color: '#000'}}>Loading edition...</p>
        </div>
      </div>
    );
  }

  if (error || !edition) {
    return (
      <div style={{minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'white', fontFamily: 'Arial, sans-serif'}}>
        <div style={{textAlign: 'center'}}>
          <h1 style={{fontSize: '32px', fontWeight: 'bold', margin: '10px 0'}}>Dirigo Report</h1>
          <p style={{fontSize: '14px', color: '#000'}}>{error || 'Failed to load edition'}</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{backgroundColor: 'white', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '11px', lineHeight: '1.4', color: '#000', width: '100%', maxWidth: 'none', margin: 0, padding: '0 8px'}}>
      {/* Header - exactly Drudge style */}
      <div style={{backgroundColor: '#fff', padding: '5px 0', textAlign: 'center'}}>
        <img
          src="/dirigo-logo.jpg"
          alt="DIRIGO REPORT"
          style={{width: '620px', height: 'auto', display: 'block', margin: '0 auto'}}
        />
        <div style={{marginTop: '5px', fontSize: '11px'}}>
          {edition.dateLabel} {edition.updateLabel}
        </div>
      </div>

      {/* Main Content - full width with centered max-width */}
      <div style={{width: '100%', maxWidth: '1480px', margin: '0 auto', textAlign: 'left', paddingTop: '10px'}}>
          {/* Splash */}
          {edition.splash.imageUrl && (
            <div style={{marginBottom: '10px', textAlign: 'center'}}>
              <img
                src={edition.splash.imageUrl}
                alt={edition.splash.displayHeadline}
                style={{maxWidth: '100%', display: 'block', margin: '0 auto'}}
              />
            </div>
          )}
          <div style={{fontSize: '26px', fontWeight: 'bold', lineHeight: '1.3', marginBottom: '8px', textAlign: 'center'}}>
            <a href={edition.splash.url} target="_blank" rel="noopener noreferrer" style={{color: '#000', textDecoration: 'underline'}}>
              {edition.splash.displayHeadline}
            </a>
          </div>
          <div style={{fontSize: '11px', textAlign: 'center', marginBottom: '15px', color: '#666'}}>
            {edition.splash.source}
          </div>

          {/* Secondary splash - stacked vertically */}
          {edition.secondarySplash.map((story) => (
            <div key={story.storyId} style={{marginBottom: '12px'}}>
              {story.imageUrl && (
                <div style={{marginBottom: '5px', textAlign: 'center'}}>
                  <img
                    src={story.imageUrl}
                    alt={story.displayHeadline}
                    style={{maxWidth: '100%', display: 'block', margin: '0 auto'}}
                  />
                </div>
              )}
              <div style={{fontSize: '18px', fontWeight: 'bold', lineHeight: '1.3', textAlign: 'center', marginBottom: '2px'}}>
                <a href={story.url} target="_blank" rel="noopener noreferrer" style={{color: '#000', textDecoration: 'underline'}}>
                  {story.displayHeadline}
                </a>
              </div>
              <div style={{fontSize: '10px', textAlign: 'center', color: '#666'}}>
                {story.source}
              </div>
            </div>
          ))}

          {/* Three columns - asymmetric with dividers */}
          <table cellPadding="2" cellSpacing="0" style={{width: '100%', marginTop: '10px', borderCollapse: 'collapse', borderTop: '1px solid #000'}}>
            <tr>
              <td style={{verticalAlign: 'top', width: '30%', borderLeft: 'none', padding: '0 8px'}}>
                {edition.columns.left.map((section, idx) => (
                  <div key={`left-${idx}`}>
                    <b style={{fontSize: '11px', textTransform: 'uppercase'}}>{section.title.replace(/[^\w\s]/g, '')}</b>
                    <br /><br />
                    {section.stories.map((story) => (
                      <div key={story.storyId} style={{marginBottom: '8px'}}>
                        <a href={story.url} target="_blank" rel="noopener noreferrer" style={{color: '#000', textDecoration: 'underline', fontSize: '11px'}}>
                          {story.displayHeadline}
                        </a>
                        <br />
                        <span style={{fontSize: '9px', color: '#666'}}>
                          {story.source}
                        </span>
                      </div>
                    ))}
                    <br /><br />
                  </div>
                ))}
              </td>
              <td style={{verticalAlign: 'top', width: '45%', borderLeft: '1px solid #999', borderRight: '1px solid #999', padding: '0 8px'}}>
                {edition.columns.center.map((section, idx) => (
                  <div key={`center-${idx}`}>
                    <b style={{fontSize: '11px', textTransform: 'uppercase'}}>{section.title.replace(/[^\w\s]/g, '')}</b>
                    <br /><br />
                    {section.stories.map((story) => (
                      <div key={story.storyId} style={{marginBottom: '8px'}}>
                        <a href={story.url} target="_blank" rel="noopener noreferrer" style={{color: '#000', textDecoration: 'underline', fontSize: '11px'}}>
                          {story.displayHeadline}
                        </a>
                        <br />
                        <span style={{fontSize: '9px', color: '#666'}}>
                          {story.source}
                        </span>
                      </div>
                    ))}
                    <br /><br />
                  </div>
                ))}
              </td>
              <td style={{verticalAlign: 'top', width: '25%', borderLeft: '1px solid #999', padding: '0 8px'}}>
                {edition.columns.right.map((section, idx) => (
                  <div key={`right-${idx}`}>
                    <b style={{fontSize: '11px', textTransform: 'uppercase'}}>{section.title.replace(/[^\w\s]/g, '')}</b>
                    <br /><br />
                    {section.stories.map((story) => (
                      <div key={story.storyId} style={{marginBottom: '8px'}}>
                        <a href={story.url} target="_blank" rel="noopener noreferrer" style={{color: '#000', textDecoration: 'underline', fontSize: '11px'}}>
                          {story.displayHeadline}
                        </a>
                        <br />
                        <span style={{fontSize: '9px', color: '#666'}}>
                          {story.source}
                        </span>
                      </div>
                    ))}
                    <br /><br />
                  </div>
                ))}
              </td>
            </tr>
          </table>
        </div>

        {/* Search - minimal */}
        <div style={{marginTop: '20px', paddingBottom: '10px', textAlign: 'center'}}>
          <form onSubmit={handleSearch}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="SEARCH..."
              style={{
                padding: '3px 5px',
                border: '1px solid #000',
                fontSize: '11px',
                width: '150px'
              }}
            />
            <button
              type="submit"
              disabled={searchLoading || searchQuery.length < 2}
              style={{
                padding: '3px 10px',
                backgroundColor: searchLoading || searchQuery.length < 2 ? '#ccc' : '#000',
                color: '#fff',
                border: '1px solid #000',
                fontSize: '11px',
                cursor: searchLoading || searchQuery.length < 2 ? 'not-allowed' : 'pointer'
              }}
            >
              {searchLoading ? '...' : 'GO'}
            </button>
          </form>
        </div>

        {/* Search Results */}
        {showSearch && (
          <div style={{
            position: 'fixed',
            top: '0',
            left: '0',
            right: '0',
            bottom: '0',
            backgroundColor: 'rgba(0,0,0,0.8)',
            zIndex: 1000,
            overflow: 'auto',
            padding: '20px'
          }} onClick={closeSearch}>
            <div style={{
              maxWidth: '800px',
              margin: '0 auto',
              backgroundColor: 'white',
              padding: '20px'
            }} onClick={(e) => e.stopPropagation()}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px'}}>
                <h2 style={{margin: 0, fontSize: '14px'}}>Search: "{searchQuery}"</h2>
                <button
                  onClick={closeSearch}
                  style={{
                    padding: '3px 10px',
                    backgroundColor: '#000',
                    color: '#fff',
                    border: '1px solid #000',
                    cursor: 'pointer',
                    fontSize: '11px'
                  }}
                >
                  Close
                </button>
              </div>
              {searchResults.length === 0 ? (
                <div style={{padding: '20px', textAlign: 'center', color: '#666'}}>
                  No results found.
                </div>
              ) : (
                <div>
                  {searchResults.map((story) => (
                    <div key={story.storyId} style={{marginBottom: '10px', paddingBottom: '10px', borderBottom: '1px solid #ccc'}}>
                      <div style={{fontSize: '13px', marginBottom: '3px'}}>
                        <a href={story.url} target="_blank" rel="noopener noreferrer" style={{color: '#000', textDecoration: 'underline'}}>
                          {story.displayHeadline}
                        </a>
                      </div>
                      <div style={{fontSize: '10px', color: '#666'}}>
                        {story.source}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Maine Source Roll */}
        <div style={{marginTop: '30px', paddingBottom: '10px', borderTop: '1px solid #999', paddingTop: '10px'}}>
          <div style={{fontSize: '9px', textTransform: 'uppercase', marginBottom: '5px', color: '#666'}}>
            MAINE SOURCES
          </div>
          <div style={{fontSize: '9px', lineHeight: '1.3', color: '#000'}}>
            PORTLAND PRESS HERALD • BANGOR DAILY NEWS • MAINE PUBLIC • WMTW • WGME • WABI • MAINEBIZ • SUN JOURNAL • THE COUNTY • MAINE WIRE • STATE POLICE • MAINE DOT • NWS GRAY • NWS CARIBOU
          </div>
        </div>

        <div style={{marginTop: '20px', paddingTop: '10px', borderTop: '1px solid #999', fontSize: '10px', textAlign: 'center'}}>
          <strong>DIRIGO REPORT</strong> • Maine News that Matters • Updated hourly
        </div>
    </div>
  );
}

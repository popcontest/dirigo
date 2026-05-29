'use client';

import { useEffect, useState } from 'react';

interface Story {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  url: string;
  source: string;
  linkTreatment?: string;
}

interface HomepageEdition {
  siteMode?: string;
  isSampleData?: boolean;
  dataIntegrityStatus?: string;
  dataIntegrityWarnings?: string[];
  topNarrativeStack: Story[];
  secondarySplash: Story[];
  columns: {
    left: { stories: Story[] };
    center: { stories: Story[] };
    right: { stories: Story[] };
  };
}

function isValidUrl(url: string): boolean {
  if (!url || url === '#' || url === '/' || url === 'javascript:void(0)') return false;
  if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
  if (url.includes('placeholder') || url.includes('sample') || url.includes('example.com')) return false;
  return true;
}

export default function AdminPreview() {
  const [edition, setEdition] = useState<HomepageEdition | null>(null);
  const [loading, setLoading] = useState(true);
  const [validation, setValidation] = useState<{
    valid: number;
    invalid: number;
    placeholder: number;
    missingSource: number;
    distinctSources: number;
    duplicateUrls: number;
  } | null>(null);

  useEffect(() => {
    async function fetchEdition() {
      try {
        const response = await fetch('/api/homepage/');
        const data = await response.json();
        setEdition(data);

        // Validate
        const allStories: Story[] = [
          ...data.topNarrativeStack,
          ...data.secondarySplash,
          ...data.columns.left.stories,
          ...data.columns.center.stories,
          ...data.columns.right.stories
        ].filter(s => s !== null);

        let valid = 0, invalid = 0, placeholder = 0, missingSource = 0;
        allStories.forEach(story => {
          if (!story.url || !isValidUrl(story.url)) {
            invalid++;
            if (story.url === '#' || story.url?.includes('placeholder')) placeholder++;
          } else {
            valid++;
          }
          if (!story.source) missingSource++;
        });

        const urls = allStories.map(s => s.url).filter(Boolean);
        const distinctSources = new Set(allStories.map(s => s.source).filter(Boolean)).size;
        const duplicateUrls = urls.length - new Set(urls).size;

        setValidation({ valid, invalid, placeholder, missingSource, distinctSources, duplicateUrls });
      } catch (err) {
        console.error('Error:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchEdition();
  }, []);

  if (loading) {
    return <div style={{padding: '20px'}}>Loading admin preview...</div>;
  }

  if (!edition || !validation) {
    return <div style={{padding: '20px'}}>Error loading edition</div>;
  }

  const isSafeToPublish =
    edition.siteMode === 'live' &&
    !edition.isSampleData &&
    edition.dataIntegrityStatus === 'valid' &&
    validation.valid >= 10 &&
    validation.distinctSources >= 3 &&
    validation.placeholder === 0 &&
    validation.invalid === 0;

  return (
    <div style={{padding: '20px', fontFamily: 'monospace', fontSize: '14px'}}>
      <h1>Admin Preview - Data Integrity Check</h1>

      {/* Status Banner */}
      <div style={{
        padding: '15px',
        marginTop: '20px',
        marginBottom: '20px',
        background: isSafeToPublish ? '#d4edda' : '#f8d7da',
        border: `2px solid ${isSafeToPublish ? '#28a745' : '#dc3545'}`,
        borderRadius: '4px'
      }}>
        <strong style={{fontSize: '18px'}}>
          {isSafeToPublish ? '✅ SAFE TO PUBLISH' : '⚠️ NOT SAFE TO PUBLISH'}
        </strong>
      </div>

      {/* Site Mode */}
      <div style={{marginBottom: '20px', padding: '15px', background: '#f5f5f5', border: '1px solid #ddd'}}>
        <h2>Site Mode</h2>
        <p><strong>siteMode:</strong> {edition.siteMode || 'not set'}</p>
        <p><strong>isSampleData:</strong> {edition.isSampleData ? 'true' : 'false'}</p>
        <p><strong>dataIntegrityStatus:</strong> {edition.dataIntegrityStatus || 'not set'}</p>

        {edition.dataIntegrityWarnings && edition.dataIntegrityWarnings.length > 0 && (
          <div style={{marginTop: '10px'}}>
            <strong>Warnings:</strong>
            <ul style={{marginTop: '5px'}}>
              {edition.dataIntegrityWarnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Validation Results */}
      <div style={{marginBottom: '20px', padding: '15px', background: '#f5f5f5', border: '1px solid #ddd'}}>
        <h2>Link Validation</h2>
        <p><strong>Valid stories:</strong> {validation.valid}</p>
        <p><strong>Invalid stories:</strong> {validation.invalid}</p>
        <p><strong>Placeholder URLs:</strong> {validation.placeholder}</p>
        <p><strong>Missing source:</strong> {validation.missingSource}</p>
        <p><strong>Duplicate URLs:</strong> {validation.duplicateUrls}</p>
        <p><strong>Distinct sources:</strong> {validation.distinctSources}</p>
      </div>

      {/* Live Mode Requirements */}
      <div style={{marginBottom: '20px', padding: '15px', background: '#f5f5f5', border: '1px solid #ddd'}}>
        <h2>Live Mode Requirements</h2>
        <p>{validation.valid >= 10 ? '✅' : '❌'} At least 10 valid stories (have {validation.valid})</p>
        <p>{validation.distinctSources >= 3 ? '✅' : '❌'} At least 3 distinct sources (have {validation.distinctSources})</p>
        <p>{validation.placeholder === 0 ? '✅' : '❌'} No placeholder URLs (have {validation.placeholder})</p>
        <p>{validation.invalid === 0 ? '✅' : '❌'} No invalid stories (have {validation.invalid})</p>
      </div>

      {/* Sample Stories */}
      {(edition.siteMode === 'sample' || edition.isSampleData) && (
        <div style={{marginBottom: '20px', padding: '15px', background: '#fff3cd', border: '2px solid #ffc107'}}>
          <h2>⚠️ SAMPLE DATA VISIBLE</h2>
          <p>This edition contains sample/fabricated data for layout testing only.</p>
          <p><strong>DO NOT publish as live news.</strong></p>
        </div>
      )}

      {/* Story URLs */}
      <div style={{padding: '15px', background: '#f5f5f5', border: '1px solid #ddd'}}>
        <h2>Visible Stories (first 20)</h2>
        <div style={{marginTop: '10px'}}>
          {[
            ...edition.topNarrativeStack,
            ...edition.secondarySplash,
            ...edition.columns.left.stories,
            ...edition.columns.center.stories,
            ...edition.columns.right.stories
          ]
            .filter(s => s !== null)
            .slice(0, 20)
            .map((story, i) => (
              <div key={i} style={{
                marginBottom: '10px',
                padding: '10px',
                background: isValidUrl(story.url) ? '#d4edda' : '#f8d7da',
                border: '1px solid #ddd',
                borderRadius: '4px'
              }}>
                <div><strong>Headline:</strong> {story.displayHeadline}</div>
                <div><strong>URL:</strong> {story.url} {!isValidUrl(story.url) && '⚠️ INVALID'}</div>
                <div><strong>Source:</strong> {story.source}</div>
                <div><strong>Treatment:</strong> {story.linkTreatment || 'NORMAL'}</div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

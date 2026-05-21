#!/usr/bin/env tsx
/**
 * Generate Static HTML Homepage
 *
 * Reads current.json and generates a flat HTML file with all content embedded.
 * This replaces the JavaScript-driven app with pre-rendered static HTML.
 */

import fs from 'fs';
import path from 'path';

interface Story {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  url: string;
  source: string;
  publishedAt: string;
  linkTreatment: string;
  section?: string;
}

interface Edition {
  topNarrativeStack: Story[];
  columns: {
    left: { title: string; stories: Story[] };
    center: { title: string; stories: Story[] };
    right: { title: string; stories: Story[] };
  };
  maineSources?: Array<{ name: string; url: string }>;
  editionTime: string;
}

const EDITION_PATH = path.join(process.cwd(), 'content', 'generated', 'current.json');
const OUTPUT_PATH = path.join(process.cwd(), 'public', 'index.html');

function generateHTML(edition: Edition): string {
  const { topNarrativeStack, columns, maineSources, editionTime } = edition;

  const topStory = topNarrativeStack[0] || null;
  const editionDate = new Date(editionTime).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const renderStory = (story: Story, isTopStory: boolean = false) => {
    const fontSize = isTopStory ? '24px' : '14px';
    const fontWeight = isTopStory ? 'bold' : 'normal';
    const lineHeight = isTopStory ? '1.3' : '1.4';

    return `
      <div style="margin-bottom: ${isTopStory ? '16px' : '12px'};">
        <a href="${story.url}" style="text-decoration: none; color: #000;">
          <div style="font-size: ${fontSize}; font-weight: ${fontWeight}; line-height: ${lineHeight}; color: #000;">
            ${story.displayHeadline || story.sourceHeadline}
          </div>
        </a>
        <div style="font-size: 9px; color: #999; margin-top: 2px;">
          ${story.source}
        </div>
      </div>
    `;
  };

  const renderColumn = (columnData: { title: string; stories: Story[] }) => `
    <div style="border-left: 1px solid #999; padding-left: 16px;">
      <div style="font-size: 12px; font-weight: bold; margin-bottom: 12px; color: #666;">${columnData.title}</div>
      ${columnData.stories.map(story => renderStory(story)).join('')}
    </div>
  `;

  const renderSourceRoll = () => `
    <div style="margin-top: 40px; padding-top: 20px; border-top: 3px double #999;">
      <div style="font-size: 12px; font-weight: bold; margin-bottom: 12px; color: #666;">MAINE SOURCES</div>
      <div style="display: flex; flex-wrap: wrap; gap: 8px;">
        ${maineSources ? maineSources.map(source => `
          <a href="${source.url}" style="font-size: 11px; color: #666; text-decoration: none;">${source.name}</a>
        `).join(' • ') : 'Loading sources...'}
      </div>
    </div>
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Dirigo Report - Maine News</title>
  <meta name="description" content="Maine news from across the state. Narrower than the internet and sharper than local news.">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 14px;
      line-height: 1.4;
      color: #000;
      background: #fff;
    }

    .container {
      width: 100%;
      max-width: 1480px;
      margin: 0 auto;
      padding: 20px;
    }

    .header {
      text-align: center;
      padding: 20px 0;
      border-bottom: 2px solid #000;
      margin-bottom: 20px;
    }

    .header h1 {
      font-size: 48px;
      font-weight: bold;
      letter-spacing: 2px;
      margin-bottom: 8px;
    }

    .header .date {
      font-size: 12px;
      color: #666;
    }

    .top-story {
      margin-bottom: 30px;
      padding-bottom: 20px;
      border-bottom: 2px solid #999;
    }

    .three-columns {
      display: grid;
      grid-template-columns: 30% 45% 25%;
      gap: 0;
    }

    .column {
      padding: 0 16px;
    }

    .column:first-child {
      padding-left: 0;
    }

    .column:last-child {
      padding-right: 0;
    }

    a {
      text-decoration: none;
      color: #000;
    }

    a:hover {
      text-decoration: underline;
    }

    .footer {
      text-align: center;
      padding: 40px 0;
      font-size: 11px;
      color: #999;
    }

    @media (max-width: 768px) {
      .three-columns {
        grid-template-columns: 100%;
      }

      .column {
        border-left: none !important;
        padding-left: 0 !important;
        margin-bottom: 20px;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>DIRIGO REPORT</h1>
      <div class="date">${editionDate}</div>
    </div>

    ${topStory ? `
      <div class="top-story">
        ${renderStory(topStory, true)}
      </div>
    ` : ''}

    <div class="three-columns">
      <div class="column">
        ${renderColumn(columns.left)}
      </div>
      <div class="column" style="border-left: 1px solid #999;">
        ${renderColumn(columns.center)}
      </div>
      <div class="column" style="border-left: 1px solid #999;">
        ${renderColumn(columns.right)}
      </div>
    </div>

    ${renderSourceRoll()}

    <div class="footer">
      Dirigo Report - Maine News Aggregator<br>
      Updated throughout the day
    </div>
  </div>
</body>
</html>`;
}

async function main() {
  console.log('Generating static HTML homepage...');

  // Read edition data
  if (!fs.existsSync(EDITION_PATH)) {
    console.error('Edition file not found:', EDITION_PATH);
    process.exit(1);
  }

  const editionContent = fs.readFileSync(EDITION_PATH, 'utf-8');
  const edition: Edition = JSON.parse(editionContent);

  // Generate HTML
  const html = generateHTML(edition);

  // Write to public/index.html
  fs.writeFileSync(OUTPUT_PATH, html, 'utf-8');

  console.log('✓ Static HTML generated:', OUTPUT_PATH);
  console.log('✓ Top story:', edition.topNarrativeStack[0]?.displayHeadline || 'No top story');
  console.log('✓ Left column:', edition.columns.left.stories.length, 'stories');
  console.log('✓ Center column:', edition.columns.center.stories.length, 'stories');
  console.log('✓ Right column:', edition.columns.right.stories.length, 'stories');
  console.log('✓ Maine sources:', edition.maineSources?.length || 0, 'sources');
}

main().catch(error => {
  console.error('Error generating static HTML:', error);
  process.exit(1);
});

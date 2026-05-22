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
      <div class="section-title">${columnData.title}</div>
      ${columnData.stories.map(story => renderStory(story)).join('')}
    </div>
  `;

  const renderSourceRoll = () => `
    <div class="source-roll">
      <div class="title">Maine Sources We Follow</div>
      <div class="sources">
        ${maineSources ? maineSources.map(source => `
          <a href="${source.url}">${source.name}</a>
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
      padding: 30px 0;
      border-bottom: 3px double #000;
      margin-bottom: 25px;
      position: relative;
    }

    .logo {
      width: 120px;
      height: 120px;
      margin: 0 auto 15px;
      background: linear-gradient(135deg, #1e3a5f 0%, #2c5282 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    }

    .logo::before {
      content: 'DR';
      font-size: 48px;
      font-weight: bold;
      color: #fff;
      letter-spacing: 2px;
    }

    .logo::after {
      content: '';
      position: absolute;
      width: 140px;
      height: 140px;
      border: 3px solid #2c5282;
      border-radius: 50%;
    }

    .header h1 {
      font-size: 52px;
      font-weight: 900;
      letter-spacing: 4px;
      margin-bottom: 8px;
      color: #000;
      text-transform: uppercase;
    }

    .header .tagline {
      font-size: 14px;
      color: #666;
      font-style: italic;
      margin-bottom: 5px;
    }

    .header .date {
      font-size: 13px;
      color: #999;
      font-weight: 500;
    }

    .top-story {
      margin-bottom: 35px;
      padding-bottom: 25px;
      border-bottom: 3px double #999;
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

    .section-title {
      font-size: 13px;
      font-weight: bold;
      margin-bottom: 15px;
      color: #2c5282;
      text-transform: uppercase;
      letter-spacing: 1px;
      border-bottom: 2px solid #2c5282;
      padding-bottom: 5px;
    }

    a {
      text-decoration: none;
      color: #000;
    }

    a:hover {
      text-decoration: underline;
      color: #2c5282;
    }

    .source-roll {
      margin-top: 50px;
      padding: 25px 0;
      border-top: 3px double #999;
      border-bottom: 3px double #999;
      background: #f8f9fa;
    }

    .source-roll .title {
      font-size: 13px;
      font-weight: bold;
      margin-bottom: 15px;
      color: #2c5282;
      text-transform: uppercase;
      letter-spacing: 1px;
      text-align: center;
    }

    .source-roll .sources {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      justify-content: center;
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

      .header h1 {
        font-size: 36px;
        letter-spacing: 2px;
      }

      .logo {
        width: 80px;
        height: 80px;
      }

      .logo::before {
        font-size: 32px;
      }

      .logo::after {
        width: 100px;
        height: 100px;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo"></div>
      <h1>Dirigo Report</h1>
      <div class="tagline">Narrower than the internet and sharper than local news</div>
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

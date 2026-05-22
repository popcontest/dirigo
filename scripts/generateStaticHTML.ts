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
    const fontSize = isTopStory ? '16px' : '11px';
    const fontWeight = isTopStory ? 'bold' : 'normal';
    const marginBottom = isTopStory ? '14px' : '10px';

    return `
      <div style="margin-bottom: ${marginBottom};">
        <a href="${story.url}">
          <div style="font-size: ${fontSize}; font-weight: ${fontWeight}; line-height: 1.3;">
            ${story.displayHeadline || story.sourceHeadline}
          </div>
        </a>
      </div>
    `;
  };

  const renderColumn = (columnData: { title: string; stories: Story[] }) => `
    <div style="border-left: 1px solid #000; padding-left: 12px;">
      <div class="section-title">${columnData.title}</div>
      ${columnData.stories.map(story => renderStory(story)).join('')}
    </div>
  `;

  const renderSourceRoll = () => `
    <div class="source-roll">
      <div class="title">MAINE SOURCES</div>
      <div class="sources">
        ${maineSources ? maineSources.map(source => `
          <a href="${source.url}">${source.name}</a>
        `).join(' • ') : ''}
      </div>
    </div>
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>DIRIGO REPORT</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 11px;
      line-height: 1.3;
      color: #000;
      background: #fff;
    }

    .container {
      width: 100%;
      max-width: 900px;
      margin: 0 auto;
      padding: 10px;
    }

    .header {
      text-align: center;
      padding: 10px 0 15px 0;
      border-bottom: 2px solid #000;
      margin-bottom: 15px;
    }

    .logo {
      width: 100px;
      height: 100px;
      margin: 0 auto 10px;
      background: linear-gradient(to bottom, #d32f2f, #b71c1c);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      box-shadow: 0 2px 4px rgba(0,0,0,0.2);
    }

    .logo::before {
      content: '★';
      font-size: 48px;
      color: #fff;
    }

    .logo::after {
      content: '';
      position: absolute;
      width: 110px;
      height: 110px;
      border: 3px solid #d32f2f;
      border-radius: 50%;
    }

    .header h1 {
      font-size: 32px;
      font-weight: bold;
      letter-spacing: 2px;
      margin-bottom: 5px;
      color: #000;
    }

    .header .tagline {
      font-size: 9px;
      color: #666;
      margin-bottom: 3px;
    }

    .top-story {
      margin-bottom: 25px;
      padding-bottom: 20px;
      border-bottom: 2px solid #999;
    }

    .three-columns {
      display: grid;
      grid-template-columns: 32% 45% 23%;
      gap: 0;
    }

    .column {
      padding: 0 12px;
    }

    .column:first-child {
      padding-left: 0;
    }

    .column:last-child {
      padding-right: 0;
    }

    .section-title {
      font-size: 10px;
      font-weight: bold;
      margin-bottom: 12px;
      color: #000;
      text-transform: uppercase;
      border-bottom: 1px solid #000;
      padding-bottom: 3px;
      letter-spacing: 1px;
    }

    a {
      text-decoration: none;
      color: #cc0000;
    }

    a:hover {
      text-decoration: underline;
    }

    .source-roll {
      margin-top: 40px;
      padding: 20px 0;
      border-top: 2px solid #000;
      border-bottom: 2px solid #000;
    }

    .source-roll .title {
      font-size: 10px;
      font-weight: bold;
      margin-bottom: 12px;
      text-transform: uppercase;
      text-align: center;
      letter-spacing: 1px;
    }

    .source-roll .sources {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      justify-content: center;
    }

    .source-roll .sources a {
      font-size: 9px;
      color: #666;
    }

    .footer {
      text-align: center;
      padding: 30px 0;
      font-size: 9px;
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
        font-size: 20px;
        letter-spacing: 2px;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo"></div>
      <h1>DIRIGO REPORT</h1>
      <div class="tagline">~ MAINE NEWS THAT MATTERS ~</div>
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

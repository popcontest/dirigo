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
    const treatment = story.linkTreatment || 'NORMAL';

    // Drudge-style font sizing based on treatment
    let fontSize = '11px';
    let fontWeight = 'normal';
    let textDecoration = 'none';
    let color = '#000';
    let textTransform = 'none';
    const marginBottom = '10px';
    const lineHeight = '1.3';

    switch (treatment) {
      case 'BREAKING':
        fontSize = '18px';
        fontWeight = 'bold';
        textTransform = 'uppercase';
        break;
      case 'EXCLUSIVE':
        fontSize = '14px';
        fontWeight = 'bold';
        color = '#cc0000'; // Red for exclusives
        break;
      case 'MUST_READ':
      case 'MUST READ':
        fontSize = '13px';
        fontWeight = 'bold';
        textDecoration = 'underline';
        break;
      case 'DEVELOPING':
        fontSize = '12px';
        fontWeight = 'normal';
        color = '#666';
        break;
      case 'REPORT':
        fontSize = '12px';
        fontWeight = 'bold';
        break;
    }

    // Top story gets even larger treatment
    if (isTopStory) {
      fontSize = treatment === 'BREAKING' ? '24px' : '20px';
      fontWeight = 'bold';
    }

    return `
      <div style="margin-bottom: ${isTopStory ? '14px' : marginBottom};">
        <a href="${story.url}">
          <div style="
            font-size: ${fontSize};
            font-weight: ${fontWeight};
            line-height: ${lineHeight};
            color: ${color};
            text-transform: ${textTransform};
            text-decoration: ${textDecoration};
          ">
            ${story.displayHeadline || story.sourceHeadline}
          </div>
          ${story.editorialNote ? `<div style="font-size: 9px; color: #999; margin-top: 2px;">${story.editorialNote}</div>` : ''}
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
      line-height: 1.4;
      color: #000;
      background: #fff;
    }

    .container {
      width: 100%;
      max-width: 1480px;
      margin: 0 auto;
      padding: 0 8px;
    }

    .header {
      text-align: center;
      padding: 5px 0;
    }

    .logo {
      width: 620px;
      height: auto;
      margin: 0 auto;
      display: block;
    }

    .header-info {
      margin-top: 5px;
      font-size: 11px;
      color: #000;
    }

    .top-story {
      margin-bottom: 20px;
      padding: 15px 0;
      border-bottom: 1px solid #ccc;
    }

    .three-columns {
      display: grid;
      grid-template-columns: 32% 45% 23%;
      gap: 0;
      margin-top: 10px;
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
      font-size: 11px;
      font-weight: bold;
      margin-bottom: 12px;
      color: #000;
      text-transform: uppercase;
      border-bottom: 1px solid #000;
      padding-bottom: 3px;
    }

    a {
      text-decoration: none;
      color: #000;
    }

    a:hover {
      text-decoration: underline;
    }

    /* Drudge-style red links for exclusives */
    .story-exclusive a {
      color: #cc0000 !important;
    }

    /* Breaking news styling */
    .story-breaking a {
      text-transform: uppercase;
    }

    .source-roll {
      margin-top: 40px;
      padding: 20px 0;
      border-top: 1px solid #000;
      border-bottom: 1px solid #000;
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
      color: #000;
    }

    .footer {
      text-align: center;
      padding: 30px 0;
      font-size: 9px;
      color: #999;
    }

    @media (max-width: 768px) {
      .logo {
        width: 100%;
        max-width: 400px;
      }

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
      <img src="/dirigo-logo.jpg" alt="DIRIGO REPORT" class="logo">
      <div class="header-info">${editionDate}</div>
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
      <div class="column">
        ${renderColumn(columns.center)}
      </div>
      <div class="column">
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

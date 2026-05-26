import fs from 'fs';
import path from 'path';

interface Story {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  url: string;
  source: string;
  publishedAt: string;
  fetchedAt: string;
  section?: string;
  labels: string[];
  publicNote?: string | null;
  imageUrl?: string | null;
  imageAlt?: string;
  imagePlacement?: string;
  linkTreatment?: "GIANT" | "HUGE" | "BIG" | "NORMAL" | "TINY" | "RED";
  score: number;
  storyClass: string;
}

interface ImageAsset {
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

interface AdSlot {
  html: string;
}

interface MastheadData {
  title: string;
  subtitle: string;
  mode: "MASTHEAD_FIRST" | "STORY_FIRST";
}

interface PageModule {
  type: "SOURCE_ROLL" | "ARCHIVE_LINKS" | "SEARCH_BOX" | "TIPS_BOX" | "WEATHER_ALERT" | "POWER_OUTAGE" | "MARKET_BOX";
  content: any;
  enabled: boolean;
}

interface HomepageColumn {
  title: string;
  stories: Story[];
  image?: ImageAsset;
  modules?: PageModule[];
}

interface HomepageEdition {
  siteMode?: "live" | "sample" | "development";
  isSampleData?: boolean;
  dataIntegrityStatus?: "valid" | "sample" | "invalid";
  dataIntegrityWarnings?: string[];
  editionTime: string;
  topAd?: AdSlot | null;
  leadImage?: ImageAsset | null;
  topNarrativeStack: Story[];
  masthead: MastheadData;
  secondarySplash: Story[];
  columns: {
    left: HomepageColumn;
    center: HomepageColumn;
    right: HomepageColumn;
  };
  editorialModules?: EditorialModule[];
}

function getLinkStyle(treatment?: string): { fontSize: string; fontWeight: string; color: string } {
  switch (treatment) {
    case 'GIANT':
      return { fontSize: '42px', fontWeight: 'bold', color: '#000' };
    case 'HUGE':
      return { fontSize: '32px', fontWeight: 'bold', color: '#000' };
    case 'BIG':
      return { fontSize: '24px', fontWeight: 'bold', color: '#000' };
    case 'RED':
      return { fontSize: '16px', fontWeight: 'bold', color: '#cc0000' };
    case 'TINY':
      return { fontSize: '9px', fontWeight: 'normal', color: '#000' };
    default:
      return { fontSize: '11px', fontWeight: 'normal', color: '#000' };
  }
}

function generateHTML(edition: HomepageEdition): string {
  const now = new Date();
  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const timeLabel = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  function renderStory(story: Story | null): string {
    if (!story) return '';
    const style = getLinkStyle(story.linkTreatment);
    return `
      <div class="story" style="margin-bottom: 8px; line-height: 1.3;">
        <a href="${story.url}" target="_blank" style="font-size: ${style.fontSize}; font-weight: ${style.fontWeight}; color: ${style.color}; text-decoration: underline;">
          ${story.displayHeadline}
        </a>
        <div class="story-source" style="font-size: 9px; color: #666; margin-top: 2px;">${story.source}</div>
      </div>
    `;
  }

  function renderModule(mod: PageModule): string {
    if (!mod.enabled) return '';

    switch (mod.type) {
      case 'SOURCE_ROLL':
        return `
          <div class="source-roll" style="margin: 10px 0; padding: 10px; background: #f0f0f0; border-top: 1px solid #999; border-bottom: 1px solid #999;">
            <div class="source-roll-title" style="font-size: 10px; font-weight: bold; margin-bottom: 5px;">SOURCES</div>
            <div class="source-links" style="font-size: 9px; line-height: 1.5;">
              ${mod.content.sources?.map((s: string) => `<a href="#" style="color: #000; margin-right: 15px; text-decoration: underline;">${s}</a>`).join('') || ''}
            </div>
          </div>
        `;
      case 'ARCHIVE_LINKS':
        return `
          <div class="archive-links" style="margin: 10px 0; padding: 10px; background: #f5f5f5; border: 1px solid #ccc;">
            <div class="archive-links-title" style="font-size: 10px; font-weight: bold; margin-bottom: 5px;">ARCHIVES</div>
            <div class="archive-links-content" style="font-size: 9px; line-height: 1.5;">
              ${mod.content.links?.map((l: any) => `<a href="${l.url}" style="color: #000; margin-right: 10px; text-decoration: underline;">${l.text}</a>`).join('') || ''}
            </div>
          </div>
        `;
      case 'SEARCH_BOX':
        return `
          <div class="search-box" style="margin: 15px 0; padding: 10px; text-align: center; background: #f0f0f0; border: 1px solid #999;">
            <form action="/search" method="get">
              <input type="text" name="q" placeholder="Search archives..." style="padding: 4px 8px; border: 1px solid #000; font-size: 11px; width: 180px;">
              <button type="submit" style="padding: 4px 12px; background: #000; color: #fff; border: 1px solid #000; font-size: 11px; cursor: pointer; margin-left: 5px;">SEARCH</button>
            </form>
          </div>
        `;
      case 'WEATHER_ALERT':
        return `
          <div class="editorial-module weather-alert" style="margin: 15px 0; padding: 10px; border: 2px solid #cc0000; background: #fff0f0;">
            <div class="editorial-module-title" style="font-size: 11px; font-weight: bold; margin-bottom: 5px; text-transform: uppercase;">⚠️ WEATHER ALERT</div>
            <div class="editorial-module-content" style="font-size: 10px; line-height: 1.4;">${mod.content.text || mod.content.alert || ''}</div>
          </div>
        `;
      case 'POWER_OUTAGE':
        return `
          <div class="editorial-module power-outage" style="margin: 15px 0; padding: 10px; border: 1px solid #999; background: #f5f5f5;">
            <div class="editorial-module-title" style="font-size: 11px; font-weight: bold; margin-bottom: 5px; text-transform: uppercase;">⚡ POWER OUTAGE UPDATE</div>
            <div class="editorial-module-content" style="font-size: 10px; line-height: 1.4;">${mod.content.text || mod.content.outage || ''}</div>
          </div>
        `;
      default:
        return '';
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Dirigo Report</title>
  <meta name="description" content="Maine News that Matters - Updated hourly">
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-PWL824FQHR"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-PWL824FQHR');
  </script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background-color: white; font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.3; color: #000; }
    a { color: #000; text-decoration: underline; }
    a:hover { text-decoration: none; }
    .container { max-width: 100%; margin: 0 auto; padding: 0 10px; }
    .sample-banner { background: #cc0000; color: #fff; text-align: center; padding: 15px 10px; font-size: 14px; font-weight: bold; border-bottom: 3px solid #000; }
    .sample-banner small { display: block; font-size: 11px; font-weight: normal; margin-top: 5px; }
    .top-ad { text-align: center; margin-bottom: 10px; }
    .narrative-stack { margin-bottom: 15px; }
    .narrative-story { margin-bottom: 12px; line-height: 1.3; }
    .narrative-story a { font-weight: bold; }
    .narrative-source { font-size: 10px; color: #666; margin-top: 3px; }
    .masthead { text-align: center; padding: 10px 0; border-top: 2px solid #000; border-bottom: 2px solid #000; margin: 15px 0; }
    .logo { font-size: 38px; font-weight: bold; letter-spacing: 2px; margin: 10px 0; }
    .date-label { font-size: 11px; margin-top: 5px; }
    .lead-image { text-align: center; margin: 15px 0; }
    .lead-image img { max-width: 98%; display: block; margin: 0 auto; }
    .splash-area { margin: 15px 0; }
    .splash-story { margin-bottom: 15px; }
    .splash-headline { font-size: 28px; font-weight: bold; line-height: 1.3; text-align: center; margin-bottom: 5px; }
    .splash-source { font-size: 11px; text-align: center; color: #666; }
    .splash-image { text-align: center; margin: 10px 0; }
    .splash-image img { max-width: 100%; display: block; margin: 0 auto; }
    .columns { margin-top: 20px; }
    .columns table { width: 100%; border-collapse: collapse; }
    .columns td { vertical-align: top; padding: 0 12px; }
    .column-left { width: 32%; }
    .column-center { width: 36%; }
    .column-right { width: 32%; }
    .column-title { font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 10px; }
    .column-image { text-align: center; margin: 15px 0; }
    .column-image img { max-width: 100%; display: block; margin: 0 auto; }
    .footer { margin-top: 30px; padding-top: 15px; border-top: 3px solid #000; font-size: 10px; text-align: center; }
    .divider { clear: both; border-top: 1px solid #999; margin: 15px 0; }
  </style>
</head>
<body>
  <div class="container">
    ${edition.siteMode === 'sample' || edition.isSampleData ? `
      <div class="sample-banner">
        ⚠️ SAMPLE DATA · DEVELOPMENT MODE · LINKS MAY BE PLACEHOLDERS
        <small>This page contains fabricated headlines for layout testing only. Do not treat as live news.</small>
      </div>
    ` : ''}

    ${edition.dataIntegrityStatus === 'invalid' && edition.siteMode !== 'sample' ? `
      <div class="sample-banner" style="background: #000; color: #fff;">
        ⚠️ SITE UNDER DEVELOPMENT · NO LIVE STORIES AVAILABLE
        <small>Dirigo Report is being configured. Real Maine news coming soon.</small>
      </div>
    ` : ''}

    <!-- Top Ad -->
    ${edition.topAd && edition.topAd.enabled ? `<div class="top-ad">${edition.topAd.html || ''}</div>` : ''}

    <!-- Top Narrative Stack -->
    ${edition.masthead.mode === 'STORY_FIRST' ? `
      <div class="narrative-stack">
        ${edition.topNarrativeStack.map(story => {
          const style = getLinkStyle(story.linkTreatment);
          return `
            <div class="narrative-story">
              <a href="${story.url}" target="_blank" style="font-size: ${style.fontSize}; font-weight: ${style.fontWeight}; color: ${style.color};">
                ${story.displayHeadline}
              </a>
              <div class="narrative-source">${story.source}</div>
            </div>
          `;
        }).join('')}
      </div>
    ` : ''}

    <!-- Masthead -->
    <div class="masthead">
      <img src="/dirigo-logo.jpg" alt="DIRIGO REPORT" style="width: 620px; height: auto; display: block; margin: 0 auto;">
      <div class="date-label">${dateLabel} ${timeLabel} ${edition.masthead.subtitle || ''}</div>
    </div>

    ${edition.masthead.mode === 'MASTHEAD_FIRST' ? `
      <div class="narrative-stack">
        ${edition.topNarrativeStack.map(story => {
          const style = getLinkStyle(story.linkTreatment);
          return `
            <div class="narrative-story">
              <a href="${story.url}" target="_blank" style="font-size: ${style.fontSize}; font-weight: ${style.fontWeight}; color: ${style.color};">
                ${story.displayHeadline}
              </a>
              <div class="narrative-source">${story.source}</div>
            </div>
          `;
        }).join('')}
      </div>
    ` : ''}

    <!-- Lead Image -->
    ${edition.leadImage ? `
      <div class="lead-image">
        <img src="${edition.leadImage.url}" alt="${edition.leadImage.alt || ''}" style="width: ${edition.leadImage.width || '98'}%; max-width: 960px;">
      </div>
    ` : ''}

    <!-- Splash Area -->
    <div class="splash-area">
      ${edition.secondarySplash.map(story => `
        <div class="splash-story">
          ${story.imageUrl ? `
            <div class="splash-image">
              <img src="${story.imageUrl}" alt="${story.imageAlt || story.displayHeadline}">
            </div>
          ` : ''}
          <div class="splash-headline">
            <a href="${story.url}" target="_blank">${story.displayHeadline}</a>
          </div>
          <div class="splash-source">${story.source}</div>
        </div>
      `).join('')}
    </div>

    <div class="divider"></div>

    <!-- Three Columns -->
    <div class="columns">
      <table>
        <tr>
          <!-- Left Column -->
          <td class="column-left">
            <div class="column-title">${edition.columns.left.title}</div>
            ${edition.columns.left.stories.map(renderStory).join('')}
            ${edition.columns.left.image ? `
              <div class="column-image">
                <img src="${edition.columns.left.image.url}" alt="${edition.columns.left.image.alt || ''}" style="width: ${edition.columns.left.image.width || '100'}%;">
              </div>
            ` : ''}
            ${edition.columns.left.modules?.map(renderModule).join('') || ''}
          </td>

          <!-- Center Column -->
          <td class="column-center">
            <div class="column-title">${edition.columns.center.title}</div>
            ${edition.columns.center.stories.map(renderStory).join('')}
            ${edition.columns.center.image ? `
              <div class="column-image">
                <img src="${edition.columns.center.image.url}" alt="${edition.columns.center.image.alt || ''}" style="width: ${edition.columns.center.image.width || '100'}%;">
              </div>
            ` : ''}
            ${edition.columns.center.modules?.map(renderModule).join('') || ''}
          </td>

          <!-- Right Column -->
          <td class="column-right">
            <div class="column-title">${edition.columns.right.title}</div>
            ${edition.columns.right.stories.map(renderStory).join('')}
            ${edition.columns.right.image ? `
              <div class="column-image">
                <img src="${edition.columns.right.image.url}" alt="${edition.columns.right.image.alt || ''}" style="width: ${edition.columns.right.image.width || '100'}%;">
              </div>
            ` : ''}
            ${edition.columns.right.modules?.map(renderModule).join('') || ''}
          </td>
        </tr>
      </table>
    </div>

    <!-- Footer -->
    <div class="footer">
      <strong>DIRIGO REPORT</strong> • Maine News that Matters • Updated hourly<br>
      <a href="/about">About</a> • <a href="/contact">Contact</a> • <a href="/privacy">Privacy</a>
    </div>
  </div>
</body>
</html>`;
}

async function main() {
  console.log('=== Generating Static Homepage ===\n');

  // Load current edition
  const currentPath = path.join(process.cwd(), 'content', 'generated', 'current.json');

  if (!fs.existsSync(currentPath)) {
    console.error('✗ No current.json found. Run seedRichEdition.ts or simplePublish.ts first.');
    process.exit(1);
  }

  const data = fs.readFileSync(currentPath, 'utf-8');
  const edition: HomepageEdition = JSON.parse(data);

  console.log('✓ Loaded edition');
  console.log('  - Top narrative stories:', edition.topNarrativeStack.length);
  console.log('  - Secondary splash:', edition.secondarySplash.length);
  console.log('  - Left column:', edition.columns.left.stories.length, 'stories');
  console.log('  - Center column:', edition.columns.center.stories.length, 'stories');
  console.log('  - Right column:', edition.columns.right.stories.length, 'stories');
  console.log('  - Editorial modules:', edition.editorialModules?.length || 0);

  // Generate HTML
  const html = generateHTML(edition);
  console.log('\n✓ Generated HTML');

  // Write to public directory (for local development)
  const outputPath = path.join(process.cwd(), 'public', 'index.html');
  fs.writeFileSync(outputPath, html);
  console.log(`✓ Saved to ${outputPath}`);

  // Also write to VPS directory
  const vpsPath = '/var/www/dirigo/index.html';
  try {
    fs.writeFileSync(vpsPath, html);
    console.log(`✓ Saved to ${vpsPath}`);
  } catch (err) {
    console.log(`  Note: Could not write to ${vpsPath} (not on VPS)`);
  }

  console.log('\n=== Complete ===');
}

main();

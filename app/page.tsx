import fs from 'fs';
import path from 'path';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dirigo Report - Maine News',
  description: 'Maine news from across the state. Narrower than the internet and sharper than local news.',
};

export default function HomePage() {
  // Read the static HTML file
  const htmlPath = path.join(process.cwd(), 'public', 'index.html');
  let htmlContent = '';
  let cssStyles = '';

  try {
    const html = fs.readFileSync(htmlPath, 'utf-8');

    // Extract CSS styles from <style> tags
    const styleMatches = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi);
    if (styleMatches) {
      cssStyles = styleMatches.map(match => {
        const styleContent = match.replace(/<\/?style[^>]*>/gi, '');
        return styleContent;
      }).join('\n');
    }

    // Extract the body content to avoid nested HTML
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    htmlContent = bodyMatch ? bodyMatch[1] : html;
  } catch (error) {
    htmlContent = '<div style="padding: 20px; text-align: center;"><h1>Dirigo Report</h1><p>Generating homepage...</p></div>';
  }

  // Return the HTML content with styles
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: cssStyles }} />
      <div dangerouslySetInnerHTML={{ __html: htmlContent }} />
    </>
  );
}

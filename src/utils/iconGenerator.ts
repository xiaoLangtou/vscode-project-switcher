import { getColorForString } from './colors';

/**
 * Generates a data URI for a project icon (SVG)
 */
export function generateProjectIcon(projectName: string): string {
  // 1. Get Initials
  let initials = '';
  if (/^[\u4e00-\u9fa5]/.test(projectName)) {
    // Chinese: First char
    initials = projectName.charAt(0);
  } else {
    // English/Other: First 2 chars, uppercase
    initials = projectName.substring(0, 2).toUpperCase();
  }

  // 2. Get Color
  const bgColor = getColorForString(projectName);
  const textColor = '#ffffff'; // White text for soft 400-level backgrounds usually works

  // 3. Generate SVG
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <rect x="0" y="0" width="64" height="64" rx="20" ry="20" fill="${bgColor}" />
    <text 
      x="50%" 
      y="50%" 
      dy=".35em" 
      fill="${textColor}" 
      font-family="system-ui, sans-serif" 
      font-size="28" 
      font-weight="bold" 
      text-anchor="middle"
    >
      ${initials}
    </text>
  </svg>
  `;

  // 4. Convert to Data URI
  const base64 = Buffer.from(svg).toString('base64');
  return `data:image/svg+xml;base64,${base64}`;
}

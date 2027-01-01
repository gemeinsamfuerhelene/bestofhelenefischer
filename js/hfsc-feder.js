// 🪶 Song-Contest-Feder als kleines SVG (eigene Zeichnung) – Farbe über currentColor
export function federSvg(farbe = '#f3dc8c', cls = 'sc-feder', titel = '') {
  const f = String(farbe).replace(/[^#0-9a-zA-Z(),.% -]/g, '');
  return `<svg class="${cls}" viewBox="-12 2 64 118" style="color:${f}" aria-hidden="true" focusable="false"${titel ? ` role="img"><title>${titel}</title>` : '>'}<g transform="rotate(24 21 62)">
<path fill="currentColor" d="M20.6 95C11 88.5 5.6 74 6.4 61l4.6-3.2-4.2-3.6C8.2 35 14.4 17.8 26 4.5c6 9.6 9.4 22.6 8 38.6l-5 4.4 4.6 3.4C32.6 69 28.6 85 20.6 95Z"/>
<path fill="#fff" opacity=".22" d="M20.6 95C11 88.5 5.6 74 6.4 61l4.6-3.2-4.2-3.6C8.2 35 14.4 17.8 26 4.5C18 20 14.8 40 16 60c.6 14 2.2 26 4.6 35Z"/>
<path fill="#000" opacity=".16" d="M26 4.5c6 9.6 9.4 22.6 8 38.6l-5 4.4 4.6 3.4C32.6 69 28.6 85 20.6 95 24 80 25.6 60 25.4 40 25.2 26 25.6 14 26 4.5Z"/>
<g fill="none" stroke="#fff" stroke-linecap="round" opacity=".35" stroke-width=".8"><path d="M21 80 12 70M21.4 68 10 56M22 56 11.5 44M22.6 44 14 32M23.4 32 17.5 22M21.4 74 29 64M22 62 31 54M22.6 50 31.5 40M23.2 38 31 27M23.8 26 29 17"/></g>
<path fill="none" stroke="#fff" stroke-linecap="round" opacity=".85" stroke-width="1.5" d="M21.2 117c-.6-9-.8-16-.6-22 .6-30 2.4-62 5.4-90.5"/>
<path fill="none" stroke="#fff" stroke-linecap="round" opacity=".55" stroke-width="2.6" d="M21.2 117c-.4-6-.6-11-.6-16"/>
<g fill="none" stroke="currentColor" stroke-linecap="round" opacity=".8" stroke-width="1"><path d="M20.6 96c-3 0-6-2-7.5-4.5M20.6 99c-2.6.4-5 .2-6.6-1.4M20.6 96c2.8-.4 5-2 6.2-4.2M20.6 99c2.4.2 4.4-.4 5.6-1.8"/></g></g>
</svg>`;
}

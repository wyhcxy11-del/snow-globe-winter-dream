const VALID_THEMES = new Set(['polar', 'aurora', 'hearth', 'dawn']);
const VALID_LIGHTS = new Set(['steady', 'breathe', 'chase']);
const VALID_WEATHER = new Set(['light', 'heavy', 'blizzard']);

export const DEFAULT_GREETING = 'Merry Christmas';

export function sanitizeText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/** Reads initial custom greeting and scene mood from URL search parameters. */
export function parseGreetingParams(search = typeof location !== 'undefined' ? location.search : '') {
  const params = new URLSearchParams(search);
  const message = sanitizeText(params.get('msg') || '', 24) || DEFAULT_GREETING;
  const signature = sanitizeText(params.get('from') || '', 16);
  const theme = VALID_THEMES.has(params.get('theme')) ? params.get('theme') : null;
  const light = VALID_LIGHTS.has(params.get('light')) ? params.get('light') : null;
  const weather = VALID_WEATHER.has(params.get('weather')) ? params.get('weather') : null;
  return { message, signature, theme, light, weather };
}

/** Builds a clean shareable HTTPS URL carrying custom greeting & visual mood (never leaking private edit tokens). */
export function buildShareUrl({
  baseHref = typeof location !== 'undefined' ? location.href : 'https://example.com/',
  message = DEFAULT_GREETING,
  signature = '',
  theme = 'polar',
  light = 'steady',
  weather = 'light',
} = {}) {
  const url = new URL(baseHref);
  // Strip private edit keys or developer debug flags
  for (const key of ['k', 'fogDebug', 'intro', 'msg', 'from', 'theme', 'light', 'weather']) {
    url.searchParams.delete(key);
  }
  const cleanMsg = sanitizeText(message, 24);
  const cleanSig = sanitizeText(signature, 16);
  if (cleanMsg && cleanMsg !== DEFAULT_GREETING) url.searchParams.set('msg', cleanMsg);
  if (cleanSig) url.searchParams.set('from', cleanSig);
  if (VALID_THEMES.has(theme) && theme !== 'polar') url.searchParams.set('theme', theme);
  if (VALID_LIGHTS.has(light) && light !== 'steady') url.searchParams.set('light', light);
  if (VALID_WEATHER.has(weather) && weather !== 'light') url.searchParams.set('weather', weather);
  return url.toString();
}

/** Copies text with graceful WeChat WebView fallback. */
export async function copyText(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  if (typeof document !== 'undefined') {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      if (ok) return true;
    } catch {}
  }
  return false;
}

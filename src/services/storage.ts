const KEYS = {
  ROOM_CODE: 'roomCode',
  GEMINI_API_KEY: 'geminiApiKey',
  FONT_ZOOM: 'fontZoom',
  AI_CACHE: 'aiCache',
} as const;

export const ROOM_CODE_REGEX = /^CASA-[A-Z0-9]{4}$/;

export function getRoomCode(): string | null {
  try {
    return localStorage.getItem(KEYS.ROOM_CODE);
  } catch {
    return null;
  }
}

export function setRoomCode(code: string): void {
  const normalized = code.trim().toUpperCase();
  localStorage.setItem(KEYS.ROOM_CODE, normalized);
}

export function clearRoomCode(): void {
  localStorage.removeItem(KEYS.ROOM_CODE);
}

export function getGeminiApiKey(): string {
  try {
    return localStorage.getItem(KEYS.GEMINI_API_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setGeminiApiKey(key: string): void {
  localStorage.setItem(KEYS.GEMINI_API_KEY, key.trim());
}

export function removeGeminiApiKey(): void {
  localStorage.removeItem(KEYS.GEMINI_API_KEY);
}

export function getFontZoom(): number {
  try {
    const raw = localStorage.getItem(KEYS.FONT_ZOOM);
    if (!raw) return 100;
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return 100;
    return Math.min(150, Math.max(90, parsed));
  } catch {
    return 100;
  }
}

export function setFontZoom(zoom: number): number {
  const clamped = Math.min(150, Math.max(90, Math.round(zoom)));
  localStorage.setItem(KEYS.FONT_ZOOM, String(clamped));
  applyFontZoom(clamped);
  return clamped;
}

export function applyFontZoom(zoom: number): void {
  if (typeof document !== 'undefined') {
    document.documentElement.style.fontSize = `${zoom}%`;
  }
}

interface AiCacheEntry<T> {
  value: T;
  timestamp: number;
}

const AI_CACHE_MAX_ENTRIES = 100;
const AI_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export function getAiCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(KEYS.AI_CACHE);
    if (!raw) return null;
    const cache = JSON.parse(raw) as Record<string, AiCacheEntry<T>>;
    const entry = cache[key];
    if (!entry) return null;
    if (Date.now() - entry.timestamp > AI_CACHE_TTL_MS) {
      delete cache[key];
      localStorage.setItem(KEYS.AI_CACHE, JSON.stringify(cache));
      return null;
    }
    return entry.value;
  } catch {
    return null;
  }
}

export function setAiCache<T>(key: string, value: T): void {
  try {
    const raw = localStorage.getItem(KEYS.AI_CACHE);
    const cache: Record<string, AiCacheEntry<unknown>> = raw ? JSON.parse(raw) : {};
    cache[key] = { value, timestamp: Date.now() };

    const entries = Object.entries(cache);
    if (entries.length > AI_CACHE_MAX_ENTRIES) {
      entries.sort((a, b) => b[1].timestamp - a[1].timestamp);
      const trimmed = Object.fromEntries(entries.slice(0, AI_CACHE_MAX_ENTRIES));
      localStorage.setItem(KEYS.AI_CACHE, JSON.stringify(trimmed));
      return;
    }
    localStorage.setItem(KEYS.AI_CACHE, JSON.stringify(cache));
  } catch {
    // Ignore quota errors on localStorage cache
  }
}

import type { StreamType } from '../types';

export interface StreamValidationResult {
  valid: boolean;
  error?: string;
  warning?: string;
  normalizedUrl: string;
}

/**
 * Validates an authorized streaming URL before saving or previewing.
 * Never performs network requests from the backend (prevents SSRF).
 */
export function validateStreamUrl(
  rawUrl: string,
  streamType: StreamType | null
): StreamValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: true, normalizedUrl: '' };
  }

  if (trimmed.length > 600) {
    return {
      valid: false,
      error: 'Streaming URL must be 600 characters or fewer.',
      normalizedUrl: trimmed,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Enter a complete streaming URL starting with https:// (for example https://example.com/live/stream.m3u8).',
      normalizedUrl: trimmed,
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      error: 'Only https:// or http:// streaming URLs are allowed.',
      normalizedUrl: trimmed,
    };
  }

  if (streamType === 'embed' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      error: 'Official broadcaster embed URLs must use https:// so they load safely in the player.',
      normalizedUrl: trimmed,
    };
  }

  const lowerPath = parsed.pathname.toLowerCase();
  if (streamType === 'hls' && !lowerPath.includes('.m3u8') && !parsed.search.toLowerCase().includes('m3u8')) {
    return {
      valid: true,
      warning: 'HLS streams normally end in .m3u8. Verify this feed with Preview / Test Stream.',
      normalizedUrl: parsed.toString(),
    };
  }

  if (streamType === 'dash' && !lowerPath.includes('.mpd') && !parsed.search.toLowerCase().includes('mpd')) {
    return {
      valid: true,
      warning: 'DASH streams normally end in .mpd. Verify this feed with Preview / Test Stream.',
      normalizedUrl: parsed.toString(),
    };
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

export function detectStreamType(url: string): StreamType {
  const lower = url.trim().toLowerCase();
  if (lower.includes('.mpd')) return 'dash';
  if (lower.includes('.m3u8')) return 'hls';
  return 'embed';
}

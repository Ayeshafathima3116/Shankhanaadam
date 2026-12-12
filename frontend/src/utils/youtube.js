const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * Validates supported YouTube URL formats and derives canonical thumbnail & nocookie embed URLs.
 * Note: Backend independently re-validates and constructs embedUrl before saving.
 */
export function parseYouTubeUrl(rawInput) {
  if (typeof rawInput !== 'string') return { valid: false };
  const trimmed = rawInput.trim();
  if (!trimmed || /[<>"'`]/.test(trimmed)) return { valid: false };

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false };
  }

  if (!['https:', 'http:'].includes(parsed.protocol)) return { valid: false };
  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(hostname)) return { valid: false };

  let videoId = '';
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (hostname === 'youtu.be' || hostname === 'www.youtu.be') {
    videoId = segments[0] || '';
  } else if (parsed.pathname === '/watch') {
    videoId = parsed.searchParams.get('v') || '';
  } else if (segments[0] === 'embed' || segments[0] === 'shorts') {
    videoId = segments[1] || '';
  } else if (segments[0] === 'watch' && parsed.searchParams.get('v')) {
    videoId = parsed.searchParams.get('v') || '';
  }

  if (!VIDEO_ID_REGEX.test(videoId)) return { valid: false };

  return {
    valid: true,
    youtubeVideoId: videoId,
    youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };
}

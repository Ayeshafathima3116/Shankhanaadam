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
 * Parses and strictly validates a submitted YouTube URL.
 * Supports:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * Rejects arbitrary iframe HTML, non-YouTube hosts, and malformed IDs.
 */
export function parseYouTubeUrl(rawInput) {
  if (typeof rawInput !== 'string') {
    return { valid: false, error: 'YouTube URL must be a string.' };
  }

  const trimmed = rawInput.trim();
  if (!trimmed || /[<>"'`]/.test(trimmed)) {
    return { valid: false, error: 'Invalid characters in YouTube URL.' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Please provide a valid YouTube URL.' };
  }

  if (!['https:', 'http:'].includes(parsed.protocol)) {
    return { valid: false, error: 'YouTube URL must use http or https.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(hostname)) {
    return {
      valid: false,
      error: 'Unsupported host. Only official YouTube URLs are allowed.',
    };
  }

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

  if (!VIDEO_ID_REGEX.test(videoId)) {
    return {
      valid: false,
      error:
        'Could not extract a valid 11-character YouTube video ID. Supported formats: watch?v=, youtu.be/, /embed/, /shorts/.',
    };
  }

  return {
    valid: true,
    youtubeVideoId: videoId,
    youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };
}

export function isValidYouTubeVideoId(id) {
  return typeof id === 'string' && VIDEO_ID_REGEX.test(id);
}

import { track } from '@vercel/analytics';

type ArtEvent = 'Art Interest Opened' | 'Art Interest Saved' | 'Art Interest Failed' | 'Art Spleis Click';

// Page views and visitors are already counted by Analytics in the root layout.
// Keep event properties bounded. Never pass free text, form data or the raw URL.
export function trackArt(event: ArtEvent, size?: string) {
  try {
    const variant = new URLSearchParams(window.location.search).get('utm_content')?.toLowerCase();
    const ad = variant === 'a' || variant === 'b' ? variant : 'other';
    const frame = size === '28,5″' ? '28.5' : size === '40,5″' ? '40.5' : undefined;
    track(event, frame ? { ad, frame } : { ad });
  } catch {
    // A blocked analytics script must never interrupt registration or navigation.
  }
}

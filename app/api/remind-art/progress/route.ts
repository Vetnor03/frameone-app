// Only read the public campaign. Never forward visitor cookies or expose donor data.
const url = 'https://www.spleis.no/project/535238';

function raised(html: string) {
  const text = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;|&#xa0;|&#8239;|&#x202f;/gi, ' ')
    .replace(/\s+/g, ' ');
  if (!text.includes('RE:MIND Art')) return null;

  // Spleis renders both a visual amount and a screen-reader label before the giver count.
  const match = text.match(/(?:^| )(\d{1,3}(?: \d{3})*|\d+) kr (\d{1,3}(?: \d{3})*|\d+) kroner? innsamlet (?=\d[\d ]*givere?\b)/i);
  if (!match) return null;
  const amount = Number(match[2].replace(/ /g, ''));
  if (!Number.isSafeInteger(amount) || amount !== Number(match[1].replace(/ /g, ''))) return null;
  return amount;
}

export async function GET() {
  try {
    const response = await fetch(url, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(6000),
    });
    if (response.ok) {
      const total = raised(await response.text());
      if (total !== null) {
        return Response.json({ total }, { headers: {
          'Cache-Control': 'public, max-age=0, s-maxage=300',
        } });
      }
    }
  } catch {
    // A timeout must not block the support link or turn into a zero balance.
  }
  return Response.json({ total: null }, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=30' } });
}

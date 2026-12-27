// Public links only. Use the campaign URL alone, or add verified, amount-specific
// links from the same provider. Never infer payment amounts from URL parameters.
const amounts = [100, 250, 500] as const;

function campaignLink(raw?: string) {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
    if (['www.spleis.no','spleis.no'].includes(url.hostname) && url.pathname.length > 1)
      return { provider: 'Spleis', href: url.href };
    // Only use Stripe for a campaign explicitly cleared by the provider.
    if (url.hostname === 'buy.stripe.com' && /^\/[a-zA-Z0-9_]+$/.test(url.pathname) && !url.pathname.startsWith('/test_'))
      return { provider: 'Stripe', href: url.href };
  } catch {
    return null;
  }
  return null;
}

export default function Support() {
  const campaign = campaignLink(process.env.NEXT_PUBLIC_ART_SUPPORT_URL);
  const presets = [
    campaignLink(process.env.NEXT_PUBLIC_ART_SUPPORT_100_URL),
    campaignLink(process.env.NEXT_PUBLIC_ART_SUPPORT_250_URL),
    campaignLink(process.env.NEXT_PUBLIC_ART_SUPPORT_500_URL),
  ];
  const fixed = campaign && presets.every(p => p?.provider === campaign.provider) &&
    new Set([campaign.href, ...presets.map(p => p?.href)]).size === 4;

  return <section id="stott" aria-labelledby="support-heading">
    <div>
      <small>Fra idé til ferdig ramme</small>
      <h2 id="support-heading">Vil du støtte utviklingen?</h2>
      <p>Vi utvikler RE:MIND Art i Stavanger. Bidragene går til den første store prototypen, fra fargeskjermen og innrammingen til testing av batteritiden.</p>
      <aside>Støtten er frivillig og gir ingen rett til en ramme, eierandel eller annen motytelse. Vi kan ikke garantere at produktet kommer i salg.</aside>
    </div>
    <div className="support-options">
      <h3>Gi et engangsbidrag</h3>
      {campaign ? fixed ? <>
        <p>Velg beløp og bekreft hos {campaign.provider}.</p>
        <div className="support-amounts">
          {amounts.map((amount,i) => <a key={amount} href={presets[i]?.href}>{amount} kr</a>)}
          <a href={campaign.href}>Valgfritt beløp</a>
        </div>
      </> : <>
        <p>Gi gjerne 100, 250 eller 500 kr. Du velger selv beløpet hos {campaign.provider}.</p>
        <a className="pill light" href={campaign.href}>Støtt via {campaign.provider}</a>
      </> : <p>Innsamlingen er ikke åpnet ennå. Når den åpner, kan du gi 100, 250 eller 500 kr, eller velge et annet beløp.</p>}
      <div className="interest-option">
        <h3>Bare nysgjerrig?</h3>
        <p>Velg størrelsen du liker og få beskjed når vi har nytt om rammen. Det er gratis og uforpliktende.</p>
        <a className="pill light" href="#storrelser">Meld interesse</a>
      </div>
    </div>
  </section>;
}

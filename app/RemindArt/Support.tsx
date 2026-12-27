import { useEffect, useState } from 'react';
import { trackArt } from './analytics';

// Public links only. Use the campaign URL alone, or add verified, amount-specific
// links from the same provider. Never infer payment amounts from URL parameters.
const amounts = [250, 500, 1000, 2500] as const;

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

const goal = 150000;
const kroner = (n: number) => n.toLocaleString('nb-NO').replace(/\s/g, ' ') + ' kr';
const budget = [
  ['Prototype', 25000],
  ['Elektronikk og videreutvikling', 20000],
  ['Laboratorietesting og dokumentasjon', 75000],
  ['Tilpasninger og nye tester', 20000],
  ['Innsamlingsgebyrer', 10000],
] as const;

export default function Support() {
  const campaign = campaignLink(process.env.NEXT_PUBLIC_ART_SUPPORT_URL);
  const trackSupport = () => {
    if (campaign?.provider === 'Spleis') trackArt('Art Spleis Click');
  };
  const presets = [
    campaignLink(process.env.NEXT_PUBLIC_ART_SUPPORT_250_URL),
    campaignLink(process.env.NEXT_PUBLIC_ART_SUPPORT_500_URL),
    campaignLink(process.env.NEXT_PUBLIC_ART_SUPPORT_1000_URL),
    campaignLink(process.env.NEXT_PUBLIC_ART_SUPPORT_2500_URL),
  ];
  const fixed = campaign && presets.every(p => p?.provider === campaign.provider) &&
    new Set([campaign.href, ...presets.map(p => p?.href)]).size === amounts.length + 1;

  const live = campaign?.href === 'https://www.spleis.no/project/535238';
  const [raised, setRaised] = useState<number | null>(null);
  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    let pending = false;
    const refresh = async () => {
      if (pending || document.visibilityState === 'hidden') return;
      pending = true;
      let amount: number | null = null;
      try {
        const response = await fetch('/api/remind-art/progress', { signal: controller.signal });
        if (response.ok) {
          const { total } = await response.json();
          if (Number.isSafeInteger(total) && total >= 0) amount = total;
        }
      } catch {
        // Leave the direct campaign link available even when progress is unavailable.
      } finally {
        pending = false;
        if (!controller.signal.aborted) setRaised(amount);
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 300000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [live]);

  // Other campaigns may supply a verified snapshot.
  const value = process.env.NEXT_PUBLIC_ART_SUPPORT_RAISED_NOK?.trim();
  const total = live ? raised : campaign && value && /^\d{1,10}$/.test(value) ? Number(value) : null;
  return <section id="stott" aria-labelledby="support-heading">
    <div>
      <small>Støtt utviklingen</small>
      <h2 id="support-heading">Fra Stavanger til veggen din.</h2>
      <p>Så langt har vi finansiert RE:MIND Art selv. Nå ønsker vi å bygge den første store prototypen og gjøre rammen klar for salg.</p>
      <p>Med din støtte kan vi teste skjermen og batteriene, gjøre nødvendige tilpasninger og dokumentere at rammen oppfyller kravene til CE-merking.</p>
      <div className="art-goal">
        <small>Innsamlingsmål</small>
        <strong>{kroner(goal)}</strong>
        {(!campaign || total !== null) && <progress aria-label="Innsamlet av 150 000 kr" value={Math.min(total ?? 0,goal)} max={goal}/>}
        <span aria-live="polite">{!campaign ? 'Innsamlingen er ikke åpnet ennå.' : total !== null ? kroner(total)+' samlet inn' : 'Se innsamlingen hos '+campaign.provider+'.'}</span>
      </div>
      <details className="art-budget">
        <summary>Hva går pengene til?</summary>
        <p>Foreløpig budsjett. Kostnadene kan endre seg når vi får tilbud og testresultater.</p>
        <dl>{budget.map(([title,n])=><div key={title}><dt>{title}</dt><dd>{kroner(n)}</dd></div>)}</dl>
      </details>
    </div>
    <div className="support-options">
      <h3>Gi et engangsbidrag</h3>
      <p>{fixed ? 'Velg et beløp og bekreft hos '+campaign.provider+'.' : campaign ? 'Velg selv hvor mye du vil gi hos '+campaign.provider+'. Her er noen forslag.' : 'Når innsamlingen åpner, kan du velge et av forslagene eller gi et valgfritt beløp.'}</p>
      <div className="support-amounts">
        {amounts.map((amount,i)=>{
          const label = <>{kroner(amount)}{amount===500 && <span>Foreslått</span>}</>;
          const cls = amount===500 ? 'suggested' : '';
          return fixed ? <a key={amount} className={cls} href={presets[i]?.href} onClick={trackSupport}>{label}</a>
            : <div className={cls} key={amount}>{label}</div>;
        })}
        {campaign && <a className="any-amount" href={campaign.href} onClick={trackSupport}>{fixed?'Valgfritt beløp':'Støtt via '+campaign.provider}</a>}
      </div>
      <aside>Bidraget er frivillig og gir ingen rett til en ramme, eierandel eller annen motytelse. Vi kan ikke garantere at produktet kommer i salg.</aside>
      <div className="interest-option">
        <h3>Bare nysgjerrig?</h3>
        <p>Velg størrelsen du liker og få beskjed når vi har nytt om rammen. Det er gratis og uforpliktende.</p>
        <a className="pill light" href="#storrelser">Meld interesse</a>
      </div>
    </div>
  </section>;
}

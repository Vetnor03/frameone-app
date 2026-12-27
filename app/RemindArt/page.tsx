import Art from './Art'
import './art.css'
export const metadata = {
  title: 'RE:MIND Art — Kunst med plass til livet',
  description: 'En digital kunstramme i e-papir fra Stavanger. Utforsk to størrelser og velg mellom kunst i fullskjerm og dagens oversikt.',
  alternates: {canonical: 'https://re-mind.no/RemindArt'},
  openGraph: {images: ['/remind-art/hero.webp'], locale:'nb_NO'}
}
export const viewport = {width:'device-width', initialScale:1, maximumScale:5, userScalable:true, themeColor:'#f8f6f0'}
export default function Page(){return <div lang="nb" className="remind-art"><Art tasks={process.env.GOOGLE_TASKS_PUBLIC_ENABLED==='true'}/></div>}

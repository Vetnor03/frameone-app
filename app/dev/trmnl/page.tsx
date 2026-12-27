import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { canAccessTrmnlCatalogTest } from '@/app/lib/integrations/trmnl/testAccess'
import { engineeringContentConfig } from '@/app/lib/integrations/trmnl/engineeringAccess'
import TrmnlEngineeringLab from '@/app/components/TrmnlEngineeringLab'
import TrmnlModuleTab from '@/app/components/TrmnlModuleTab'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'TRMNL · RE:MIND',
  robots: { index: false, follow: false },
}

export default async function TrmnlEngineeringPage() {
  if (!await canAccessTrmnlCatalogTest()) notFound()

  const engineeringEnabled = Boolean(engineeringContentConfig())
  return (
    <main className="remind-app mx-auto min-h-dvh max-w-5xl px-4 pb-12 pt-6 sm:px-8">
      <TrmnlModuleTab engineeringEnabled={engineeringEnabled} />
      {engineeringEnabled && <div className="mt-8"><TrmnlEngineeringLab /></div>}
    </main>
  )
}

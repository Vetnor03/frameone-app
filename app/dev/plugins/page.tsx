import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { canAccessPluginStorePreview } from '@/app/lib/plugins/previewAccess'
import PluginStore from '@/app/components/plugins/PluginStore'
import fixtures from '@/app/lib/plugins/preview-fixtures.json'
import type { StorePlugin } from '@/app/lib/plugins/store.mjs'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Plugin Store · RE:MIND',
  robots: { index: false, follow: false },
}

export default async function PluginStorePreviewPage() {
  if (!await canAccessPluginStorePreview()) notFound()
  // Local, reviewed, pre-rendered engineering samples. No publisher URLs are
  // fetched and no provider API, install operation or frame update is invoked.
  return (
    <main className="remind-app mx-auto min-h-dvh max-w-5xl px-4 pb-12 pt-6 sm:px-8">
      <PluginStore plugins={fixtures as StorePlugin[]} />
    </main>
  )
}

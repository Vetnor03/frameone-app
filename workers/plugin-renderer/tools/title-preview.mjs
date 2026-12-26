// Offline diagnostic only. Preserve the reviewed source and normal render gate.
// Only omit one literal HTTPS title icon, never a content image or a dynamic URL.
import { validateJob } from '../lib/policy.mjs'
import { createHash } from 'node:crypto'

const titleIcon = /(<div\s+class="title_bar">\s*)<img\s+class="image(?: image-stroke)?"\s+src="https:\/\/[a-zA-Z0-9.-]+\/(?:[a-zA-Z0-9_.\/-]+\.(?:svg|png)|[a-zA-Z0-9_-]+)"\s*\/?>/g
const digest = value => createHash('sha256').update(value).digest('hex')

export function prepareTitlePreview(raw) {
  const original = validateJob(raw)
  const job = {...raw}
  let count = 0
  for (const key of ['shared','markup']) {
    if (job[key]) job[key] = job[key].replace(titleIcon, (_, prefix) => {
      count++
      return prefix
    })
  }
  if (count !== 1) throw Error('expected_single_title_icon')
  const preview = validateJob(job)
  return {
    job,
    evidence: {publishable:false, omittedTitleIcons:count, requiresAssetReview:true,
      originalSha256:digest(original.combined), previewSha256:digest(preview.combined)}
  }
}

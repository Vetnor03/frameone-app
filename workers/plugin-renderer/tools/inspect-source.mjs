// Read and pin a locally acquired checkout. This is an offline preflight,
// separate from the renderer: no clone, checkout, network, hooks or template
// execution. A matching MIT license text is not proof of asset/data rights.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import yaml from 'js-yaml'
const MIT_BODY = 'fe2a9817987f862eaced948f0468c7f51d2fedfc48c5c505b246a49a3870e9a5'
const REPO = /^https:\/\/github\.com\/[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i
const sha = value => createHash('sha256').update(value).digest('hex')
function git(checkout, args, maxBuffer = 256 * 1024) {
  return execFileSync('git', ['-C', checkout, ...args], { timeout: 5000, maxBuffer, stdio: ['ignore','pipe','ignore'] })
}

export function matchesMitText(bytes) {
  const text = bytes.toString('utf8')
  const start = text.indexOf('Permission is hereby granted')
  if (start < 0 || !/\bcopyright\b/i.test(text.slice(0,start))) return false
  return sha(text.slice(start).trim().replace(/\s+/g,' ')) === MIT_BODY
}

export function inspectPinnedSource(candidate, checkout) {
  const base = { recipeId: candidate?.key, publishable: false }
  const blocked = reason => ({ ...base, status: 'pending_source_review', reason })
  if (candidate?.status !== 'candidate' || typeof checkout !== 'string' ||
      !REPO.test(candidate.repository ?? '') || candidate.declaredLicense !== 'MIT') return blocked('unsupported_source_license')
  try {
    const remote = git(checkout,['config','--get','remote.origin.url']).toString('utf8').trim().replace(/\.git$/,'').replace(/\/$/,'')
    if (remote.toLowerCase() !== candidate.repository.toLowerCase()) return blocked('source_mismatch')
    const revision = git(checkout,['rev-parse','--verify','HEAD^{commit}']).toString('utf8').trim()
    if (!/^[0-9a-f]{40}$/.test(revision)) return blocked('source_revision')
    const files = git(checkout,['ls-tree','-r','--name-only','-z',revision],1024*1024).toString('utf8').split('\0').filter(Boolean)
    const licenses = files.filter(name => /^(LICENSE|LICENCE)(\.md|\.txt)?$/i.test(name))
    if (licenses.length !== 1) return blocked('ambiguous_license')
    const licensePath = licenses[0]
    const license = git(checkout,['cat-file','blob',revision+':'+licensePath])
    if (!matchesMitText(license)) return blocked('license_text_mismatch')
    const paths = new Set(files)
    const folders = files.filter(name => /^(?:[A-Za-z0-9_.-]+\/)*settings\.yml$/.test(name) && !name.split('/').some(part=>part==='..'||part==='.'))
      .map(name=>name==='settings.yml'?'.':name.slice(0,-'/settings.yml'.length))
      .filter(folder=>['full','half_horizontal','half_vertical','quadrant'].some(variant=>paths.has((folder==='.'?'':folder+'/')+variant+'.liquid')))
    let selected = folders.length === 1 ? folders[0] : null
    if (!selected && typeof candidate.sourceHint === 'string' &&
        /^(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+$/.test(candidate.sourceHint) &&
        !candidate.sourceHint.split('/').some(part => part==='.' || part==='..')) {
      const matches = folders.filter(folder => folder===candidate.sourceHint || folder===candidate.sourceHint+'/src')
      if (matches.length===1) selected=matches[0]
    }
    if (!selected) return blocked('ambiguous_recipe_directory')
    const settingsPath=(selected==='.'?'':selected+'/')+'settings.yml'
    const settings=yaml.load(git(checkout,['cat-file','blob',revision+':'+settingsPath]).toString('utf8'),{schema:yaml.JSON_SCHEMA})
    if (!settings || typeof settings!=='object') return blocked('invalid_recipe_settings')
    if (candidate.upstreamRecipeId != null && settings.id != null && /^\d+$/.test(String(settings.id)) && String(settings.id)!==String(candidate.upstreamRecipeId)) return blocked('recipe_id_mismatch')
    // A nested license is additional evidence, not silently overridden by
    // root MIT. If it cannot be verified as MIT, keep this candidate pending.
    const selectedPrefix=selected==='.'?'':selected+'/'
    const nested=files.filter(name=>name!==licensePath && /(?:^|\/)(LICENSE|LICENCE)(\.md|\.txt)?$/i.test(name) &&
      (name.startsWith(selectedPrefix) || selectedPrefix.startsWith(name.slice(0,name.lastIndexOf('/')+1))))
    for (const nestedPath of nested.slice(0,12)) {
      if (!matchesMitText(git(checkout,['cat-file','blob',revision+':'+nestedPath]))) return blocked('nested_license_review')
    }
    if (nested.length>12) return blocked('nested_license_review')
    return { ...base, status: 'source_pinned', repository: candidate.repository, revision, license: 'MIT',
      licensePath, licenseSha256: sha(license), sourceDir: selected, rightsReviewed: false }
  } catch { return blocked('source_unreadable') }
}

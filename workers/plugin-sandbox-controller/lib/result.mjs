import { deflateSync } from 'node:zlib'
import { crc32, HEADER_BYTES } from '../../../app/lib/externalImage/inkPlane.mjs'

const PNG_SIGNATURE = Buffer.from([137,80,78,71,13,10,26,10])
const KNOWN_REASONS = new Set(['unsupported_strategy','unsupported_theme','unsupported_geometry','template_file_access',
  'active_markup','external_resource','navigation_blocked','invalid_document','blank_raster','framework_digest',
  'job_limit','html_limit','template_limit','data_limit','invalid_data','invalid_job','reserved_data','unresolved_markup',
  'raster_geometry','liquid_syntax','liquid_filter','render_failed','worker_failed','worker_not_configured'])
function blocked(reason) { return { status:'blocked', reason, publishable:false } }
function pngChunk(name, payload) {
  const type=Buffer.from(name)
  const length=Buffer.alloc(4); length.writeUInt32BE(payload.length)
  const crc=Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([type,payload])))
  return Buffer.concat([length,type,payload,crc])
}

// Never deserialize arbitrary image formats from the guest process. Recreate
// a narrow 1-bit grayscale PNG on the trusted side from verified raw ink bits.
function previewFromInk(ink,width,height) {
  const stride=Math.ceil(width/8)
  const raw=Buffer.alloc((stride+1)*height)
  for(let y=0;y<height;y++) for(let x=0;x<stride;x++) raw[y*(stride+1)+1+x]=ink[y*stride+x]^255
  const header=Buffer.alloc(13)
  header.writeUInt32BE(width,0); header.writeUInt32BE(height,4)
  header[8]=1; header[9]=0
  return Buffer.concat([PNG_SIGNATURE,pngChunk('IHDR',header),pngChunk('IDAT',deflateSync(raw)),pngChunk('IEND',Buffer.alloc(0))])
}

export function validateWorkerResult(result, job) {
  if (!result || typeof result!=='object' || result.publishable!==false) return blocked('invalid_worker_result')
  if (result.status==='blocked') return blocked(KNOWN_REASONS.has(result.reason)?result.reason:'worker_blocked')
  const {shape,recipeId,sourceRevision,theme}=job
  const {width,height,variant}=shape
  if (!['lab_pass','review'].includes(result.status) || result.recipeId!==recipeId ||
      result.sourceRevision!==sourceRevision || result.variant!==variant || result.width!==width ||
      result.height!==height || result.theme!==theme) return blocked('invalid_worker_result')
  const stride=Math.ceil(width/8), bytes=HEADER_BYTES+stride*height
  if (typeof result.rmi1!=='string'||result.rmi1.length!==4*Math.ceil(bytes/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(result.rmi1)) return blocked('invalid_worker_result')
  const packet=Buffer.from(result.rmi1,'base64')
  if (packet.length!==bytes || packet.toString('base64')!==result.rmi1 ||
      packet.subarray(0,4).toString('ascii')!=='RMI1' ||
      packet.readUInt16LE(4)!==width || packet.readUInt16LE(6)!==height ||
      packet[8]!==0 || packet[9]!==0 || packet[10]!==0 || packet[11]!==0) return blocked('invalid_worker_result')
  const ink=packet.subarray(HEADER_BYTES)
  if (crc32(ink)!==packet.readUInt32LE(12)) return blocked('invalid_worker_result')
  if (width%8 || ink.every(b=>b===0)||ink.every(b=>b===255)) return blocked('invalid_worker_result')
  const invalidNumber=result.diagnostics?.invalidNumber
  const clipped=result.diagnostics?.clippedTextNodes
  const expected=result.diagnostics?.expectedTextMatched
  if (!Number.isInteger(clipped)||clipped<0||clipped>5000||typeof expected!=='boolean') return blocked('invalid_worker_result')
  return {
    recipeId,sourceRevision,variant,width,height,theme,
    status:result.status==='lab_pass'&&(invalidNumber===undefined||invalidNumber===false)&&clipped===0&&expected?'lab_pass':'review',
    publishable:false,
    diagnostics:{clippedTextNodes:clipped,expectedTextMatched:expected,...(invalidNumber===true?{invalidNumber:true}:{})},
    rmi1:packet.toString('base64'),previewPng:previewFromInk(ink,width,height).toString('base64'),
  }
}


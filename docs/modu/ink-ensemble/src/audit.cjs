// Compare ZIP exports to the archived colour treatment or an explicit checkout.
// Node 18+, sharp, unzip. No Creator process or generated frame cache is involved.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')
const {execFileSync} = require('node:child_process')
const {parseArgs, isDeepStrictEqual: same} = require('node:util')
const sharp = require('sharp')

const {positionals, values} = parseArgs({allowPositionals:true, options:{
  atlas:{type:'string'}, out:{type:'string'}, check:{type:'boolean'}, help:{type:'boolean'}
}})
const usage = 'node docs/modu/ink-ensemble/src/audit.cjs [project-root] [--atlas file.json] [--out directory] [--check]'
if (values.help || positionals.length > 1) {
  console.log(usage + '\nDefault: colour-proof. An explicit project root reads that project’s assets. --check writes no reports.')
  process.exit(values.help ? 0 : 2)
}
const sourceRoot = path.resolve(__dirname, '../../../..')
const proof = path.resolve(__dirname,'../colour-proof')
const root = path.resolve(positionals[0] || sourceRoot)
const docs = path.join(root, 'docs/modu/ink-ensemble')
const frameFile = positionals.length ? path.join(root,'assets/scripts/app/model/SmithFrames.ts') : path.join(proof,'SmithFrames.ts')
const textureDir = positionals.length ? path.join(root,'assets/resources/inkFx') : proof
const projectAtlas = path.join(docs, 'atlas.json')
const atlasFile = path.resolve(values.atlas || (positionals.length && fs.existsSync(projectAtlas) ? projectAtlas : path.join(proof,'atlas.json')))
const out = path.resolve(values.out || docs)
const originals = path.resolve(__dirname, '../../vfxsmith')
const baselineFile = path.join(originals,'atlas.json')
const digest = data => createHash('sha256').update(data).digest('hex')
const inputs = {}
function read(file) {
  const bytes = fs.readFileSync(file)
  // Strip machine-specific prefixes when verifying a separate asset-only checkout.
  const relative = path.relative(file.startsWith(root+path.sep) ? root : sourceRoot,file)
  inputs[relative.startsWith('..') ? path.basename(file) : relative] = digest(bytes)
  return bytes
}

// Only decode generated data. Never execute TypeScript from the project being tested.
function clipsOf(text) {
  const body = text.match(/export\s+const\s+clips\s*=\s*(\{[\s\S]*?\})\s*;?\s*export\s/)
  if (!body) throw Error('SmithFrames.ts: missing clips object')
  return JSON.parse(body[1].replace(/([{,]\s*)([\w$]+)\s*:/g,'$1"$2":').replace(/,\s*}$/, '}'))
}
async function rgba(bytes) {
  const {data,info} = await sharp(bytes).raw().toBuffer({resolveWithObject:true})
  if (info.channels !== 4 || info.depth !== 'uchar') throw Error('Expected 8-bit RGBA')
  return {data, w:info.width, h:info.height}
}
function inside(rect,w,h) {
  if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isInteger)) return false
  const [x,y,a,b] = rect
  return x >= 0 && y >= 0 && a > 0 && b > 0 && x+a <= w && y+b <= h
}
function copy(page,x,y,w,h,stride,to,left=0,top=0) {
  for (let row=0;row<h;row++) {
    const offset = ((y+row)*page.w+x)*4
    page.data.copy(to, ((top+row)*stride+left)*4, offset, offset+w*4)
  }
}
function bounds(buf,w,h) {
  const alpha = Buffer.alloc(w*h)
  let l=w, r=-1, t=h, b=-1, mass=0, mx=0, my=0
  for (let p=0;p<alpha.length;p++) {
    const a = alpha[p] = buf[p*4+3]
    if (!a) continue
    const x=p%w, y=Math.floor(p/w)
    l=Math.min(l,x)
    r=Math.max(r,x)
    t=Math.min(t,y)
    b=Math.max(b,y)
    mass+=a
    mx+=x*a
    my+=y*a
  }
  return {alpha,box:mass?[l,t,r-l+1,b-t+1]:null,mass,mx,my,
    center:mass?[mx/mass+.5,my/mass+.5]:null}
}
function sameCenter(a,b) {
  if (!a.mass || !b.mass) return a.mass === b.mass
  // Cross products can exceed Number.MAX_SAFE_INTEGER. No rounded tolerance.
  return ['mx','my'].every(k => BigInt(a[k])*BigInt(b.mass) === BigInt(b[k])*BigInt(a.mass))
}
function merge(a,b) {
  if (!a || !b) return a || b
  const x=Math.min(a[0],b[0]), y=Math.min(a[1],b[1])
  return [x,y,Math.max(a[0]+a[2],b[0]+b[2])-x,Math.max(a[1]+a[3],b[1]+b[3])-y]
}
function totals() {
  return {framesCompared:0,exactFrames:0,emptyPairs:0,alphaChanges:0,missingPixels:0,
    extraPixels:0,intersection:0,union:0,changedRGB:0,boundsChanges:0,centroidChanges:0,
    timeChanges:0,durationChanges:0,maxAlphaDelta:0,maxCentroidShiftPx:0,minIoU:null}
}
function add(target,row) {
  for (const k of Object.keys(target)) {
    if (k === 'minIoU') {
      if (row[k] !== null) target[k] = Math.min(target[k] ?? 1,row[k])
    } else if (k.startsWith('max')) target[k]=Math.max(target[k],row[k])
    else target[k]+=row[k]
  }
}
function compare(src,dst,a,b) {
  const row=totals()
  row.framesCompared=1
  for (let p=0;p<a.alpha.length;p++) {
    const x=a.alpha[p], y=b.alpha[p]
    if (!(x || y)) continue
    row.union++
    if (!x) row.extraPixels++
    else if (!y) row.missingPixels++
    else {
      row.intersection++
      const i=p*4
      if (src[i]!==dst[i] || src[i+1]!==dst[i+1] || src[i+2]!==dst[i+2]) row.changedRGB++
    }
    if (x!==y) {
      row.alphaChanges++
      row.maxAlphaDelta=Math.max(row.maxAlphaDelta,Math.abs(x-y))
    }
  }
  if (row.union) row.minIoU=row.intersection/row.union
  else row.emptyPairs=1
  if (!row.alphaChanges) row.exactFrames=1
  if (!same(a.box,b.box)) row.boundsChanges=1
  if (!sameCenter(a,b)) {
    row.centroidChanges=1
    if (a.mass && b.mass) row.maxCentroidShiftPx=Math.hypot(a.center[0]-b.center[0],a.center[1]-b.center[1])
  }
  return row
}

async function examine(result,ref,spec,clip,pages) {
  const {source,key,errors,counts} = result
  const file = path.join(originals,'source',ref.zip)
  result.zip = ref.zip
  result.sha256 = digest(fs.readFileSync(file))
  if (result.sha256 !== ref.sha256) throw Error('ZIP SHA-256 differs from sources.json: '+ref.sha256)
  const stem = path.basename(file,'.zip')
  const part = ext => execFileSync('unzip',['-p',file,stem+ext],{maxBuffer:32*1024*1024})
  const {frames,meta} = JSON.parse(part('.json'))
  const png = await rgba(part('.png'))
  const p=meta.pixelfx, [w,h]=ref.size, fps=ref.fps, n=ref.frames
  const tag={name:source,from:0,to:n-1,direction:'forward'}
  if (p.id.split('/').pop()!==source || meta.image!==stem+'.png' || meta.format!=='RGBA8888' ||
      !same([png.w,png.h],[meta.size.w,meta.size.h]) || !same(meta.frameTags,[tag]) ||
      !same([p.frameSize,p.pivot,p.frames,frames.length,p.fps,!!p.loop],[ref.size,ref.pivot,n,n,fps,ref.loop]))
    throw Error('ZIP metadata differs from the manifest or PNG')
  if (!spec || !clip || !Array.isArray(clip.frames)) throw Error('Missing atlas entry or runtime clip '+key)
  const {box}=spec
  if (!inside(box,w,h) || !same([clip.w,clip.h],box.slice(2))) throw Error('Invalid box or clip dimensions')
  if (spec.source!==source || spec.start!==0 || spec.end!==n-1) errors.push('Source or frame range mismatch')
  if (clip.frames.length!==n || clip.fps!==fps || spec.fps!==fps) errors.push('Frame count or FPS mismatch')
  // The earlier atlas can serve as a negative control. It did not expose these fields.
  if (atlasFile!==baselineFile) {
    if (!same(spec.pivot,ref.pivot)) errors.push('Atlas pivot differs from ZIP')
    if (!Array.isArray(spec.durations) || spec.durations.length!==n) errors.push('Atlas durations missing or wrong length')
  }
  Object.assign(result,{size:ref.size,pivot:ref.pivot,box,pivotInBox:[p.pivot[0]-box[0],p.pivot[1]-box[1]],
    frames:n,fps,atlasFPS:spec.fps,runtimeFPS:clip.fps,runtimeFrames:clip.frames.length,
    durationMs:n*1000/fps,runtimeDurationMs:clip.frames.length*1000/clip.fps})
  const original=createHash('sha256'), restored=createHash('sha256')
  const byHash=new Map(), diffs=[]
  const src=Buffer.alloc(w*h*4), dst=Buffer.alloc(w*h*4)
  let elapsed=0, whole=null
  for (let i=0;i<n;i++) {
    const f=frames[i], {x,y}=f.frame
    if (f.filename!==stem+' '+i || f.rotated || f.trimmed || !same(f.sourceSize,{w,h}) ||
        !same(f.spriteSourceSize,{x:0,y:0,w,h}) || f.frame.w!==w || f.frame.h!==h ||
        x!==i%p.columns*w || y!==Math.floor(i/p.columns)*h || !inside([x,y,w,h],png.w,png.h))
      throw Error('Unexpected source order or rectangle at frame '+i)
    elapsed+=f.duration
    if (spec.durations && spec.durations[i]!==f.duration) {
      counts.durationChanges++
      errors.push('Frame '+i+' lasts '+f.duration+' ms in ZIP vs '+spec.durations[i]+' ms in atlas')
    }
    const runtimeEnd=Math.round((i+1)*1000/clip.fps)
    if (elapsed!==Math.round((i+1)*1000/fps) || elapsed!==runtimeEnd) {
      counts.timeChanges++
      errors.push('Frame '+i+' ends at '+elapsed+' ms in source vs '+runtimeEnd+' ms in runtime data')
    }
    copy(png,x,y,w,h,w,src)
    const a=bounds(src,w,h)
    whole=merge(whole,a.box)
    original.update(a.alpha)
    const hash=digest(a.alpha)
    if (!byHash.has(hash)) byHash.set(hash,[])
    byHash.get(hash).push(i)
    const rect=clip.frames[i]
    if (!Array.isArray(rect) || rect.length!==7 || !rect.every(Number.isInteger)) {
      errors.push('Invalid or missing runtime frame '+i)
      continue
    }
    const [page,u,v,rw,rh,left,top]=rect, pageData=pages[page]
    if (!pageData || !inside([u,v,rw,rh],pageData.w,pageData.h) || !inside([left,top,rw,rh],clip.w,clip.h)) {
      errors.push('Runtime frame outside page or clip at '+i)
      continue
    }
    // PixelClips.ts stores left/top within a stable trimmed canvas, not the export canvas.
    dst.fill(0)
    copy(pageData,u,v,rw,rh,w,dst,box[0]+left,box[1]+top)
    const b=bounds(dst,w,h)
    restored.update(b.alpha)
    const row=compare(src,dst,a,b)
    add(counts,row)
    if (row.alphaChanges) {
      const first=a.alpha.findIndex((value,j)=>value!==b.alpha[j])
      diffs.push({i,rect,sourceAlpha:hash,packedAlpha:digest(b.alpha),
        firstChange:[first%w,Math.floor(first/w),a.alpha[first],b.alpha[first]],
        sourceBox:a.box,packedBox:b.box,sourceCenter:a.center,packedCenter:b.center,
        changes:row.alphaChanges,missing:row.missingPixels,extra:row.extraPixels,
        maxDelta:row.maxAlphaDelta,iou:row.minIoU})
    }
  }
  result.exportDurationMs=elapsed
  result.sourceBox=whole
  if (!same(whole,box)) errors.push('Clip box differs from the union of source alpha bounds')
  result.sourceAlphaSHA256=original.digest('hex')
  result.packedAlphaSHA256=counts.framesCompared===n ? restored.digest('hex') : null
  result.orderedAlphaEqual=result.sourceAlphaSHA256===result.packedAlphaSHA256 && clip.frames.length===n
  if (!result.orderedAlphaEqual) errors.push('Alpha sequence mismatch')
  if (diffs.length) {
    for (const d of diffs) d.matchesSourceIndices=byHash.get(d.packedAlpha) || []
    result.diffs=diffs
  }
}

const ratio = counts => counts.union ? counts.intersection/counts.union : null
const fmt = n => n===null ? '—' : String(n)
function markdown(report) {
  const {counts:c,groups,passed,expected,ok}=report
  const link = file => path.relative(out,file).split(path.sep).join('/')
  const page = name => link(path.join(textureDir,name+'.png'))
  const rows=[
    '# 墨渡 · 原包与彩墨图集逐帧核验','',
    (ok?'':'未通过全部检查。')+passed+' / '+groups.length+' 组通过，'+c.exactFrames+' / '+expected+' 帧的透明度逐字节相同。','',
    '按 [ZIP 清单]('+link(path.join(originals,'sources.json'))+') 核对 SHA-256，取[原始映射]('+link(baselineFile)+')的前 28 个完整片段。读取'+(positionals.length?'指定工程':'彩墨归档')+'的[帧表]('+link(frameFile)+')和两张纹理 [riverArts]('+page('riverArts')+')、[current]('+page('current')+')。按[图集框]('+link(atlasFile)+')与每帧偏移还原到原包画布，核对支点和帧时长，保留空白帧。','',
    '| 检查项 | 结果 |','| --- | ---: |',
    '| 完成逐帧比较 | '+c.framesCompared+' |',
    '| 透明度不同的像素 | '+c.alphaChanges+' |',
    '| 最大透明度差（0–255） | '+c.maxAlphaDelta+' |',
    '| 缺失 / 新增非透明像素 | '+c.missingPixels+' / '+c.extraPixels+' |',
    '| 非透明像素交集 / 并集 | '+c.intersection+' / '+c.union+' |',
    '| 合并 IoU / 最低单帧 IoU | '+fmt(report.iou)+' / '+fmt(c.minIoU)+' |',
    '| 两边均透明的空帧 | '+c.emptyPairs+' |',
    '| 边界 / 质心不同的帧 | '+c.boundsChanges+' / '+c.centroidChanges+' |',
    '| 有质心可比较的帧中最大偏移（像素） | '+c.maxCentroidShiftPx+' |',
    '| 单帧 / 累计时长不同的帧 | '+c.durationChanges+' / '+c.timeChanges+' |',
    '| 交集中 RGB 改变的像素 | '+c.changedRGB+' |','',
    'IoU 以透明度大于 0 的像素为准，排除双方都透明的空帧。边界取最小外接矩形，质心按像素中心与透明度加权，用整数交叉相乘核对。每个帧尾的时间按帧号与帧率计算，四舍五入至原包使用的整数毫秒。顺序核对按下标逐帧比较，并对整段透明度字节流计算 SHA-256。透明度完全相同的两帧互换无法靠此检查辨别。','',
    '本报告只覆盖原包的完整片段与图集数据。RGB 允许改变。以上指标无法衡量主观相似度，也不验证实战中的锚点、播放速度、运行时缩放或混合效果。','',
    '| 片段 | 原包 | FPS | 原包时长（毫秒） | 透明度一致帧 | 最低 IoU | RGB 改变像素 | 结果 |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |',
    ...groups.map(g=>'| '+[g.key,'['+g.source+']('+link(path.join(originals,'source',g.zip))+')',g.fps??'—',
      g.exportDurationMs??'—',g.counts.exactFrames+' / '+(g.frames??'—'),fmt(g.counts.minIoU),g.counts.changedRGB,g.ok?'通过':'未通过'].join(' | ')+' |'),
    '', '## 复核','',
    '在工程根目录使用 Node.js 18 及以上版本，确保系统有 unzip，Node.js 可加载 sharp。','',
    '```sh',usage.split(' [')[0]+' --check','```','',
    '默认校验彩墨归档。去掉 `--check` 可重建本页和 [JSON 明细](fidelity.json)。[校验脚本]('+link(__filename)+')支持指定工程根目录、`--atlas` 元数据路径和 `--out` 报告目录。JSON 含输入哈希、逐组时间与透明度序列哈希，出现差异时记录从 0 开始的帧号及首个变化像素的横坐标、纵坐标、源透明度、图集透明度。'
  ]
  return rows.join('\n')+'\n'
}

async function main() {
  const manifest=JSON.parse(read(path.join(originals,'sources.json')))
  const baseline=Object.entries(JSON.parse(read(baselineFile))).slice(0,28)
  const expected=Object.values(manifest).reduce((n,v)=>n+v.frames,0)
  if (expected!==1355 || baseline.length!==28 ||
      !same(baseline.map(([,a])=>a.source).sort(),Object.keys(manifest).sort()))
    throw Error('Expected all 28 distinct exports and 1355 frames')
  const atlas=JSON.parse(read(atlasFile))
  const clips=clipsOf(read(frameFile).toString())
  const pages=await Promise.all(['riverArts','current'].map(k=>rgba(read(path.join(textureDir,k+'.png')))))
  const groups=[], counts=totals()
  for (const [key,{source}] of baseline) {
    const g={key,source,errors:[],counts:totals()}
    try { await examine(g,manifest[source],atlas[key],clips[key],pages) }
    catch (e) { g.errors.push(e.message) }
    g.iou=ratio(g.counts)
    g.ok=!g.errors.length && g.counts.exactFrames===manifest[source].frames &&
      !g.counts.boundsChanges && !g.counts.centroidChanges && !g.counts.timeChanges
    if (!g.ok) console.error(key, g.errors.slice(0,3), 'changed pixels',g.counts.alphaChanges)
    groups.push(g)
    add(counts,g.counts)
  }
  const passed=groups.filter(g=>g.ok).length
  const ok=passed===28 && counts.exactFrames===expected
  const summary={ok,passed,expected,counts,iou:ratio(counts)}
  if (!values.check) {
    const report={...summary,inputs,groups}
    fs.mkdirSync(out,{recursive:true})
    fs.writeFileSync(path.join(out,'fidelity.json'),JSON.stringify(report,null,2)+'\n')
    fs.writeFileSync(path.join(out,'fidelity.md'),markdown(report))
  }
  console.log(JSON.stringify(summary,null,2))
  if (!ok) process.exitCode=1
}
main().catch(err=>{ console.error(err); process.exitCode=2 })

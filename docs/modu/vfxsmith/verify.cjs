const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const ts=require('typescript')
const root=path.resolve(__dirname,'../../..'),model=path.join(root,'assets/scripts/app/model')
const read=p=>JSON.parse(fs.readFileSync(p))
function load(name){
 const code=fs.readFileSync(path.join(model,name+'.ts'),'utf8')
 const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText
 const result={}
 new Function('exports','require',js)(result,k=>k.includes('Enumer')?{UI_ZORDER:{}}:load(path.basename(k)))
 return result
}
const data=file=>read(path.join(__dirname,file+'.json'))
const {clips,autoClips,clipColors,shades}=load('SmithFrames')
const {assignments,playable,released,availableTeam}=load('SmithRoster')
const {repertoire,majors,basics,passives,toneOf}=load('InkRepertoire')
const tables=key=>read(path.join(root,'assets/resources/json/static_'+key+'.json'))
const heroes=tables('hero'),skills=tables('skill'),src=data('sources'),atlas=data('atlas')
const origins=keys=>new Set(Object.values(keys).map(key=>atlas[key].source))
const owned=Object.keys(src)
const sources=[origins(basics),origins(majors),origins(passives)]
assert.deepEqual(sources.map(s=>s.size),[17,19,5])
const description=require('./src/weapons.cjs').names
assert.deepEqual(Object.keys(description),Object.keys(basics))
const accents={10002:'cut',10003:'arc',10023:'barrage'}
assert.deepEqual([...sources.flatMap(s=>[...s]),...origins(accents)].filter(k=>!k.startsWith('ink-')).sort(),owned.sort())
assert.deepEqual(Object.keys(atlas).sort(),Object.keys(clips).sort())
assert.equal(Object.keys(data('atlas-map')).length,72)
let frames=0,packed=0
for(const [key,info]of Object.entries(src)){
 const file=fs.readFileSync(path.join(__dirname,'source',info.zip))
 assert.equal(crypto.createHash('sha256').update(file).digest('hex'),info.sha256,key)
 assert(Object.values(atlas).some(a=>a.source===key&&a.start===0&&a.end===info.frames-1),key)
 frames+=info.frames
}
const textures=['riverArts','current'].map(name=>{
 const file=path.join(root,'assets/resources/inkFx',name+'.png')
 const tex=read(file+'.meta'),header=fs.readFileSync(file)
 const size=[header.readUInt32BE(16),header.readUInt32BE(20)]
 assert.deepEqual(size,[tex.width,tex.height])
 assert.equal(tex.filterMode,'bilinear')
 assert(!tex.genMipmaps&&Object.keys(tex.platformSettings).length===0)
 return size
})
for(const [key,c]of Object.entries(clips)){
 const spec=atlas[key]
 assert.deepEqual([c.w,c.h],spec.box.slice(2),key+' was resampled')
 assert.equal(spec.end-spec.start+1,c.frames.length,key)
 assert.equal(spec.tone,clipColors[key])
 assert(shades[spec.tone])
 for(const [sheet,x,y,w,h,left,top] of c.frames){
    assert(textures[sheet]&&x>0&&y>0&&w>0&&h>0&&x+w<textures[sheet][0]&&y+h<textures[sheet][1],key)
    assert(left>=0&&top>=0&&left+w<=c.w&&top+h<=c.h,key)
    packed++
 }
}
const summary=data('solo'),groups=data('roster'),access=data('access'),life=data('lifecycle')
assert(life.noPostHitRings&&life.oneBossWarning&&life.nativeAltar)
assert.deepEqual(life.atlases,textures)
assert.deepEqual(released,summary.map(x=>x.id))
assert.deepEqual(released,access.open)
assert.deepEqual(released,[...new Set(groups.flatMap(g=>g.ids))].sort())
assert.deepEqual(availableTeam([10033,10002,10031,10023]),[10001,10002,10003,10023])
assert.equal(access.preserved,32)
assert(access.to>access.from&&access.rankFrames>0)
assert.equal(groups.length,5)
assert(groups.every(g=>!g.stale&&!g.rigid&&g.livePaint<=76))
assert(life.localOnly&&life.paused&&life.doubleSpeed&&life.exit&&life.dense&&life.disabled&&life.reused)
assert(life.allRifts&&life.noStack&&life.retired&&life.moving&&life.empty&&life.riftOff&&life.riftPause&&life.flush)
assert(life.oneAimedAltar&&life.oneSeal&&life.threeClosest&&life.singleCyclone&&life.twoCyclones&&life.noDuplicateCyclone)
assert.equal(life.skills.length,19)
assert.equal(life.screens.length,0)
assert([...groups,...summary].every(g=>Object.keys(g.screen).length===0))
const artFor=id=>summary.find(x=>x.main===id)
const fire=artFor(100062),seal=artFor(100092),wind=artFor(100182),rift=artFor(100232)
assert.equal(fire.placed['100062/release'],1)
assert(!fire.placed['100062/field']&&fire.bullets['100062']===3)
assert.equal(seal.placed['100092/field'],1)
assert(!seal.placed['100092/strike']&&seal.contact.filter(k=>k[1]===100092).length>1)
assert.equal(wind.cyclones[0].targets,3)
assert.equal(rift.rifts[0].cuts,rift.rifts[0].living)
assert(!wind.contact.some(k=>k[1]===100182)&&!rift.contact.some(k=>k[1]===100232))
const tones={violet:'紫罗兰',red:'朱红',cinnabar:'丹砂',lapis:'青金蓝',gold:'鎏金',amber:'琥珀',orchid:'兰紫',peony:'桃红',pine:'松青',frost:'霜白蓝',azure:'湖蓝',indigo:'靛青',jade:'翠绿',blue:'宝蓝',ruby:'胭脂红'}
const checks=data('wave_test')
assert.equal(checks.length,6)
for(const c of checks){
  assert.equal(c.flight,1)
  if(c.skill===100231){
    assert.equal(c.hit.length,0)
    assert.equal(c.sparks.length,0)
  }else{
    assert.equal(c.hit.length,1)
    assert(c.hit[0].error<1&&c.sparks.length&&Math.max(...c.sparks)<.2)
    assert(c.direction.length&&Math.min(...c.direction)>.95)
  }
}
const guides=summary.map(x=>x.alignment)
assert.equal(guides.filter(m=>m.measured).length,17)
assert(guides.every(m=>m.maxTipError<.1&&m.maxContactError<.2))
assert.equal(summary.find(r=>r.id===10019).placed['100192/strike'],15)
assert.equal(summary.find(r=>r.id===10027).placed['100272/strike'],8)
const total=k=>guides.reduce((n,q)=>n+q[k],0)
const alignment={waveSamples:total('measured'),contactSamples:total('contactFrames'),targetedShots:checks.length-1,misses:1}

const details=['# 侠客技能与配色','','由 verify.cjs 从角色表、图集和实战采样生成。每个大招各占一份原始素材。没有普通攻击的角色继续沿用原技能表。','','| ID | 侠客 | 普攻 | 大招 | 大招主色 | 大招素材 |','| --- | --- | --- | --- | --- | --- |']
const seen=new Set()
function visible(key,sample){
 const file=atlas[key],source=src[file.source]
 assert.equal(file.start,0,key)
 assert.equal(file.end+1,source.frames,key)
 assert(sample?.poses.length>=5,'missing rendered poses '+key)
 seen.add(file.source)
}
for(const {id,visiblePaint,rendered}of summary){
 const {name,normalSkill:n,initiativeSkill:s}=heroes[id],key=majors[s]
 assert.equal(assignments[id][0],s)
 assert.equal(assignments[id][1],key)
 assert(visiblePaint[s]>0&&repertoire.get(s).some(r=>r.key===key),id)
 for(const k of [key,accents[id]].filter(Boolean)){
   assert(repertoire.get(s).some(r=>r.key===k&&r.start===0&&r.end===1),k)
   visible(k,rendered[k])
 }
 for(const r of repertoire.get(s))assert.equal(clipColors[r.key],toneOf(s),id+' / '+r.key)
 if(n){
   assert(visiblePaint[n]>0,n)
   if(![10024,10027].includes(id))assert.equal(toneOf(n),toneOf(s),name)
   for(const r of repertoire.get(n))assert.equal(clipColors[r.key],toneOf(n),name)
   const wave=autoClips[n]
   assert.equal(atlas[wave.jet].source,n===100011?'crescent-sword-wave':'ink-'+n,name)
   assert.equal(clipColors[wave.jet],toneOf(n),name)
   assert.equal(clipColors[wave.hit],toneOf(n),name)
   assert(rendered[wave.jet]?.poses.length>=5,'missing battle poses '+wave.jet)
   if(n===100011)visible(wave.jet,rendered[wave.jet])
   const c=clips[wave.jet]
   assert(new Set(c.frames.map(r=>r.join(','))).size>=7,'missing poses '+name)
   assert.equal(c.frames.length,c.tip.length)
   assert(c.tip.every(x=>x>0&&x<=c.w))
   assert(!repertoire.get(n).some(r=>r.beat==='release'||r.beat==='pulse'))
 }
 const links=[key,accents[id]].filter(Boolean).map(k=>src[atlas[k].source]).map(art=>'['+art.name+'](source/'+art.zip+')')
 details.push('| '+[id,name,n?(description[n]+([100191,100301].includes(n)?'（友方）':'')):'—',skills[s].name,tones[toneOf(s)],links.join('、')].join(' | ')+' |')
}
const closed=Object.keys(heroes).filter(id=>!playable(id)).map(id=>heroes[id].name)
assert.equal(closed.length,13)
details.push('','暂未开放的侠客为'+closed.join('、')+'。','', '## 被动事件', '', '| 触发 | 素材 | 色彩 |','| --- | --- | --- |')
for(const [buff,key]of Object.entries(passives)){
 const art=src[atlas[key].source]
 if(+buff)visible(key,summary.find(x=>x.rendered[key]?.poses.length>=5)?.rendered[key])
 else {assert(access.rankFrames>0);seen.add(atlas[key].source)}
 const event={0:'战斗中实际升级',30020:'陆横舟 · 暴伤成长',30006:'白凝霜 · 减速生效',30042:'唐小满 · 免疫施加',30047:'柳十音 · 能量恢复速度增加'}[buff]
 if(+buff)assert(summary.some(x=>x.placed[buff+'/passive']>0&&x.visiblePaint[buff]>0),buff)
 details.push('| '+event+' | ['+art.name+'](source/'+art.zip+') | '+tones[clipColors[key]]+' |')
}
for(const [name,rows]of [['single',summary],['multi',groups]])assert(rows.every(r=>r.livePaint<=76),name)
const stats={sources:owned.length,sourceFrames:frames,packedFrames:packed,clips:Object.keys(clips).length,normalEffects:sources[0].size,normalHeroes:Object.keys(basics).length,alignment,active:released.length,passives:5,unavailable:closed,verifiedFrames:summary.reduce((a,s)=>a+s.frames,0)+groups.reduce((a,s)=>a+s.verified,0),multiHits:groups.reduce((a,s)=>a+s.hits,0),peak:Math.max(...groups.map(s=>s.livePaint)),screen:life.screens.length}
assert.deepEqual([...seen].sort(),owned.sort())
stats.renderedSources=seen.size
stats.nativeFrames=packed
stats.atlases=textures
stats.postHitCircles=life.skillCircles
stats.castAccents=accents
fs.writeFileSync(path.join(__dirname,'skills.md'),details.join('\n')+'\n')
fs.writeFileSync(path.join(__dirname,'verified.json'),JSON.stringify(stats,null,2)+'\n')
console.log(stats)

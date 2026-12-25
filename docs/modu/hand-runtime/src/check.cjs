// Node + TypeScript + sharp. Run node check.cjs [isolated-project-root].
// INK_CHECK_OUTPUT selects an alternate path for a pre-integration baseline.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const ts=require('typescript'),sharp=require('sharp'),{createHash}=require('node:crypto')
const root=path.resolve(process.argv[2]||path.join(__dirname,'../../../..'))
const report=process.env.INK_CHECK_OUTPUT||path.resolve(__dirname,'../check.json')
const skills=require(root+'/assets/resources/json/static_skill.json')
const heroes=require(root+'/assets/resources/json/static_hero.json')
const sha=b=>createHash('sha256').update(b).digest('hex')
const primary='taiji barrage cyclone voidCut delayCut arc moon cut snow brush scroll altar roar cross lance fan sickle grasp rain dash laser storm rift razor water bloom rank'.split(' ')

// Only the Creator node/texture API and unrelated game services are mocked.
// Sample actual SpriteFrames, launch timing, harm dispatch and effects pools.
class Node {
    constructor(){this.x=this.y=0; this.scaleX=this.scaleY=1; this.activeInHierarchy=true; this.events=0}
    addChild(node){node.parent=this}
    addComponent(C){const c=new C(); c.node=this; return c}
    setAnchorPoint(x,y){this.anchorX=x; this.anchorY=y}
    setContentSize(w,h){this.width=w; this.height=h}
    setScale(x,y){this.scaleX=x; this.scaleY=y}
    setPosition(x,y){this.x=x; this.y=y}
    removeFromParent(){this.parent=null}
    destroy(){this.destroyed=true}
    emit(name,...args){assert.equal(name,'ink-hit'); assert.deepEqual(args,[]); this.events++}
}
const sheet={setFilters(){}},extra={setFilters(){}},effect={},ordinary={}
class Sprite {
    static SizeMode={CUSTOM:0}; trim=true; material=ordinary
    setMaterial(_,m){return this.material=m}
    getMaterial(){return this.material}
}
const cc={Node,Sprite,isValid:o=>o&&!o.destroyed,Color:{WHITE:{}},Texture2D:{Filter:{LINEAR:1}},
    game:{renderType:1,RENDER_TYPE_CANVAS:0},Material:{create:e=>({effect:e,setProperty(){}})},
    resources:{get:path=>path==='inkFx/riverArts'?sheet:effect},rect:(...r)=>r,size:(w,h)=>[w,h],v2:(x,y)=>[x,y],
    SpriteFrame:class {constructor(texture,rect,rotated,offset,size){
        assert(!rotated);Object.assign(this,{texture,rect,offset,size})
    } getTexture(){return this.texture}}}
const modules={
    CCAnimation:{},GameManager:{},InkCombat:{evolutionContact(){},evolutionFactor(){return 1}},
    Enumer:{UI_ZORDER:{hitUpZoder:1,hitDownZoder:-1}},
    Global:{DS:Number,random2:()=>100},PlayerManager:{default:{isForbidNumber:true}},
    Enum:{COMMONLOGICTYPE:{}},EventDispatcher:{default:{dispatchEvent(){}}},Events:{default:{}}
}
function load(key){
    const name=path.basename(key)
    if(modules[name])return modules[name]
    const parent=({HurtDeal:'states/',NativeArts:'hero/',FightEnum:'../other/',ModuTables:'../module/pve/'})[name]||''
    const file=root+'/assets/scripts/app/model/'+parent+name+'.ts'
    const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{
        module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText
    const out=modules[name]={}
    new Function('exports','require','cc',js)(out,load,cc)
    return out
}
const {autoClips,clips,registration,apex,clipColors,shades}=load('SmithFrames')
if(fs.existsSync(root+'/assets/resources/json/modu_roster.json')){
    const dir=root+'/assets/resources/json/',raw={}
    for(const file of fs.readdirSync(dir))if(file.endsWith('.json'))raw[file.slice(0,-5)]=require(dir+file)
    load('ModuTables').installTables(raw)
}
const {released}=load('SmithRoster')
// Mirror SecretManager's runtime conversion for the playable roster.
// The stored 100191/100301 rows alone describe obsolete ally assists.
const native=fs.existsSync(root+'/assets/scripts/app/model/hero/NativeArts.ts')
if(native){
    const {prepareNativeSkill,nativeHero}=load('NativeArts')
    const {tables}=load('ModuTables')
    const initial=new Map()
    for(const id of Object.keys(tables.cues.basics))
        initial.set(+id,{...skills[id],...tables.native.moves[id]})
    for(const row of Object.values(skills))prepareNativeSkill(row)
    for(const id of released){
        const h=heroes[id]
        nativeHero(h)
        const s=skills[h.normalSkill],before=initial.get(+s.id)
        assert(before && +s.id!==+h.initiativeSkill)
        for(const k of ['atk','range','actTime','endTime','crit'])assert.equal(s[k],before[k],s.id+' '+k)
        assert.deepEqual([s.skillType,s.type,s.search,s.dragType],[1,1,0,1])
        assert.deepEqual([s.campType,s.launch,s.hurtRect,s.hurtTime,s.extra,s.dragData].map(x=>JSON.parse(x)),
            [[1],[1],[],[],[],[s.range]],'Direct attack contract '+s.id)
        assert.equal(h.des.split(tables.native.attack.heroSection).length,2)
        assert(s.des.includes(Math.round(s.atk*100)+'%'))
    }
}
const {default:Tide,TideKind,flights,links}=load('InkTide'),{default:Theatre}=load('InkTheatre')
const {repertoire,swift,majors,passives}=load('InkRepertoire'),HurtDeal=load('HurtDeal').default
const {flightPlayback=1}=load('SmithWave')
const {pixelFrame,releasePigment}=load('PixelClips')
const pages=[sheet,extra]
async function readPage(name,index){
    const bytes=fs.readFileSync(path.join(root,'assets/resources/inkFx',name+'.png'))
    const {data,info}=await sharp(bytes).extractChannel(3).raw().toBuffer({resolveWithObject:true})
    const {width,height}=info
    const meta=JSON.parse(fs.readFileSync(path.join(root,'assets/resources/inkFx',name+'.png.meta')))
    assert.deepEqual([width,height],[meta.width,meta.height],name)
    Object.assign(pages[index],{width,height,alpha:data})
    return {name,width,height,sha256:sha(bytes)}
}
// Validate the generated pages against the hand-paint recipe. Old builds
// have neither registration data nor an apex table, and use no such recipe.
async function verifyPaint(){
    if(!registration&&!apex)return null
    const dir=path.resolve(__dirname,'..'),fx=path.join(root,'assets/resources/inkFx')
    const record=JSON.parse(fs.readFileSync(process.env.INK_BAKED_RECORD||path.join(dir,'baked.json')))
    assert(!clips.orbitFar)
    if(clips.sickle5){
        for(const name of ['thread','five','rain','duet'])
            assert.equal(sha(fs.readFileSync(path.join(__dirname,name+'.js'))),record[name+'Program'])
        assert.equal(sha(fs.readFileSync(path.join(dir,'art/five',record.combo.archive))),record.combo.sha256)
        const sweeps=repertoire.get(100072)
        const ticks=JSON.parse(skills[100072].hurtTime)
        assert.equal(sweeps.length,ticks.length)
        let next=0
        for(const [i,move] of sweeps.entries()){
            const segment=record.clips[move.key]
            assert.equal(segment.mode,'combo')
            assert.equal(segment.first,next)
            next=segment.last+1
            const overlap=flightPlayback<1?.05:0
            if(ticks[i+1])assert(Math.abs(move.life-(ticks[i+1]-ticks[i])-overlap)<1e-6)
            else assert.equal(move.life,overlap?.56:.4)
            assert.deepEqual(registration[move.key],segment.anchor)
        }
        assert.equal(next,record.combo.frames)
    }
    assert.equal(sha(fs.readFileSync(path.resolve(dir,'..',record.source))),record.program)
    for(const source of Object.values(record.sheets))
        assert.equal(sha(fs.readFileSync(path.resolve(dir,source.file))),source.sha256,source.file)
    for(const [name,digest] of Object.entries(record.outputs)){
        const file=name.endsWith('.ts')?path.join(root,'assets/scripts/app/model',name):path.join(fx,name)
        const bytes=fs.readFileSync(file)
        // Creator removes the packer's trailing newline on JSON reimport.
        // Keep byte-exact checks on scripts and PNGs, and compare every
        // metadata field after serializing in the packer's original format.
        const expectedFormat=name.endsWith('.meta')?JSON.stringify(JSON.parse(bytes),null,2)+'\n':bytes
        assert.equal(sha(expectedFormat),digest,name+' differs from the recorded bake')
    }
    assert.deepEqual(Object.keys(record.clips).sort(),Object.keys(clips).sort())
    assert.deepEqual(Object.keys(apex).sort(),[...primary,'bloodRain','higan','dharma'].sort())
    assert.deepEqual(repertoire.get(100022).map(r=>r.key),['dharma','windTip','windBreak'])
    for(const key of ['windTip','windBreak'])assert.equal(record.clips[key].sheet,'winds')
    for(const key of ['haft','vajra','fissure','quake','fistSky','fistRiver','fistCore','qiBreak'])assert(!clips[key])
    assert.equal(record.clips.dharma.sheet,'vow')
    assert.equal(clips.dharma.frames.length,18)
    assert.equal(apex.dharma,12.5/18)
    assert.deepEqual(repertoire.get(100252).map(r=>r.key),['higan','pistil'])
    for(const key of ['dharma','windTip','windBreak','higan','pistil']){
        assert.equal(record.clips[key].mode,'duet')
        assert.deepEqual(registration[key],record.clips[key].anchor)
    }
    assert.deepEqual(JSON.parse(skills[100022].hurtTime),[1.15])
    assert.equal(skills[100022].atk,7.2)
    for(const key of ['higan','pistil'])assert.equal(record.clips[key].sheet,'groundPetals')
    assert.equal(skills[100252].effectDelay/JSON.parse(skills[100252].extra)[0],6)
    const rain=skills[100012],actions=repertoire.get(100012)
    assert.equal(rain.name,'血雨万剑')
    assert.equal(rain.type,6)
    assert.equal(rain.dragType,2)
    assert.deepEqual(JSON.parse(rain.dragData),[rain.range,...JSON.parse(rain.hurtRect)])
    assert.equal(rain.atk*JSON.parse(rain.hurtTime).length,8)
    assert.deepEqual(actions.map(row=>[row.beat,row.key]),[['field','bloodRain'],['strike','bloodPoint']])
    assert.equal(apex.bloodRain,JSON.parse(rain.hurtTime)[0]/actions[0].life)
    for(const key of ['bloodRain','bloodPoint']){
        assert.equal(record.clips[key].mode,'shower')
        assert.deepEqual(registration[key],record.clips[key].anchor)
    }
    assert.equal(clipColors.rift,'malachite')
    assert.equal(clipColors.rift,clipColors[autoClips[100241].hit])
    assert.equal(clipColors.scroll,'persimmon')
    assert.equal(record.colours,sha(fs.readFileSync(path.join(__dirname,'colours.json'))))
    const roles=Object.values(record.roles),physical={}
    assert.equal(roles.length,19)
    assert.equal(new Set(roles.map(r=>r.tone)).size,roles.length)
    for(const {normal,id,main,tone,parts} of roles){
        const expected=new Set(repertoire.get(id).map(a=>a.key))
        if(flights[id])expected.add(flights[id][0])
        if(links[id])expected.add(links[id])
        assert.deepEqual(new Set(parts),expected,String(id))
        assert.equal(majors[id],main)
        assert.equal(clipColors[autoClips[normal].hit],tone)
        for(const key of parts){
            assert.equal(clipColors[key],tone,key)
            assert(record.clips[key].grade>0,key)
            physical[key]=0
        }
    }
    // Check the actual packed RGB against the segments of the gradient.
    // A canvas round trip quantizes a channel before, during and after
    // premultiplication. At alpha >=210 allow 1+127.5/210 per channel.
    function onRamp(data,at,ramp){
        const r=data[at],g=data[at+1],b=data[at+2]
        for(let i=1;i<ramp.length;i++){
            const c=ramp[i-1],d=ramp[i]
            const x=r-(c>>16),y=g-((c>>8)&255),z=b-(c&255)
            const dx=(d>>16)-(c>>16),dy=((d>>8)&255)-((c>>8)&255),dz=(d&255)-(c&255)
            const t=Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz)))
            if((x-dx*t)**2+(y-dy*t)**2+(z-dz*t)**2<=3*(1+127.5/210)**2)return true
        }
        return false
    }
    for(const [page,name] of ['riverArts','current'].entries()){
        const {data,info}=await sharp(path.join(fx,name+'.png')).raw().toBuffer({resolveWithObject:true})
        for(const key of Object.keys(physical))for(const [p,x,y,w,h] of clips[key].frames){
            if(page!==p)continue
            const ramp=shades[clipColors[key]]
            for(let j=y;j<y+h;j+=3)for(let k=x;k<x+w;k+=3){
                const at=4*(j*info.width+k)
                if(data[at+3]<210)continue
                assert(onRamp(data,at,ramp),'Unmatched pigment in '+key+' at '+k+','+j)
                physical[key]++
            }
        }
        for(const [i,[p,x,y,w,h]] of clips.rift.frames.entries()){
            if(page!==p)continue
            let vivid=0,visible=0
            for(let j=y;j<y+h;j++)for(let k=x;k<x+w;k++){
                const at=4*(j*info.width+k)
                if(data[at+3]<20)continue
                visible++
                const green=data[at+1]-Math.max(data[at],data[at+2])
                assert(green>=-1,'Unexpected hue in miasma frame '+i)
                if(green>=20)vivid++
            }
            assert(!visible||vivid>0,'Missing green pigment in frame '+i)
        }
    }
    for(const key of Object.keys(physical))assert(physical[key]>0,'Unsampled '+key)
    for(const [key,r] of Object.entries(record.clips)){
        const c=clips[key]
        assert.deepEqual([c.w,c.h,c.frames.length,c.fps,clipColors[key]],[...r.box.slice(2),r.count,r.fps,r.tone],key)
        if(primary.includes(key)){
            assert.equal(r.mode,key==='sickle'&&clips.sickle5?'combo':'score',key)
            assert.equal(apex[key],r.impact,key)
            assert.deepEqual(registration[key],r.anchor,key)
        }
    }
    for(const {style,jet,hit} of Object.values(autoClips)){
        const shot=record.clips[jet],strike=record.clips[hit]
        assert.equal(shot.style,style)
        assert.equal(shot.mode,'thread')
        if(style==='brush'||style==='voidCut'){
            assert.equal(strike.mode,'score')
            assert.equal(strike.source,style)
        }else assert.equal(strike.mode,'contact')
    }
    // Check Creator's imported rectangles and texture UUIDs independently
    // of the offline packer, which reads the plist rather than subMetas.
    const atlas=JSON.parse(fs.readFileSync(path.join(fx,'stroke.plist.meta')))
    const texture=JSON.parse(fs.readFileSync(path.join(fx,'stroke.png.meta')))
    assert.equal(atlas.rawTextureUuid,texture.uuid)
    const {data,info}=await sharp(path.join(fx,'stroke.png')).extractChannel(3).raw().toBuffer({resolveWithObject:true})
    const rects=Object.entries(atlas.subMetas)
    assert.equal(rects.length,Object.keys(record.pooled).length)
    for(const [name,r] of rects){
        const {trimX:x,trimY:y,width:w,height:h}=r
        assert(clips[record.pooled[path.basename(name,'.png')]],name)
        assert.equal(r.rawTextureUuid,texture.uuid,name)
        assert(x>=0&&y>=0&&x+w<=info.width&&y+h<=info.height,name)
        let painted=false
        for(let j=y;j<y+h&&!painted;j++){
            const start=j*info.width+x
            painted=data.subarray(start,start+w).some(v=>v>32)
        }
        assert(painted,'Blank auxiliary sprite '+name)
    }
    return {sourceSheets:Object.keys(record.sheets).length,outputs:Object.keys(record.outputs).length,
        majorRampSamples:physical,uniqueMajorTones:roles.length,
        registeredAnchors:Object.keys(registration).length,pooledFrames:rects.length}
}
async function check(){
    const [textures,paint]=await Promise.all([Promise.all(['riverArts','current'].map(readPage)),verifyPaint()])
    const tide=new Tide(),theatre=new Theatre()
    tide.install(extra);tide.installBreath(sheet)
    const keys=Object.keys(clips),poses={},waves=[]
    for(const key of primary)assert(clips[key],key)
    for(const [,rows] of repertoire)for(const row of rows)assert(clips[row.key],row.key)
    assert.equal(new Set(Object.values(majors)).size,19)
    assert.equal(new Set(Object.values(passives)).size,4)
    assert(!passives[30042]&&!repertoire.has(30042)&&!clips.ward)
    let frameCount=0,empty=0
    for(const key of keys){
        const c=clips[key]
        assert(c.w>0&&c.h>0&&c.frames.length>0&&c.fps>0,key)
        assert(shades[clipColors[key]],'Missing tone '+key)
        let present=0
        c.frames.forEach(([page,x,y,w,h,left,top],i)=>{
            const tex=pages[page],name=key+' '+i
            assert(tex&&x>=0&&y>=0&&w>0&&h>0&&x+w<=tex.width&&y+h<=tex.height,name)
            assert(left>=0&&top>=0&&left+w<=c.w&&top+h<=c.h,name)
            const f=pixelFrame(sheet,key,(i+.5)/c.frames.length)
            assert.equal(f.texture,tex,name)
            assert.deepEqual(f.rect,[x,y,w,h],name)
            assert.deepEqual(f.offset,[left+(w-c.w)/2,(c.h-h)/2-top],name)
            assert.deepEqual(f.size,[c.w,c.h],name)
            let visible=false
            for(let row=y;row<y+h&&!visible;row++){
                const start=row*tex.width+x
                visible=tex.alpha.subarray(start,start+w).some(a=>a!==0)
            }
            if(visible)present++
            else empty++
            frameCount++
        })
        assert(present>0,'Entirely blank '+key)
        if(primary.includes(key)||key.startsWith('blood')||['dharma','windTip','windBreak','higan','pistil'].includes(key))
            poses[key]={frames:c.frames.length,visible:present}
    }
    const stage={visible:true,atlas:true,node:new Node(),hit(){},assist(){}}
    const advance=dt=>theatre.tick(stage.node,dt,stage.visible)
    advance(0)
    const caster={node:new Node(),uid:'caster'}
    function unit(friend=false){
        const target={node:new Node(),uid:'live',fm:{ink:stage,getHeroByid(){},dealGlobalSpecial(){}},campType:friend?0:1,
            _buffs:{addBuffs(){}},_realValue:{getGrowHurt:h=>h},refreshBlood(){},uable:()=>false,hp:1e6}
        target.node.setPosition(-121,85)
        const deal=new HurtDeal(target)
        deal.init({getUseAttr:()=>target.hp,changeHp:h=>target.hp=h})
        target.receive=(skill,atk=100,source)=>deal.addHurt(skill,{attack:atk,crit:0,rage:200},145,source)
        return target
    }

    const groups={brush:[2,3,6,7,11,17,19,24,25,29],voidCut:[1,4,9,10,18,21,23,27,30]}
    const ids=released.map(id=>heroes[id].normalSkill).sort()
    assert.equal(ids.length,19)
    assert.deepEqual(ids,Object.keys(autoClips).map(Number).sort())
    assert.equal(swift.size,ids.length)
    assert.equal(new Set(ids.map(id=>JSON.stringify(shades[clipColors[autoClips[id].hit]]))).size,19)
    if(clips.sickle5)for(const [x,y] of [[200,0],[-200,0],[0,200],[0,-200],
        [120,160],[-120,160],[120,-160],[-120,-160]]){
        const aim={x,y}
        for(const [i,pose] of repertoire.get(100072).entries()){
            Theatre.cue(stage,100072,'sweep',caster.node,aim,0,200,30,null,i)
            assert.equal(theatre.active.length,1)
            const a=theatre.active[0],n=a.node
            assert.equal(a.design,pose)
            assert.deepEqual([n.x,n.y],[x,y])
            assert.deepEqual([n.angle,n.scaleX,n.scaleY],[0,x<0?-1:1,1],pose.key+' must stay upright')
            assert.deepEqual([n.anchorX,n.anchorY],registration[pose.key])
            advance(a.life)
        }
    }
    const jetNode=new Node(),sp=jetNode.addComponent(Sprite)
    let frames=0,contacts=0,assists=0,maxDrift=0
    for(const id of ids){
        const skill=skills[id],{jet,style,hit}=autoClips[id],c=clips[jet],impact=clips[hit]
        assert(groups[style]?.includes(Math.floor(id/10)-10000),String(id))
        assert.equal(clipColors[jet],clipColors[hit])
        const target=unit(),row=repertoire.get(id)
        assert.equal(row.length,1)
        assert.equal(row[0].key,hit)
        assert.equal(row[0].beat,'strike')
        assert.equal(row[0].move,'slash')
        assert.equal(hit,'seal_'+id)
        assert(row[0].start>=0&&row[0].start<apex[style])
        assert.equal(row[0].end,1)
        assert(swift.get(id)?.move==='thread'&&!c.tip&&!c.lipY)
        assert(!tide.bind(sp,TideKind.Jet,0,{skill:id})&&!tide.bind(sp,TideKind.Beam,0,{skill:id}))
        Theatre.prepare(stage,id,caster,target.node,.1)
        Theatre.cue(stage,id,'release',caster.node,target.node)
        target.receive(skill,0)
        assert.equal(theatre.active.length,0)
        Theatre.draw(stage,id,caster,target.node,target)
        Theatre.draw(stage,id,caster,target.node,target)
        assert.deepEqual(theatre.active.map(a=>a.design.key),[jet])
        assert(theatre.active[0].node.opacity>0)
        assert.equal(target.node.events,0)
        const connect=to=>Theatre.cue(stage,id,'strike',to.node,caster.node,0,0,145,to)
        connect(target);connect(unit())
        assert.deepEqual(theatre.active.map(a=>a.design.key),[jet,hit,hit])
        const [line,mark]=theatre.active
        assert.equal(line.origin,caster.node)
        assert.equal(line.follow,target)
        assert.equal(mark.follow,target)
        assert.equal(mark.node.angle,145)
        assert(mark.node.opacity>0)
        assert.deepEqual([line.node.anchorX,line.node.anchorY],[1,.5])
        advance(0)
        assert(line.life<=.11&&line.life>=5/60)
        const draws=Math.ceil(line.life/.0167)
        for(let j=0;j<draws;j++){
            const {node:n}=line
            assert(n.opacity>0&&line.age<line.life)
            assert(Math.abs(n.width-Math.hypot(n.x,n.y))<1e-6)
            assert(Math.abs(n.angle-Math.atan2(n.y,n.x)*180/Math.PI)<1e-6)
            frames++
            const rad=n.angle*Math.PI/180
            maxDrift=Math.max(maxDrift,Math.hypot(n.x-n.width*Math.cos(rad),n.y-n.width*Math.sin(rad)))
            assert(mark.node.opacity>0)
            target.node.x+=3;advance(.0167)
        }
        assert.deepEqual(theatre.active.map(a=>a.design.key),[hit,hit])
        assert(!line.origin&&!line.follow)
        advance(1)
        Theatre.draw(stage,id,caster,target.node,target)
        connect(target);target.uid='reused';advance(.02)
        assert.equal(theatre.active.length,1)
        assert(!theatre.active[0].follow)
        advance(1)
        Theatre.draw(stage,id,caster,{x:37,y:92})
        advance(.05)
        assert.equal(theatre.active.length,1)
        assert.deepEqual([theatre.active[0].node.x,theatre.active[0].node.y],[37,92])
        caster.uid+='x'
        advance(.01)
        assert.equal(theatre.active.length,0)
        const hp=target.hp
        target.receive(skill)
        assert.equal(hp-target.hp,Math.floor(100*skill.atk))
        assert.equal(target.node.events,1)
        assert.deepEqual(theatre.active.map(a=>a.design.key),[hit])
        advance(1)
        contacts++
        waves.push({id,style,jet,hit,route:'thread',tone:clipColors[hit],beat:row[0].beat,threadFrames:c.frames.length,contactFrames:impact.frames.length})
    }
    assert(maxDrift<1e-6)
    // The initial aim is not the random projectile's eventual recipient.
    if(registration){
        const victim=unit(),aim=unit(),skill=skills[100192]
        aim.node.setPosition(85,23)
        Theatre.cue(stage,100192,'release',caster.node,aim.node)
        assert.equal(theatre.active.length,0)
        victim.receive(skill,100,new Node())
        assert.deepEqual(theatre.active.map(a=>a.design.key),['rain','smite'])
        const [fan,blade]=theatre.active
        assert.equal(fan.node.parent,theatre.back)
        assert.equal(blade.node.parent,theatre.front)
        victim.node.setPosition(-88,11)
        advance(.08)
        for(const a of [fan,blade]){
            assert.equal(a.follow,victim)
            assert.deepEqual([a.node.x,a.node.y],[-88,11])
        }
        // Area damage has no projectile source. No second formation.
        victim.receive(skill)
        assert.equal(theatre.active.length,2)
        victim.uid='recycled'
        victim.node.setPosition(200,200)
        advance(.02)
        assert(!fan.follow&&!blade.follow&&fan.node.x===-88)
        advance(1)
        assert.equal(theatre.active.length,0)
    }
    const crowd=unit(),hammer=skills[100291]
    for(let i=0;i<350;i++)crowd.receive(hammer)
    assert.equal(crowd.node.events,350)
    assert.equal(theatre.active.length,46)
    const nodes=new Set(theatre.active.map(a=>a.node))
    for(const id of ids)Theatre.draw(stage,id,caster,crowd.node,crowd)
    assert.equal(theatre.threads,19)
    const pooled=new Set(theatre.active.map(a=>a.node))
    stage.visible=false;advance(0)
    assert.equal(theatre.active.length,0)
    assert.equal(theatre.threads,0)
    Theatre.draw(stage,100291,caster,crowd.node,crowd)
    crowd.receive(hammer)
    assert.equal(crowd.node.events,351);assert.equal(theatre.active.length,0)
    stage.visible=true;crowd.receive(hammer)
    assert(pooled.has(theatre.active[0].node));assert.equal(theatre.active[0].age,0)
    theatre.clear();tide.close()
    assert.equal(tide.live.size+theatre.free.length+theatre.active.length,0)
    // A recent light attack must not swallow the one field accent. Stacked
    // contacts across many monsters and an echo share one attack per beat.
    const audio=[],impact=Object.create(load('InkHitSound').default.prototype)
    let now=0
    Object.assign(impact,{clips:new Map(['light','finish'].map(key=>[
        'fist-'+key,{loaded:true,name:key}])),voices:[],pending:0,normal:0,last:-Infinity,lastVow:-Infinity})
    cc.sys={}
    cc.director={getTotalTime:()=>now}
    cc.audioEngine={getEffectsVolume:()=>.5,play:(clip,_,gain)=>audio.push([clip.name,gain]),
        stop(){},setFinishCallback(){}}
    impact.hit();impact.tick(false)
    now=16
    for(let i=0;i<40;i++)impact.hit(100022,true)
    impact.tick(false)
    now=32;impact.hit(900100022,true);impact.tick(false)
    assert.deepEqual(audio,[['light',.45],['finish',.5]])
    impact.tick(true)
    assert.equal(impact.voices.length,0)
    const summary={clips:keys.length,primary:primary.length,derived:keys.length-primary.length,
        frameCount,emptyTimingFrames:empty,majors:Object.keys(majors).length,passives:Object.keys(passives).length,
        attacks:ids.length,swift:swift.size,frames,maxDrift,contacts,assists,denseHits:350,denseLayers:nodes.size,remaining:0}
    const record={scope:'Decoded PNG alpha, TS runtime with mocked Creator renderer and game services',
        summary,frameTableHash:sha(JSON.stringify(clips)),paint,textures,poses,waves,audio}
    fs.writeFileSync(report,JSON.stringify(record,null,2)+'\n')
    console.log(summary)
}
check().catch(e=>{console.error(e);process.exitCode=1})

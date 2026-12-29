// Run against the Creator 2.4.6 web-mobile debug build. See docs/modu/cast/README.md.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const out = process.env.CAST_OUT || '/tmp/moducast'
const url = 'http://127.0.0.1:' + (process.env.CAST_PORT || 18973) + '/'
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

async function smoke(browser) {
    fs.mkdirSync(out, {recursive:true})
    const page = await browser.newPage({viewport:{width:1440,height:810},hasTouch:true})
    const errors = []
    page.on('pageerror', e => errors.push(e.stack.slice(0,700)))
    page.on('console', msg => {
        if (msg.type()==='error' && !msg.text().includes('net::ERR_FAILED')) errors.push(msg.text().slice(0,300))
    })
    await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort())
    await page.goto(url)
    const shot = name => page.screenshot({path:out+'/'+name+'.png'})
    await page.waitForFunction(() => window.__require && window.cc && cc.find('Canvas') &&
        cc.director.getScene().name==='login' && __require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length &&
        !!__require('AssetManager').default.getPrefab('awardPanel'))
    await page.evaluate(() => {
        window.M = id => __require(id).default
        M('PlayerManager').initOutLine()
        M('GameUtils').loadScene({name:'main',type:0})
    })
    await page.waitForFunction(() => cc.director.getScene().name==='main')
    await wait(900)
    await page.evaluate(() => {
        const player=M('PlayerManager')
        for(const id of ['10010','10017']) {
            if (!player.getHeroData(id)) player._heroData.push({...player.getHeroData('10001'),id})
        }
        const wave=M('StaticManager').getWaveData('60101')
        M('GameUtils').loadScene({type:wave.pveType,name:'pve',mapId:100001,waveId:'60101'})
    })
    await page.waitForFunction(() => cc.director.getScene().name==='pve' && M('GameManager').getFM().pveScene.towers.length>=4)
    await wait(550)
    const paths=Object.keys(require('../docs/modu/cast/icons.json')).map(k=>k.replace('assets/resources/', '').replace('.png',''))
    assert.equal(paths.length,147)
    const loaded=await page.evaluate(async paths=>{
        const frames=await Promise.all(paths.map(path=>new Promise((resolve,reject)=>{
            cc.resources.load(path,cc.SpriteFrame,(err,f)=>err?reject(err):resolve(f))
        })))
        return frames.filter(f=>f && f.getRect().width>0 && f.getTexture()).length
    },paths)
    console.log({loaded})
    assert.equal(loaded,paths.length)
    const deployed=await page.evaluate(() => {
        window.scene=M('GameManager').getFM().pveScene
        window.cast=a=>a.node.getComponent(M('InkCast'))
        const ids=[10001,10002,10010,10017]
        ids.forEach((id,i)=>{
            const t=scene.towers[i]
            scene.createHero(M('HeroManager').getHeroDataById(id),t.pos,t.index)
        })
        scene.closeHeroRangeShow()
        return scene.heros.map(h=>[cast(h).id,cast(h).gesture.display.dragonAtlasAsset.texture.width,h.bodyCollider.size.width,cast(h).gesture.armature.getBones().length])
    })
    console.log({deployed})
    assert.deepEqual(deployed,[10001,10002,10010,10017].map(i=>[i,2048,55,require('../docs/modu/cast/motion.json')[i].bones]))
    await shot('adjacent')
    // Optional second run. Substitute only the spawn IDs in this page's memory
    // so both puppets can be observed under actual combat at their native sizes.
    if(process.argv.includes('--spirits')){
        await page.evaluate(()=>{
            const spawn=scene.createMonster.bind(scene)
            window.observed={50031:{spawn:0,hit:0},50022:{spawn:0,hit:0}}
            let n=0
            scene.createMonster=data=>{
                const id=++n%2?'50031':'50022'
                spawn({...data,id})
                const actor=scene.monsters[scene.monsters.length-1]
                if(cast(actor).gesture.armature.name!=='m'+id)throw Error('unexpected actor')
                observed[id].spawn++
                actor.node.once('ink-hit',()=>observed[id].hit++)
            }
            const chunks=[]
            const rec=new MediaRecorder(cc.game.canvas.captureStream(30),{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:10500000})
            rec.ondataavailable=e=>chunks.push(e.data)
            window.finish=()=>new Promise(resolve=>{
                rec.onstop=()=>{
                    const reader=new FileReader()
                    reader.onload=()=>resolve(reader.result.split(',')[1])
                    reader.readAsDataURL(new Blob(chunks))
                }
                rec.stop()
            })
            rec.start()
            scene.startFight()
        })
        await wait(3500)
        await shot('spiritWave')
        await wait(5200)
        const movie=await page.evaluate(()=>finish())
        const report=await page.evaluate(()=>observed)
        console.log({report,errors})
        fs.writeFileSync(out+'/spiritWave.webm',Buffer.from(movie,'base64'))
        assert.equal(errors.length,0)
        for(const {spawn,hit} of Object.values(report))assert(spawn>0&&hit>0)
        return
    }
    // Sample the real armatures in the four occupied cells without launching
    // abilities or projectiles. Later in the test fire them via the skill API.
    await page.evaluate(()=>scene.fm.pauseGame())
    for(const angle of [0,1,2]){
        const poses=await page.evaluate(angle=>scene.heros.map(h=>{
            const c=cast(h),g=c.gesture,slot=g.armature.getSlot('turnHand')
            c.strike(1,true)
            for(let f=0;f<40;f++){
                g.sample(1/30,false)
                if(slot.displayIndex===angle)break
            }
            g.sample(1/30,false)
            return slot.displayIndex
        }),angle)
        assert(poses.every(v=>v===angle))
        await wait(110)
        await shot('board'+angle)
    }
    await page.evaluate(()=>{
        for(const h of scene.heros){
            const g=cast(h).gesture
            g.sample(1.4,false);g.sample(.45,false);g.sample(.2,false)
        }
        scene.fm.resumeGame()
    })
    // Keep the active board and the 55 px unit colliders unchanged. Swap only
    // the paper texture in the isolated client to inspect all nine backgrounds.
    await page.evaluate(()=>{
        window.inkSamples=[50003,50033,50013,90002,50001,50021,50051,90032].map((id,i)=>{
            const actor=M('UnitManager').createMonster(scene.monsterItem,String(id))
            actor.bodyCollider.enabled=false
            const art=cast(actor)
            actor.headIcon.scaleX=1
            art.walk(true,12)
            actor.node.setPosition(-637+(i%4)*87,74-75*Math.floor(i/4))
            if(id===90002)actor.node.setPosition(53,70)
            if(i===2)actor.node.setPosition(-460,177)
            return actor
        })
    })
    const papers=await page.evaluate(async()=>{
        const painting=scene.scroll.paper.getComponent(cc.Sprite)
        window.original=painting.spriteFrame
        window.papers=await Promise.all(Array.from({length:9},(_,i)=>new Promise((resolve,reject)=>{
            cc.resources.load((i<6?'inkStage':'inkScroll')+'/bank'+(i+1),cc.SpriteFrame,(e,f)=>e?reject(e):resolve(f))
        })))
        window.swap=i=>painting.spriteFrame=i<0?original:window.papers[i]
        return window.papers.length
    })
    for(let i=0;i<papers;i++){
        await page.evaluate(i=>swap(i),i)
        await wait(90)
        await page.screenshot({path:out+'/paper'+(i+1)+'.png',clip:{x:20,y:168,width:871,height:310}})
    }
    await page.evaluate(()=>{swap(-1);inkSamples.forEach(a=>a.clear())})
    await wait(200)
    console.log({papers})
    const stress=await page.evaluate(async () => {
        const unit=M('UnitManager')
        const first=unit.createMonster(scene.monsterItem,'50003')
        const node=first.node
        node.emit('ink-hit')
        cast(first).update(.067)
        const angle=cast(first).gesture.armature.getBone("head").global.rotation*180/Math.PI
        first.dodead(null)
        first.clear()
        await new Promise(resolve=>setTimeout(resolve,80))
        const next=unit.createMonster(scene.monsterItem,'50001')
        const reused=next.node===node && cast(next).hurt===0 && cast(next).id===50001 &&
            next.bloodItem.node.y===32.5 && next.bodyCollider.size.width===55 && next.headIcon.scaleX===-1
        const c=cast(next)
        const actions={normal:0,major:0,rest:0,walk:0,recovery:0}
        // Compare bone rotations in parent space. Moving the entire drawing cannot pass.
        const angles=arm=>new Map(arm.getBones().map(b=>[b.name,b.global.rotation-(b.parent?.global.rotation||0)]))
        const changed=(original,arm,key)=>{
            const delta=[...angles(arm)].filter(([name,angle])=>name!=='root' && Math.abs(original.get(name)-angle)>.0005)
            if(delta.length<3 || !delta.some(([n])=>n==='ribs'||n==='hip'||n==='head') ||
                !delta.some(([n])=>n!=='ribs' && n!=='hip' && n!=='head')) throw Error('whole-body transform '+key)
        }
        let comparisons=0,handTracks=0,views=0,activeTracks=0
        const slotTexture=s=>s.getTexture?.()||s._textureData?.spriteFrame?.getTexture()
        // Animate all rigs, including the ones kept for old saves.
        for(const data of M('StaticManager').getStaticValues('static_hero')) {
            const h=M('HeroManager').getHeroDataById(data.id)
            c.dress(String(Number(h.id)+100000),h.size,scene.fm)
            if(c.gesture||c.rig.active)throw Error('retired costume still active '+h.id)
            for(const walking of [true,false]) {
                const key=h.id
                c.dress(key,h.size,scene.fm)
                const g=c.gesture,arm=g.armature,slots=arm.getSlots()
                if(c.rig.children.filter(n=>n.active).length!==1 || arm.name!=='h'+h.id ||
                    !(g.display instanceof dragonBones.ArmatureDisplay) || slots.length<2 ||
                    arm.getBones().length<15 || c.rig.scaleX<0) throw Error('rig '+key)
                const atlas=g.display.dragonAtlasAsset
                const page=Math.floor((+key-(+key>10014?10002:10001))/8)
                const expected='paperPlayers'+['','B','C','D'][page]+'_tex'
                if(atlas.name!==expected||atlas.texture.width!==2048||atlas.texture.height!==2048)
                    throw Error('wrong hero atlas '+key+' '+atlas.name)
                const snapshot=()=>arm.getBones().map(b=>b.globalTransformMatrix.a)
                const check=()=>{
                    if(arm.clock || !snapshot().every(Number.isFinite) ||
                        slots.some(s=>s.displayIndex>=0 && (slotTexture(s)!==atlas.texture ||
                            !s._localVertices.length || !s._localVertices.every(Number.isFinite)))) throw Error('invalid mesh or texture '+key)
                }
                for(let frame=0;frame<18;frame++) c.update(.05)
                const initial=snapshot(),local=angles(arm)
                const verts=slots.map(s=>Array.from(s._localVertices))
                const moved=()=>{
                    check()
                    if(snapshot().every((a,i)=>a===initial[i]) ||
                        slots.some((s,i)=>s.displayIndex>=0 && verts[i].length && s._localVertices.every((a,k)=>Math.abs(a-verts[i][k])<1e-5))) throw Error('rigid slot '+key)
                }
                if(walking) {
                    c.walk(true,14);c.update(.12)
                    moved()
                    changed(local,arm,key);comparisons++
                    if(g.mode!=='walk') throw Error('walk '+key)
                    actions.walk++
                    continue
                }
                for(let frame=0;frame<90;frame++) {
                    c.update(.1)
                    if(g.mode!=='idle')throw Error('idle interrupted by '+g.mode+' '+key)
                }
                actions.rest++
                moved()
                if(+h.normalSkill) {
                    for(const mode of ['strike','returnCut']){
                        c.strike(1,false)
                        c.update(.14)
                        if(g.mode!==mode) throw Error('normal '+key)
                        moved()
                    }
                    actions.normal++
                }
                c.strike(1,true)
                const joints=arm.getBones().filter(b=>/^(lead|support)/.test(b.name))
                const range=new Map(joints.map(b=>[b.name,[Infinity,-Infinity]]))
                const cuts=new Map(),frames=Math.round(g.state.totalTime*30)
                for(let f=0;f<frames-1;f++){
                    c.update(1/30)
                    if(f===8)c.strike(0,false)
                    const view=arm.getSlot('turnHand').displayIndex
                    const visible=slots.filter(s=>s.displayIndex>=0)
                    if(!visible.length || visible.some(s=>s.name.startsWith('turn')!==(view>=0)))throw Error('layer collision '+key+'/'+view)
                    if(view>=0){
                        if(visible.length!==6 || visible.some(s=>s.displayIndex!==view))throw Error('incoherent view '+key)
                        const hand=arm.getSlot('turnHand')
                        if(hand._displayData.name!=='h'+key+'_v'+view+'_Hand')throw Error('hand source '+key+'/'+view+' '+hand._displayData.name)
                        const sample=Array.from(hand._localVertices)
                        const prior=cuts.get(view)
                        const localJoints=angles(arm)
                        const joints=['Shoulder','Elbow','Wrist','Index','Thumb','Sleeve','Prop']
                            .map(j=>localJoints.get('v'+view+'_'+j))
                        if(!prior)cuts.set(view,{sample,joints,changed:false,motion:new Set()})
                        else{
                            if(prior.sample.some((x,n)=>Math.abs(x-sample[n])>.01))prior.changed=true
                            joints.forEach((n,k)=>{if(Math.abs(n-prior.joints[k])>1e-5)prior.motion.add(k)})
                        }
                    }
                    check()
                    const pose=angles(arm)
                    for(const [joint,limits] of range){
                        limits[0]=Math.min(limits[0],pose.get(joint))
                        limits[1]=Math.max(limits[1],pose.get(joint))
                    }
                }
                if(cuts.size!==3 || ![...cuts.values()].every(c=>c.changed))throw Error('missing articulation '+key+' '+JSON.stringify([...cuts].map(([k,v])=>[k,v.changed])))
                for(const [view,c] of cuts){
                    if(c.motion.size!==7)throw Error('static turn joint '+key+'/'+view+' '+[...c.motion])
                    activeTracks+=c.motion.size
                }
                views+=cuts.size
                if(range.size!==10)throw Error('arm chains '+key)
                for(const [joint,[min,max]] of range) {
                    if(max-min<.001)throw Error('static hand '+key+'/'+joint)
                    handTracks++
                }
                moved()
                if(g.mode!=='cast' || !c.attackProgress || g.display.node.y!==0) throw Error('cast '+key)
                changed(local,arm,key);comparisons++
                actions.major++
                c.update(.8);c.update(.04)
                if(c.attackProgress!==0 || g.mode!=='recover' || arm.getSlot('turnHand').displayIndex!==-1) throw Error('recovery '+key)
                actions.recovery++
                node.emit('ink-hit');c.update(.09)
                if(g.mode!=='hurt') throw Error('recoil '+key)
                moved()
                if (next.bodyCollider.size.width!==55) throw Error('movement changed bounds '+key)
            }
        }
        next.clear()
        const daily=M('PveCloneScene').prototype, base=M('PveScene').prototype
        if (daily.createHero!==base.createHero || daily.createMonster!==base.createMonster)
            throw Error('daily map must deploy the selected heroes and native monsters')
        const dailyFight=M('CloneFightManager').prototype, fight=M('FightManager').prototype
        if (dailyFight.addBattleIndex!==fight.addBattleIndex || dailyFight.delBattleIndex!==fight.delBattleIndex)
            throw Error('daily map must track roster occupancy')
        await new Promise(resolve=>setTimeout(resolve,320))
        window.batch=[]
        const ids=M('StaticManager').getStaticValues('static_monster').map(m=>m.id)
        for(let i=0;i<64;i++) {
            const actor=unit.createDefendMonster(scene.monsterItem,String(ids[i%ids.length]))
            const [w,h]=JSON.parse(actor.data.size)
            if(actor.bodyCollider.size.width!==w || actor.bodyCollider.size.height!==h ||
                actor.bloodItem.node.y!==h/2+5 || cast(actor).id!==Number(actor.data.id)) throw Error(actor.data.name)
            actor.node.setPosition(-645+i%13*72,260-Math.floor(i/13)*100)
            actor.headIcon.scaleX=i%2===0?1:-1
            const c=cast(actor),g=c.gesture
            if (!g.monster || g.armature.name!=='m'+actor.data.id) throw Error('no rig '+actor.data.id)
            c.update(.28)
            c.walk(true,17)
            c.update(.09)
            const mesh=g.armature.getSlots(),local=angles(g.armature)
            const previous=mesh.map(slot=>Array.from(slot._localVertices))
            c.walk(true,11)
            c.update(.09)
            changed(local,g.armature,actor.data.id);comparisons++
            if (g.mode!=='walk' || mesh.some((slot,k)=>!previous[k].length ||
                !slot._localVertices.every(Number.isFinite) ||
                slot._localVertices.every((n,j)=>Math.abs(n-previous[k][j])<1e-5))) throw Error('no walk '+actor.data.id)
            actor.node.emit('ink-hit')
            c.update(.08)
            if (g.mode!=='hurt') throw Error('no recoil '+actor.data.id)
            c.update(.27)
            c.update(.1)
            batch.push(actor)
        }
        const giant=batch.find(m=>Number(m.data.id)===90002)
        const small=batch.find(m=>Number(m.data.id)===50001)
        if(giant.node.zIndex>=small.node.zIndex) throw Error('large puppet hides normal enemies')
        const lord=M('UnitManager').createLord(scene.fm.getPrefabByName('lordItem'),{hp:__require('Global').ES(20),size:cc.size(10,10),index:133})
        lord.node.setPosition(-605,0)
        batch.push(lord)
        const shield=M('UnitManager').createShield(scene.fm.getPrefabByName('shieldItem'),M('StaticManager').getStaticValue('static_shield','80002'),cc.v2(-496,0))
        batch.push(shield)
        return {actions,comparisons,handTracks,views,activeTracks,reused,angle,types:ids.length,units:batch.length,lord:cast(lord).size,shield:cast(shield).id,
            fallen:scene.canvas.children.filter(n=>n.name==='inkFall').length}
    })
    console.log({stress})
    assert.deepEqual(stress.actions,{normal:27,major:32,rest:32,walk:32,recovery:32})
    assert.equal(stress.comparisons,128)
    assert.equal(stress.handTracks,320)
    assert.equal(stress.views,96)
    assert.equal(stress.activeTracks,672)
    assert(stress.reused && Math.abs(stress.angle)>3 && stress.types===41 && stress.fallen===0 && stress.lord>0 && stress.shield===80002)
    await wait(200)
    await shot('density')
    await page.setViewportSize({width:960,height:540})
    await wait(400)
    await shot('scaled')
    await page.evaluate(()=>{batch.forEach(a=>a.clear());batch=[]})
    await page.setViewportSize({width:1440,height:810})
    await wait(450)
    // Observe the visible, native DragonBones display indexes. A full-size
    // paper colour is only meaningful before antialiasing at the edges.
    const night=await page.evaluate(()=>{
        scene.fm.pauseGame()
        const rows=M('StaticManager').getStaticValues('static_monster').filter(m=>m.type===1||m.type>=5)
        const unit=M('UnitManager')
        window.night=rows.map((m,i)=>{
            const a=unit.createMonster(scene.monsterItem,String(m.id))
            a.bodyCollider.enabled=false
            const side=i>=9 && i<17
            const x=side?[95,210,758,883][(i-9)%4]:70+(i>=17?i-17:i)*105
            a.node.setPosition(x-720,i<9?188:i<13?64:i<17?-22:-122)
            a.headIcon.scaleX=1
            return a
        })
        window.checkCel=(g,expected)=>{
            if(g.display.dragonAtlasAsset.texture.width!==2048)throw Error('expected full-resolution ink')
            const slot=g.armature.getSlot('inkPaper')
            const eye=g.armature.getSlot('inkEye')
            const key=slot.displayIndex
            if(expected!==undefined&&key!==expected)throw Error('cel '+g.armature.name+' '+key+' expected '+expected)
            if(!slot._localVertices.length||!slot._localVertices.every(Number.isFinite))throw Error('body mesh')
            if(eye.displayIndex>=0){
                if(!eye._displayData.name.endsWith(String(key).padStart(2,'0')))throw Error('eye mismatch '+g.armature.name)
            }else if(key!==2)throw Error('missing eye '+g.armature.name)
            return key
        }
        return night.map(a=>{
            const g=cast(a).gesture
            checkCel(g,0)
            g.sample(.25,false)
            g.sample(.1,false)
            checkCel(g,1)
            const s=g.armature.getSlot('inkPaper')._color
            return [s.r,s.g,s.b]
        })
    })
    assert.equal(night.length,26)
    for(const color of night)assert.deepEqual(color,[255,255,255]) // undimmed paper ink + red veins
    await wait(110)
    await shot('nightIdle')
    const spirits=await page.evaluate(()=>{
        const arm=id=>cast(night.find(a=>Number(a.data.id)===id)).gesture.armature
        const fox=arm(50031),wraith=arm(50022)
        const nodes=Array.from({length:9},(_,i)=>fox.getSlot('plume'+(i+1)))
        if(nodes.some(s=>!s||s.displayIndex!==0||!s._localVertices.every(Number.isFinite)))throw Error('fox tail mesh')
        window.tracks=()=>{
            const angles=(actor,names)=>names.map(name=>{
                const b=actor.getBone(name)
                return (b.global.rotation-b.parent.global.rotation)
            })
            return [...angles(fox,nodes.flatMap(s=>[s.name,s.name+'Tip'])),...angles(wraith,['arm','claw','mane','train','tip'])]
        }
        window.resting=tracks()
        return {tails:nodes.length,fox:fox.getBones().length,wraith:wraith.getBones().length,tracks:resting.length}
    })
    assert.deepEqual(spirits,{tails:9,fox:27,wraith:10,tracks:23})
    const steps=await page.evaluate(()=>night.map(a=>{
        const g=cast(a).gesture
        const views=new Set()
        for(let i=0;i<68;i++){
            g.sample(1/60,true)
            if(i>6)views.add(checkCel(g))
        }
        return [...views].sort((a,b)=>a-b)
    }))
    for(const list of steps)assert.deepEqual(list,[4,5,6,7,8,9,10,11])
    const changes=await page.evaluate(()=>tracks().filter((v,n)=>Math.abs(v-resting[n])>.00001).length)
    assert.equal(changes,spirits.tracks)
    console.log({spirits,changes})
    await wait(100)
    await shot('nightWalk')
    await page.evaluate(()=>night.forEach(a=>{
        a.node.emit('ink-hit')
        const g=cast(a).gesture
        g.sample(.046,false)
        checkCel(g,3)
    }))
    await wait(90)
    await shot('nightRecoil')
    // Isolate these two silhouettes over the same stage at an enlarged visual
    // scale for the contact proof. Both test actors are removed below.
    await page.evaluate(()=>{
        for(const a of night){
            const id=Number(a.data.id)
            if(id!==50031&&id!==50022){
                a.node.opacity=0
                continue
            }
            const g=cast(a).gesture
            g.sample(.3,false)
            g.sample(.15,false)
            checkCel(g,1)
            a.node.setPosition(id===50031?-550:50,30)
            a.bloodItem.node.opacity=0
            a.headIcon.setScale(3.5,3.5)
        }
    })
    await wait(100)
    await shot('spiritStage')
    await page.evaluate(()=>{
        for(const a of night){
            a.node.opacity=a.bloodItem.node.opacity=255
            if([50031,50022].includes(Number(a.data.id)))a.headIcon.setScale(1,1)
            const g=cast(a).gesture
            g.depart()
            g.sample(.04,false)
            checkCel(g,2)
            a.clear()
        }
        scene.fm.resumeGame()
    })
    console.log({night:night.length,ink:night[0],walk:steps.length*8,views:night.length*4})
    await page.evaluate(()=>{
        window.counts={hit:0,fall:0,strike:0}
        const proto=M('InkCast').prototype
        const emit=cc.Node.prototype.emit
        cc.Node.prototype.emit=function(event,...args) {
            const result=emit.call(this,event,...args)
            if (event==='ink-hit' && this.getComponent(M('InkCast')).hurt===1) counts.hit++
            return result
        }
        for(const name of ['strike','fall']) {
            const original=proto[name]
            proto[name]=function(...args) {counts[name]++;return original.apply(this,args)}
        }
        scene.startFight()
    })
    await wait(2300)
    await shot('battle')
    await wait(2200)
    await shot('combat')
    const summary=await page.evaluate(()=>({counts,alive:scene.monsters.length,actors:scene.heros.length}))
    // Force readiness only in this isolated test. Actual launch, buffs and targeting run normally.
    const launches=await page.evaluate(async()=>{
        const times=[]
        // A screenshot can block the preceding frame. Align both endpoints
        // with completed engine updates so that delay is never counted in
        // the armature clock alone. Compare against uncapped wall time.
        const sample = c => new Promise(resolve=>{
            cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>{
                resolve({wall:performance.now(), animation:c.gesture.clock})
            })
        })
        for(const speed of [1,2,3]) {
            scene.fm.setTimeScale(speed)
            const c=cast(scene.heros[0])
            const before=await sample(c)
            let after
            do { after=await sample(c) } while(after.wall-before.wall < 380)
            times.push(+((after.animation-before.animation)*1000/(after.wall-before.wall)).toFixed(2))
        }
        scene.fm.setTimeScale(1)
        window.majorCalls=[]
        const prototype=M('InkCast').prototype,original=prototype.strike
        prototype.strike=function(jump,major) {
            if(major)majorCalls.push(this.id)
            return original.call(this,jump,major)
        }
        for(const h of scene.heros){
            h._skill.changeRage(h._skill.getMaxRage()+1)
            h.addHandSkill(h.checkTarget(h._skill.getSkillData()) || scene.monsters[0])
        }
        return times
    })
    console.log({timeScales:launches})
    launches.forEach((v,i)=>assert(Math.abs(v-(i+1))<.5))
    await page.waitForFunction(()=>majorCalls.length>=4 && scene.heros.some(h=>cast(h).gesture.mode==='cast'),null,{timeout:3500})
    const major=await page.evaluate(()=>{
        scene.fm.pauseGame()
        return {ids:[...new Set(majorCalls)].sort(),clocks:scene.heros.map(h=>[cast(h).gesture.clock,cast(h).gesture.armature.getBone("head").globalTransformMatrix.tx])}
    })
    await wait(210)
    await shot('signature')
    const fixed=await page.evaluate(()=>scene.heros.map(h=>[cast(h).gesture.clock,cast(h).gesture.armature.getBone("head").globalTransformMatrix.tx]))
    console.log({major:major.ids,pause:JSON.stringify(fixed)===JSON.stringify(major.clocks)})
    assert.deepEqual(major.ids,[10001,10002,10010,10017])
    assert.deepEqual(fixed,major.clocks)
    await page.evaluate(()=>scene.fm.resumeGame())
    await wait(1050)
    // Place the named cast on the same battlefield after the untouched first wave sample.
    await page.evaluate(()=>{
        scene.fm.pauseGame()
        const names=[50000,50001,50002,50003,50021,90000]
        window.featured=names.map((id,i)=>{
            const actor=M('UnitManager').createMonster(scene.monsterItem,String(id))
            // These six are display samples. They must not intercept a live projectile.
            actor.bodyCollider.enabled=false
            actor.node.setPosition(-500+95*i,-156)
            actor.headIcon.scaleX=1
            cast(actor).walk(true,14)
            cast(actor).pose()
            return actor
        })
    })
    await wait(240)
    await shot('featured')
    await page.evaluate(()=>{
        const actor=featured[3], puppet=cast(actor)
        const original=puppet.clock
        puppet.update(.1)
        if (puppet.clock!==original) throw Error('paused pose')
        scene.fm.resumeGame()
        actor.node.emit('ink-hit')
        puppet.update(.065)
        const mask=puppet.gesture.armature.getBone('head')
        if (!mask || Math.abs(mask.global.rotation)<.055 || puppet.gesture.mode!=='hurt') throw Error('boss recoil')
    })
    // End the offline stress run with live units still on the field. Re-entering
    // the level must destroy the outgoing components without losing the scene.
    await page.evaluate(()=>{
        scene.fm.isWin=scene.fm.pveLose
        scene.showFightEnd()
        window.dialog=name=>Array.from(M('LayerManager').dialogs.values()).find(p=>p.script===name)
        window.result=()=>dialog('PveResult')?.scriptClass
    })
    await page.waitForFunction(()=>result()?.isWin===false && result().fightBtn.active)
    const tap=async name=>page.touchscreen.tap(...await page.evaluate(name=>{
        const p=result().getNode(name).convertToWorldSpaceAR(cc.v2())
        return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
    },name))
    await tap('hurtBtn')
    await page.waitForFunction(()=>dialog('HurtLayer')?.node.y===0)
    await page.evaluate(()=>{window.hurtDialog=dialog('HurtLayer').node})
    await page.touchscreen.tap(24,24)
    await page.waitForFunction(()=>!dialog('HurtLayer')&&!cc.isValid(hurtDialog)&&result()?.fightBtn.active)
    await tap('fightBtn')
    await page.waitForFunction(()=>{
        const next=M('GameManager').getFM()?.pveScene
        return !result() && next!==scene && next?.towers?.length>=4 && +next.fm.waveId===60101
    })
    console.log({summary,errors:errors.slice(0,4)})
    assert.equal(errors.length,0)
    assert(summary.counts.hit && summary.counts.strike && summary.counts.fall && summary.actors===4)
}
;(async()=>{
    const browser=await chromium.launch({executablePath:process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']})
    try {await smoke(browser)} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

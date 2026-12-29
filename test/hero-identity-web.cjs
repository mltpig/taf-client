// Run against an unmodified Creator Web Mobile build with BRUSH_URL=http://127.0.0.1:18473/
const assert=require('node:assert/strict')
const fs=require('node:fs')
const crypto=require('node:crypto')
const {chromium}=require('playwright-core')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const heroes=require('../assets/resources/json/static_hero.json')
const ids=Object.keys(heroes).map(Number)
const resources=__dirname+'/../assets/resources/'
const meta=path=>JSON.parse(fs.readFileSync(resources+path+'.meta'))
const digest=buffer=>crypto.createHash('sha256').update(buffer).digest('hex')
const slots=require('../assets/resources/json/modu_roster.json')
const styles=require('../assets/resources/json/modu_styles.json')
const manifest=Object.fromEntries(ids.filter(id=>slots[id].ultimate).map(id=>{
    // Jin Li keeps the costume's display name and resource key. The shared
    // portrait and painted actor are keyed by the original progression slot.
    const rigId=slots[id].costume??id
    const {name,res}=heroes[rigId],{normalSkill,initiativeSkill}=heroes[id]
    const portrait=meta('icon/hero/cast'+id+'.png').subMetas['cast'+id].uuid
    const path='inkFilms/'+id,film=JSON.parse(fs.readFileSync(resources+path+'.json'))
    const pages=Array.from({length:film.pages},(_,i)=>{
        const key=path+'_'+i,{uuid,width,height}=meta(key+'.png')
        return {path:key,uuid,width,height}
    })
    const {routine,finisher}=styles.find(s=>s.id===id)
    // The two former non-attackers now have dedicated enemy-facing basic moves.
    const normal=({10021:100212,10025:100253})[id]??normalSkill
    return [id,{name,normalSkill:normal,initiativeSkill,res,portrait,
        film,source:meta(path+'.json').uuid,pages,routine,finisher}]
}))
const pages=Object.values(manifest).flatMap(ref=>ref.pages)

async function run(browser) {
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
    const errors=[],downloads=new Map()
    page.setDefaultTimeout(15000)
    page.on('pageerror',e=>errors.push(e.stack||e.message))
    const wanted=new Set(pages.map(p=>p.uuid))
    page.on('response',response=>{
        const path=response.url(),uuid=path.split('/').pop().split('.')[0]
        if(wanted.has(uuid)&&path.includes('.png'))downloads.set(path,response.body().then(digest,e=>e.message))
    })
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
        __require('HeroManager').default.heroData.length>0&&__require('AssetManager').default.getPrefab('awardPanel'))
    const roster=await page.evaluate(table=>{
        window.M=id=>__require(id).default
        window.scene=()=>M('GameManager').getFM()?.brush
        window.findNode=(name,n=cc.find('Canvas'))=>{
            if(!n?.activeInHierarchy)return
            if(n.name===name)return n
            for(const c of n.children){const child=findNode(name,c);if(child)return child}
        }
        window.textures={}
        window.check=(ok,msg)=>{if(!ok)throw Error(msg)}
        window.checkFaces=({ids,prefix})=>ids.every((id,i)=>{
            const hud=prefix==='brushSkill',ref=table[id],key=prefix+(prefix==='hero'?id:i)
            const card=findNode(key)
            if(!card)return false
            const path='icon/hero/'+ref.res
            const image=findNode(path,card)?.getComponent(cc.Sprite)?.spriteFrame
            if(!image?.textureLoaded())return false
            check(image._uuid===ref.portrait,key+' shows another portrait for '+id)
            if(!hud&&prefix!=='brushHire')check(card.getComponentsInChildren(cc.Label).some(l=>l.string===ref.name),key+' missing '+ref.name)
            return true
        })
        const slotTexture=s=>s.getTexture?.()||s._textureData?.spriteFrame?.getTexture()
        window.ready=(actors,n)=>actors.length===n&&actors.every(h=>
            h.cast.tower?.paper?.sprite?.spriteFrame?.textureLoaded())
        const hasSwitch=n=>n.name==='heroStyle'||n.children.some(hasSwitch)
        window.checkHeroes=(actors,expected,animate=false)=>{
            check(!hasSwitch(cc.find('Canvas')),'retired hero style switch still present')
            const canvas=cc.find('Canvas')
            const rigs=canvas.getComponentsInChildren(M('TowerFigure')).filter(g=>g.enabledInHierarchy)
            check(!canvas.getComponentsInChildren(dragonBones.ArmatureDisplay)
                .some(d=>d.node.activeInHierarchy&&/^h\d+$/.test(d.armatureName)),'legacy hero armature')
            check(actors.length===expected.length&&rigs.length===expected.length,'unexpected active actors '+rigs.length)
            actors.forEach((h,i)=>{
                const id=expected[i],ref=table[id],tag='hero'+id
                check(+h.pid===id&&+h.data.id===id&&h.data.name===ref.name&&h.data.res===ref.res,tag+' wrong actor')
                check(h.IdeIndex===i+1&&+h.heroIde.string===i+1,tag+' stale battle number')
                check(+h.normalSkill===ref.normalSkill&&+h.initiativeSkill===ref.initiativeSkill&&
                    +h._skill.skillId===ref.initiativeSkill,tag+' stale skill assignment')
                const cast=h.node.getComponent(M('InkCast')),g=cast.tower,p=g.paper
                const rig=cc.find('headIcon/inkRig',h.node),node=rig.getChildByName(tag)
                check(cast===h.cast&&cast.id===id&&!cast.gesture&&rigs.includes(g)&&g.node===rig&&
                    node===p.node&&node.getComponent(cc.Sprite)===p.sprite&&
                    rig.children.filter(c=>c.activeInHierarchy).length===1,tag+' wrong rig')
                check(p.illustrated&&p.film.id===id&&p.film.source._uuid===ref.source&&g.style.id===id&&
                    p.film.pages.length===ref.pages.length,tag+' wrong painted actor')
                ref.pages.forEach(({path,uuid,width,height},i)=>{
                    const image=p.film.pages[i]
                    check(image?._uuid===uuid&&image.width===width&&image.height===height,tag+' wrong atlas '+path)
                    textures[path]=image.nativeUrl
                })
                // Every drawing has its own crop and registered foot, even when
                // several attack phases use the same texture page.
                const visible=()=>{
                    const label=tag+' '+p.clip+'/'+p.index,frame=p.sprite.spriteFrame
                    check(p.sprite.enabledInHierarchy&&node.opacity>0&&frame?.textureLoaded(),label+' empty pose')
                    check(ref.film.clips[p.clip]?.[p.index]===p.frameIndex,label+' wrong drawing')
                    const [page,x,y,w,height,px,py]=ref.film.frames[p.frameIndex]
                    const r=frame.getRect(),texture=frame.getTexture()
                    check(texture===p.film.pages[page]&&r.x===x&&r.y===y&&r.width===w&&r.height===height&&
                        x>=0&&y>=0&&x+w<=texture.width&&y+height<=texture.height,label+' stale crop')
                    check(node.width===w&&node.height===height&&Math.abs(node.anchorX*w-px)<.01&&
                        Math.abs((1-node.anchorY)*height-py)<.01,label+' wrong size or foot')
                }
                visible()
                if(!animate)return
                g.sample(g.duration+1)
                const first=g.next
                for(let move=0;move<=ref.routine.length;move++){
                    const major=move===ref.routine.length
                    const clip=major?ref.finisher:ref.routine[(first+move)%ref.routine.length]
                    cast.strike(1,major)
                    check(g.mode==='strike'&&g.major===major&&p.clip===clip+'0'&&p.index===0,tag+' expected '+clip)
                    const times=[0,g.contact,g.contact+(g.duration-g.contact)*.4,g.duration]
                    for(let phase=0;phase<3;phase++){
                        const name=clip+phase,sequence=ref.film.clips[name]
                        const span=times[phase+1]-times[phase]
                        check(span>0&&sequence?.length,tag+' missing phase '+name)
                        // Sample the middle of each cel instead of relying on browser frame rate.
                        for(let j=0;j<sequence.length;j++){
                            g.sample(times[phase]+span*(j+.5)/sequence.length-g.age)
                            check(p.clip===name&&p.index===j,tag+' skipped '+name+'/'+j)
                            visible()
                        }
                    }
                    g.sample(g.duration-g.age+1/30)
                    check(g.mode==='idle'&&p.clip==='breath',tag+' failed to return to idle')
                    visible()
                }
            })
        }
        // Take references and values with the combat clock stopped midway through a cast.
        // Recreating an actor with the same name and pose must still fail this check.
        window.pinBattle=()=>{
            const s=scene()
            for(const h of s.heroes){
                h.cast.strike(1,true)
                const g=h.cast.tower
                g.sample(g.duration*.4)
                check(g.mode==='strike'&&g.major&&g.progress>0&&g.progress<1,'missing cast in progress '+h.pid)
            }
            const snapshot=()=>({
                scene:[cc.director.getScene(),scene(),s.canvas,s.fm,s.scroll,s.harbor,s.hud,s.life,s.time,s.wave,s.fm.isPause],
                party:[...s.plan.team,...s.heroes.flatMap(h=>[h,h.pid,h.node,h.node.x,h.node.y,h.towerIndex,h._skill,h.initiativeSkill])],
                animation:s.heroes.flatMap(h=>{
                    const g=h.cast.tower,p=g.paper
                    return [g,g.node,g.mode,g.age,g.duration,g.progress,g.idle,g.index,g.next,g.major,p,p.film,
                        p.node,p.sprite,p.sprite.spriteFrame,p.clip,p.frameIndex,p.index,...p.film.pages]
                }),
                enemies:s.enemies.flatMap(m=>[m,m.pid,m.node,m.node.x,m.node.y,m.cast.gesture,m.cast.gesture?.display.dragonAtlasAsset,
                    ...(m.cast.gesture?.armature.getSlots().filter(k=>k.displayIndex>=0).map(slotTexture)||[])]),
                effects:[s.effects,s.effects.texture,s.effects.upper,s.effects.lower,...s.effects.marks.flatMap(m=>[m,m.age,m.kind]),
                    ...s.effects.pool.flatMap(sp=>[sp,sp.spriteFrame])]
            })
            const before=snapshot()
            window.checkPinned=()=>{
                for(const [key,now] of Object.entries(snapshot()))check(now.length===before[key].length&&
                    now.every((v,i)=>Object.is(v,before[key][i])),'paused battle changed '+key)
            }
        }
        M('PlayerManager').initOutLine()
        M('GameUtils').loadScene({name:'main',type:0})
        return M('HeroManager').heroData.map(h=>+h.id)
    },manifest)
    assert.equal(roster.length,19)
    assert(roster.includes(10002)&&!roster.includes(10015))
    assert.equal(manifest[10002].name,'金砺')
    assert.deepEqual([manifest[10002].normalSkill,manifest[10002].initiativeSkill],[100021,100022])
    assert.equal(new Set(roster).size,19)
    assert.equal(new Set(roster.map(id=>manifest[id].portrait)).size,19)
    assert(roster.every(k=>ids.includes(k)))
    assert(!ids.includes(10014)&&heroes[10010].name==='白凝霜')
    const faces=(prefix,ids)=>page.waitForFunction(args=>checkFaces(args),{prefix,ids})
    async function tap(key){
        if(typeof key==='string')await page.waitForFunction(key=>!!findNode(key),key)
        const point=await page.evaluate(key=>{
            const p=typeof key==='string'?findNode(key).convertToWorldSpaceAR(cc.v2()):
                cc.find('Canvas').convertToWorldSpaceAR(cc.v2(...key))
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },key)
        await page.touchscreen.tap(...point)
        await page.waitForTimeout(105)
    }
    // Swap, replace, reselect in a different slot, undo a hire, then deploy in reverse order.
    await tap('towerMenu')
    await tap('chapterBtn')
    await tap('brushTeam')
    await faces('hero',roster)
    for(const key of ['hero10010','slot0','hero10017','slot3','hero10010','brushDone','brushStart'])await tap(key)
    const team=[10017,10001,10006,10010]
    await faces('brushHire',team)
    // The compact bar has only portraits. At a landing, verify names AND textures.
    await tap('brushSpot0')
    await faces('spotHire',team)
    await tap('spotCancel')
    assert.deepEqual(await page.evaluate(()=>scene().plan.team),team)
    for(const key of ['brushHire0',[-304,35],'brushUndo','brushHire3',[-304,35],'brushHire0',[-148,85],'brushGo'])await tap(key)
    await faces('brushSkill',team)
    await page.waitForFunction(()=>ready(scene().heroes,2))
    await page.evaluate(()=>checkHeroes(scene().heroes,[10010,10017]))
    await tap('brushSkill3')
    assert.equal(await page.evaluate(()=>+scene().hud.tool.shift?.pid),10010)
    await tap('brushSkill3')
    await tap('brushGo')
    await page.evaluate(()=>{for(const h of scene().heroes)scene().rage(h,h._skill.getMaxRage()+1)})
    for(const slot of [3,0,3]){
        await tap('brushSkill'+slot)
        assert.equal(await page.evaluate(()=>+scene().hud.tool.skill?.pid),team[slot])
    }
    const time=await page.evaluate(()=>scene().time)
    await page.waitForFunction(t=>scene().time>t&&!scene().fm.isPause,time)
    await page.evaluate(()=>checkHeroes(scene().heroes,[10010,10017]))

    // Exercise all four original roster groups, including slots after retired heroes.
    const groups=Array.from({length:4},(_,i)=>ids.slice(8*i,8*i+8).filter(id=>roster.includes(id)))
    assert(groups.every(group=>group.length)&&groups.flat().length===roster.length)
    for(let i=0;i<8;i++){
        const team=groups.map(group=>group[i%group.length]),chapter=i+2
        await page.evaluate(({chapter,team})=>{
            if(!scene().fm.isPause)scene().fm.pauseGame()
            const book=__require('BrushTypes').books[chapter-1]
            const brush={chapter,team,pact:'none'}
            M('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
        },{chapter,team})
        await page.waitForFunction(n=>scene()?.plan?.chapter===n&&!!scene().hud&&!!scene().effects.texture,chapter)
        await faces('brushSkill',team)
        await page.evaluate(()=>scene().deploy(6))
        await page.waitForFunction(()=>ready(scene().heroes,4))
        await page.evaluate(team=>{
            const s=scene()
            const [a,b]=s.heroes,first=a.towerIndex,second=b.towerIndex
            s.relocate(a,cc.v2(b.node.x,b.node.y))
            check(a.towerIndex===second&&b.towerIndex===first,'deployment swap failed')
            checkHeroes(s.heroes,team,true)
            s.startFight()
            check(s.started,'fight blocked')
            for(let f=0;f<60&&!s.enemies.length;f++)s.update(.05)
            check(s.enemies.length,'missing live enemy')
            s.fm.pauseGame()
            s.fx('cross',s.heroes[0].node,s.enemies[0].node,53,.8)
            s.effects.tick(.01)
            check(s.effects.marks.length,'missing active effect')
            checkHeroes(s.heroes,team)
            pinBattle()
        },team)
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
        await page.evaluate(team=>{
            checkPinned()
            checkHeroes(scene().heroes,team,true)
        },team)
    }
    const classic=[10007,10009,10010,10030]
    await page.evaluate(team=>{
        const player=M('PlayerManager')
        for(const id of team.map(String))if(!player.getHeroData(id))player._heroData.push({...player.getHeroData('10001'),id})
        const wave=M('StaticManager').getWaveData('60101')
        M('GameUtils').loadScene({type:wave.pveType,name:'pve',mapId:100001,waveId:'60101'})
    },classic)
    await page.waitForFunction(()=>!scene()&&M('GameManager').getFM()?.pveScene?.towers?.length>=4)
    await page.evaluate(team=>{
        const s=M('GameManager').getFM().pveScene
        team.forEach((id,i)=>{
            const t=s.towers[i]
            s.createHero(M('HeroManager').getHeroDataById(id),t.pos,t.index)
        })
        s.startFight()
    },classic)
    await page.waitForFunction(()=>ready(M('GameManager').getFM().pveScene.heros,4))
    const loaded=await page.evaluate(team=>{
        check(!findNode('classicParry'),'retired guard present')
        checkHeroes(M('GameManager').getFM().pveScene.heros,team,true)
        return textures
    },classic)
    // UUIDs survive regenerated artwork. Check bytes too so an old package fails the test.
    await Promise.all(pages.map(async ({path})=>{
        assert(loaded[path],'missing '+path)
        const hash=downloads.get(new URL(loaded[path],url).href)
        assert(hash,'missing download '+path)
        assert.equal(await hash,digest(fs.readFileSync(resources+path+'.png')),'stale '+path)
    }))
    assert.deepEqual(errors,[])
    console.log('Hero identity passed for 19 playable actors, portraits, HUD, skills, deployment, paper atlases, paused casts, all attack frames and classic PvE')
}

chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']}).then(async browser=>{
    try{await run(browser)}finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1})

// BRUSH_URL=http://127.0.0.1:18473/ BRUSH_OUT=/tmp/damage node test/ink-damage-web.cjs
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT

async function run(browser){
    const page=await browser.newPage({viewport:{width:1600,height:900},hasTouch:true,isMobile:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
        __require('HeroManager').default.heroData.length&&__require('AssetManager').default.getPrefab('awardPanel'))
    await page.evaluate(()=>{
        window.mod=k=>__require(k).default
        mod('PlayerManager').initOutLine()
        const book=__require('BrushTypes').books[0]
        const brush={chapter:1,team:[10001,10010,10006,10007],pact:'none'}
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
    })
    await page.waitForFunction(()=>mod('GameManager').getFM()?.brush?.hud)
    const frozen=await page.evaluate(()=>{
        window.check=(ok,msg)=>{if(!ok)throw Error(msg)}
        const s=window.battle=mod('GameManager').getFM().brush
        s.deploy(6)
        s.startFight()
        const fm=s.fm,fx=fm.ink,{FLYTYPE}=__require('FightEnum')
        fm.setTimeScale(1)
        fm.pauseGame()
        const m=window.enemy=s.spawn({id:50002,tag:'normal',hp:100000,path:s.paths[0],at:0})
        m.node.setPosition(-462,-36)
        const foot=m.node.y-m.nsize.height/2
        window.label=n=>n.node.getChildByName('numTxt').getComponent(cc.Label)
        window.snapshot=()=>fx.numbers.map(n=>[label(n).string,n.age,n.node.x,n.node.y,n.node.scaleX,n.node.opacity])
        // Advance only the real presentation clock. No unrelated waves or
        // attacks can start while the test samples the same five numbers.
        window.step=frames=>{
            fm.resumeGame()
            for(let i=0;i<frames;i++)fx.lateUpdate(1/60)
            fm.pauseGame()
        }
        const words=['117','263','154','389','96']
        for(const [i,word] of words.entries())
            fm.flyNum(word,i%2?FLYTYPE.crit:FLYTYPE.hurt,m.node.getPosition(),m)
        const items=window.burst=fx.numbers.slice()
        check(fm.flyNumber===5&&items.length===5&&new Set(items.map(n=>n.node)).size===5,'lost a hit in the burst')
        const origins=items.map((n,i)=>{
            check(n.y===foot&&n.node.y===foot&&n.x===m.node.x,'number did not start at the feet')
            check(label(n).string===words[i]&&n.crit===!!(i%2),'value or crit flag overwritten')
            return n.node.scaleX
        })
        check(label(items[0]).font!==label(items[1]).font,'crit and regular damage use the same font')
        // Measure the entire staggered volley, including the last number
        // that has only just left the feet at the frame-31 screenshot.
        const readable=window.readable=words.map(()=>0)
        window.sample=()=>{
            step(1)
            for(const [i,n] of items.entries()){
                if(!fx.numbers.includes(n))continue
                const text=label(n)
                check(text.string===words[i],'a later hit replaced '+words[i])
                check(text.fontSize===(n.crit?25:21),'incorrect damage size')
                if(n.node.opacity>130&&text.node.opacity>130&&text.node.activeInHierarchy&&
                    n.node.scaleX>.8&&n.node.y>m.node.y+m.nsize.height/2)readable[i]++
            }
        }
        for(let frame=1;frame<=31;frame++)sample()
        check(fx.numbers.length===5,'a hit was discarded during the burst')
        check(items[1].node.x<m.node.x-25&&items[2].node.x>m.node.x+25,'missing left/right arcs')
        check(items[0].node.opacity<items[3].node.opacity,'oldest hit was not dimmed')
        for(const [i,n] of items.entries()){
            check(n.node.y>foot+5&&n.node.scaleX>origins[i],'value failed to rise and grow: '+words[i])
        }
        return snapshot()
    })
    await page.waitForTimeout(220)
    assert.deepEqual(await page.evaluate(()=>snapshot()),frozen,'pause changed a live damage number')
    if(out){
        fs.mkdirSync(out,{recursive:true})
        await page.screenshot({path:path.join(out,'ink-damage.png')})
    }
    // Use laid-out BMFont bounds after a real draw, including the canvas and
    // item scales. Measure against the smaller label so a crit cannot bury it.
    const overlap=await page.evaluate(()=>{
        const boxes=burst.filter(n=>n.node.opacity>64).map(n=>{
            const text=label(n),b=text.node.getBoundingBoxToWorld()
            check(b.width>0&&b.height>0&&b.x>=0&&b.y>=0&&b.xMax<=cc.winSize.width&&b.yMax<=cc.winSize.height,
                'number clipped by viewport: '+text.string)
            return {word:text.string,x:b.x,y:b.y,w:b.width,h:b.height}
        })
        check(boxes.length>=2,'not enough simultaneous hits to compare')
        let max=0,pair=''
        for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1)){
            const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)
            const h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)
            if(w<=0||h<=0)continue
            const fraction=w*h/Math.min(a.w*a.h,b.w*b.h)
            if(fraction>max){max=fraction;pair=a.word+' / '+b.word}
        }
        return {max,pair}
    })
    // Leave a little room for the typeface's side bearings and thin outlines.
    assert(overlap.max<=.12,'damage labels '+overlap.pair+' overlap by '+(100*overlap.max).toFixed(1)+'% on frame 31')
    const hits=await page.evaluate(()=>{
        const s=battle,fm=s.fm,fx=fm.ink,m=enemy,h=s.heroes[0]
        const {ATTRTYPE,FLYTYPE}=__require('FightEnum'),player=mod('PlayerManager')
        const hp=()=>m._realValue.getUseAttr(ATTRTYPE.hp)
        for(let frame=32;frame<=100;frame++)sample()
        check(readable.every(n=>n>=12),'short or obscured hit: '+readable)
        check(!fx.numbers.length&&!fm.flyNumber&&burst.every(n=>!n.node.parent),'expired numbers not recycled')
        const amounts=[]
        const hit=(apply,crit)=>{
            const before=hp(),count=fx.numbers.length
            apply()
            const damage=before-hp(),n=fx.numbers[count]
            check(damage>0&&n&&label(n).string===String(damage),'displayed amount differs from HP loss')
            check(n.owner===m.uid&&n.crit===crit&&n.y===m.node.y-m.nsize.height/2,'wrong recipient, font mode or origin')
            amounts.push(damage)
        }
        hit(()=>s.hit(h,m,121,'cross'),false)
        check(burst.some(n=>n.node===fx.numbers[0].node),'fly item pool was bypassed')
        const skill=h._addition.getSkillData(h.normalSkill)
        // The game's integer roll includes 100, so 101 always crits.
        for(const crit of [0,101])
            hit(()=>m._hurtDeal.addHurt({...skill,crit},h._realValue.realFight,0,h.node),crit>0)
        const other=s.spawn({id:50002,tag:'normal',hp:1000,path:s.paths[0],at:0})
        other.node.setPosition(m.node.x,m.node.y)
        fm.flyNum('83',FLYTYPE.hurt,other.node,other)
        const last=fx.numbers[fx.numbers.length-1]
        check(last.owner===other.uid&&last.node.opacity>0,'adjacent enemies shared one queue')
        player.resetShowNumber(true)
        fx.lateUpdate(0)
        const before=hp()
        s.hit(h,m,31,'cross')
        check(hp()<before&&!fx.numbers.length&&!fm.flyNumber,'hidden damage changed combat or left text onscreen')
        player.resetShowNumber(false)
        fm.flyNum('81',FLYTYPE.crit,m.node,m)
        check(fx.numbers.length===1&&fx.numbers[0].node.opacity>0,'reused item inherited a delay')
        fx.flush()
        check(!fx.numbers.length&&!fm.flyNumber,'scene cleanup left damage numbers')
        return amounts
    })
    assert.deepEqual(errors,[])
    console.log('Five numbers passed, from feet through rise, growth, pause, reuse and cleanup.',
        'Peak pair overlap on frame 31',(100*overlap.max).toFixed(1)+'%. Brush / normal / crit',hits)
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

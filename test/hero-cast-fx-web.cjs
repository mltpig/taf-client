// BRUSH_URL=<local web-mobile build> [BRUSH_OUT=<screenshots>] node test/hero-cast-fx-web.cjs
// Isolated Cocos stage. No account, API, playback changes or live combat.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require('./jade-roster.cjs')
const url=new URL(process.env.BRUSH_URL||'http://127.0.0.1:18480/'),out=process.env.BRUSH_OUT

async function sample(){
    const Stage=__require('DuelStage').default,{tables}=__require('ModuTables')
    const {preparePaper}=__require('HuntPaper'),{box,picture}=__require('BrushUi')
    const {sheet,pixelFrame}=__require('PixelClips')
    const frame=()=>new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,resolve))
    const check=(ok,why)=>{if(!ok)throw Error(why)}
    const page=box(cc.find('Canvas'),'needleProbe',0,0,1280,720)
    page.zIndex=30000
    page.scale=Math.min(cc.winSize.width/1280,cc.winSize.height/720)
    picture(page,'abyssTerrace',0,78,1800,900)
    const hero=10003,team=[10002,hero,10017],hp=5000
    const start=[1,-1].flatMap(sign=>team.map((id,j)=>{
        const u=tables.units.find(v=>v.id===id)
        return {...u,id:id*sign,ranged:u.role==='ranged',cell:[5,0,7][j],hp,maxHp:hp,rage:100,guard:false,shield:0}
    }))
    let contacts=0,flights=0,checks=0
    for(const side of [0,1]){
        await preparePaper(team,[],page)
        const stage=new Stage(page,start,side,100,()=>{})
        stage.fx.unschedule(stage.tick)
        try{
            for(let i=0;i<240&&stage.atlases.length!==2;i++)await frame()
            check(stage.atlases.length===2,'missing tower atlas')
            const ink=stage.pigment,f=ink.field
            const layers=['castGround','castWake','castEdge'].map(key=>stage.root.getChildByName(key))
            const jets=new Set([0,.25,.5,.75].map(t=>pixelFrame(sheet(),'needleJet',t)))
            const flash=pixelFrame(sheet(),'strike_blue',0)
            const marks=()=>f.accents.filter(a=>a.node.activeInHierarchy)
            const jetCount=()=>marks().filter(a=>jets.has(a.spriteFrame)).length
            const visible=()=>[...layers,f.front.node,f.back.node,f.spirit.node,...marks().map(v=>v.node)].some(n=>n.active)
            for(const [count,flag] of [[10,''],[3,''],[10,'block'],[10,'dodge'],[10,'immune']]){
                const miss=flag==='dodge'||flag==='immune',damage=miss?0:flag==='block'?4:10
                const target=-hero,kind='ultimate',end=1050
                const hits=Array.from({length:count},(_,j)=>({target,kind,at:510+32*j,
                    hp:count<10&&j===count-1?0:hp-damage*(j+1),damage,rage:100,fx:'venom'}))
                const attack={at:0,end,round:1,hero,target,kind,rage:0,hits}
                if(flag)attack[flag]=true
                const round={start,events:[attack],orders:[],round:1,durationMs:end}
                let done=0
                stage.play(round,()=>done++)
                const advance=ms=>stage.tick((ms+.00001-stage.now)/1000)
                const shot=async when=>{
                    if(!window.captureNeedles||flag||count!==10||side&&when!=='flight')return
                    await frame()
                    await window.captureNeedles('qin-'+side+'-'+when)
                }
                advance(456)
                if(!flag&&count===10){
                    check(jetCount()===4&&layers[1].active&&layers[2].active,'wrong pre-impact fan')
                    flights+=jetCount()
                    await shot('flight')
                }
                for(const [j,h] of hits.entries()){
                    advance(h.at)
                    check(stage.fighters[target].unit.hp===h.hp,'wrong health at needle '+j)
                    if(miss)check(!ink.contact&&!visible()&&!ink.receiver.active,'hit feedback on '+flag)
                    else{
                        check(ink.contact&&layers[0].active&&layers[2].active,'no local feedback')
                        check(jetCount()===Math.min(5,count-j-1),'extra needle at '+j)
                        const first=marks().filter(v=>v.spriteFrame===flash)
                        // The flash's first atlas frame lasts under 22 ms.
                        check(first.length===1,'missing or duplicate impact '+j)
                        check((first[0].node.width>stage.fighters[hero].height*.6)===(j===9),'wrong heavy stroke')
                        contacts++
                        if(j===0||j===9)await shot(j===0?'first':'tenth')
                    }
                }
                advance(end-1)
                check(!visible(),'remaining stroke on recovery')
                stage.tick(.1)
                check(done===1&&!visible()&&!ink.node.active,'unclean stage reset')
                checks++
            }
        }finally{stage.destroy()}
        await frame()
    }
    page.destroy()
    return {contacts,flights,checks}
}

async function main(){
    assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname))
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:1280,height:720},isMobile:true,hasTouch:true})
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort())
        if(out){
            fs.mkdirSync(out,{recursive:true})
            await page.exposeFunction('captureNeedles',name=>{
                assert(/^qin-[01]-(flight|first|tenth)$/.test(name))
                return page.screenshot({path:path.join(out,name+'.png')}).then(()=>{})
            })
        }
        await page.goto(url.href)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&
            __require('ModuTables').tables?.units?.length)
        const result=await page.evaluate(sample)
        assert.deepEqual(result,{contacts:46,flights:8,checks:10})
        assert.deepEqual(errors,[])
        console.log('Cocos needle playback passed',result)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

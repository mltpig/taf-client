// Exercise the real Cocos stage at both ends of the board, without opening
// a room or sending orders. Use the rules and paper films from the build.
const assert=require('node:assert/strict')
const {chromium}=require('./jade-roster.cjs')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18480/'
async function sample(){
    const {preparePaper,originalSheet,guardSheet,fieldSheet}=__require('HuntPaper')
    const {fields,layout,guardIndex,crop}=__require('HuntSheets'),Stage=__require('DuelStage').default
    const {tables}=__require('ModuTables'),root=cc.find('Canvas')
    // Shen and the six medium fighters play their own cast films.
    const heroes=tables.units.filter(u=>fields[u.id])
    const shen=tables.units.find(u=>u.id===10001)
    const check=(v,msg)=>{if(!v)throw Error(msg)}
    let contacts=0
    for(const [i,hero] of heroes.entries()){
        const target=hero.id===10002?shen:hero
        const start=[hero,target].map((u,j)=>({...u,ranged:u.role==='ranged',maxHp:u.hp,
            cell:j?8-i%9:i%9,id:j?-u.id:u.id,rage:100,shield:0}))
        const hits=Array.from({length:hero.beats},(_,j)=>({at:410+Math.floor(j*370/Math.max(1,hero.beats-1)),
            target:-target.id,kind:'ultimate',hp:target.hp-j-1,damage:1,rage:100}))
        const attack={round:1,hero:hero.id,target:-target.id,kind:'ultimate',at:0,end:960,rage:0,hits}
        const round={start,round:1,events:[attack],durationMs:960,orders:[]}
        const same=new Map()
        for(const side of [0,1]){
            await preparePaper([hero.id,target.id],[])
            const stage=new Stage(root,start,side,100,()=>{})
            stage.fx.unschedule(stage.tick)
            try{
                check(stage.pigment.ready,'missing duel art '+hero.id)
                const sheet=originalSheet(hero.id),frames=new Set(),rects=new Set()
                check(sheet,'unloaded original '+hero.id)
                const spell=fields[hero.id],page=fieldSheet(hero.id),effectFrames=new Set()
                check(spell&&page,'unloaded field '+hero.id)
                const field=stage.pigment.field,layers=[field.back,field.front]
                let done=0
                const actor=stage.fighters[hero.id],victim=stage.fighters[-target.id]
                stage.play(round,()=>done++)
                const sampleAt=ms=>{
                    stage.tick((ms+.000001-stage.now)/1000)
                    const s=stage.ink,node=actor.paper.node
                    const ink=stage.pigment,n=ink.node,face=side?-1:1
                    const cel=n.getComponent(cc.Sprite)?.spriteFrame
                    check(n.activeInHierarchy&&n.scaleX===face&&n.scaleY===1,'misplaced ink '+hero.id)
                    check(cel?.textureLoaded()&&cel.getTexture()===sheet,'wrong sheet '+hero.id)
                    check(Number.isInteger(ink.frame)&&ink.frame>=0&&ink.frame<12,'wrong cel '+hero.id)
                    const rect=cel.getRect()
                    check(rect.width>0&&rect.height>0&&rect.x>=0&&rect.y>=0&&
                        rect.x+rect.width<=sheet.width&&rect.y+rect.height<=sheet.height,'invalid crop '+hero.id)
                    const col=Math.floor((rect.x+rect.width*.5)*4/sheet.width)
                    const row=Math.floor((rect.y+rect.height*.5)*4/sheet.height)
                    check(ink.frame===row*4+col,'wrong original frame '+hero.id+' @ '+ms)
                    check(Math.abs(n.height*layout(hero.id).height/rect.height-actor.height)<.01,'caster changed size '+hero.id)
                    frames.add(ink.frame)
                    rects.add(rect.x+'/'+rect.y)
                    // The caster and the painted field advance independently.
                    // Each field sheet serves two different eight-cel moves.
                    const projection=[]
                    for(const layer of layers){
                        if(!layer.node.active){
                            projection.push(-1)
                            continue
                        }
                        const fx=layer.spriteFrame
                        check(layer.node.activeInHierarchy&&fx?.textureLoaded()&&fx.getTexture()===page,
                            'wrong field texture '+hero.id+' @ '+ms)
                        const crop=fx.getRect()
                        check(crop.width>0&&crop.height>0&&crop.x>=0&&crop.y>=0&&
                            crop.x+crop.width<=page.width&&crop.y+crop.height<=page.height,
                            'invalid field crop '+hero.id)
                        const x=Math.floor((crop.x+.5*crop.width)*4/page.width)
                        const y=Math.floor((crop.y+.5*crop.height)*4/page.height)
                        const tile=4*y+x
                        check(tile>=spell.offset&&tile<spell.offset+8,'wrong spell '+hero.id+' @ '+ms)
                        projection.push(tile)
                        effectFrames.add(tile)
                    }
                    if(!spell.dash){
                        const home=actor.foot,h=actor.height
                        check(Math.abs(ink.x-home.x)<=h*.6&&ink.y>=home.y-h*.25&&ink.y<=home.y+h*1.6,
                            'caster left seat '+hero.id+' @ '+ms)
                    }
                    const hit=hits.filter(h=>h.at<=ms)
                    check(s.id===hero.id&&s.index===hit.length-1,'wrong beat '+hero.id)
                    check(victim.unit.hp===target.hp-hit.length,'wrong victim HP '+hero.id)
                    if(hits.some(h=>h.at===ms)){
                        check(ink.contact&&node.opacity===0,'missing impact or duplicate body '+hero.id)
                        check(n.opacity===255,'hidden impact '+hero.id)
                        const v=victim.paper.node,h=victim.height
                        check(v.opacity===0&&ink.receiver.activeInHierarchy&&ink.reaction>0&&
                            ink.receiver.getComponent(cc.Sprite).spriteFrame.getTexture()===guardSheet(target.id),
                            'missing drawn receiver '+hero.id)
                        const receive=ink.receiver,guard=receive.getComponent(cc.Sprite).spriteFrame.getRect()
                        const [x,y,w,hg]=crop(target.id,guardIndex(target.id,ink.reaction))
                        check(guard.x===x&&guard.y===y&&guard.width===w&&guard.height===hg&&
                            receive.scaleX===-face&&Math.abs(receive.height*layout(target.id).height/hg-h)<.01,
                            'guard changed identity, side or size '+target.id)
                        check(layers.some(layer=>layer.node.active&&layer.node.opacity>0),
                            'missing field on contact '+hero.id+' @ '+ms)
                        check(Math.abs(field.x-victim.foot.x)<.01&&Math.abs(field.y-victim.foot.y)<.01,
                            'field missed victim '+hero.id+' @ '+ms)
                        if(spell.dash)check(Math.abs(ink.tipX-v.x)<=h*.45&&ink.tipY>=v.y-h*.15&&ink.tipY<=v.y+h*1.15,
                            'melee missed victim '+hero.id+' @ '+ms)
                        const bounds=n.getBoundingBox()
                        check(bounds.contains(cc.v2(ink.tipX,ink.tipY))&&bounds.contains(cc.v2(ink.x,ink.y)),
                            'impact outside cel '+hero.id+' @ '+ms)
                        check((ink.tipX-ink.x)*face>0,'backwards strike '+hero.id)
                        contacts++
                    }
                    // The left turn rail offsets both seats. Their shared
                    // midpoint is the mirror axis and must stay fixed.
                    const axis=(actor.foot.x+victim.foot.x)*.5
                    const mirror=x=>(x-axis)*face
                    const frame=[...projection,ink.frame,rect.x,rect.y,rect.width,rect.height,axis,mirror(actor.foot.x),
                        mirror(n.x),n.y,n.width,n.height,mirror(ink.x),ink.y,mirror(ink.tipX),ink.tipY,node.angle*face,actor.paper.index]
                    check(frame.every(Number.isFinite),'non-finite projection '+hero.id)
                    if(!side)same.set(ms,frame)
                    else check(frame.every((v,j)=>Math.abs(v-same.get(ms)[j])<.01),'wrong side '+hero.id+' @ '+ms)
                }
                const times=new Set([40,100,190,285,354,385,409,...hits.map(h=>h.at),455,510,550,825,949])
                for(const ms of [...times].sort((a,b)=>a-b))sampleAt(ms)
                stage.tick(.2)
                check(frames.size>=6&&rects.size===frames.size&&stage.pigment.revision>=frames.size,
                    'missing animation '+hero.id)
                check(!stage.pigment.node.active,'stale layer '+hero.id)
                check(effectFrames.size>=3,'static field '+hero.id)
                check(layers.every(layer=>!layer.node.active),'stale field '+hero.id)
                check(done===1&&stage.playing===undefined,'late completion '+hero.id)
                check(Math.abs(actor.foot.x-actor.paper.node.x)<.01,'failed to return '+hero.id)
            }finally{stage.destroy()}
        }
    }
    return {heroes:heroes.length,contacts}
}
async function main(){
    assert(['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname))
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:1280,height:720}})
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.route('**/*',r=>/^http:\/\/127\.0\.0\.1:\d+\//.test(r.request().url())?r.continue():r.abort())
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('ModuTables').tables?.units?.length)
        const stats=await page.evaluate(sample)
        assert.equal(stats.heroes,18)
        assert.deepEqual(errors,[])
        console.log('PvP mirrored skill playback passed',stats)
    }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})

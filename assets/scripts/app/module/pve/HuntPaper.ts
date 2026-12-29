import {canWarm,prefetchPages,prefetchPaths,turnPage,releasePage} from "./TurnTexture"
import {poseAt} from "./HuntMotion"
import {box} from "./BrushUi"
import {tables} from "./ModuTables"
import {fields} from "./HuntSheets"
import type {SwordBook} from "./SwordMotion"

type FilmData={
    edition?:string,
    height:number,pages:number,clips:Record<string,number[]>,
    // Page, crop rectangle, foot, grip and tip. All points are crop-local.
    frames:[number,number,number,number,number,number,number,number,number,number,number][]
}
type Skin=typeof tables.enemies[number]["skin"]
type FilmRequest=boolean|"cast"|"tower"
const films=new Map<number,Film>()
let selectedBoss=-1
// Keep the next team alive across the gap between old and new scene teardown.
let reserved=new Set<number>()

function asset<T extends cc.Asset>(path:string,type:typeof cc.Asset&{new():T}){
    return new Promise<T>((resolve,reject)=>{
        cc.resources.load<T>(path,type,(error,value)=>{
            if(error||!value){reject(error||new Error("Missing "+path));return}
            value.addRef()
            resolve(value)
        })
    })
}

// Warm bytes independently of the reservation holding an active replay.
// A server response is free to replace the menu team, even mid-load.
export const extras=(id:number)=>id===10034?["dragon","current"]:id===10036?["bell"]:[]
export function routinePages(id:number,data:FilmData){
    const clip=tables.styles.find(s=>s.id===id).routine[0]
    const pages=new Set<number>()
    for(let phase=0;phase<3;phase++){
        for(const i of data.clips[clip+phase])pages.add(data.frames[i][0])
    }
    return Array.from(pages)
}

export function warmPaper(ids:number[],campaign=false){
    if(!canWarm()||!cc.resources?.preload)return
    const unique=Array.from(new Set(ids))
    prefetchPages(unique,fields,campaign)
    for(const id of unique){
        const path="inkFilms/"+id
        if(campaign&&id<0){
            cc.resources.load<cc.JsonAsset>(path,cc.JsonAsset,(err,asset)=>{
                if(!err&&asset)prefetchPaths(routinePages(id,asset.json).map(i=>path+"_"+i))
            })
        }else cc.resources.preload(path,cc.JsonAsset)
        // These are also sampled directly by canvas effects at native size.
        for(const key of extras(id)){
            const name="inkOriginals/field/"+id+"-"+key
            if(!cc.resources.get(name,cc.Texture2D))cc.resources.load(name,cc.Texture2D,()=>{})
        }
    }
    if(ids.includes(10001)||ids.includes(10002))cc.resources.preload("inkFilms/motion/paper",cc.JsonAsset)
    if(ids.some(id=>tables.medium?.some(m=>m.id===id)))cc.resources.preload("inkFx/inscriptions",cc.Texture2D)
}

// Shen needs the timing and trails, Lu also needs the reaction drawings.
// Serialize loading so a later Lu can upgrade a metadata-only request.
let motion:cc.JsonAsset
let pending:Promise<void>
const owners=new Set<Film>()
const pages:cc.Texture2D[]=[],frames:cc.SpriteFrame[]=[]
async function prepareMotion(owner:Film):Promise<void>{
    owners.add(owner)
    if(pending){await pending;return prepareMotion(owner)}
    pending=(async()=>{
        if(!motion)motion=await asset("inkFilms/motion/paper",cc.JsonAsset)
        if(owner.id!==10002||owner.data.edition==="ink12")return
        const data=motion.json as SwordBook
        for(let i=0;i<data.film.pages;i++)if(!pages[i])
            pages[i]=await asset("inkFilms/motion/"+i,cc.Texture2D)
    })()
    try{await pending}finally{pending=undefined}
}
function releaseMotion(owner:Film){
    if(!owners.delete(owner)||owners.size||pending)return
    frames.forEach(f=>f.destroy())
    pages.forEach(p=>p.decRef())
    frames.length=pages.length=0
    motion?.decRef()
    motion=undefined
}

class Film {
    readonly actors=new Set<cc.Node>()
    readonly previews=new Set<cc.Node>()
    private readonly frames:cc.SpriteFrame[]=[]
    private readonly pages:cc.Texture2D[]=[]
    private readonly preview=new Set<number>()
    private readonly path:string
    original:cc.Texture2D
    field:cc.Texture2D
    readonly effects:Record<string,cc.Texture2D>={}
    private source:cc.JsonAsset
    private busy:Promise<void>
    constructor(readonly id:number){this.path="inkFilms/"+id}
    get data():FilmData{return this.source?.json as FilmData}

    prepare(full:FilmRequest):Promise<void>{
        if(this.busy)return this.busy.then(()=>this.prepare(full))
        const clear=()=>{this.busy=undefined}
        this.busy=this.load(full).then(clear,error=>{clear();throw error})
        return this.busy
    }

    private async load(full:FilmRequest){
        if(!this.source){
            const source=await asset(this.path,cc.JsonAsset),data=source.json as FilmData
            if(!(data?.height>0)||!Number.isInteger(data.pages)||data.pages<1||
                !data.clips?.breath?.length||!Array.isArray(data.frames)||!data.frames.length||
                !Object.keys(data.clips).every(name=>{
                    const clip=data.clips[name]
                    return Array.isArray(clip)&&clip.length&&clip.every(i=>Number.isInteger(i)&&!!data.frames[i])
                })||!data.frames.every(row=>Array.isArray(row)&&row.length===11&&Number.isInteger(row[0])&&
                    row[0]>=0&&row[0]<data.pages&&row[3]>0&&row[4]>0)){
                source.decRef()
                throw Error("Invalid "+this.path)
            }
            this.source=source
            for(const i of data.clips.breath)this.preview.add(data.frames[i][0])
        }
        // Wait for all page callbacks, including late successes on a failed
        // load. The retry and cleanup paths then see exactly the same pages.
        // Campaign bosses retain the idle and first regular attack only.
        // Keep this separate from preview so trim() can release the attack.
        const needed=new Set(this.preview)
        if(full==="cast"&&this.id<0){
            for(const page of routinePages(this.id,this.data))needed.add(page)
        }
        let failure:Error
        const jobs:Promise<void>[]=[]
        for(let i=0;i<this.data.pages;i++){
            if(this.pages[i]||(full!==true&&full!=="tower"&&!needed.has(i)))continue
            jobs.push((full==="tower"?asset(this.path+"_"+i,cc.Texture2D):turnPage(this.path+"_"+i)).then(texture=>{this.pages[i]=texture},
                error=>{failure=error}))
        }
        // A tower fires its own effects. Only the shared actor pages are needed.
        if(full==="tower"){
            await Promise.all(jobs)
            if(failure)throw failure
            return
        }
        // Keep the whole painted action with the actor. Menus need only
        // the idle page, and Shen still has her own sword choreography.
        if(full&&!this.original){
            jobs.push(turnPage("inkOriginals/"+this.id).then(
                page=>{this.original=page},error=>{failure=error}))
        }
        if(full&&fields[this.id]&&!this.field){
            jobs.push(turnPage("inkOriginals/field/"+fields[this.id].page).then(
                page=>{this.field=page},error=>{failure=error}))
        }
        if(full&&tables.channel?.length){
            if(this.id===10001||this.id===10002)
                jobs.push(prepareMotion(this).catch(error=>{failure=error}))
            // Share the texture, but retain it with each participating film.
            // Stage teardown can cross the next battle's preload by one frame.
            if(this.data.clips.awaken&&cc.Sprite?.Type?.FILLED!=null&&!this.effects.title)
                jobs.push(asset("inkFx/inscriptions",cc.Texture2D)
                    .then(page=>{this.effects.title=page},()=>{}))
            for(const key of extras(this.id)){
                if(!this.effects[key])jobs.push(asset("inkOriginals/field/"+this.id+"-"+key,cc.Texture2D)
                    .then(page=>{this.effects[key]=page},error=>{failure=error}))
            }
        }
        await Promise.all(jobs)
        if(failure)throw failure
    }

    frame(i:number){
        if(!this.frames[i]){
            const [page,x,y,w,h]=this.data.frames[i]
            this.frames[i]=new cc.SpriteFrame(this.pages[page],cc.rect(x,y,w,h))
        }
        return this.frames[i]
    }

    trim(){
        if(this.busy||reserved.has(this.id))return
        this.actors.forEach(n=>{if(!cc.isValid(n,true))this.actors.delete(n)})
        if(this.actors.size)return
        // A resumed battle may load another region while the old menu is
        // visible. Keep its idle page until that preview leaves the stage.
        this.previews.forEach(n=>{if(!cc.isValid(n,true)||n.activeInHierarchy===false)this.previews.delete(n)})
        const retain=this.id===selectedBoss||this.previews.size>0
        releasePage(this.original)
        this.original=undefined
        releasePage(this.field)
        this.field=undefined
        releaseMotion(this)
        for(const key of Object.keys(this.effects)){
            this.effects[key].decRef()
            delete this.effects[key]
        }
        this.frames.forEach((frame,i)=>{
            if(frame&&(!retain||!this.preview.has(this.data.frames[i][0]))){
                frame.destroy()
                this.frames[i]=undefined
            }
        })
        this.pages.forEach((page,i)=>{
            if(page&&(!retain||!this.preview.has(i))){
                releasePage(page)
                this.pages[i]=undefined
            }
        })
        if(!retain||!this.source){
            this.source?.decRef()
            films.delete(this.id)
        }
    }
}

// A quick retry or a change of map reuses the five full action sheets.
// The next battle takes over the reservation. Idle menus release it shortly.
export function keepPartyForRetry(team:number[]){
    const ids=reserved=new Set(team)
    setTimeout(()=>{
        if(reserved!==ids)return
        ids.clear()
        films.forEach(f=>f.trim())
    },10000)
}

// The menu requests only the boss idle animation. A battle supplies the saved
// team and enemies, which can be different from today's formation.
export async function preparePaper(team:number[]=[],enemies:number[]=[-1],owner?:cc.Node,progress?:(done:number,total:number)=>void){
    if(enemies.length)selectedBoss=enemies[0]
    const ids=new Set(team.concat(enemies)),full=team.length>0
    if(full)reserved=ids
    films.forEach(f=>f.trim())
    try{
        const jobs=Array.from(ids,async id=>{
            if(!films.has(id))films.set(id,new Film(id))
            const film=films.get(id)
            try{await film.prepare(full)}
            finally{film.trim()}
        })
        // Only a medium can use the ink landscape. Leave the ordinary
        // roster on its original materials, including cold replay starts.
        if(full&&team.some(id=>tables.medium?.some(m=>m.id===Math.abs(id)))&&
            cc.EffectAsset&&cc.game?.renderType===cc.game?.RENDER_TYPE_WEBGL&&
            !cc.resources.get("inkFx/atmosphere",cc.EffectAsset)){
            jobs.push(new Promise<void>(resolve=>{
                cc.resources.load("inkFx/atmosphere",cc.EffectAsset,()=>resolve())
            }))
        }
        if(progress){
            let done=0
            progress(done,jobs.length)
            await Promise.all(jobs.map(job=>job.then(()=>progress(++done,jobs.length))))
        }else await Promise.all(jobs)
    }catch(error){
        if(reserved===ids)reserved.clear()
        films.forEach(f=>f.trim())
        throw error
    }
    if(owner&&!cc.isValid(owner,true)&&reserved===ids){
        reserved.clear()
        films.forEach(f=>f.trim())
    }
}

// One page per identity. Shen only needs the four defensive poses, and
// bosses take hits in their own film, including on the killing blow.
export function guardSheet(id:number){return id>0&&!films.get(id)?.data.clips.awaken?films.get(id)?.original:undefined}
export function mediumSheet(id:number,key:string){return films.get(Math.abs(id))?.effects[key]}
export function originalSheet(id:number){return id!==10001?films.get(id)?.original:undefined}
export function fieldSheet(id:number){return films.get(id)?.field}

export class PaperActor {
    readonly node:cc.Node
    readonly zoom:number
    clip=""
    index=-1
    private sprite:cc.Sprite
    private film:Film
    private current=-1
    private strikeTick=Infinity
    private elapsed=0
    private pin:cc.Vec2
    get frameIndex(){return this.current}
    get medium(){return !!this.film?.data.clips.awaken}
    get illustrated(){return this.film?.data.edition==="ink12"}
    get sword(){return owners.has(this.film)?motion?.json as SwordBook:undefined}
    constructor(parent:cc.Node,id:number,height:number,private preview=false,reservedActor=true){
        const film=this.film=films.get(id)
        if(!film?.data)throw Error("Unprepared film "+id)
        const name=id<0?tables.enemies.find(e=>-e.id===id)?.skin:"hero"+id
        const node=this.node=box(parent,name,0,-height/2,1,1)
        node.scale=this.zoom=height/film.data.height
        this.sprite=node.addComponent(cc.Sprite)
        this.sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        this.sample("breath",0)
        if(preview){
            film.previews.add(node)
            this.sprite.schedule(this.breathe,0)
        }else{
            film.actors.add(node)
            if(reservedActor)reserved.delete(id)
        }
    }

    private breathe=(dt:number)=>{
        const ms=tables.stage[0].breathMs
        this.elapsed=(this.elapsed+dt*1000)%ms
        this.sample("breath",this.elapsed/ms)
    }

    sample(name:string,ratio:number){
        const film=this.film
        if(!film)return
        const sequence=film.data.clips[name]
        if(!sequence)throw Error("Missing clip "+film.id+"/"+name)
        this.clip=name
        // Idle clips omit the repeated first pose at 100%. Their clocks
        // wrap modulo the period, giving every drawing an equal exposure.
        const t=Math.min(1,Math.max(0,ratio))
        this.index=/breath$/i.test(name)?Math.min(sequence.length-1,Math.floor(t*sequence.length)):
            Math.round(t*(sequence.length-1))
        const frame=sequence[this.index]
        if(this.current===frame)return
        this.pin=undefined
        this.current=frame
        const [,,,w,h,px,py]=film.data.frames[frame]
        // Retain the registered foot even when the crop excludes it. Anchors
        // may lie outside [0,1] on airborne poses.
        this.node.setContentSize(w,h)
        this.node.setAnchorPoint(px/w,1-py/h)
        this.sprite.spriteFrame=film.frame(frame)
    }

    // The director's sword timing uses the same costume and registered
    // contact cel as an ordinary attack, with no extra body tilt or zoom.
    bladeTip(clip:string,height:number){
        const film=this.film.data
        const row=film.frames[film.clips[clip+"1"][0]],k=height/film.height
        return cc.v2((row[9]-row[5])*k,(row[6]-row[10])*k)
    }

    drawSword(index:number){
        const key=-2-index
        if(this.current===key)return
        this.current=key
        const atlas=this.sword.film
        const [page,x,y,w,h,fx,fy,,,tx,ty]=atlas.frames[index]
        const k=this.film.data.height/atlas.height
        if(!frames[index])frames[index]=new cc.SpriteFrame(pages[page],cc.rect(x,y,w,h))
        this.node.setContentSize(w*k,h*k)
        this.node.setAnchorPoint(fx/w,1-fy/h)
        this.sprite.spriteFrame=frames[index]
        this.pin=cc.v2(tx*k,-ty*k)
    }

    // Jiang's first production sheet uses the older palm / sea clip names.
    sampleMedium(clip:string,t:number,bright:boolean){
        if(this.film.data.clips.tidePalm0){
            clip=clip.replace(/^strike/,bright?"palm":"tidePalm").replace(/^storm/,bright?"sea":"tideSea")
        }
        this.sample(bright&&clip!=="awaken"?"bright"+clip[0].toUpperCase()+clip.slice(1):clip,t)
    }

    sampleCurrent(name:string,ratio:number){
        if(!this.film?.data.clips[name])return null
        this.sample(name,ratio)
        return this.film.data.frames[this.current]
    }

    // One continuous gesture. The wrist arrives at the moment the spell
    // leaves the hand. Later contacts prolong the hold, never the wind-up.
    ritual(now:number,start:number,emit:number,first:number,last:number,end:number){
        const coil=emit-Math.min(134,(emit-start)*.43)
        const finish=Math.min(end,last+208)
        const t=now<coil?9*(now-start)/Math.max(1,coil-start)
            :now<emit?9+5*(now-coil)/Math.max(1,emit-coil)
            :now<first?14+2*(now-emit)/Math.max(1,first-emit)
            :now<last?16+3*(now-first)/Math.max(1,last-first)
            :23-(last>first?4:7)*(finish-now)/Math.max(1,finish-last)
        return this.sampleCurrent("ritual",t/23)
    }

    // The boss braces behind its shield, raises the axe, then stays low
    // until the third contact breaks the ground. A killing beat ends early.
    quake(now:number,start:number,first:number,second:number,last:number,end:number){
        const t=now<first?9*(now-start)/Math.max(1,first-start)
            :now<second?10+5*(now-first)/Math.max(1,second-first)
            :now<last?15+4*(now-second)/Math.max(1,last-second)
            :20+5*(now-last)/Math.max(1,Math.min(end-last,200))
        return this.sampleCurrent("quell",t/25)
    }

    // Ink12 already paints the lean and foreshortening. Applying the rig's
    // tilt and zoom again swings a long weapon below or above its target.
    // Keep the same step, lift and clock for playback and release projection.
    alignNormal(pose:{tilt:number,zoom:number}){
        if(this.illustrated){
            pose.tilt=0
            pose.zoom=1
        }
    }

    // Project the registered tip at release, even when a fast display tick
    // skips that drawing. Read the film without changing the visible frame.
    contact(clip:string,height:number,step:number,rise:number){
        this.strikeTick=Infinity
        const data=this.film.data
        const r=data.frames[data.clips[clip+"1"][0]],pose=poseAt(clip,"hit",0)
        this.alignNormal(pose)
        const angle=pose.tilt*Math.PI/180,k=height/data.height*pose.zoom
        const x=r[9]-r[5],y=r[6]-r[10]
        return cc.v2(step*pose.travel+k*(x*Math.cos(angle)-y*Math.sin(angle)),
            pose.lift*rise/100+k*(x*Math.sin(angle)+y*Math.cos(angle)))
    }

    // Reserve one displayed drawing for contact when 2x playback crosses
    // the first exposure. The combat clock and queued hits keep advancing.
    strikeTime(now:number,hit:number){
        if(now<hit||now>=hit+tables.stage[0].holdMs)return now
        if(this.strikeTick===Infinity)this.strikeTick=now
        return now===this.strikeTick?hit:now
    }

    grip(canvas:cc.Node,key="weapon",released=false){
        if(!this.film)return null
        if(this.pin)return canvas.convertToNodeSpaceAR(this.node.convertToWorldSpaceAR(this.pin))
        // Detached shots use the first drawing of the release phase even
        // when a fast display tick jumps directly into the follow-through.
        const data=this.film.data
        const frame=released?data.clips[this.clip.replace(/[12]$/,"1")]?.[0]:this.current
        const row=data.frames[frame??this.current],i=key==="edge"?9:7
        if(row[i]==null||row[i+1]==null)return null
        const local=cc.v2(row[i]-row[5],row[6]-row[i+1])
        return canvas.convertToNodeSpaceAR(this.node.convertToWorldSpaceAR(local))
    }

    dispose(){
        const film=this.film
        if(!film)return
        this.film=undefined
        if(cc.isValid(this.sprite,true)){
            if(this.preview)this.sprite.unschedule(this.breathe)
            this.sprite.spriteFrame=null
        }
        if(cc.isValid(this.node,true))this.node.destroy()
        film.actors.delete(this.node)
        film.previews.delete(this.node)
        film.trim()
    }
}

export function paperActor(parent:cc.Node,kind:Skin,height:number){
    return new PaperActor(parent,-tables.enemies.find(e=>e.skin===kind).id,height,true)
}

// Independent idle actors need only their breath pages. Keep each actor alive
// until its owner disposes it, even when a different home tab is selected.
export async function idleActor(parent:cc.Node,id:number,height:number,cast:boolean|"tower"=false){
    if(!films.has(id))films.set(id,new Film(id))
    const film=films.get(id)
    try{
        await film.prepare(cast==="tower"?"tower":cast?"cast":false)
        if(cc.isValid(parent,true))return new PaperActor(parent,id,height,false,false)
    }finally{film.trim()}
}

export function previewParty(parent:cc.Node,foe:typeof tables.enemies[number]){
    preparePaper([],[-foe.id]).then(()=>{
        if(!cc.isValid(parent,true)||!parent.activeInHierarchy)return
        paperActor(parent,foe.skin,218)
    }).catch(()=>{}) // Starting a battle retries a cold or failed load.
}

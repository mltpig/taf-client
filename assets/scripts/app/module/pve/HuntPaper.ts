import {box} from "./BrushUi"
import {tables} from "./ModuTables"

type FilmData={
    height:number,pages:number,clips:Record<string,number[]>,
    // Page, crop rectangle, foot, grip and tip. All points are crop-local.
    frames:[number,number,number,number,number,number,number,number,number,number,number][]
}
type Skin=typeof tables.enemies[number]["skin"]
const films=new Map<number,Film>()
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

class Film {
    readonly actors=new Set<cc.Node>()
    private readonly frames:cc.SpriteFrame[]=[]
    private readonly pages:cc.Texture2D[]=[]
    private readonly preview=new Set<number>()
    private readonly path:string
    private source:cc.JsonAsset
    private busy:Promise<void>
    constructor(readonly id:number){this.path="inkFilms/"+id}
    get data():FilmData{return this.source?.json as FilmData}

    prepare(full:boolean):Promise<void>{
        if(this.busy)return this.busy.then(()=>this.prepare(full))
        const clear=()=>{this.busy=undefined}
        this.busy=this.load(full).then(clear,error=>{clear();throw error})
        return this.busy
    }

    private async load(full:boolean){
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
        let failure:Error
        const jobs:Promise<void>[]=[]
        for(let i=0;i<this.data.pages;i++){
            if(this.pages[i]||(!full&&!this.preview.has(i)))continue
            jobs.push(asset(this.path+"_"+i,cc.Texture2D).then(texture=>{this.pages[i]=texture},
                error=>{failure=error}))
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
        // Only the enemies' breathing pages stay available to the menus.
        const retain=this.id<0
        this.frames.forEach((frame,i)=>{
            if(frame&&(!retain||!this.preview.has(this.data.frames[i][0]))){
                frame.destroy()
                this.frames[i]=undefined
            }
        })
        this.pages.forEach((page,i)=>{
            if(page&&(!retain||!this.preview.has(i))){
                page.decRef()
                this.pages[i]=undefined
            }
        })
        if(!retain||!this.source){
            this.source?.decRef()
            films.delete(this.id)
        }
    }
}

// The menu requests only the boss idle animation. A battle supplies the saved
// team and enemies, which can be different from today's formation.
export async function preparePaper(team:number[]=[],enemies=tables.enemies.map(e=>-e.id)){
    const ids=new Set(team.concat(enemies)),full=team.length>0
    if(full)reserved=ids
    films.forEach(f=>f.trim())
    try{
        await Promise.all(Array.from(ids,async id=>{
            if(!films.has(id))films.set(id,new Film(id))
            const film=films.get(id)
            try{await film.prepare(full)}
            finally{film.trim()}
        }))
    }catch(error){
        if(reserved===ids)reserved.clear()
        films.forEach(f=>f.trim())
        throw error
    }
}

export class PaperActor {
    readonly node:cc.Node
    readonly zoom:number
    clip=""
    index=-1
    private sprite:cc.Sprite
    private film:Film
    private current=-1
    private elapsed=0
    constructor(parent:cc.Node,id:number,height:number,private preview=false){
        const film=this.film=films.get(id)
        if(!film?.data)throw Error("Unprepared film "+id)
        const name=id<0?tables.enemies.find(e=>-e.id===id)?.skin:"hero"+id
        const node=this.node=box(parent,name,0,-height/2,1,1)
        node.scale=this.zoom=height/film.data.height
        this.sprite=node.addComponent(cc.Sprite)
        this.sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        this.sample("breath",0)
        if(preview)this.sprite.schedule(this.breathe,0)
        else{
            film.actors.add(node)
            reserved.delete(id)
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
        this.index=Math.round(Math.min(1,Math.max(0,ratio))*(sequence.length-1))
        const frame=sequence[this.index]
        if(this.current===frame)return
        this.current=frame
        const [,,,w,h,px,py]=film.data.frames[frame]
        // Retain the registered foot even when the crop excludes it. Anchors
        // may lie outside [0,1] on airborne poses.
        this.node.setContentSize(w,h)
        this.node.setAnchorPoint(px/w,1-py/h)
        this.sprite.spriteFrame=film.frame(frame)
    }

    // One continuous gesture. The wrist arrives at the moment the spell
    // leaves the hand. Later contacts prolong the hold, never the wind-up.
    ritual(now:number,start:number,emit:number,first:number,last:number,end:number){
        const sheet=this.film.data
        if(!sheet.clips.ritual)return null // allow a previously cached film
        const coil=emit-Math.min(134,(emit-start)*.43)
        const finish=Math.min(end,last+208)
        const t=now<coil?9*(now-start)/Math.max(1,coil-start)
            :now<emit?9+5*(now-coil)/Math.max(1,emit-coil)
            :now<first?14+2*(now-emit)/Math.max(1,first-emit)
            :now<last?16+3*(now-first)/Math.max(1,last-first)
            :23-(last>first?4:7)*(finish-now)/Math.max(1,finish-last)
        this.sample("ritual",t/23)
        return sheet.frames[this.current]
    }

    // The boss braces behind its shield, raises the axe, then stays low
    // until the third contact breaks the ground. A killing beat ends early.
    quake(now:number,start:number,first:number,second:number,last:number,end:number){
        const sheet=this.film.data
        if(!sheet.clips.quell)return null
        const t=now<first?9*(now-start)/Math.max(1,first-start)
            :now<second?10+5*(now-first)/Math.max(1,second-first)
            :now<last?15+4*(now-second)/Math.max(1,last-second)
            :20+5*(now-last)/Math.max(1,Math.min(end-last,200))
        this.sample("quell",t/25)
        return sheet.frames[this.current]
    }

    grip(canvas:cc.Node,key="weapon"){
        if(!this.film)return null
        const row=this.film.data.frames[this.current],i=key==="edge"?9:7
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
        film.trim()
    }
}

export function paperActor(parent:cc.Node,kind:Skin,height:number){
    return new PaperActor(parent,-tables.enemies.find(e=>e.skin===kind).id,height,true)
}

export function previewParty(parent:cc.Node){
    preparePaper().then(()=>{
        if(!cc.isValid(parent,true)||!parent.activeInHierarchy)return
        paperActor(parent,"lord",218)
    }).catch(()=>{}) // Starting a battle retries a cold or failed load.
}

import {request} from "../../net/CloudCommand"
import {arenaView,assetPath,cutArt} from "../pve/BattleView"
import {extras,routinePages} from "../pve/HuntPaper"
import {fields} from "../pve/HuntSheets"
import {tables,uiCopy} from "../pve/ModuTables"
import ShanhaiArt from "../pve/ShanhaiArt"
import {currentStory} from "../pve/ShanhaiService"
import {actorPaths,busyDrawing,cacheSheet,canWarm,manifest} from "../pve/TurnTexture"
import {ResourceCurtain} from "./ResourceCurtain"

// Count from the login tap, leaving time for the actual scene switch.
// Account authentication and required game data never time out here.
const budget=13500
const delay=(ms:number)=>new Promise<void>(done=>setTimeout(done,ms))
type Job={stage:string,run:()=>Promise<unknown>}

function resource<T extends cc.Asset>(path:string,type:typeof cc.Asset&{new():T}){
    return new Promise<T>((resolve,reject)=>{
        cc.resources.load<T>(path,type,(error,value)=>{
            if(error||!value)reject(error||Error(path))
            else resolve(value)
        })
    })
}

async function lineup(){
    // Unlike pvp/profile this read cannot match a queued player.
    const data=await request("formation/preview",{source:"pvp"})
    const team:number[]=data?.formation?.team
    if(!Array.isArray(team)||!team.every(Number.isSafeInteger))throw Error("Invalid formation")
    return team
}

export async function startupCache(parent:cc.Node,started:number){
    const story=currentStory()
    if(!story||!manifest()||!canWarm())return
    const c=uiCopy.LoginScene
    let curtain=new ResourceCurtain(parent,{title:c.cacheTitle,hint:c.cacheHint,unit:c.cacheUnit,failed:c.cacheFailed})
    const jobs:Job[]=[]
    const later:string[]=[]
    let next=0,done=0,total=0,failed=0,background=false
    const valid=()=>story===currentStory()&&canWarm()
    const report=(stage:string)=>curtain?.update(stage,done,total,failed)
    report(c.cacheTeam)
    const fx=["inkFx/riverArts","inkFx/current"]
    const plan=async()=>{
        const {formation,room,stage,stages}=story.data
        const index=room?.stage??stage
        const {actors,paths}=ShanhaiArt.assetsFor(stages[index].foes)
        const party=formation.team.concat(actors)
        const add=(stage:string,run:Job["run"])=>jobs.push({stage,run})
        // Get the actual attack pages of film bosses, not the unrelated raid moves.
        // A late optional response must not change the displayed total.
        const reads=Array.from(new Set(actors),async id=>{
            const path="inkFilms/"+id
            const data=await resource(path,cc.JsonAsset)
            return routinePages(id,data.json).map(i=>path+"_"+i)
        })
        const optional=async<T>(read:Promise<T>)=>{
            const result=await Promise.race([read.catch(()=>undefined),delay(1200)])
            if(!result)failed++
            return result
        }
        const [duel,attacks]=await Promise.all([optional(lineup()),Promise.all(reads.map(optional))])
        if(duel)party.push(...duel)
        for(const attack of attacks)if(attack)paths.push(...attack)
        // Include the formation and film metadata in the completed count.
        done=1+reads.length
        const ids=Array.from(new Set(party))
        for(const path of Array.from(new Set([assetPath(index),assetPath(arenaView),...cutArt]))){
            add(c.cacheField,()=>resource(path,cc.SpriteFrame))
        }
        for(const id of ids){
            if(id>0)add(c.cacheMoves,()=>resource("inkFilms/"+id,cc.JsonAsset))
            for(const name of extras(id))add(c.cacheMoves,()=>resource("inkOriginals/field/"+id+"-"+name,cc.Texture2D))
        }
        if(ids.includes(10001)||ids.includes(10002))add(c.cacheMoves,()=>resource("inkFilms/motion/paper",cc.JsonAsset))
        if(ids.some(id=>tables.medium?.some(m=>m.id===id)))add(c.cacheMoves,()=>resource("inkFx/inscriptions",cc.Texture2D))

        const sheets=Array.from(new Set(actorPaths(ids,fields,true).concat(paths)))
        // Leave all clips playable even when the HD pass is interrupted.
        for(const path of sheets.concat(fx))add(c.cacheMoves,()=>cacheSheet(path,false))
        // Only the opening poses and beast portraits gate entry. Otherwise
        // refreshing mid-download would charge the full wait a second time.
        for(const path of sheets){
            if(path.endsWith("_0")||/^inkOriginals\/shanhai\d*$/.test(path))
                add(c.cacheHD,()=>cacheSheet(path,true))
            else later.push(path)
        }
        later.push(...fx)
        total=done+jobs.length
    }

    async function idle(){
        do{await delay(200)}while(valid()&&busyDrawing())
    }

    async function worker(lane:number){
        while(valid()&&next<jobs.length){
            if(background){
                if(lane!==0)return
                await idle()
                if(!valid())return
            }
            const job=jobs[next++]
            report(job.stage)
            try{await job.run()}catch{failed++}
            done++
            if(next===jobs.length)report(jobs[next-1].stage)
        }
    }

    let timer:ReturnType<typeof setTimeout>
    const deadline=new Promise<void>(resolve=>{
        timer=setTimeout(resolve,Math.max(0,started+budget-Date.now()))
    })
    const work=plan().then(()=>Promise.all([worker(0),worker(1),worker(2)]))
    try{
        await Promise.race([work,deadline])
    }finally{
        clearTimeout(timer)
        report(c.cacheEnter)
        // The scene owns the curtain until its last frame. Do not retain
        // login nodes in background download callbacks.
        curtain=undefined
        background=true
        // Finish remaining actions and effects in a single low-priority
        // lane. The battle loader always takes priority.
        work.then(async()=>{
            for(const path of later){
                await idle()
                if(!valid())return
                await cacheSheet(path,true).catch(()=>{})
            }
        }).catch(()=>{})
    }
}

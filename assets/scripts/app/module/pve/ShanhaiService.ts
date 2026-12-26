import {request} from "../../net/CloudCommand"
import PlayerManager from "../../manager/PlayerManager"
import {checkDuel,Profile,Room,Order} from "./DuelService"
import type {Encounter} from "./DuelPages"

type Stage=Encounter&{foes:number[],cells:number[],spirit:number}
type Goal={id:string,copy:string,entry:"start"|"resume"|"jade"|"arena"}
type Lesson={
    id:string,round:number,copy:string,level:string,paused:boolean,remainingMs?:number,
    target?:number,other?:number,skill?:number,cost?:number,count?:number,cells?:number[],preview?:Order
}
type Note={event:string,round:number,target?:number,from?:number,index:number,count?:number}
export type StoryRoom=Room&{stage:number,lesson?:Lesson,lessonNote?:Note,forecast?:string}
export type Book=Profile&{
    rev:number,stage:number,best:number[],stages:Stage[],beasts:string[],room?:StoryRoom,
    goal?:Goal,skipped?:boolean,canSkip?:boolean,danger?:number[],arrangeNext?:boolean,detour?:Goal
}
export type StoryOp="profile"|"save"|"select"|"start"|"order"|"leave"|"skip"|"ack"

function check(data:Book,old?:Book){
    const {rev,best,stages,beasts,stage,room}=data
    if(!Number.isSafeInteger(rev)||rev<1||rev<(old?.rev||0)||!Array.isArray(best)||!stages?.length||
        stages.length!==beasts?.length||best.length>stages.length||best.some(n=>!Number.isInteger(n)||n<1)||
        !Number.isInteger(stage)||!stages[stage]||stage>best.length||
        stages.some(s=>!s.name||!s.hint||s.foes.length!==5||new Set(s.foes).size!==5||
            s.foes.some(id=>!beasts[id])))throw Error("invalid story profile")
    if(room&&(!stages[room.stage]||room.side!==0||room.rev!==rev||room.phase==="waiting"||
        room.phase==="playing"&&!room.lesson?.paused&&!(room.deadline>0)))throw Error("invalid story battle")
    checkDuel(data,old?.room,room&&stages[room.stage].foes)
    const step=room?.lesson
    if(step&&(room.phase!=="playing"||data.skipped||step.round!==room.battle.round||
        step.paused&&(room.stage>1||room.deadline!==0||!(step.remainingMs>0))||
        step.preview&&(step.level!=="choice"||!room.battle.skills.some(s=>s.id===step.preview.skill&&s.mode==="charge")||
            !room.battle.units.some(u=>u.id<0&&u.hp>0&&u.id===step.preview.target))))throw Error("invalid story lesson")
}

let session:ShanhaiService
let sequence=0
export function currentStory(){return PlayerManager.isOutLine?undefined:session}
export function resetStory(){session=undefined}
export async function connectStory(){
    resetStory()
    const next=new ShanhaiService()
    await next.send("profile")
    if(!PlayerManager.isOutLine)session=next
}

// A write contains only intent and the revision the player observed. The HTTP
// layer retries the same body. An ambiguous failure is reconciled by a read.
export class ShanhaiService {
    data:Book
    writing=false
    private offset=0
    get remaining(){
        const step=this.data.room?.lesson
        if(step?.paused)return Math.ceil(step.remainingMs/1000)
        return Math.max(0,Math.ceil(((this.data.room?.deadline||0)-Date.now()-this.offset)/1000))
    }

    async send(op:StoryOp,body:object={}){
        if(this.writing||PlayerManager.isOutLine)throw Error("story unavailable")
        this.writing=true
        try{
            if(op!=="profile"){
                const requestId="story_"+Date.now()+"_"+(++sequence)+"_"+Math.random().toString(36).slice(2)
                body={...body,rev:this.data.rev,requestId}
            }
            const data:Book=await request("story/"+op,body)
            check(data,this.data)
            this.offset=data.time-Date.now()
            this.data=data
        }finally{this.writing=false}
    }
}

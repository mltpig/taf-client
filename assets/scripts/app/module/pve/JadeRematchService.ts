import {request} from "../../net/CloudCommand"
import PlayerManager from "../../manager/PlayerManager"
import {checkDuel,Formation,Profile,Room} from "./DuelService"
import type {Encounter} from "./DuelPages"

type Stage=Encounter&{foes:number[]}
type RematchProfile=Profile&{
    difficulty?:{hpPct:number,damagePct:number}[],rev:number,stage:number,stages:Stage[],beasts:string[],best:number[],
    loadoutRev:number,nextFormation:Formation,room?:Room&{stage:number,forecast?:string},rewardDust:number,dust:number
}
export type RematchOp="profile"|"start"|"order"|"leave"

const natural=(n:number)=>Number.isSafeInteger(n)&&n>=0
function check(data:RematchProfile,old?:RematchProfile){
    const {rev,best,stage,stages,beasts,room,loadoutRev,dust,rewardDust}=data
    // A fresh account has no eligible stages. A personal best of zero
    // means unplayed here, even though the normal stage is already clear.
    if(!natural(rev)||rev<1||rev<(old?.rev||0)||!natural(loadoutRev)||loadoutRev<1||
        !Array.isArray(best)||!Array.isArray(stages)||best.length!==stages.length||!best.every(natural)||
        !natural(stage)||stage>=Math.max(1,stages.length)||!natural(dust)||!natural(rewardDust)||
        stages.some(s=>!s.name||!s.hint||s.foes.length!==5||new Set(s.foes).size!==5||s.foes.some(i=>!beasts[i])))
        throw Error("invalid rematch profile")
    if(room&&(!stages[room.stage]||room.stage!==stage||room.rev!==rev||room.side!==0||
        !["playing","done"].includes(room.phase)||room.phase==="playing"&&!(room.deadline>0)||
        room.battle?.roundLimit!==data.rules.roundLimit||room.forecast!=null&&typeof room.forecast!=="string"||
        !room.battle?.units?.every(u=>u.id<0||data.formation.team.includes(u.id)))||
        dust&&(room?.phase!=="done"||room.battle.winner!==0||dust!==rewardDust))
        throw Error("invalid rematch room")
    checkDuel(data,old?.room,room&&stages[room.stage].foes,"jadeRematch")
    checkDuel({...data,formation:data.nextFormation,room:undefined})
}

let sequence=0

// Never replace the active ShanhaiService or send an order to its room.
export class JadeRematchService {
    data:RematchProfile
    writing=false
    private offset=0
    get remaining(){
        return Math.max(0,Math.ceil(((this.data?.room?.deadline||0)-Date.now()-this.offset)/1000))
    }
    async send(op:RematchOp,body:object={}){
        if(this.writing||PlayerManager.isOutLine)throw Error("rematch unavailable")
        this.writing=true
        try{
            if(op!=="profile"){
                const requestId="jade_match_"+Date.now()+"_"+(++sequence)+"_"+Math.random().toString(36).slice(2)
                if(op==="start")body={...body,loadoutRev:this.data.loadoutRev}
                body={...body,rev:this.data.rev,requestId}
            }
            // CloudCommand retries the identical request. On a lost response
            // the controller reads the room before accepting another order.
            const data:RematchProfile=await request("jade/rematch/"+op,body)
            check(data,this.data)
            this.offset=data.time-Date.now()
            this.data=data
        }finally{this.writing=false}
    }
}

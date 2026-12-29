// 九霄雷动. Sword tips belong to the displayed film frame. A second
// strike is never inferred from a prior contact or from the target list.
import {stormArt,thunderTips} from "./CinemaCast"
import {bolt,SpiritFrame} from "./SpiritFx"

export function drawInkThunder(v:any,front:boolean,frame:SpiritFrame,dir:number){
    if(!frame?.big||frame.id!==bolt)return
    const {c,ms,party,f:{e}}=v
    const a=party[e.hero],p=party[e.target]
    if(!a||!p||!e.hits.length)return
    const first=e.hits[0].at,last=e.hits[e.hits.length-1].at
    const sign=Math.sign(e.hero)
    if(ms<first)stormArt.wind(c,a,p,thunderTips[a.frame],sign,(ms-e.at)/Math.max(1,first-e.at),front)
    for(const hit of frame.contacts){
        const victim=party[hit.target*dir]
        if(!victim)continue
        c.save()
        c.globalAlpha*=hit.alpha
        stormArt.strike(c,victim,sign,hit.age,hit.order,hit.main,hit.at===last,front,v.W,v.H)
        c.restore()
    }
}

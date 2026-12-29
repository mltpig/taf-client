import {profiles} from "./SkillFxProfiles"

// Only artwork is shared between the two sides. Never use an unsigned ID
// for looking up the target, contact flags, or an active cast.
export function skillFx(id:number):typeof profiles[0]{
    return profiles[Math.abs(id)]||profiles[0]
}

type Clock={kind:string,at:number,end:number,hits:{at:number}[]}
// A continuous envelope for the *environment*. The report still controls
// pose, hits and damage. A short kill does not black out the whole recovery.
export function skillFocus(e:Clock,ms:number){
    if(!e||e.kind!=="ultimate"||ms<=e.at||ms>=e.end||!e.hits.length)return 0
    const first=e.hits[0].at,last=e.hits[e.hits.length-1].at
    const windup=Math.max(1,first-e.at)
    const fall=Math.max(1,Math.min(250,e.end-last))
    const u=Math.max(0,Math.min(1,(ms-e.at)/windup,(last+fall-ms)/(.8*fall)))
    return u*u*(3-2*u)
}

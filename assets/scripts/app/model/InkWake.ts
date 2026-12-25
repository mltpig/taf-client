import MonsterActor from './monster/MonsterActor'
import InkTheatre from './InkTheatre'
import {imprint} from './InkSurface'
import {autoClips} from './SmithFrames'
import {Cue} from './InkRepertoire'

type Point={x:number,y:number}
// The pooled white hit fleck takes its tint from the same source as the
// actor highlight. Store it once per skill, never per victim or frame.
const glints=new WeakMap<cc.Vec4,cc.Color>()
function accent(tint:cc.Vec4){
    let colour=glints.get(tint)
    if(!colour){
        colour=cc.color(90+165*tint.x,90+165*tint.y,90+165*tint.z)
        glints.set(tint,colour)
    }
    return colour
}
const glint:Cue={skill:0,beat:'strike',key:'shine',start:.04,end:.8,width:46,height:32,life:.15,move:'slash',alpha:239}
const heavyGlint:Cue={...glint,key:'shine',width:83,height:53,life:.21,alpha:255}
const fieldGlint:Cue={...glint,width:29,height:21,life:.12,alpha:193}

export default class InkWake {
    private theatre=new InkTheatre()
    get pending(){return this.theatre.pending}
    hit(p:Point,angle:number,radius:number,tint:cc.Vec4,heavy:boolean,
        source:Point,side:number,busy:boolean,variation:number){
        // Normal attacks already have an exact per-recipient, coloured
        // contact. Do not stamp a second white flash over its centre.
        const b=imprint(tint)
        if(b&&(autoClips[b.skill]||b.skill===100272||b.skill===100012))return
        if(heavy||!busy){
            const node=p as cc.Node
            const unit=node.getComponent && (node.getComponent('MonsterActor')||node.getComponent('DefendMonsterActor'))
            // Keep the moving sound rings and the vortex centre readable
            // when an entire row of targets reacts on the same frame.
            const field=b&&(b.skill===100042||b.skill===100242)
            this.theatre.place(field?fieldGlint:heavy?heavyGlint:glint,p,null,0,radius,angle*180/Math.PI,accent(tint),unit as MonsterActor)
        }
    }
    flight(parent:cc.Node,id:number,p:Point,dir:number,life:number){
        // Only used by the fallback arrow when the main sheet isn't loaded.
        if(life<.03)this.theatre.place(glint,p,null,0,0,dir*180/Math.PI)
    }
    tick(parent:cc.Node,dt:number,visible:boolean){this.theatre.tick(parent,dt,visible)}
    clear(){this.theatre.clear()}
}

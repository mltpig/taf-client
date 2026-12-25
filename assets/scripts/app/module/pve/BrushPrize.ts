import {tables,uiCopy,formatCopy} from "./ModuTables"
import BrushScene from "./BrushScene"
import {Spawn} from "./BrushTypes"
import MonsterActor from "../../model/monster/MonsterActor"
import {pos} from "./BrushField"
import {picture} from "./BrushUi"

export default class BrushPrize {
    chase=false
    gifts=0
    note=""
    constructor(private s:BrushScene){}
    get hint(){
        const last=this.s.wave>=tables.progression.ship.late-1
        return last?uiCopy.BrushPrize.hint:uiCopy.BrushPrize.hint2
    }
    take(chase:boolean){
        const s=this.s
        this.chase=chase
        if(chase)this.note=formatCopy(uiCopy.BrushPrize.take, tables.progression.ship.escorts.length)
        else if(s.life<tables.progression.life){
            s.harm(-1)
            this.note=uiCopy.BrushPrize.take2
        }else{
            s.shield=true
            this.note=uiCopy.BrushPrize.take3
        }
        s.notice(this.note)
    }
    addShip(queue:Spawn[]) {
        if(!this.chase)return
        this.chase=false
        const s=this.s,first=queue.find(a=>a.tag==="normal")||queue[0]
        const paths=s.paths.filter(p=>tables.chapters[s.plan.chapter-1].paths?.indexOf(p)!==-1)
        const path=paths.find(p=>!queue.some(a=>a.path===p&&a.at<6))||paths[paths.length-1]
        queue.push({id:tables.progression.ship.id,path,hp:Math.ceil(first.hp*tables.progression.ship.hp),at:tables.progression.ship.at,tag:"skiff"})
        for(const at of tables.progression.ship.escorts)queue.push({id:first.id,path,hp:first.hp,at,tag:"normal"})
        queue.sort((a,b)=>a.at-b.at)
    }
    reward(){
        const s=this.s,late=s.wave>=tables.progression.ship.late
        this.gifts|=late?2:1
        if(!late)for(const h of s.heroes)h._skill.fullRage()
        this.note=late?uiCopy.BrushPrize.reward:uiCopy.BrushPrize.reward2
        s.notice(this.note)
    }
    volley(){
        if(!(this.gifts&2))return
        const s=this.s
        const targets=s.enemies.filter(m=>!m.isDead)
        s.heroes.forEach((h,i)=>{
            const m=targets[i%targets.length]
            if(!m||m.isDead)return
            s.fx("cross",pos(h.node),pos(m.node),34,.43)
            s.hit(h,m,s.power(h)*tables.progression.ship.volley,"cross")
        })
    }
    // Use the same collider and actor. Hide the old lantern graphic until the
    // pool hands this node to a different monster, including in the campaign.
    decorate(m:MonsterActor,row:Spawn){
        const ship=row.tag==="skiff"
        if(row.id!==tables.balance.cargo&&!ship)return
        m.data.name=ship?uiCopy.BrushPrize.decorate:uiCopy.BrushPrize.decorate2
        m.headIcon.active=false
        const base=new cc.Node("brushParcel")
        m.node.addChild(base,1)
        if(ship){
            const hull=picture(base,"homeFerry",0,0,117,46)
            hull.color=cc.color(93,91,104)
        }
        const g=new cc.Node("letter")
        base.addChild(g);g.setPosition(0,ship?12:0)
        const ink=g.addComponent(cc.Graphics)
        ink.fillColor=cc.color(31,34,34)
        ink.roundRect(-23,-14,46,30,4);ink.fill()
        ink.fillColor=cc.color(150,51,25)
        ink.rect(-22,-1,44,4);ink.fill()
        ink.fillColor=cc.color(255,248,217)
        ink.rect(-6,-15,13,35);ink.fill()
        ink.fillColor=cc.color(151,32,24)
        for(let y=-4;y<15;y+=6)ink.rect(-3,y,6,3)
        ink.fill()
    }
}

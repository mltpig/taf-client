import type HuntPlayback from "./HuntPlayback"
import {Battle,Command,Intent,commandHunt} from "./JadeService"
import {formatCopy as fmt,Spell,tables,uiCopy} from "./ModuTables"
import {box,button,plaque,text} from "./BrushUi"
import {glyph} from "./BrushGlyph"

const ink="#152E31",red="#972F22",gold="#F8D596",mint="#95EAD9",paper="#FFF4D9"
const spell=(id:number)=>tables.spells.find(v=>v.id===id)

// Only decisions returned by the server enable buttons. Never predict the
// recipient of damage or modify any combat state on a local click.
export default class HuntOrders {
    private ribbon=box(this.root,"channelStatus",0,-207,1130,44)
    private mana:cc.Label
    private effect:cc.Label
    private warning:cc.Label
    private last=-1
    private panel:cc.Node
    private busy=false
    private note:cc.Label
    private lastCast=""
    private c=uiCopy.Orders
    constructor(private root:cc.Node,private b:Battle){
        const n=this.ribbon
        plaque(n,0,0,1130,44)
        glyph(n,"bolt",-511,0,29,mint)
        this.mana=text(n,"",-391,0,200,25,mint,true)
        this.effect=text(n,"",-147,0,246,26,gold,true)
        this.warning=text(n,"",258,0,553,24,paper,true)
    }
    private name(id:number){return this.b.units.find(u=>u.id===id).name}
    private forecast(i:Intent){
        const c=this.c,form=tables.intents.find(v=>v.id===i.id)
        const detail=i.countered?c.countered:i.ultimate?c.ultimate:i.active?c.active:i.stacks?fmt(c.stack,i.stacks):c.ready
        return fmt(c.threat,form.name,detail)+"　"+fmt(c.target,this.name(i.target))
    }
    tick(log:HuntPlayback){
        if(log.waiting){
            if(!this.panel)this.open(log)
            return
        }
        if(log.turn===this.last)return
        this.last=log.turn
        const ch=log.current.channel,c=this.c
        this.ribbon.active=!!ch
        if(!ch)return
        this.mana.string=fmt(c.mana,ch.mana,tables.channels[0].cap)
        if(ch.cast)this.lastCast=fmt(c.action,spell(ch.cast.skill).name)
        this.effect.string=this.lastCast||(this.b.strategy.mode==="manual"?c.manual:c.automatic)
        this.warning.string=this.forecast(ch.intent)
        this.warning.node.color=new cc.Color().fromHEX(ch.intent.ultimate&&!ch.intent.countered?"#FFB7A6":paper)
    }
    private dismiss(){
        if(!this.panel)return
        this.panel.active=false
        this.panel.removeFromParent()
        this.panel.destroy()
        this.panel=undefined
    }
    private async send(log:HuntPlayback,order:Command){
        if(this.busy||!this.panel?.activeInHierarchy||!log.waiting)return
        this.busy=true
        this.note.string=this.c.sending
        try{
            await commandHunt(this.b,order)
            if(!cc.isValid(this.root,true))return
            log.extend()
            this.dismiss()
        }catch(_){
            if(cc.isValid(this.root,true))this.note.string=this.c.retry
        }finally{this.busy=false}
    }
    private open(log:HuntPlayback,selected?:Spell,first?:number){
        if(this.busy||!log.waiting)return
        this.dismiss()
        this.ribbon.active=false
        const c=this.c,d=this.b.decision
        const p=this.panel=box(this.root,"channelWindow",0,-220,1180,266)
        plaque(p,0,0,1180,266)
        const option=(key:string,label:string,x:number,y:number,w:number,h:number,fn:()=>void,hot=false)=>{
            const card=button(p,key,x,y,w,h,()=>{if(p.activeInHierarchy&&!this.busy)fn()})
            plaque(card,0,0,w,h,hot?"red":"jade")
            text(card,label,0,0,w-25,29,paper,true)
        }
        text(p,fmt(c.title,d.round),-367,92,332,29,gold,true)
        text(p,fmt(c.mana,d.mana,tables.channels[0].cap),-72,92,210,26,mint,true)
        text(p,this.forecast(d.intent),286,92,477,24,paper,true)
        const intent=tables.intents.find(v=>v.id===d.intent.id)
        this.note=text(p,selected?first?fmt(c.second,selected.name,this.name(first)):fmt(c.choose,selected.name):
            fmt(c.trigger,fmt(c.next,this.name(d.next)),intent.counter),0,48,1040,24,paper)
        if(selected){
            const targets=d.choices.find(v=>v.skill===selected.id).targets.filter(id=>id!==first)
            const step=Math.min(279,890/targets.length)
            targets.forEach((id,index)=>{
                const f=log.fighters[id],x=-86+step*(index-(targets.length-1)/2)
                const a=button(p,"channelTarget"+id,x,-41,step-10,120,()=>{
                    if(!p.activeInHierarchy||this.busy)return
                    if(selected.target==="pair"&&!first)this.open(log,selected,id)
                    else this.send(log,first?{skill:selected.id,target:first,swap:id}:{skill:selected.id,target:id})
                })
                plaque(a,0,0,a.width,a.height,"paper")
                text(a,this.name(id),0,28,a.width-24,30,ink,true)
                text(a,fmt(c.ally,tables.board[0].numbers[f.cell],f.rage),0,-7,a.width-22,21,ink)
                text(a,fmt(c.hp,Math.ceil(f.hp*100/f.unit.hp)),0,-35,a.width-22,22,red,true)
            })
            option("channelBack",c.return,446,-41,179,91,()=>this.open(log))
            return
        }
        const skills=this.b.strategy.skills,step=798/skills.length
        skills.forEach((id,index)=>{
            const s=spell(id),usable=d.choices.some(v=>v.skill===id),cd=d.cooldowns[index]
            const card=button(p,"channelSkill"+id,-126+step*(index-(skills.length-1)/2),-42,step-7,135,()=>{
                if(!p.activeInHierarchy||this.busy||!usable)return
                if(s.target==="none")this.send(log,{skill:id})
                else this.open(log,s)
            })
            card.getComponent(cc.Button).interactable=usable
            plaque(card,0,0,card.width,card.height,"paper")
            text(card,s.name,-37,32,130,29,ink,true)
            const state=usable?fmt(c.skill,s.cost):cd?s.cooldown?fmt(c.cooling,cd):c.used:d.mana<s.cost?fmt(c.lack,s.cost-d.mana):c.unavailable
            text(card,state,66,32,98,20,red,true)
            const desc=text(card,s.desc,0,-18,card.width-40,20,ink)
            desc.enableWrapText=true
            desc.node.height=73
            if(!usable)card.opacity=161
        })
        option("channelPass",c.pass,410,-9,230,67,()=>this.send(log,{skill:0}),true)
        option("channelAuto",c.auto,410,-74,230,60,()=>this.send(log,{skill:0,auto:true}))
    }
}

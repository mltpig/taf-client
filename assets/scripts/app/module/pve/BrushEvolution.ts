import {tables,uiCopy,formatCopy as fmt} from "./ModuTables"
import HeroManager from "../../manager/HeroManager"
import {box,button,picture,text} from "./BrushUi"
import {previewParty} from "./HuntPaper"
import {loadFormation,openFormation} from "./HuntFormation"
import {glyph} from "./BrushGlyph"
import {sweep} from "./BrushPreview"
import {pendingBattle,startHunt,huntPlan,action,Action} from "./JadeService"
import {ledger,manage,craft,outfit,bonuses,Jade,onlineJade,damaged} from "./InkEvolution"
import type {BrushPlan} from "./BrushTypes"

const ink="#112F33",red="#A53121",teal="#176550",gold="#F3CC81",ivory="#FFF0CB"
function layer(parent:cc.Node,name:string){
    const n=box(parent,name,0,0,6000,4000)
    n.addComponent(cc.BlockInputEvents)
    const g=n.addComponent(cc.Graphics)
    g.fillColor=cc.color(8,31,35,255)
    g.rect(-3000,-2000,6000,4000)
    g.fill()
    picture(n,"plainXuan",0,0,3000,1500)
    picture(n,"inkScroll/river5",0,0,1780,1010).opacity=57
    return n
}
function retire(n:cc.Node){n.active=false;n.removeFromParent();n.destroy()}
function tab(p:cc.Node,id:string,label:string,x:number,y:number,w:number,fn:()=>void,hot=false,h=72){
    const b=button(p,id,x,y,w,h,()=>{if(b.activeInHierarchy)fn()})
    sweep(b,hot?red:ink)
    text(b,label,0,0,w-23,28,hot?ivory:gold,true)
    return b
}
function close(p:cc.Node,fn:()=>void){
    glyph(button(p,"inkBack",-635,283,104,94,fn),"back",0,0,51,ink)
}
function line(p:cc.Node,x:number){
    sweep(box(p,"divider",x,0,423,3),"#987D52").angle=90
}
export function openHunt(parent:cc.Node,plan:BrushPlan,enter:(plan:BrushPlan)=>void){
    if(parent.getChildByName("hunt"))return
    const n=layer(parent,"hunt"),a=tables.abyss,j=tables.jade,c=uiCopy.Hunt
    const current=pendingBattle()
    let formation=current?{team:current.team,cells:current.cells}:loadFormation(plan.team)
    let region=current?.region||0,tier=current?.tier||0,body:cc.Node
    if(!onlineJade()){
        close(n,()=>retire(n))
        text(n,c.title,0,160,695,54,red,true)
        glyph(n,"boss",0,40,87,ink)
        text(n,c.offline,0,-68,1138,34,ink,true)
        tab(n,"huntBack",uiCopy.Jade.back,0,-199,265,()=>retire(n),true)
        return
    }
    function show(message=""){
        if(body)retire(body)
        const b=body=box(n,"regions",0,0,1440,720)
        close(b,()=>retire(n))
        text(b,c.title,0,282,650,52,red,true)
        const status=text(b,message||(current?c.rejoin:c.sub),0,218,990,28,ink,true)
        const r=a.regions[region],t=a.tiers[tier],boss=tables.enemies[0]
        const step=Math.min(95,455/a.regions.length)
        a.regions.forEach((area,i)=>{
            tab(b,"region"+i,area.name,-510,147-i*step,255,()=>{if(!current){region=i;show()}},region===i,step-10)
        })
        picture(b,"inkStage/leaf"+r.chapter,-87,19,553,292)
        previewParty(box(b,"paperParty",-87,49,553,220))
        const cap=sweep(box(b,"bossName",-87,-104,503,74),ink)
        text(cap,fmt(c.boss,boss.name),0,0,450,34,ivory,true)
        text(b,r.sets.map(i=>j.sets[i].name).join("  /  "),-87,-189,523,42,teal,true)
        const best=ledger().best[region]
        text(b,best&&a.tiers[best-1]?fmt(c.best,a.tiers[best-1].name):c.unbeaten,-87,-253,504,27,ink,true)
        line(b,221)
        const w=414/a.tiers.length
        a.tiers.forEach((v,i)=>tab(b,"tier"+i,v.name,455+(i-(a.tiers.length-1)/2)*w,139,w-5,()=>{if(!current){tier=i;show()}},i===tier))
        text(b,fmt(c.hp,current?.hp??t.hp),455,60,409,33,ink,true)
        text(b,fmt(c.drop,t.drops,t.dust),455,3,420,29,teal,true)
        const total=t.weights.reduce((v,x)=>v+x,0)
        t.weights.forEach((v,i)=>text(b,fmt(c.rate,j.grades[i].name,Math.round(v*100/total)),455+(i-1)*140,-67,138,24,j.grades[i].color,true))
        formation.team.forEach((id,i)=>picture(b,"icon/hero/"+HeroManager.getHeroDataById(String(id)).res,281+i*60,-140,56,56))
        tab(b,"huntFormation",current?uiCopy.Formation.view:uiCopy.Formation.open,579,-140,158,()=>{
            if(b.getChildByName("loading"))return
            openFormation(b,formation,!!current,(next,play,saved)=>{
                formation=next
                if(play)launch()
                else show(saved?uiCopy.Formation.saved:uiCopy.Formation.failed)
            })
        })
        async function launch(){
            if(b.getChildByName("loading")||b.getChildByName("formationPanel"))return
            const busy=box(b,"loading",0,0,4000,3000)
            busy.addComponent(cc.BlockInputEvents)
            status.string=c.wait
            try{
                const battle=await startHunt(formation.team,region,tier,formation.cells)
                if(cc.isValid(b,true)&&b.activeInHierarchy)enter(huntPlan(battle))
            }catch(_){
                if(cc.isValid(b,true)&&b.activeInHierarchy)show(c.error)
            }
        }
        tab(b,"huntStart",current?c.pending:c.enter,455,-246,351,launch,true,99)
    }
    show()
}

export function openEvolution(parent:cc.Node,team:number[],onClose?:()=>void,first=team[0],play?:()=>void){
    if(!parent.activeInHierarchy||parent.getChildByName("inkPanel"))return
    const n=layer(parent,"inkPanel"),j=tables.jade,c=uiCopy.Jade
    const heroes=team.concat(HeroManager.heroData.map(h=>+h.id).filter(id=>!team.includes(id)))
    let id=first,uid=0,pg=0,profile=0,confirm="",filter=0,shop=false,body:cc.Node
    let set=0,slot=0,grade=0
    const name=(v:number)=>HeroManager.getHeroDataById(String(v))?.name||""
    const label=(x:Jade)=>j.sets[x.set].name+" · "+j.slots[x.slot]+" +"+x.level
    async function go(cmd:Action,offline:()=>boolean){
        let ok=false
        if(onlineJade()){
            if(n.getChildByName("sync"))return
            const busy=box(n,"sync",0,0,4000,3000)
            busy.addComponent(cc.BlockInputEvents)
            ok=await action(cmd)
            if(!cc.isValid(n,true)||!n.activeInHierarchy)return
            retire(busy)
        }else ok=offline()
        if(ok&&cmd.op==="craft"){shop=false;filter=0;uid=ledger().next-1;pg=0}
        if(ok&&cmd.op==="recycle")uid=0
        confirm=""
        show(ok?c.done:cmd.op==="load"?c.noPlan:c.fail)
    }
    function show(msg=""){
        if(body)retire(body)
        const b=body=box(n,"inkStage",0,0,1440,720)
        const d=ledger()
        close(b,()=>{if(shop){shop=false;show()}else{retire(n);if(onClose)onClose()}})
        text(b,shop?c.shop:c.title,-453,283,265,43,ink,true)
        text(b,fmt(c.dust,d.dust),374,283,209,31,teal,true)
        text(b,damaged()?c.stale:msg||(shop?fmt(c.info,j.boostEvery):onlineJade()?c.online:c.local),-40,284,586,25,msg?red:ink,true)
        tab(b,"jadeShop",shop?c.back:c.craft,570,283,188,()=>{shop=!shop;confirm="";show()},true)
        if(shop){
            const rows=[j.sets.map(x=>x.name),j.slots,j.grades.map(g=>g.name)]
            rows.forEach((row,k)=>{
                const y=[175,-38,-155][k],cols=Math.min(6,row.length)
                text(b,[c.setName,c.slot,c.grade][k],-566,y,165,31,teal,true)
                row.forEach((v,i)=>tab(b,"pick"+k+"_"+i,v,-376+i%cols*183,y-Math.floor(i/cols)*88,169,()=>{
                    if(k===0)set=i
                    if(k===1)slot=i
                    if(k===2)grade=i
                    show()
                },[set,slot,grade][k]===i))
            })
            text(b,j.sets[set].name+" · "+j.slots[slot]+" · "+j.grades[grade].name,-158,-274,630,36,j.grades[grade].color,true)
            tab(b,"buyJade",fmt(c.exchange,j.grades[grade].price),373,-271,310,()=>{
                if(d.dust<j.grades[grade].price){show(c.low);return}
                go({op:"craft",set,slot,grade},()=>craft(set,slot,grade))
            },true)
            return
        }
        const kit=bonuses(id)
        line(b,-229);line(b,215)
        text(b,name(id),-449,210,392,34,ink,true)
        text(b,fmt(c.active,...[kit.stats.attack,kit.stats.skill,kit.stats.proc].map(n=>Math.round(n*100))),-449,169,408,22,teal,true)
        const choose=(x:Jade)=>{
            if(filter===1&&x.owner)filter=0
            uid=x.uid
            confirm=""
            show()
        }
        j.slots.forEach((v,i)=>{
            const x=d.bag.find(o=>o.slot===i&&o.owner===id)
            const at=-546+i%2*202,y=112-Math.floor(i/2)*80
            const slot=button(b,"socket"+i,at,y,193,72,()=>{if(x)choose(x)})
            sweep(slot,x?j.grades[x.grade].color:"#627971")
            text(slot,x?label(x):v+" · "+c.emptySlot,0,0,175,25,ivory,true)
        })
        tab(b,"jadeAuto",c.auto,-546,-128,190,()=>go({op:"auto",id,index:profile},()=>outfit(id,"auto")))
        tab(b,"jadePlan",fmt(c.plan,profile+1),-344,-128,190,()=>{profile=(profile+1)%j.profiles;show()})
        tab(b,"jadeSave",c.save,-546,-201,190,()=>go({op:"save",id,index:profile},()=>outfit(id,"save",profile)),false,62)
        tab(b,"jadeLoad",c.load,-344,-201,190,()=>go({op:"load",id,index:profile},()=>outfit(id,"load",profile)),false,62)
        const list=d.bag.filter(x=>filter===0||(filter===1?!x.owner:x.owner===id)).reverse()
        const pages=Math.max(1,Math.ceil(list.length/8))
        pg=Math.min(pg,pages-1)
        text(b,fmt(c.bag,list.length),-68,186,254,33,ink,true)
        tab(b,"jadeFilter",[c.all,c.free,c.equipped][filter],120,185,148,()=>{filter=(filter+1)%3;pg=0;uid=0;show()},false,62)
        if(!uid||!list.some(x=>x.uid===uid))uid=list[pg*8]?.uid||0
        const x=d.bag.find(o=>o.uid===uid)
        list.slice(pg*8,pg*8+8).forEach((o,i)=>{
            const card=button(b,"jade"+o.uid,-104+i%2*197,106-Math.floor(i/2)*77,186,70,()=>choose(o))
            const g=j.grades[o.grade]
            if(o.uid===uid)sweep(card,g.color)
            text(card,label(o),0,12,180,26,o.uid===uid?ivory:g.color,true)
            text(card,o.owner?name(o.owner):g.name,0,-16,173,21,o.uid===uid?gold:ink)
        })
        tab(b,"prevJade",c.prev,-136,-200,127,()=>{pg=(pg+pages-1)%pages;uid=0;show()},false,62)
        text(b,fmt(c.page,pg+1,pages),0,-200,132,27,ink)
        tab(b,"nextJade",c.next,136,-200,127,()=>{pg=(pg+1)%pages;uid=0;show()},false,62)
        if(x){
            const g=j.grades[x.grade],s=j.sets[x.set],count=kit.counts[x.set]
            text(b,g.name+" · "+label(x),447,190,416,35,g.color,true)
            text(b,(x.owner?fmt(c.held,name(x.owner)):c.idle)+"　"+fmt(c.attack,g.main+x.level*j.boost),447,137,419,26,ink,true)
            text(b,x.sub.map((v,i)=>j.stats[v].name+"+"+x.roll[i]+"%").join("  "),447,95,412,25,teal,true)
            j.thresholds.forEach((v,i)=>{
                const effect=s.effects[i-1]
                const hint=!effect?fmt(c.attack,Math.round(s.bonus*100)):
                    effect.mode==="echo"?effect.hint:fmt(c.hit,effect.hint,effect.cooldown)
                text(b,(count>=v?"✓ ":"")+fmt(c.set,v,hint),447,43-i*44,420,25,count>=v?teal:ink,true)
            })
            const held=x.owner===id,other=x.owner&&!held
            tab(b,"jadeWear",held?c.remove:other?confirm==="move"+uid?c.transfer:c.swap:c.equip,343,-119,190,()=>{
                if(other&&confirm!=="move"+uid){confirm="move"+uid;show();return}
                go({op:held?"remove":"equip",uid,id},()=>manage(uid,id,held?"remove":"equip"))
            },true)
            tab(b,"jadeUp",j.cost[x.level]?fmt(c.upgrade,j.cost[x.level]):c.max,551,-119,195,()=>{if(d.dust<j.cost[x.level])show(c.low);else if(j.cost[x.level])go({op:"upgrade",uid,id},()=>manage(uid,id,"upgrade"))})
            if(!x.owner)tab(b,"jadeDust",confirm==="dust"+uid?c.confirm:fmt(c.recycle,g.dust),447,-201,255,()=>{
                if(confirm!=="dust"+uid){confirm="dust"+uid;show();return}
                go({op:"recycle",uid,id},()=>manage(uid,id,"recycle"))
            },false,62)
        }else text(b,c.empty,447,4,409,26,ink,true)
        sweep(box(b,"cast",0,-293,1800,106),ink)
        heroes.forEach((v,i)=>{
            const seat=button(b,"inkHero"+v,(i-(heroes.length-1)/2)*70,-293,70,102,()=>{id=v;uid=0;confirm="";show()})
            const h=HeroManager.getHeroDataById(String(v))
            if(v===id)sweep(box(seat,"picked",0,0,78,91),red)
            picture(seat,"icon/hero/"+h.res,0,0,64,64).opacity=v===id?255:194
        })
    }
    show()
}

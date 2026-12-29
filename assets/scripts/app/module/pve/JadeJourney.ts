import GameUtils from "../../other/GameUtils"
import {SCENETYPE} from "../../other/FightEnum"
import {box,button,surface,text,theme} from "./BrushUi"
import {portrait} from "./AtlasUi"
import {glyph} from "./BrushGlyph"
import {deep,pale} from "../main/HomeUi"
import {tables,uiCopy,formatCopy as fmt} from "./ModuTables"
import {Jade,ledger,onlineJade,setProgress,turnBonuses} from "./InkEvolution"
import {jadeCharm} from "./JadeCharm"
import {action,claimFirst,firstReward,huntPlan,pendingBattle,refreshJade,savedHunt,startHunt,warmHunt} from "./JadeService"
import {openFormation} from "./HuntFormation"
import {ownsHero,rosterProfile,rosterRules} from "./RosterService"
import {deployable} from "./MediumGuide"
import {openRoster} from "./RosterPanel"
import {openJadeRematch} from "./JadeRematch"

const {ink,white,muted,jade,red,line,tint}=theme

export function awardName(s:{item?:Jade,dust:number}){
    const x=s.item,j=tables.jade,c=uiCopy.JadeJourney
    return x?fmt(c.piece,j.sets[x.set].name,j.slots[x.slot],j.grades[x.grade].name):fmt(c.dust,s.dust)
}

function remove(n:cc.Node){
    n.active=false
    n.removeFromParent()
    n.destroy()
}

// The campaign and the inventory use the same sheet. Nothing writes to the
// story book, and a pending hunt always wins over the suggested destination.
export function showJadeJourney(parent:cc.Node,onClose:()=>void,manage:(p:cc.Node,id:number,close:()=>void)=>void){
    if(!onlineJade()||!parent.activeInHierarchy||parent.getChildByName("jadeJourneyPanel"))return
    const n=box(parent,"jadeJourneyPanel",0,0,6000,4000),c=uiCopy.JadeJourney
    n.zIndex=125
    n.addComponent(cc.BlockInputEvents)
    surface(n,0,0,6000,4000,theme.panel,0)
    surface(n,-1610,0,3000,4000,deep,0)
    let page:cc.Node,busy=false,defer=false,confirm=-1
    const valid=()=>cc.isValid(n,true)&&n.activeInHierarchy
    const close=()=>{if(!busy){remove(n);onClose?.()}}
    const key=(name:string,title:string,x:number,y:number,w:number,tap:()=>void,hot=false)=>{
        const btn=button(page,name,x,y,w,78,()=>{if(!busy&&btn.activeInHierarchy)tap()})
        surface(btn,0,0,w,78,hot?red:tint)
        text(btn,title,0,0,w-22,27,hot?white:jade,true)
        return btn
    }
    const run=async(job:()=>Promise<boolean>,entering=false)=>{
        if(busy)return
        busy=true
        const shield=box(n,"journeySync",0,0,6000,4000)
        shield.addComponent(cc.BlockInputEvents)
        let ok=false
        try{ok=await job()}catch(_){}
        if(!valid()||(entering&&ok))return
        busy=false
        remove(shield)
        confirm=-1
        draw(ok?"":c.failed)
    }
    const sync=()=>run(async()=>{await refreshJade();return true})
    function draw(message=""){
        if(!valid())return
        if(page)remove(page)
        page=box(n,"jadeJourneyBody",0,0,1440,720)
        glyph(button(page,"journeyBack",-639,289,94,88,close),"back",0,0,42,white)
        const first=firstReward()
        if(!first){
            text(page,c.failed,270,32,580,32,ink)
            key("journeyRefresh",c.refresh,270,-86,300,sync)
            return
        }
        const {hero,set,grade,region,tier,slots}=first.rule,j=tables.jade,a=tables.abyss
        const name=(id:number)=>tables.units.find(v=>v.id===id)?.name||""
        const row=j.sets[set],p=setProgress(hero,set,grade),kit=turnBonuses(hero)
        const left=-407,right=295,party=savedHunt(),pending=pendingBattle()
        const deployed=party.team.every(ownsHero)&&party.team.includes(hero),claim=first.status==="available"
        const edit=()=>manage(n,hero,()=>draw())
        text(page,fmt(c.title,name(hero),row.name),-369,290,422,40,white,true)
        portrait(page,hero,left,141,152)
        text(page,fmt(deployed?c.lineup:c.absent,name(hero)),left,24,534,26,pale,true)
        text(page,fmt(uiCopy.Growth.summary,kit.basic,kit.ultimate,kit.bonus),left,-26,523,24,white)
        surface(page,left,-73,462,2,"#476864",0)
        const bonuses=[fmt(uiCopy.Jade.attack,Math.round(row.bonus*100)),c.unlock,c.double]
        j.thresholds.forEach((v,i)=>{
            const y=-134-i*72,on=p.worn>=v
            glyph(page,on?"check":"lock",left-208,y,29,on?"#A9DFCF":pale)
            text(page,fmt(c.target,v,bonuses[i]),left+33,y,402,28,on?"#A9DFCF":white,on,true)
        })
        text(page,fmt(c.owned,p.worn,j.slots.length-p.missing.length),right-121,287,407,29,ink,true,true)
        text(page,fmt(uiCopy.Jade.dust,ledger().dust),right+226,287,185,28,jade,true)
        const dx=695/p.slots.length
        p.slots.forEach(({slot,name:pos,item,worn},i)=>{
            const x=right+(i-(p.slots.length-1)/2)*dx
            const tile=button(page,"journeySlot"+slot,x,139,dx-7,172,edit)
            surface(tile,0,0,dx-7,172,worn?tint:theme.paper,14,worn?jade:line)
            if(item)jadeCharm(tile,0,34,75,slot,item.grade,worn?tint:theme.paper)
            else glyph(tile,"drop",0,34,48,muted)
            text(tile,pos,0,-20,82,28,ink,true)
            text(tile,worn?c.wear:!item?c.missing:item.owner?fmt(c.other,name(item.owner)):c.free,0,-59,dx-13,22,worn?jade:!item?muted:theme.coral,true)
        })
        const missing=slots.find(k=>p.missing.some(x=>x.slot===k))
        const gap=p.missing.length?fmt(p.needed?c.gap:c.enough,p.missing.length,p.needed):p.worn===j.slots.length?c.full:c.complete
        text(page,gap,right,9,710,29,jade,true).node.name="journeyGap"
        const reward=first.award?fmt(c.earned,awardName(first.award)):fmt(c.hint,row.name,j.slots[slots[0]],first.rule.dust)
        text(page,message||(pending?uiCopy.Growth.nextFight:claim?c.ready:reward),right,-44,718,25,message?red:muted,true).node.name="journeyHint"
        const primary=(label:string,go:()=>void)=>key("journeyAction",label,right-179,-125,336,go,claim||p.fit>0)
        if(claim)primary(c.claim,()=>run(claimFirst))
        else if(p.fit)primary(fmt(c.fit,p.fit),()=>run(()=>action({op:"fit",id:hero,set})))
        else if(missing!==undefined&&ledger().dust>=j.grades[grade].price){
            const price=j.grades[grade].price
            primary(fmt(confirm===missing?c.confirm:c.pay,j.slots[missing],price),()=>{
                if(confirm!==missing){confirm=missing;draw();return}
                run(()=>action({op:"craft",set,grade,slot:missing}))
            })
        }else primary(c.pick,edit)
        if(!pending&&first.status==="locked")key("journeyDefer",defer?c.defer:c.auto,right+178,-125,336,()=>{defer=!defer;draw()})
        else key("journeyRefresh",c.refresh,right+178,-125,336,sync)
        const launch=()=>run(async()=>{
            const hint=page.getChildByName("journeyHint")?.getComponent(cc.Label)
            if(hint)hint.string=uiCopy.Hunt.wait
            const battle=await startHunt(region,tier,defer,(done,total)=>{
                if(hint&&cc.isValid(hint,true))hint.string=uiCopy.LoginScene.loading+" "+done+"/"+total
            })
            if(!valid())return false
            const brush=huntPlan(battle),book=tables.chapters[brush.chapter-1]
            GameUtils.loadScene({name:"pve",type:SCENETYPE.pve,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
            return true
        },true)
        if(!pending&&!party.team.every(ownsHero)){
            const c=uiCopy.RosterCombat,signup=rosterProfile()?.signin===0
            const count=deployable(rosterRules().pool.filter(ownsHero)).length
            text(page,fmt(c.waiting,count,party.team.length),right,-305,710,24,red,true)
            if(count>=party.team.length)key("journeySyncTeam",c.refresh,right,-224,430,sync,true)
            else key("journeyRecruit",signup?c.signin:c.draw,right,-224,466,()=>{
                close()
                openRoster(parent,signup?"tasks":"draw")
            },true)
            return
        }
        if(!message)warmHunt(pending?.region??region,pending?.team??party.team)
        const hunt=fmt(pending?c.pending:c.again,a.regions[pending?.region??region].name,a.tiers[pending?.tier??tier].name)
        key("journeyHunt",!pending&&!deployed?uiCopy.Formation.open:hunt,right-179,-224,336,()=>{
            if(pending||deployed)launch()
            else openFormation(n,party,false,region,(_,play)=>play?launch():draw())
        },!claim&&!p.fit)
        key("jadeRematch",uiCopy.JadeRematch.title,right+178,-224,336,()=>openJadeRematch(n,()=>draw()))
        text(page,c.scope,right,-305,715,23,muted)
    }
    draw(c.sync)
    sync()
}

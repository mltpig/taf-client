import {tables,uiCopy,formatCopy} from "./ModuTables"
import type BrushScene from "./BrushScene"
import { brushWash, glyph } from "./BrushGlyph"
import { detailPage, heroDiagram } from "./BrushPreview"
import { box, button, picture, text } from "./BrushUi"
import { challenge, pacts, trials, WAVES } from "./BrushTypes"
import { school } from "./BrushSchools"
import {evolutionOf,pathOf,rankOf} from "./InkEvolution"
import HeroManager from "../../manager/HeroManager"

const ink="#112F33", rust="#9B321D", warm="#FFF0CB", muted="#52402F"
type Page = "brushOverview" | "brushSkills" | "brushHelp"
function pageList():[Page,string][]{return [["brushOverview",uiCopy.BrushReport.pageList],["brushSkills",uiCopy.BrushReport.pageList2],["brushHelp",uiCopy.BrushReport.pageList3]]}

/** One pause, even while the player reads another page of skills or switches tabs. */
export default class BrushReport {
    private body:cc.Node
    private tabs:{id:Page, on:cc.Node, off:cc.Node}[]=[]
    private trial=trials.find(t=>t.id===this.s.plan.trial)
    constructor(private s:BrushScene, private panel:cc.Node, first:Page, resume:()=>void){
        const name=this.trial?formatCopy(uiCopy.BrushReport.create, this.trial.name):s.title
        text(panel,s.practice?uiCopy.BrushReport.create2:name,-407,265,286,35,ink,true,true)
        glyph(panel,"wave",-225,265,38,rust)
        text(panel,s.started?s.wave+" / "+WAVES:uiCopy.BrushReport.create3,-147,265,114,30,ink,true)
        for(let i=0;i<tables.progression.life;i++){
            const lamp=glyph(panel,"heart",-60+i*33,266,30,rust)
            if(i>=s.life)lamp.opacity=48
        }
        // Combat is paused for this report. Count the actors only when opened.
        const count=s.enemies.filter(m=>!m.isDead&&+m.pid!==tables.balance.cargo&&+m.pid!==tables.balance.goldLamp).length
        const stats=box(panel,"brushTally",249,265,222,58)
        glyph(stats,"flag",-83,0,33,rust)
        text(stats,String(count),-35,0,62,29,ink,true)
        glyph(stats,"swords",23,0,34,rust)
        text(stats,String(s.kills),73,0,71,29,ink,true)
        if(s.workshop){
            glyph(panel,"coin",417,265,36,rust)
            text(panel,""+s.workshop.silver,490,265,97,30,ink,true)
        }
        this.tabs=pageList().map(([id,label],i)=>{
            const n=button(panel,id,(i-1)*371,185,357,67,()=>this.show(id))
            const off=box(n,"label",0,0,357,67)
            const on=box(n,"currentPage",0,0,357,67)
            brushWash(on,328,67)
            for(const tile of [off,on]){
                glyph(tile,["flag","sword","hand"][i],-89,0,39,tile===on?warm:rust)
                text(tile,label,25,0,233,29,tile===on?warm:ink,true)
            }
            return {id,on,off}
        })
        const safe=button(panel,"brushSafeSpeed",0,-151,1094,66,()=>{
            s.safeSpeed=!s.safeSpeed
            render()
        })
        glyph(safe,"slow",-516,0,40,rust)
        text(safe,uiCopy.BrushReport.create4,-371,0,211,28,ink,true,true)
        text(safe,uiCopy.BrushReport.create5,36,0,514,26,muted)
        const enabled=picture(safe,"moonTab",441,0,202,57)
        const disabled=picture(safe,"moonBadge",441,0,202,57)
        glyph(enabled,"check",-43,0,31,warm)
        glyph(disabled,"close",-43,0,31,ink)
        text(enabled,uiCopy.BrushReport.create6,22,0,97,26,warm,true)
        text(disabled,uiCopy.BrushReport.create7,22,0,97,26,ink,true)
        const render=()=>{enabled.active=s.safeSpeed;disabled.active=!s.safeSpeed}
        render()
        const quit=button(panel,"brushLeave",-420,-242,250,77,()=>s.leave())
        brushWash(quit,246,75)
        glyph(quit,"back",-82,0,35,warm)
        text(quit,s.practice?uiCopy.BrushReport.create8:uiCopy.BrushReport.create9,24,0,157,29,warm,true)
        text(panel,s.practice?uiCopy.BrushReport.create10:uiCopy.BrushReport.create11,-86,-242,385,25,muted)
        const go=button(panel,"brushResume",350,-242,395,82,resume)
        brushWash(go,384,82,rust)
        glyph(go,"play",-103,0,44,warm)
        text(go,s.started?uiCopy.BrushReport.resume:uiCopy.BrushReport.create12,26,0,290,33,warm,true)
        this.show(first)
    }

    private show(id:Page){
        this.tabs.forEach(t=>{t.on.active=t.id===id;t.off.active=!t.on.active})
        if(this.body){this.body.removeFromParent();this.body.destroy()}
        this.body=box(this.panel,"reportContent",0,0,1100,280)
        if(id==="brushHelp")return this.help()
        if(id==="brushSkills")return this.skills()
        const s=this.s,w=s.workshop,trial=this.trial,goal=s.challengeInfo
        const row=(y:number,title:string,value:string,space=0)=>{
            glyph(this.body,y===108?"shield":y===56?"map":"star",-522,y,35,rust)
            text(this.body,title,-426,y,118,27,rust,true,true)
            text(this.body,value,90-space/2,y,904-space,26,ink,false,true)
        }
        row(108,uiCopy.BrushReport.show,s.practice?uiCopy.BrushReport.show2:formatCopy(uiCopy.BrushReport.show3, WAVES),w&&!s.practice?260:0)
        const rule=pacts.find(t=>t.id===s.plan.pact)
        row(56,trial?uiCopy.BrushReport.show4:uiCopy.BrushReport.show5,trial?trial.hint:rule.name+"　"+rule.desc)
        if(s.rivers&&!s.practice){
            row(4,uiCopy.BrushReport.show6,formatCopy(uiCopy.BrushReport.show7, goal),260)
        }else row(4,uiCopy.BrushReport.show8,s.automatic?uiCopy.BrushReport.show9:uiCopy.BrushReport.show10)
        const roster=s.heroes
        glyph(this.body,"team",-522,-65,37,rust)
        text(this.body,uiCopy.BrushReport.show11,-426,-65,118,27,rust,true,true)
        roster.forEach((h,i)=>{
            const data=HeroManager.getHeroDataById(String(h.pid))
            const role=school(+h.pid), branch=s.schools?.branches[i]
            const x=-324+i*222
            picture(this.body,"icon/hero/"+data.res,x,-65,70,70)
            text(this.body,data.name,x+104,-48,122,26,ink,true,true)
            const rank=rankOf(+h.pid)
            text(this.body,(branch?role.branches[branch-1].name:role.name)+(rank?formatCopy(uiCopy.BrushReport.show12, rank):""),x+104,-81,122,23,muted,false,true)
        })
        if(!roster.length)text(this.body,uiCopy.BrushReport.show13,5,-65,708,26,ink,false,true)
        if(w&&!s.practice){
            const next=w.nextStop?formatCopy(uiCopy.BrushReport.show14, w.nextStop):uiCopy.BrushReport.show15
            text(this.body,next,422,108,241,23,muted)
            if(challenge(s.plan.chapter).kind!=="rush")text(this.body,formatCopy(uiCopy.BrushReport.show16, w.rushes),422,4,241,23,muted)
        }
    }

    private skills(){
        const roster=this.s.heroes
        if(!roster.length){
            glyph(this.body,"team",0,42,68,rust)
            text(this.body,uiCopy.BrushReport.show13,0,-38,710,29,ink,true)
            return
        }
        roster.forEach((h,i)=>{
            const id=+h.pid,rank=rankOf(id),path=pathOf(id),kit=evolutionOf(id)
            const data=HeroManager.getHeroDataById(String(id))
            const role=school(id),branch=this.s.schools?.branches[i]
            const move=branch?role.branches[branch-1]:role
            const level=rank?formatCopy(uiCopy.BrushReport.skills, rank):uiCopy.BrushReport.skills2
            const x=(i-(roster.length-1)/2)*270
            const b=button(this.body,"brushMember"+i,x,10,250,204,()=>{
                const lines=[level,kit?.base||role.desc]
                if(kit&&rank>=1)lines.push(kit.first)
                if(kit&&rank>=2)lines.push(kit.second)
                if(kit&&rank===3)lines.push(kit.paths[path].name+" · "+kit.paths[path].desc)
                if(this.s.schools)lines.push(move.name+" · "+move.desc)
                detailPage(this.panel,data.name,lines,heroDiagram(id,rank,path))
            })
            picture(b,"icon/hero/"+data.res,0,56,90,90)
            text(b,data.name,-13,-17,146,31,ink,true)
            glyph(b,"info",69,-17,31,rust)
            text(b,(this.s.schools?move.name+" · ":"")+level,0,-62,244,25,muted)
        })
        const moves=this.s.voyage.moves.map(m=>m.name).join(" · ")
        text(this.body,moves?formatCopy(uiCopy.Martial.owned,moves):uiCopy.BrushReport.skills3,0,-93,1040,25,muted)
    }

    private help(){
        const s=this.s
        text(this.body,this.trial?.hint||(s.practice?uiCopy.BrushReport.help:uiCopy.BrushReport.help2),0,109,1084,27,rust,true)
        const rows=[
            [uiCopy.BrushReport.help3,uiCopy.BrushReport.help4],
            [uiCopy.BrushReport.show8,uiCopy.BrushReport.help5],
            s.rivers?[uiCopy.BrushReport.help6,uiCopy.BrushReport.help7]:[uiCopy.BrushReport.help8,uiCopy.BrushReport.help9],
            s.rivers?[uiCopy.BrushReport.help10,uiCopy.BrushReport.help11]:[uiCopy.BrushReport.help12,uiCopy.BrushReport.help13],
            [uiCopy.BrushReport.help14,uiCopy.BrushReport.help15],
            [uiCopy.BrushReport.help16,uiCopy.BrushReport.help17],
            s.rivers&&!s.practice?[uiCopy.BrushReport.help18,uiCopy.BrushReport.help19]:[uiCopy.BrushReport.help20,uiCopy.BrushReport.help21],
            [uiCopy.BrushReport.help22,uiCopy.BrushReport.help23]
        ]
        rows.forEach(([title,desc],i)=>{
            const x=(i%2)*553,y=55-Math.floor(i/2)*48
            glyph(this.body,["target","burst","move","crack","clock","boss","speed","play"][i],x-528,y,35,rust)
            text(this.body,title,x-443,y,107,26,rust,true,true)
            text(this.body,desc,x-191,y,377,24,ink,false,true)
        })
    }
}

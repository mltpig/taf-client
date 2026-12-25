import {tables,uiCopy,formatCopy} from "./ModuTables"
import {glyph} from "./BrushGlyph"
import {detailPage,sweep} from "./BrushPreview"
import {onlineJade} from "./InkEvolution"
import {openEvolution} from "./BrushEvolution"
import {openFormation} from "./HuntFormation"
import BrushReport from "./BrushReport"
import BrushScene from "./BrushScene"
import { WAVES, best, books, trials } from "./BrushTypes"
import { box, button, picture, text } from "./BrushUi"

const ivory="#FFF0CB", gold="#F4D48D", ink="#112F33", red="#B63721",pine="#1B4844"
const num="一二三四五六七八九"

export function key(p:cc.Node,id:string,title:string,x:number,y:number,w:number,h:number,act:()=>void,hot=false) {
    const n=button(p,id,x,y,w,h,act)
    sweep(n,hot?red:ink)
    return text(n,title,0,1,w-35,28,ivory,true)
}

export function lines(p:cc.Node,title:string,x:number,y:number,w:number,size:number,h:number,tint=ink){
    const l=text(p,title,x,y,w,size,tint)
    l.enableWrapText=true
    l.node.setContentSize(w,h)
    return l
}

/** Keep one input shield and one pause through every page turn. */
export default class BrushSheets {
    sheet:cc.Node
    private trial=trials.find(r=>r.id===this.s.plan.trial)
    constructor(private s:BrushScene,private root:cc.Node,private refresh:()=>void){
        cc.resources.load(["inkStage/plainXuan","inkScroll/river4"],cc.SpriteFrame)
    }
    private modal(title:string,subtitle:string,loose=false){
        if(!this.s.fm.isPause)this.s.fm.pauseGame()
        if(this.sheet){
            // Retire the previous inputs synchronously, even on a double tap.
            const prev=this.sheet.getChildByName("paper")
            prev.removeFromParent()
            prev.destroy()
        }else{
            const n=this.sheet=box(this.root,"brushModal",0,0,6000,4000)
            n.addComponent(cc.BlockInputEvents)
            const g=n.addComponent(cc.Graphics)
            g.fillColor=cc.color(5,24,27,243)
            g.rect(-3000,-2000,6000,4000)
            g.fill()
        }
        const p=box(this.sheet,"paper",0,0,1208,638)
        if(!loose){
            picture(p,"plainXuan",0,0,1208,638)
            picture(p,"inkScroll/river4",0,0,1208,638).opacity=41
        }else{
            const paper=box(p,"album",0,-21,2200,495)
            const g=paper.addComponent(cc.Graphics)
            g.fillColor=cc.color(251,241,219);g.rect(-1100,-247,2200,494);g.fill()
            picture(paper,"plainXuan",0,0,2200,495)
            picture(paper,"inkScroll/river4",0,0,1640,495).opacity=68
        }
        if(title)text(p,title,0,loose?299:255,loose?590:1060,loose?47:51,loose?ivory:red,true)
        if(subtitle)text(p,subtitle,0,loose?251:198,loose?570:1060,loose?26:28,loose?ivory:pine,true)
        if(loose&&this.s.wave<WAVES){
            glyph(p,"wave",-370,-310,39,gold)
            text(p,formatCopy(uiCopy.BrushSheets.modal, (this.s.wave+1), this.s.chapter.preview(this.s.wave+1)),21,-310,725,27,ivory)
        }
        return p
    }
    private resume(){
        this.sheet.active=false
        this.sheet.destroy()
        this.sheet=null
        this.s.fm.resumeGame()
        this.refresh()
    }
    private choice(page:cc.Node,id:string,x:number,chase:boolean){
        return button(page,id,x,-21,512,486,()=>{
            if(!this.sheet||!page.activeInHierarchy||this.s.ended||page.getChildByName("brushCardInfo"))return
            page.active=false
            this.s.pickRisk(chase)
            this.resume()
        })
    }
    private describe(n:cc.Node,name:string,who:string,title:string,hint:string,desc:string[],label:string,icon:"shield"|"boss"){
        text(n,name,-10,182,n.width-132,44,ink,true)
        text(n,who,0,132,n.width-58,27,pine,true)
        text(n,title,0,-61,n.width-50,34,ink,true)
        text(n,hint,0,-104,n.width-42,26,red,true)
        const action=sweep(box(n,"claim",0,-179,257,82),ink)
        glyph(action,"check",-65,0,39,ivory)
        text(action,label,25,0,132,34,ivory,true)
        const info=button(n,n.name+"Info",n.width/2-50,178,91,100,()=>{
            if(n.activeInHierarchy)detailPage(n.parent,name,[who,...desc],undefined,{label,icon,confirm:()=>n.emit("click")})
        })
        glyph(info,"info",0,0,46,ink)
    }
    risk(){
        const s=this.s,full=s.life>=tables.progression.life
        const page=this.modal(uiCopy.BrushSheets.risk,formatCopy(uiCopy.BrushSheets.risk2, s.life, tables.progression.life),true)
        const dock=this.choice(page,"brushRest",-269,false)
        const hunt=this.choice(page,"brushChase",269,true)
        sweep(box(page,"divider",0,-21,393,3),"#93866D").angle=90
        const action=full?(s.shield?uiCopy.BrushSheets.risk3:uiCopy.BrushSheets.risk4):uiCopy.BrushSheets.risk5
        for(let i=0;i<tables.progression.life;i++){
            const x=(i-(tables.progression.life-1)/2)*57
            const lamp=glyph(dock,"heart",x,40,51,red)
            if(i>=s.life)lamp.opacity=i===s.life?132:48
            if(i===s.life)glyph(dock,"plus",x,41,36,"#A52111")
        }
        if(full)glyph(dock,"shield",201,40,56,ink)
        this.describe(dock,uiCopy.BrushSheets.risk6,uiCopy.BrushSheets.risk7,action,full?s.shield?uiCopy.BrushSheets.risk8:uiCopy.BrushSheets.risk9:s.life+" / "+tables.progression.life+"   →   "+(s.life+1)+" / "+tables.progression.life,
            [action,full?uiCopy.BrushSheets.risk10:uiCopy.BrushSheets.risk11,uiCopy.BrushSheets.risk12],uiCopy.BrushSheets.risk6,"shield")
        picture(hunt,"homeFerry",0,42,234,79)
        for(const sign of [-1,1])glyph(hunt,"boss",sign*156,39,59,red)
        const prize=s.riskHint.split("\n")
        this.describe(hunt,uiCopy.BrushSheets.risk13,formatCopy(uiCopy.BrushSheets.risk14, tables.progression.ship.escorts.length),prize[0],prize[1],
            [formatCopy(uiCopy.BrushSheets.risk15, tables.progression.ship.escorts.length),...prize],uiCopy.BrushSheets.risk16,"boss")
    }
    pause(help=false){
        if(this.s.plan.hunt){
            const c=uiCopy.Hunt,s=this.s,v=s.voyage
            const page=this.modal(c.pause,formatCopy(c.pauseDetail,s.playback.round,
                s.playback.alive(true),s.playback.alive(false)))
            text(page,formatCopy(c.detail,v.area.name,v.tier.name,s.playback.fighters[-1].unit.name),0,85,868,46,ink,true)
            text(page,formatCopy(c.drop,v.tier.drops,v.tier.dust),0,6,840,32,pine,true)
            text(page,c.progress,0,-75,810,28,red)
            key(page,"huntExit",c.exit,-238,-201,344,94,()=>s.leave())
            key(page,"brushResume",c.resume,238,-201,344,94,()=>this.resume(),true)
            return
        }
        new BrushReport(this.s,this.modal("",""),help?"brushHelp":"brushOverview",()=>this.resume())
    }
    study(risk:boolean){
        const s=this.s,v=s.voyage,c=uiCopy.Martial
        const page=this.modal(c.title,formatCopy(c.sub,s.wave,tables.martial.fusionLevel))
        const options=v.options()
        const width=Math.min(348,1090/options.length)
        options.forEach((k,i)=>{
            const level=v.study[k.id]||0,move=k.steps[level]
            const card=button(page,"study"+i,(i-(options.length-1)/2)*width,0,width-10,335,()=>{
                if(!page.activeInHierarchy)return
                page.active=false
                s.studyArt(k.id)
                if(risk)this.risk()
                else this.resume()
            })
            const combos=v.fused({...v.study,[k.id]:level+1}).filter(f=>!v.fusions.includes(f))
            const next=tables.martial.fusions.find(f=>f.needs.includes(k.id)&&f.needs.some(id=>id!==k.id&&!v.study[id]))
            const other=next&&tables.martial.skills.find(a=>a.id!==k.id&&next.needs.includes(a.id))
            const w=width-32
            text(card,move.mode==="echo"?c.shadow:formatCopy(c.level,k.name,level+1),0,135,w,26,pine,true)
            text(card,move.name,0,85,w,42,red,true)
            text(card,k.hint,0,34,w,25,ink,true)
            text(card,move.mode==="echo"?c.shadowCast:formatCopy(c.stats,move.cooldown,Math.round(move.damage*100)),0,-5,w,24,pine)
            text(card,move.mode==="echo"?c.shadowCount:formatCopy(c.targets,move.targets,move.beats),0,-39,w,23,pine)
            text(card,combos.length?formatCopy(c.fuse,combos.map(f=>f.name).join(" · ")):other?formatCopy(c.preview,other.name,next.name):formatCopy(c.unlock,tables.martial.fusionLevel),0,-78,w,25,red,true)
            key(card,"learn"+i,c.choose,0,-137,w-52,71,()=>card.emit("click"),!!combos.length)
            if(i)sweep(box(card,"line",-width/2,0,290,2),"#A68457").angle=90
        })
        const names=v.moves.map(x=>x.name)
        text(page,names.length?formatCopy(c.owned,names.join(" · ")):c.empty,v.refresh?-130:0,-241,v.refresh?830:1050,25,pine,true)
        if(v.refresh)key(page,"studyRefresh",formatCopy(c.replace,v.refresh),418,-239,243,78,()=>{
            if(!page.activeInHierarchy)return
            v.refresh--
            this.study(risk)
        })
    }
    private huntResult(win:boolean){
        const s=this.s,v=s.voyage,c=uiCopy.Hunt,j=tables.jade
        const page=this.modal(!v.saved?c.failed:win?c.won:s.plan.hunt.reason==="wipe"?c.wiped:c.lost,formatCopy(c.result,v.area.name,v.tier.name,(Math.round(s.time*10)/10).toFixed(1),s.playback.kills,s.playback.round))
        if(win&&v.saved){
            text(page,formatCopy(c.drop,v.loot.length,v.dust),0,123,819,33,pine,true)
            const width=Math.min(328,1030/v.loot.length)
            v.loot.forEach((x,i)=>{
                const at=(i-(v.loot.length-1)/2)*width,g=j.grades[x.grade]
                glyph(page,"drop",at,46,68,g.color)
                text(page,g.name+" · "+j.sets[x.set].name+" · "+j.slots[x.slot],at,-21,width-18,30,g.color,true)
                text(page,x.sub.map((a,b)=>j.stats[a].name+"+"+x.roll[b]+"%").join(" "),at,-69,width-12,23,ink)
            })
        }else{
            glyph(page,"boss",0,60,100,red)
            text(page,!v.saved?c.error:c.hint,0,-54,935,32,ink,true)
        }
        let formation={team:s.plan.hunt.team,cells:s.plan.hunt.cells}
        key(page,"huntExit",c.exit,-425,-210,220,90,()=>s.leave())
        if(!v.saved){
            key(page,"huntSave",c.retry,363,-210,289,94,()=>s.settleHunt(),true)
            return
        }
        key(page,"brushEvolution",uiCopy.Jade.title,-154,-210,244,90,()=>openEvolution(page,formation.team))
        key(page,"huntReform",c.reform,128,-210,246,90,()=>{
            openFormation(page,formation,false,(value,go)=>{
                formation=value
                if(go)s.again(formation)
            })
        })
        key(page,"huntAgain",c.again,421,-210,261,90,()=>s.again(formation),true)
    }
    result(win:boolean) {
        if(this.s.plan.hunt)return this.huntResult(win)
        const s=this.s,practice=s.practice,trial=this.trial
        const chapter=(s.practice?uiCopy.BrushSheets.result:formatCopy(uiCopy.BrushSheets.result2, num[s.plan.chapter-1]||String(s.plan.chapter), s.title))+uiCopy.BrushSheets.result3+s.wave+uiCopy.BrushSheets.result4
        const heading=(trial?formatCopy(uiCopy.BrushSheets.result5, trial.name):"")+chapter+uiCopy.BrushSheets.result6+s.life+" / "+tables.progression.life
        const page=this.modal(win?uiCopy.BrushSheets.result7:uiCopy.BrushSheets.result8,heading)
        glyph(page,win?"trophy":"crack",win?-242:-164,255,61,red)
        const ticket=box(page,"ticket",-381,practice?0:65,229,229)
        const window=box(ticket,"picture",0,0,222,222)
        window.addComponent(cc.Mask).type=cc.Mask.Type.ELLIPSE
        const bank=picture(window,"inkStage/leaf"+s.plan.chapter,0,0,262,222)
        if(!win)bank.color=cc.color(154,173,163)
        const score=best(s.plan.trial||s.plan.chapter)
        const seal=win?formatCopy(uiCopy.BrushSheets.result9, score.wins):formatCopy(uiCopy.BrushSheets.result10, score.wave)
        const caption=sweep(box(ticket,"caption",0,-87,231,54),ink)
        text(caption,practice?uiCopy.BrushSheets.result11:trial?seal:s.victim+(win?uiCopy.BrushSheets.result12:uiCopy.BrushSheets.result13),0,0,217,27,ivory,true)
        let guidance:cc.Label
        if(!practice){
            const entry=button(page,"brushEvolution",-381,-88,365,78,()=>{
                if(s.ended)openEvolution(page,s.plan.team,()=>{
                    if(guidance)guidance.string=s.rivers?s.advice:(s.inkHint||detail)
                },s.inkPick||s.plan.team[0])
            })
            glyph(entry,"drop",-148,0,36,pine)
            text(entry,onlineJade()?uiCopy.Jade.source:formatCopy(uiCopy.BrushSheets.result14, s.inkEarned),-56,0,154,26,ink,true)
            text(entry,uiCopy.BrushSheets.result15,78,0,113,28,red,true)
            glyph(entry,"arrow",148,0,32,red)
        }
        const cause=s.cause||(win?uiCopy.BrushSheets.result16:uiCopy.BrushSheets.result17)
        const stats=formatCopy(uiCopy.BrushSheets.result18, s.kills, s.casts, s.combos)
        const detail=s.workshop?formatCopy(uiCopy.BrushSheets.result19, s.schools.branches.filter(Boolean).length, s.workshop.rushes):s.note||formatCopy(uiCopy.BrushSheets.result20, s.heroes.length)
        if(s.rivers&&!practice){
            text(page,cause,165,127,790,35,win?ink:red,true)
            guidance=text(page,s.advice,165,75,761,28,pine,true)
            s.merits.forEach((m,i)=>{
                const x=165+(i-1)*246
                const mark=picture(page,m.earned?"sealRed":"dragonDisc",x,-6,91,86)
                if(!m.earned)mark.opacity=166
                text(page,m.name,x,-6,74,28,ivory,true)
                glyph(page,m.earned?"check":"lock",x+45,-25,31,m.earned?red:ink)
                text(page,m.desc,x,-73,223,25,m.earned?red:ink,true)
            })
            const row:[string,string][]=[["sword",formatCopy(uiCopy.BrushSheets.result21, s.kills)],["burst",formatCopy(uiCopy.BrushSheets.result22, s.casts)],["swords",formatCopy(uiCopy.BrushSheets.result23, s.combos)],
                ["up",formatCopy(uiCopy.BrushSheets.result24, s.schools.branches.filter(Boolean).length)],["speed",formatCopy(uiCopy.BrushSheets.result25, s.workshop.rushes)]]
            row.forEach(([kind,label],i)=>{
                const x=(i-2)*217
                glyph(page,kind,x-56,-148,31,pine)
                text(page,label,x+22,-148,125,25,pine,true)
            })
        }else{
            lines(page,cause,165,76,746,34,119,win?ink:red)
            text(page,stats,165,-146,686,27,pine,true)
            guidance=lines(page,s.inkHint||(trial?detail+"\n"+trial.hint:detail),165,-38,717,27,trial?102:87,pine)
        }
        const wave=!practice&&s.plan.pact==="none"
        const next=win&&!practice
        const count=3+Number(wave)+Number(next),step=Math.min(324,1060/count)
        let x=(1-count)*step/2
        const action=(id:string,label:string,run:()=>void,kind:string,hot=false)=>{
            const w=Math.min(246,step-17)
            const b=button(page,id,x,-239,w,93,run)
            if(hot)sweep(b,red)
            glyph(b,kind,hot?33-w/2:-51,0,hot?40:35,hot?ivory:pine)
            text(b,label,22,0,w-67,hot?33:30,hot?ivory:ink,true)
            x+=step
        }
        action("brushLeave",uiCopy.BrushSheets.result26,()=>s.leave(),"back")
        action("brushReplay",uiCopy.BrushSheets.result27,()=>s.replay(this.sheet),"play")
        if(wave)action("brushRetryWave",uiCopy.BrushSheets.result28,()=>s.retryWave(),"target")
        action("brushRetry",practice?uiCopy.BrushSheets.result29:uiCopy.BrushSheets.result30,()=>s.leave(true),"retry",!next)
        if(next)action("brushNext",trial?uiCopy.BrushSheets.result31:s.plan.chapter===books.length?uiCopy.BrushSheets.result32:uiCopy.BrushSheets.nextChapter,()=>s.nextChapter(),"arrow",true)
    }
}

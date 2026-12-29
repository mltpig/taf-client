import {tables,uiCopy,formatCopy} from "./ModuTables"
import {glyph} from "./BrushGlyph"
import {detailPage} from "./BrushPreview"
import {huntRules,turnImpact,huntReview,chaseSummary,firstReward,jadeMilestone} from "./JadeService"
import {setProgress} from "./InkEvolution"
import {openEvolution,openJadeJourney} from "./BrushEvolution"
import {awardName} from "./JadeJourney"
import {guardsFront,openFormation,loadFormation} from "./HuntFormation"
import BrushReport from "./BrushReport"
import BrushScene from "./BrushScene"
import { WAVES, best, books, trials } from "./BrushTypes"
import { box, button, gradeInk, picture, plaque, surface, text, theme } from "./BrushUi"

const {white:ivory,gold,ink,coral:red,jade:pine}=theme
const num="一二三四五六七八九"

export function key(p:cc.Node,id:string,title:string,x:number,y:number,w:number,h:number,act:()=>void,hot=false) {
    const n=button(p,id,x,y,w,h,act)
    plaque(n,0,0,w,h,hot?"red":"ink")
    return text(n,title,0,1,w-35,29,hot?ivory:gold,true)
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
        cc.resources.load("inkStage/moonAction",cc.SpriteFrame)
    }
    private modal(title:string,subtitle:string,layout:"paper"|"risk"|"study"="paper"){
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
            g.fillColor=cc.color(8,14,31,236)
            g.rect(-3000,-2000,6000,4000)
            g.fill()
        }
        const p=box(this.sheet,"paper",0,0,1208,638)
        const loose=layout!=="paper"
        if(!loose)plaque(p,0,0,1208,638,"paper")
        if(title){
            const y=loose?298:269
            const w=Math.max(420,Math.min(876,title.length*60+216))
            if(loose)picture(p,"moonAction",0,y,w,98)
            text(p,title,0,y,w*.65,43,loose?ivory:gold,true)
        }
        if(subtitle)text(p,subtitle,0,loose?236:199,1090,27,loose?gold:pine,true)
        if(layout==="risk"&&this.s.wave<WAVES){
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
        const n=button(page,id,x,-31,518,474,()=>{
            if(!this.sheet||!page.activeInHierarchy||this.s.ended||page.getChildByName("brushCardInfo"))return
            page.active=false
            this.s.pickRisk(chase)
            this.resume()
        })
        surface(n,0,0,n.width,n.height,theme.panel,14,theme.line)
        return n
    }
    private describe(n:cc.Node,name:string,who:string,title:string,hint:string,desc:string[],label:string,icon:"shield"|"boss"){
        text(n,name,0,178,n.width-150,44,ink,true)
        text(n,who,0,128,n.width-58,27,pine,true)
        text(n,title,0,-61,n.width-50,34,ink,true)
        text(n,hint,0,-104,n.width-42,26,red,true)
        const action=box(n,"claim",0,-175,257,78)
        plaque(action,0,0,257,78,icon==="boss"?"red":"jade")
        glyph(action,icon,-70,0,42,gold)
        text(action,label,25,0,132,34,ivory,true)
        const info=button(n,n.name+"Info",n.width/2-50,178,91,100,()=>{
            if(n.activeInHierarchy)detailPage(n.parent,name,[who,...desc],undefined,{label,icon,confirm:()=>n.emit("click")})
        })
        glyph(info,"info",0,0,46,ink)
    }
    risk(){
        const s=this.s,full=s.life>=tables.progression.life
        const page=this.modal(uiCopy.BrushSheets.risk,formatCopy(uiCopy.BrushSheets.risk2, s.life, tables.progression.life),"risk")
        const dock=this.choice(page,"brushRest",-282,false)
        const hunt=this.choice(page,"brushChase",282,true)
        const action=full?(s.shield?uiCopy.BrushSheets.risk3:uiCopy.BrushSheets.risk4):uiCopy.BrushSheets.risk5
        for(let i=0;i<tables.progression.life;i++){
            const x=(i-(tables.progression.life-1)/2)*57
            const lamp=glyph(dock,"heart",x,40,51,red)
            if(i>=s.life)lamp.opacity=i===s.life?132:48
            if(i===s.life)glyph(dock,"plus",x,41,36,ivory)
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
        const page=this.modal(c.title,formatCopy(c.sub,s.wave,tables.martial.fusionLevel),"study")
        const options=v.options()
        const width=Math.min(382,1180/options.length)
        const symbols:Record<string,string>={blade:"sword",snow:"snow",thunder:"bolt",flame:"fire",echo:"team"}
        options.forEach((k,i)=>{
            const level=v.study[k.id]||0,move=k.steps[level]
            const card=button(page,"study"+i,(i-(options.length-1)/2)*width,-18,width-20,440,()=>{
                if(!page.activeInHierarchy)return
                page.active=false
                s.studyArt(k.id)
                if(risk)this.risk()
                else this.resume()
            })
            const combos=v.fused({...v.study,[k.id]:level+1}).filter(f=>!v.fusions.includes(f))
            const next=tables.martial.fusions.find(f=>f.needs.includes(k.id)&&f.needs.some(id=>id!==k.id&&!v.study[id]))
            const other=next&&tables.martial.skills.find(a=>a.id!==k.id&&next.needs.includes(a.id))
            surface(card,0,0,card.width,card.height,theme.panel,14,theme.line)
            const w=card.width-46
            glyph(card,symbols[k.id]||"burst",0,175,46,red)
            text(card,move.mode==="echo"?c.shadow:formatCopy(c.level,k.name,level+1),0,130,w-55,26,pine,true)
            text(card,move.name,0,86,w,40,ink,true)
            text(card,k.hint,0,42,w,25,ink,true)
            text(card,move.mode==="echo"?c.shadowCast:formatCopy(c.stats,move.cooldown,Math.round(move.damage*100)),0,8,w,24,pine)
            text(card,move.mode==="echo"?c.shadowCount:formatCopy(c.targets,move.targets,move.beats),0,-24,w,23,pine)
            text(card,v.bonus(k.id,level+1),0,-56,w,24,pine,true)
            text(card,combos.length?formatCopy(c.fuse,combos.map(f=>f.name).join(" · ")):other?formatCopy(c.preview,other.name,next.name):formatCopy(c.unlock,tables.martial.fusionLevel),0,-91,w-22,25,red,true)
            key(card,"learn"+i,c.choose,0,-158,Math.min(188,w),69,()=>card.emit("click"),!!combos.length)
        })
        const names=v.moves.map(x=>x.name)
        text(page,names.length?formatCopy(c.owned,names.join(" · ")):c.empty,v.refresh?-130:0,-293,v.refresh?840:1050,26,ivory,true)
        if(v.refresh)key(page,"studyRefresh",formatCopy(c.replace,v.refresh),433,-293,248,76,()=>{
            if(!page.activeInHierarchy)return
            v.refresh--
            this.study(risk)
        })
    }
    private huntResult(win:boolean){
        const s=this.s,v=s.voyage,c=uiCopy.Hunt,j=tables.jade
        const battle=s.plan.hunt,rules=huntRules(),legacy=battle.team.length<rules.team.length
        const page=this.modal(!v.saved?c.failed:win?c.won:s.plan.hunt.reason==="wipe"?c.wiped:c.lost,formatCopy(c.result,v.area.name,v.tier.name,(battle.durationMs/1000).toFixed(2),s.playback.kills,s.playback.round))
        const review=huntReview(battle),copy=uiCopy.JadeJourney,first=firstReward()
        const deferred=review?.deferred&&first?.status==="available"
        const rule=first?.rule
        const canFit=rule&&setProgress(rule.hero,rule.set,rule.grade).fit>0
        if(review&&v.saved){
            const left=-286,right=276
            if(win){
                text(page,formatCopy(c.drop,v.loot.length,v.dust),left,131,506,28,pine,true)
                v.loot.forEach((x,i)=>{
                    const detail=x.sub.map((a,b)=>j.stats[a].name+"+"+x.roll[b]+"%").join(" ")
                    text(page,awardName({item:x,dust:0})+"　"+detail,left,78-i*48,520,25,gradeInk(j.grades[x.grade].color),true)
                })
                if(review.extra){
                    text(page,formatCopy(deferred?copy.reserved:copy.supplement,awardName(review.extra)),left,11,530,27,red,true).node.name="huntSupplement"
                }
            }else{
                text(page,formatCopy(c.outcome,s.playback.hp,battle.hp),left,126,526,28,red,true)
                text(page,formatCopy(c.counterHint,rules.regions[battle.region].advice),left,58,526,26,ink,true)
                text(page,!guardsFront(battle)?formatCopy(c.guardHint,rules.guardSeat):c.upgrade,left,0,526,24,pine,true)
            }
            const delta=review.deltaMs,sec=(ms:number)=>(Math.abs(ms)/1000).toFixed(2)
            const comparison=review.previousMs?formatCopy(copy.record,sec(review.previousMs))+
                (win?"　"+(delta?formatCopy(delta<0?copy.faster:copy.slower,sec(delta)):copy.same):""):win?copy.new:""
            text(page,comparison,right,131,541,28,pine,true).node.name="huntRecord"
            const rows=chaseSummary(battle)
            rows.slice(0,2).forEach((row,i)=>{
                const name=battle.units.find(u=>u.id===row.hero).name
                text(page,formatCopy(copy.recap,name,row.set,row.pieces,row.hits,row.damage),right,76-i*48,540,25,ink,true).node.name="huntChase"+i
            })
            if(!rows.length&&review.extra?.item)text(page,deferred?copy.ready:formatCopy(canFit?copy.prompt:copy.equipHint,j.thresholds[1]),right,62,510,24,ink,true)
            if(rows.length>2)text(page,formatCopy(copy.total,rows.reduce((n,v)=>n+v.hits,0),turnImpact(battle).chase),right,-17,524,24,ink,true)
            const changes=[review.formationChanged&&copy.team,review.gearChanged&&copy.gear,review.rulesChanged&&copy.rules].filter(Boolean)
            const change=review.previousMs?(changes.length?formatCopy(copy.changed,changes.join("、")):copy.unchanged):""
            if(battle.tide){
                const last=(key:string)=>battle.events.filter(e=>e.tide?.stage===key).pop()
                const hit=last("break"),brace=last("brace"),surge=last("surge")
                const note=hit?formatCopy(c.tideSummary,hit.round,hit.tide.pct):
                    brace?formatCopy(c.tideShelter,brace.round,brace.tide.pct):
                    win&&!surge?c.tideRush:!battle.tide.path?c.tideNoPath:surge?c.tideMiss:c.tideWaiting
                text(page,note,change?-257:0,-76,522,24,pine,true).node.name="huntTideSummary"
            }
            if(change)text(page,change,battle.tide?267:0,-76,battle.tide?516:1065,24,ink).node.name="huntChanges"
        }else if(win&&v.saved){
            text(page,formatCopy(c.drop,v.loot.length,v.dust),0,123,819,33,pine,true)
            const width=Math.min(328,1030/v.loot.length)
            v.loot.forEach((x,i)=>{
                const at=(i-(v.loot.length-1)/2)*width,g=j.grades[x.grade]
                const color=gradeInk(g.color)
                glyph(page,"drop",at,46,68,color)
                text(page,g.name+" · "+j.sets[x.set].name+" · "+j.slots[x.slot],at,-21,width-18,30,color,true)
                text(page,x.sub.map((a,b)=>j.stats[a].name+"+"+x.roll[b]+"%").join(" "),at,-69,width-12,23,ink)
            })
        }else{
            glyph(page,"boss",0,92,85,red)
            if(v.saved){
                const hint=legacy?c.nextParty:!guardsFront(battle)?formatCopy(c.guardHint,rules.guardSeat):c.upgrade
                text(page,formatCopy(c.outcome,s.playback.hp,battle.hp),0,12,991,30,red,true)
                text(page,formatCopy(c.counterHint,rules.regions[battle.region].advice),0,-41,1020,29,ink,true)
                text(page,hint,0,-87,987,27,pine,true)
            }else text(page,c.error,0,-54,935,32,ink,true)
        }
        if(v.saved){
            const totals=turnImpact(battle)
            if(!legacy){
                const counts=(["guard","block","dodge","immune","crit"] as const).map(key=>battle.events.filter(e=>e[key]).length)
                text(page,formatCopy(c.traits,...counts),-226,-132,638,24,pine,true).node.name="huntTraits"
            }
            const recap=text(page,formatCopy(c.impact,totals.chase,totals.echo),legacy?0:324,-132,421,24,ink,true)
            recap.node.name="turnImpact"
        }
        const journey=review&&v.saved&&first
        key(page,"huntExit",c.exit,journey?-472:-425,journey?-222:-210,journey?176:220,journey?84:90,()=>s.leave())
        if(!v.saved){
            key(page,"huntSave",c.retry,363,-210,289,94,()=>s.settleHunt(),true)
            return
        }
        if(journey){
            const refresh=()=>this.huntResult(win)
            const goal=first.status==="available"?copy.claim:canFit?formatCopy(copy.wearNow,j.sets[rule.set].name):copy.entry
            key(page,"brushEvolution",uiCopy.Jade.title,-276,-222,186,84,()=>openEvolution(page,loadFormation().team,refresh))
            key(page,"huntJourney",goal,-57,-222,229,84,()=>openJadeJourney(page,refresh))
            if(!this.reviewedHunt){this.reviewedHunt=true;jadeMilestone("reviewed")}
        }else key(page,"brushEvolution",uiCopy.Jade.title,-154,-210,244,90,()=>openEvolution(page,loadFormation().team))
        key(page,"huntReform",c.reform,journey?182:128,journey?-222:-210,journey?216:246,journey?84:90,()=>{
            openFormation(page,loadFormation(),false,s.plan.hunt.region,(_,go)=>{
                if(go)s.again()
            })
        })
        key(page,"huntAgain",c.again,journey?435:421,journey?-222:-210,journey?250:261,journey?84:90,()=>s.again(),true)
    }
    private reviewedHunt=false
    result(win:boolean) {
        if(this.s.plan.hunt)return this.huntResult(win)
        const s=this.s,practice=s.practice,trial=this.trial
        const chapter=(s.practice?uiCopy.BrushSheets.result:formatCopy(uiCopy.BrushSheets.result2, num[s.plan.chapter-1]||String(s.plan.chapter), s.title))+uiCopy.BrushSheets.result3+s.wave+uiCopy.BrushSheets.result4
        const heading=(trial?formatCopy(uiCopy.BrushSheets.result5, trial.name):"")+chapter+uiCopy.BrushSheets.result6+s.life+" / "+tables.progression.life
        const page=this.modal(win?uiCopy.BrushSheets.result7:uiCopy.BrushSheets.result8,heading)
        const ticket=box(page,"ticket",-392,practice?0:61,215,215)
        const window=box(ticket,"picture",0,0,210,210)
        window.addComponent(cc.Mask).type=cc.Mask.Type.ELLIPSE
        const bank=picture(window,"inkStage/leaf"+s.plan.chapter,0,0,262,222)
        if(!win)bank.color=cc.color(154,173,163)
        const score=best(s.plan.trial||s.plan.chapter)
        const seal=win?formatCopy(uiCopy.BrushSheets.result9, score.wins):formatCopy(uiCopy.BrushSheets.result10, score.wave)
        const caption=box(ticket,"caption",0,-85,236,52)
        plaque(caption,0,0,236,52)
        text(caption,practice?uiCopy.BrushSheets.result11:trial?seal:s.victim+(win?uiCopy.BrushSheets.result12:uiCopy.BrushSheets.result13),0,0,217,27,ivory,true)
        if(!practice)lines(page,s.voyage.talents.slice(0,3).join(" · ")||formatCopy(uiCopy.Tower.study,tables.martial.waves[0]),-392,-87,356,23,78,pine)
        const cause=s.cause||(win?uiCopy.BrushSheets.result16:uiCopy.BrushSheets.result17)
        const stats=formatCopy(uiCopy.BrushSheets.result18, s.kills, s.casts, s.combos)
        const detail=s.workshop?formatCopy(uiCopy.BrushSheets.result19, s.schools.branches.filter(Boolean).length, s.workshop.rushes):s.note||formatCopy(uiCopy.BrushSheets.result20, s.heroes.length)
        if(s.rivers&&!practice){
            text(page,cause,165,127,790,35,win?ink:red,true)
            text(page,s.advice,165,75,761,28,pine,true)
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
            lines(page,(trial?detail+"\n"+trial.hint:detail),165,-38,717,27,trial?102:87,pine)
        }
        const wave=!practice&&s.plan.pact==="none"
        const next=win&&!practice
        const count=3+Number(wave)+Number(next),step=Math.min(324,1060/count)
        let x=(1-count)*step/2
        const action=(id:string,label:string,run:()=>void,kind:string,hot=false)=>{
            const w=Math.min(246,step-17)
            const b=button(page,id,x,-238,w,86,run)
            if(hot)plaque(b,0,0,w,86,"red")
            glyph(b,kind,-Math.min(w/2-34,18+label.length*15),0,hot?38:34,hot?gold:pine)
            text(b,label,22,0,w-67,hot?32:29,hot?ivory:ink,true)
            x+=step
        }
        action("brushLeave",uiCopy.BrushSheets.result26,()=>s.leave(),"back")
        action("brushReplay",uiCopy.BrushSheets.result27,()=>s.replay(this.sheet),"play")
        if(wave)action("brushRetryWave",uiCopy.BrushSheets.result28,()=>s.retryWave(),"target")
        action("brushRetry",practice?uiCopy.BrushSheets.result29:uiCopy.BrushSheets.result30,()=>s.leave(true),"retry",!next)
        if(next)action("brushNext",trial?uiCopy.BrushSheets.result31:s.plan.chapter===books.length?uiCopy.BrushSheets.result32:uiCopy.BrushSheets.nextChapter,()=>s.nextChapter(),"arrow",true)
    }
}

import {bossForRegion,tables,uiCopy,formatCopy as fmt} from "./ModuTables"
import {box,button,gradeInk,inkStroke,plaque,surface,text,theme} from "./BrushUi"
import {plate,portrait,tone} from "./AtlasUi"
import {deep,pale,spotlight} from "../main/HomeUi"
import {jadeCharm} from "./JadeCharm"
import {showJadeJourney} from "./JadeJourney"
import {previewParty} from "./HuntPaper"
import StaticManager from "../../manager/StaticManager"
import {Formation,guardsFront,huntHeading,huntSheet,loadFormation,openFormation,openHuntRules} from "./HuntFormation"
import {glyph} from "./BrushGlyph"
import {ownsHero,ownedCount,rosterProfile,rosterRules,refreshRoster} from "./RosterService"
import {openRoster} from "./RosterPanel"
import {deployable,fieldFor,teamField} from "./MediumGuide"
import {pendingBattle,refreshJade,startHunt,huntPlan,huntRules,action,Action} from "./JadeService"
import {ledger,turnBonuses,growthSet,growthGoal,Jade,onlineJade} from "./InkEvolution"
import type {BrushPlan} from "./BrushTypes"

const {ink,white:ivory,muted,jade:teal,red,paper}=theme

function retire(n:cc.Node){n.active=false;n.removeFromParent();n.destroy()}
function tab(p:cc.Node,id:string,label:string,x:number,y:number,w:number,fn:()=>void,hot=false,h=68){
    const b=button(p,id,x,y,w,h,()=>{if(b.activeInHierarchy)fn()})
    surface(b,0,0,w,h,hot?red:theme.tint)
    text(b,label,0,0,w-26,h>78?31:27,hot?ivory:teal,true)
    return b
}
function rule(p:cc.Node,x:number,y:number,w:number,h=2){
    surface(p,x,y,w,h,theme.line,0).name="divider"
}
const symbols=["snow","fire","bolt","swords","wind"]
export function openHunt(parent:cc.Node,_plan:BrushPlan,enter:(plan:BrushPlan)=>void,inspectFormation=false){
    if(parent.getChildByName("hunt"))return
    const n=huntSheet(parent,"hunt"),a=tables.abyss,j=tables.jade,c=uiCopy.Hunt
    let current=pendingBattle()
    let formation:Formation=current||loadFormation()
    let region=current?.region||0,tier=current?.tier||0,body:cc.Node
    huntHeading(n,c.title,"inkBack",()=>retire(n))
    const rules=huntRules()
    if(!onlineJade()||!rules){
        text(n,c.sub,176,293,955,27,pale)
        const step=1300/a.regions.length
        a.regions.forEach((area,i)=>{
            const x=(i-(a.regions.length-1)/2)*step
            const icon=box(n,"scene",x,92,124,124)
            glyph(icon,symbols[i],0,0,83,pale)
            const cap=plaque(n,x,-18,step-35,60)
            text(cap,fmt(c.teamTitle,area.name,bossForRegion(i).name),0,0,step-64,26,ivory,true)
        })
        plaque(n,0,-139,1092,93,"paper")
        glyph(n,"lock",-464,-139,44,theme.coral)
        text(n,c.offline,31,-139,916,34,ink,true)
        tab(n,"huntBack",uiCopy.Jade.back,0,-257,290,()=>retire(n),true,85)
        return
    }
    if(!current&&!formation.team.every(ownsHero)){
        const use=uiCopy.RosterCombat,owner=rosterProfile()
        const owned=deployable(rosterRules().pool.filter(ownsHero))
        const title=text(n,fmt(use.waiting,owned.length,rules.team.length),0,143,1086,40,ivory,true)
        owned.slice(0,rules.team.length).forEach((id,i)=>portrait(n,id,(i-(Math.min(owned.length,rules.team.length)-1)/2)*116,34,100))
        text(n,owned.length<ownedCount()?fmt(uiCopy.Medium.check,tables.channel[0].maxCasters):
            fmt(use.need,rosterRules().firstTickets),0,-78,1100,30,pale,true)
        const enough=owned.length>=rules.team.length
        tab(n,"huntRecruit",enough?use.refresh:owner.signin===0?use.signin:use.draw,0,-184,479,async()=>{
            if(!enough){
                retire(n)
                openRoster(parent,owner.signin===0?"tasks":"draw")
                return
            }
            try{
                await refreshRoster()
                await refreshJade()
                if(!cc.isValid(n,true))return
                if(!loadFormation().team.every(ownsHero)){title.string=use.failed;return}
                retire(n)
                openHunt(parent,_plan,enter,inspectFormation)
            }catch{if(cc.isValid(n,true))title.string=use.failed}
        },true,84)
        return
    }
    // Fetch only the selected party's first pages. Preload does not reserve
    // decoded films, change a formation, or start a server battle.
    StaticManager.prepareStages().catch(()=>{})
    function show(message="",deployment=false){
        if(body)retire(body)
        const b=body=box(n,"regions",0,0,1440,720)
        const legacy=current&&current.team.length<rules.team.length
        const r=a.regions[region],t=a.tiers[tier],boss=bossForRegion(region),plan=rules.regions[region]
        const fc=uiCopy.Formation
        text(b,fmt(c.goal,formation.team.length,current?.roundLimit??rules.roundLimit),37,314,678,25,ivory,true)
        const status=text(b,message||(current?c.rejoin:plan.tide?fmt(c.tidePreview,plan.tide.firstRound,plan.tide.windows[tier]):uiCopy.RosterCombat.hunt),37,273,678,23,pale)
        if(!legacy)tab(b,"huntRules",c.rules,539,293,231,()=>openHuntRules(b),false,73)
        const step=Math.min(104,531/a.regions.length)
        a.regions.forEach((area,i)=>{
            const active=region===i
            const areaTab=button(b,"region"+i,-564,168-i*step,222,step-12,()=>{
                if(!current&&!active){region=i;show()}
            })
            if(active)surface(areaTab,0,0,222,step-18,theme.strong)
            glyph(areaTab,symbols[i],-55,0,37,active?ink:pale)
            text(areaTab,area.name,23,0,105,30,active?ink:ivory,true)
            if(current&&!active)areaTab.opacity=146
        })
        const center=-151,right=414
        const scene=box(b,"scene",center,67,322,322)
        scene.scale=.79
        spotlight(scene,0,0)
        const stage=box(b,"paperParty",center,67,553,220)
        stage.scale=1.12
        previewParty(stage,boss)
        const connection=typeof navigator==="undefined"?null:(navigator as any).connection
        if (!connection?.saveData && !/2g/.test(connection?.effectiveType||"")) {
            cc.resources.preload(formation.team.map(id=>"inkFilms/"+id+"_0"),cc.Texture2D)
        }
        const cap=box(b,"bossName",center,-126,489,60)
        text(cap,fmt(fc.foeTitle,fmt(c.boss,boss.name),fc[boss.role]),0,0,475,32,ivory,true)
        text(b,fmt(fc.foeTitle,c.foeSkill,boss.ultimate),center,-182,528,26,pale)
        text(b,legacy?fc.legacy:plan.advice,center,-235,528,26,ivory,true).node.name="huntAdvice"
        const best=ledger().best[region]
        text(b,best&&a.tiers[best-1]?fmt(c.best,a.tiers[best-1].name):c.unbeaten,center,-294,284,24,pale)
        surface(b,1628,-756,3000,2000,theme.panel,0)
        const w=500/a.tiers.length
        a.tiers.forEach((v,i)=>{
            const pick=button(b,"tier"+i,right+(i-(a.tiers.length-1)/2)*w,169,w-10,74,()=>{
                if(!current&&tier!==i){tier=i;show()}
            })
            surface(pick,0,0,w-10,70,i===tier?theme.strong:paper)
            text(pick,v.name,0,0,w-22,28,i===tier?ivory:muted,true)
            if(current&&tier!==i)pick.opacity=146
        })
        text(b,fmt(c.stats,current?.hp??t.hp,boss.speed),right,95,465,28,ink,true)
        rule(b,right,60,455)
        text(b,c.loot+" · "+r.sets.map(i=>j.sets[i].name).join(" / "),right,28,466,26,teal,true)
        text(b,fmt(c.drop,t.drops,t.dust),right,-16,456,28,ink,true)
        const total=t.weights.reduce((v,x)=>v+x,0)
        t.weights.forEach((v,i)=>text(b,fmt(c.rate,j.grades[i].name,Math.round(v*100/total)),right+(i-1)*151,-61,146,24,muted))
        rule(b,right,-92,455)
        formation.team.forEach((id,i)=>portrait(b,id,333+(i-(formation.team.length-1)/2)*64,-141,58))
        const guard=legacy?fc.locked:fmt(guardsFront(formation)?fc.guard:fc.needGuard,rules.guardSeat)
        const field=teamField(formation.team)
        text(b,field?fmt(uiCopy.Medium.summary,field.name,guard):guard,right,-201,468,23,muted).node.name="huntGuard"
        function deploy(){
            if(b.getChildByName("loading"))return
            openFormation(b,formation,!!current,region,(next,play,saved)=>{
                current=pendingBattle()
                formation=current||next
                if(current){region=current.region;tier=current.tier}
                if(play)launch()
                else show(saved?uiCopy.Formation.saved:uiCopy.Formation.changed)
            })
        }
        tab(b,"huntFormation",current?fc.view:fc.open,579,-143,148,deploy)
        async function launch(){
            if(b.getChildByName("loading")||b.getChildByName("formationPanel")||b.getChildByName("huntRulesPanel"))return
            const busy=box(b,"loading",0,0,4000,3000)
            busy.addComponent(cc.BlockInputEvents)
            status.string=c.wait
            try{
                const battle=await startHunt(region,tier,false,(done,total)=>{
                    if(cc.isValid(b,true)&&b.activeInHierarchy)status.string=uiCopy.LoginScene.loading+" "+done+"/"+total
                })
                if(cc.isValid(b,true)&&b.activeInHierarchy)enter(huntPlan(battle))
            }catch(err){
                if(!cc.isValid(b,true)||!b.activeInHierarchy)return
                // A failed film download can still leave a different saved
                // encounter pending. Retry the exact boss and formation.
                current=pendingBattle()
                if(current){
                    region=current.region
                    tier=current.tier
                    formation=current
                }else formation=loadFormation()
                show(err.status===409?fc.changed:c.error)
            }
        }
        tab(b,"huntStart",current?c.pending:c.enter,right,-278,480,launch,true,86)
        if(deployment)deploy()
    }
    show("",inspectFormation)
}

function link(p:cc.Node,key:string,label:string,x:number,y:number,w:number,fn:()=>void,color=teal,size=26){
    const n=button(p,key,x,y,w,62,fn)
    text(n,label,0,0,w-8,size,color,true)
    return n
}

// The selection rim stays independent of the grade and owner's portrait.
function jadeTile(n:cc.Node,o?:Jade,selected=false){
    const fill=selected?theme.tint:o?theme.panel:theme.deep
    surface(n,0,0,116,150,fill,10,selected?teal:undefined)
    if(!o)return
    const j=tables.jade,grade=j.grades[o.grade]
    jadeCharm(n,0,8,90,o.slot,o.grade,fill)
    text(n,"+"+o.level,33,54,41,21,gradeInk(grade.color),true)
    if(o.owner)portrait(n,o.owner,-36,53,32)
    text(n,j.sets[o.set].name+"·"+j.slots[o.slot],0,-54,110,24,ink,true)
}

function setEffect(set:number,index:number){
    const row=tables.jade.sets[set],effect=row.effects[index-1],c=uiCopy.Growth
    if(!effect)return fmt(uiCopy.Jade.attack,Math.round(row.bonus*100))
    if(effect.mode==="echo")return c.echo
    const rounds=effect.cooldownRounds??tables.jadeprocs.find(v=>v.mode===effect.mode).cooldownRounds
    return fmt(rounds===1?c.follow:c.period,effect.beats,Math.round(effect.damage*100),rounds)
}
function summary(id:number,preview?:Jade){
    const c=uiCopy.Growth,value=turnBonuses(id,preview)
    return fmt(preview?c.preview:c.summary,value.basic,value.ultimate,value.bonus)
}

export function openJadeJourney(parent:cc.Node,onClose?:()=>void){
    showJadeJourney(parent,onClose,(panel,hero,done)=>openEvolution(panel,loadFormation().team,done,hero))
}

export function openEvolution(parent:cc.Node,team:number[],onClose?:()=>void,first=team[0]){
    if(!onlineJade()||!parent.activeInHierarchy||parent.getChildByName("inkPanel"))return
    const n=plate(box(parent,"inkPanel",0,0,6000,4000),paper,null,0),j=tables.jade,c=uiCopy.Jade
    n.addComponent(cc.BlockInputEvents)
    surface(n,0,496,6000,500,theme.panel,0)
    rule(n,0,247,6000)
    // Use the turn roster for both identity and order, regardless of the
    // biography displayed for a legacy tower character with the same ID.
    const roster=new Map(tables.units.map(u=>[u.id,u] as const))
    const heroes=Array.from(new Set(team.concat(tables.units.map(u=>u.id)))).filter(id=>roster.has(id)&&ownsHero(id))
    let id=heroes.includes(first)?first:heroes[0],uid=0,pg=0,profile=0,confirm="",filter=0,shop=false,body:cc.Node
    let set=0,slot=0,grade=0,growth=false,focus=growthSet(id)
    const copy=uiCopy.Growth
    const name=(v:number)=>roster.get(v)?.name||""
    const label=(x:Jade)=>j.sets[x.set].name+" · "+j.slots[x.slot]+" +"+x.level
    async function go(cmd:Action){
        if(!onlineJade()||n.getChildByName("sync"))return
        const busy=box(n,"sync",0,0,4000,3000)
        busy.addComponent(cc.BlockInputEvents)
        const ok=await action(cmd)
        if(!cc.isValid(n,true)||!n.activeInHierarchy)return
        retire(busy)
        if(ok&&cmd.op==="craft"){shop=false;growth=false;filter=0;uid=ledger().next-1;pg=0}
        if(ok&&cmd.op==="recycle")uid=0
        if(ok)focus=growthSet(id)
        confirm=""
        show(ok?c.done:cmd.op==="load"?c.noPlan:c.fail)
    }
    function show(msg=""){
        if(body)retire(body)
        const b=body=box(n,"inkStage",0,0,1440,720)
        const d=ledger(),unit=huntRules()?.heroes.find(k=>k.id===id)
        const back=button(b,"inkBack",-641,295,93,87,()=>{
            if(shop){shop=false;show()}
            else if(growth){growth=false;show()}
            else{retire(n);if(onClose)onClose()}
        })
        glyph(back,"back",0,0,42,ink)
        text(b,shop?c.shop:growth?copy.title:c.title,-478,295,213,44,ink,true)
        const notice=msg
        if(shop)text(b,notice||fmt(c.info,j.boostEvery),-46,295,602,25,notice?ink:muted)
        const details=()=>{
            growth=!growth
            confirm=""
            show()
        }
        let subtitle:cc.Label
        if(!shop){
            const lineup=team.includes(id)?copy.active:copy.reserve
            const field=fieldFor(id)
            const type=field?uiCopy.Medium.job:unit?.guard?uiCopy.Duel.shield:uiCopy.Formation[roster.get(id).role]
            const role=unit?.passive?fmt(copy.roster,lineup,name(id),type,uiCopy.Duel[unit.passive.effect]):name(id)
            text(b,role,-145,314,410,27,teal,true)
            const info=field?fmt(uiCopy.Medium.summary,field.name,unit.ultimate):
                unit?.passive?fmt(uiCopy.Formation.skill,unit.passive.name,unit.passive.hint):copy.nextFight
            subtitle=text(b,notice||(pendingBattle()?copy.nextFight:info),-145,274,410,23,notice?ink:muted,true)
            link(b,"jadeGrowth",growth?copy.inventory:copy.detail,170,295,198,details,teal,28)
            glyph(b,"arrow",257,295,22,teal)
        }
        text(b,fmt(c.dust,d.dust),367,295,182,29,teal,true)
        tab(b,"jadeShop",shop?c.back:c.craft,579,295,202,()=>{shop=!shop;confirm="";show()})
        if(shop){
            // Give the preview its own space, away from the changing options.
            const choice=j.grades[grade],preview=-459
            jadeCharm(b,preview,89,235,slot,grade,paper)
            text(b,j.sets[set].name+" · "+j.slots[slot],preview,-79,414,40,ink,true)
            text(b,choice.name+"　"+fmt(c.attack,choice.main),preview,-137,380,28,gradeInk(choice.color),true)
            tab(b,"buyJade",fmt(c.exchange,choice.price),preview,-242,324,()=>{
                if(d.dust<choice.price){show(c.low);return}
                go({op:"craft",set,slot,grade})
            },true,88)
            rule(b,-252,-41,2,486)
            const rows=[j.sets.map(x=>x.name),j.slots,j.grades.map(g=>g.name)]
            rows.forEach((row,k)=>{
                const y=[145,-56,-218][k],cols=k===0?Math.ceil(row.length/2):row.length
                const width=765/cols
                if(k)rule(b,211,y+81,854)
                text(b,[c.setName,c.slot,c.grade][k],-176,k===0?y-41:y,98,30,teal,true)
                row.forEach((v,i)=>{
                    const at=268+(i%cols-(cols-1)/2)*width
                    const pick=button(b,"pick"+k+"_"+i,at,y-Math.floor(i/cols)*82,width-9,74,()=>{
                        if(!b.activeInHierarchy)return
                        if(k===0)set=i
                        if(k===1)slot=i
                        if(k===2)grade=i
                        show()
                    })
                    const selected=[set,slot,grade][k]===i
                    if(selected)plaque(pick,0,0,pick.width,67,"jade")
                    text(pick,v,0,0,width-25,30,selected?ivory:k===2?gradeInk(j.grades[i].color):ink,true)
                })
            })
            return
        }
        const hero=-499,bag=-36,detail=461
        rule(b,-296,-3,2,426)
        rule(b,232,-3,2,426)
        const visible=()=>d.bag.filter(x=>filter===0||(filter===1?!x.owner:x.owner===id)).reverse()
        const choose=(x:Jade)=>{
            if(filter===1&&x.owner)filter=0
            uid=x.uid
            confirm=""
            pg=Math.floor(visible().indexOf(x)/8)
            show()
        }
        const kit=turnBonuses(id)
        const goal=growthGoal(id,focus)
        const target=()=>{
            if(goal.op==="finished")return
            growth=false
            confirm=""
            if(goal.op==="shop"){
                set=focus;slot=goal.slot;grade=0;shop=true
                show()
            }else{
                filter=0
                choose(goal.item)
            }
        }
        // Keep every hero visible and spread the touch targets across the
        // available landscape width without stretching the portrait artwork.
        surface(b,0,-498,6000,500,deep,0).name="cast"
        const seats=heroes.map(v=>{
            const seat=button(b,"inkHero"+v,0,-302,72,104,()=>{
                id=v;uid=0;pg=0;confirm="";focus=growthSet(id);show()
            })
            if(v===id)surface(seat,0,0,70,82,theme.strong,12).name="picked"
            portrait(seat,v,0,0,58)
            if(team.includes(v)){
                const badge=surface(seat,21,23,23,23,theme.strong,12)
                badge.name="deployed"
                glyph(badge,"check",0,0,16,ivory)
            }
            return seat
        })
        const resize=()=>{
            const width=Math.max(1440,720*cc.winSize.width/cc.winSize.height)
            const pitch=Math.min(90,(width-48)/heroes.length)
            seats.forEach((seat,i)=>{
                seat.x=(i-(heroes.length-1)/2)*pitch
                seat.scale=Math.min(1,pitch/72)
                seat.width=pitch/seat.scale
            })
        }
        resize()
        parent.parent?.on(cc.Node.EventType.SIZE_CHANGED,resize,b)
        if(growth){
            const unit=roster.get(id)
            portrait(b,id,hero-106,158,102)
            text(b,name(id),hero+54,181,189,35,ink,true)
            text(b,fmt(copy.attributes,unit.hp,unit.speed),hero+54,135,205,23,teal,true)
            text(b,fmt(copy.skill,unit.ultimate,unit.beats),hero,72,356,27,teal,true)
            rule(b,hero,35,307)
            const stats=["basic","ultimate","bonus"] as const
            stats.forEach((k,i)=>{
                const y=-7-54*i
                text(b,copy[k],hero-85,y,149,26,ink,true)
                const inactive=k==="bonus"&&!kit.chases
                text(b,inactive?copy.waiting:fmt(copy.percent,kit[k]),hero+82,y,155,26,inactive?muted:teal,true)
            })
            const status=kit.chases?fmt(copy.ready,kit.chases):kit.potential?fmt(copy.extra,kit.potential):""
            if(status)text(b,status,hero,-168,356,24,muted,true)
            if(kit.echo)text(b,copy.echo,hero,-209,361,23,teal,true)
            const count=kit.counts[focus],next=j.thresholds.find(n=>n>count)
            const cycle=(offset:number)=>{focus=(focus+offset+j.sets.length)%j.sets.length;show()}
            glyph(button(b,"growthPrevSet",bag-199,188,91,83,()=>cycle(-1)),"back",0,0,35,teal)
            glyph(button(b,"growthNextSet",bag+199,188,91,83,()=>cycle(1)),"arrow",0,0,35,teal)
            text(b,fmt(copy.set,j.sets[focus].name),bag,188,254,34,ink,true)
            const slots=j.slots
            slots.forEach((s,i)=>{
                const at=bag+(i-(slots.length-1)/2)*463/slots.length
                const item=d.bag.find(x=>x.owner===id&&x.set===focus&&x.slot===i)
                if(item)jadeCharm(b,at,101,72,i,item.grade,paper)
                else{
                    const ring=plate(box(b,"missing"+i,at,101,53,53),theme.panel,theme.line,26)
                    text(ring,s,0,0,42,24,muted,true)
                }
            })
            j.thresholds.forEach((v,i)=>{
                const y=19-i*62,active=count>=v
                if(active)glyph(b,"check",bag-217,y,27,teal)
                text(b,fmt(copy.progress,Math.min(count,v),v,setEffect(focus,i)),bag+17,y,415,26,active?teal:ink,active,true)
            })
            text(b,next?fmt(copy.next,next-count):copy.all,bag,-184,429,26,teal,true)
            text(b,copy.target,detail,188,318,32,ink,true)
            if(goal.op==="finished"){
                glyph(b,"trophy",detail,72,93,teal)
                text(b,copy.finished,detail,-33,390,27,teal,true)
            }else{
                const s=j.sets[focus].name,pos=j.slots[goal.slot]
                jadeCharm(b,detail,85,118,goal.slot,goal.op==="shop"?0:goal.item.grade,paper)
                text(b,fmt(copy.piece,s,pos),detail,-4,401,29,ink,true)
                if(goal.op==="shop"){
                    const area=tables.abyss.regions.findIndex(r=>r.sets.includes(focus))
                    if(area>=0)text(b,fmt(copy.source,tables.abyss.regions[area].name,bossForRegion(area).name),detail,-53,402,25,teal,true)
                    text(b,fmt(copy.price,j.grades[0].name,j.grades[0].price),detail,-99,400,24,muted,true)
                }else if(goal.op==="wear"){
                    text(b,goal.prior?fmt(copy.replace,j.sets[goal.prior.set].name,pos):copy.free,detail,-53,406,25,muted,true)
                    text(b,summary(id,goal.item),detail,-99,410,24,teal,true)
                }else text(b,fmt(copy.level,goal.item.level+1,j.cost[goal.item.level]),detail,-64,394,25,teal,true)
                tab(b,"growthAction",copy[goal.op],detail,-176,270,target,true,76)
            }
            return
        }
        portrait(button(b,"jadeProfile",hero,102,119,119,details),id,0,0,119)
        text(b,name(id),hero,9,153,33,ink,true)
        text(b,summary(id),hero,-75,371,23,teal,true)
        j.slots.forEach((v,i)=>{
            const x=d.bag.find(o=>o.slot===i&&o.owner===id)
            const row=Math.floor(i/2),at=hero+(i%2?1:-1)*(row===1?149:115)
            const socket=button(b,"socket"+i,at,177-row*90,85,85,()=>{
                if(x){choose(x);return}
                const free=d.bag.find(o=>!o.owner&&o.slot===i&&o.set===focus)||d.bag.find(o=>!o.owner&&o.slot===i)
                if(free){filter=0;choose(free)}
                else{set=focus;slot=i;grade=0;shop=true;confirm="";show()}
            })
            if(x){
                jadeCharm(socket,0,0,83,i,x.grade,paper)
                text(socket,v,31,-24,30,20,ink,true)
            }else{
                const g=socket.addComponent(cc.Graphics)
                g.strokeColor=tone("#9DB7B0")
                g.lineWidth=2
                g.arc(0,0,30,.25,6.27,true)
                g.stroke()
                text(socket,v,0,0,55,26,muted)
            }
        })
        const journey=!parent.getChildByName("jadeJourneyBody")
        tab(b,"jadeAuto",c.auto,journey?hero-89:hero,-139,journey?168:253,()=>go({op:"auto",id,index:profile}))
        if(journey)tab(b,"jadeJourney",uiCopy.JadeJourney.entry,hero+89,-139,168,()=>openJadeJourney(n,()=>{
            focus=growthSet(id);show()
        }))
        link(b,"jadePlan",fmt(c.plan,profile+1),hero-119,-203,112,()=>{profile=(profile+1)%j.profiles;show()},ink)
        link(b,"jadeSave",c.save,hero+5,-203,110,()=>go({op:"save",id,index:profile}))
        link(b,"jadeLoad",c.load,hero+121,-203,110,()=>go({op:"load",id,index:profile}))
        rule(b,hero-56,-204,2,23)
        rule(b,hero+63,-204,2,23)
        const list=visible()
        const pages=Math.max(1,Math.ceil(list.length/8))
        pg=Math.min(pg,pages-1)
        text(b,fmt(c.bag,list.length),bag-161,201,167,29,ink,true)
        const changeFilter=(value:number)=>{filter=value;pg=0;uid=0;confirm="";show()}
        const toggle=button(b,"jadeFilter",bag-42,201,56,62,()=>changeFilter((filter+1)%3))
        glyph(toggle,"tune",0,0,31,teal)
        const filters=[c.all,c.free,c.equipped]
        filters.forEach((label,i)=>{
            const target=link(b,"jadeFilter"+i,label,bag+22+i*85+(i===2?10:0),201,i===2?105:80,
                ()=>changeFilter(i),i===filter?teal:muted,25)
            if(i===filter)inkStroke(box(target,"selected",0,-21,56,5),56,5,teal)
        })
        if(!uid||!list.some(x=>x.uid===uid))uid=list[pg*8]?.uid||0
        const x=d.bag.find(o=>o.uid===uid)
        for(let i=0;i<8;i++){
            const item=list[pg*8+i],at=bag+(i%4-1.5)*125,y=80-Math.floor(i/4)*163
            const card=item?button(b,"jade"+item.uid,at,y,119,153,()=>choose(item)):box(b,"emptyJade",at,y,119,153)
            jadeTile(card,item,item?.uid===uid)
        }
        if(pages>1){
            link(b,"prevJade",c.prev,bag-156,-203,117,()=>{pg=(pg+pages-1)%pages;uid=0;show()})
            text(b,fmt(c.page,pg+1,pages),bag,-203,128,26,ink)
            link(b,"nextJade",c.next,bag+156,-203,117,()=>{pg=(pg+1)%pages;uid=0;show()})
        }else{
            const prompt=goal.op==="finished"?copy.finished:fmt(copy.goal,j.sets[focus].name,j.slots[goal.slot],copy[goal.op])
            link(b,"jadeGoal",prompt,bag,-203,466,details,teal,24)
        }
        if(x){
            const g=j.grades[x.grade],s=j.sets[x.set],count=kit.counts[x.set]
            if(!notice&&!pendingBattle()&&x.owner!==id)subtitle.string=summary(id,x)
            jadeCharm(b,detail-141,149,152,x.slot,x.grade,paper)
            text(b,label(x),detail+72,195,273,36,ink,true,true)
            text(b,g.name+" · "+(x.owner?fmt(c.held,name(x.owner)):c.idle),detail+72,146,273,25,gradeInk(g.color),true,true)
            text(b,fmt(c.attack,g.main+x.level*j.boost),detail+72,101,273,30,ink,true,true)
            text(b,x.sub.map((v,i)=>(j.stats[v].id==="proc"?copy.proc:j.stats[v].name)+"+"+x.roll[i]+"%").join("  "),detail,47,425,25,teal,true)
            rule(b,detail,17,403)
            j.thresholds.forEach((v,i)=>{
                const y=-11-i*39
                if(count>=v)glyph(b,"check",detail-200,y,23,teal)
                text(b,fmt(copy.progress,Math.min(count,v),v,setEffect(x.set,i)),detail+14,y,393,25,count>=v?teal:muted,count>=v,true)
            })
            const held=x.owner===id,other=x.owner&&!held
            const y=-151
            tab(b,"jadeWear",held?c.remove:other?confirm==="move"+uid?c.transfer:c.swap:c.equip,detail-106,y,203,()=>{
                if(other&&confirm!=="move"+uid){confirm="move"+uid;show();return}
                go({op:held?"remove":"equip",uid,id})
            },!held)
            tab(b,"jadeUp",j.cost[x.level]?fmt(c.upgrade,j.cost[x.level]):c.max,detail+106,y,203,()=>{if(d.dust<j.cost[x.level])show(c.low);else if(j.cost[x.level])go({op:"upgrade",uid,id})},held&&!!j.cost[x.level])
            if(!x.owner)link(b,"jadeDust",confirm==="dust"+uid?c.confirm:fmt(c.recycle,g.dust),detail,-215,246,()=>{
                if(confirm!=="dust"+uid){confirm="dust"+uid;show();return}
                go({op:"recycle",uid,id})
            },confirm==="dust"+uid?teal:muted,25)
        }else{
            glyph(b,"drop",detail,57,70,teal)
            if(d.bag.length&&filter){
                text(b,filter===1?copy.noIdle:copy.noEquipped,detail,-32,400,28,ink,true)
                tab(b,"jadeShowAll",copy.showAll,detail,-128,256,()=>changeFilter(0))
            }else text(b,copy.empty,detail,-32,441,25,ink,true)
        }
    }
    show()
}

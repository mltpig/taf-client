import {bossForRegion,tables,uiCopy,formatCopy as fmt} from "./ModuTables"
import {ownsHero,rosterProfile,talentRage} from "./RosterService"
import {copyParty} from "./FormationCopy"
import {benefit,fieldFor,fitsTeam,limitHint,openFields,teamField,triggerHint} from "./MediumGuide"
import {portrait} from "./AtlasUi"
import {deep,pale} from "../main/HomeUi"
import {box,button,plaque,surface,text,theme} from "./BrushUi"
import {glyph} from "./BrushGlyph"
import {paperActor,preparePaper} from "./HuntPaper"
import {huntRules,saveHunt,savedHunt,pendingBattle} from "./JadeService"

const {ink,jade:teal,white:ivory,muted}=theme

export type Formation={team:number[],cells:number[],rev?:number}
const hero=(id:number)=>huntRules().heroes.find(u=>u.id===id)
const numberAt=(cell:number)=>tables.board[0].numbers[cell]
const job=(id:number)=>fieldFor(id)?uiCopy.Medium.job:hero(id).guard?uiCopy.Duel.shield:hero(id).ranged?uiCopy.Duel.ranged:uiCopy.Duel.close
export function guardsFront({team,cells}:Formation){
    const at=cells.findIndex(i=>numberAt(i)===huntRules().guardSeat)
    return at>=0&&hero(team[at]).guard
}

// An unfinished report owns its immutable seats. New drafts always use the
// account's last confirmed formation, including after a legacy settlement.
export function loadFormation():Formation{
    return savedHunt()||{team:[],cells:[]}
}

function remove(n:cc.Node){n.active=false;n.removeFromParent();n.destroy()}

// Keep the backdrop alive when the selected area changes.
export function huntSheet(parent:cc.Node,name:string){
    const p=surface(parent,0,0,6000,4000,deep,0)
    p.name=name
    p.addComponent(cc.BlockInputEvents)
    surface(p,0,244,6000,2,theme.line,0).name="keyline"
    return p
}
export function huntHeading(p:cc.Node,title:string,back:string,close:()=>void){
    const n=button(p,back,-639,293,96,92,close)
    glyph(n,"back",0,0,45,pale)
    text(p,title,-462,293,235,44,ivory,true)
    surface(p,-328,293,2,47,theme.line,0).name="divider"
}
function sheet(parent:cc.Node,name:string,title:string,back:string,close:()=>void){
    const p=huntSheet(parent,name)
    huntHeading(p,title,back,close)
    return p
}
function action(p:cc.Node,id:string,label:string,x:number,y:number,w:number,kind:"ink"|"jade"|"red",fn:()=>void){
    const n=button(p,id,x,y,w,80,()=>{if(n.activeInHierarchy)fn()})
    surface(n,0,0,w,76,kind==="red"?theme.red:kind==="jade"?theme.strong:theme.panel)
    text(n,label,0,0,w-32,kind==="red"?31:28,ivory,true)
    return n
}

function wrapped(p:cc.Node,value:string,x:number,y:number,w:number,size:number,color:string){
    const label=text(p,value,x,y,w,size,color,true)
    label.enableWrapText=true
    label.node.height=2*(size+6)+4
    return label
}

export function openHuntRules(parent:cc.Node){
    const r=huntRules(),c=uiCopy.Hunt
    if(!r||parent.getChildByName("huntRulesPanel"))return
    const p=sheet(parent,"huntRulesPanel",c.rules,"huntRulesBack",()=>remove(p))
    text(p,fmt(c.goal,r.team.length,r.roundLimit),166,293,950,31,pale,true)
    const hints=[
        fmt(c.rageRule,r.rageAttack,r.rageHit,r.rageMax),
        fmt(c.guardRule,r.guardSeat,r.guardHits,r.guardPct),
        fmt(c.meterRule,r.spiritMax)
    ]
    hints.forEach((hint,i)=>text(p,hint,0,196-i*57,1300,29,i===2?pale:ivory,true))
    const effects=[
        ["shield",uiCopy.Duel.block,fmt(c.blockRule,r.blockReductionPct)],
        ["wind",uiCopy.Duel.dodge,c.dodgeRule],
        ["plum",uiCopy.Duel.immune,c.immuneRule],
        ["sword",uiCopy.Duel.crit,fmt(c.critRule,r.critDamagePct)]
    ]
    effects.forEach(([icon,title,desc],i)=>{
        const card=plaque(p,(i-1.5)*328,-39,313,151,"paper")
        glyph(card,icon,-49,37,35,teal)
        text(card,title,23,37,120,32,ink,true)
        wrapped(card,desc,0,-26,288,24,muted)
    })
    text(p,c.flowerRule,0,-160,1294,26,pale,true)
    text(p,c.growth,0,-211,1260,26,ivory,true)
    action(p,"huntFields",uiCopy.Medium.guide,-163,-291,276,"jade",()=>openFields(p))
    action(p,"huntRulesDone",uiCopy.Duel.ok,163,-291,255,"red",()=>remove(p))
}

function roster(p:cc.Node,team:number[],index:number,position:number,pick:(id:number)=>void){
    const c=uiCopy.Formation,r=huntRules()
    const page=sheet(p,"formationRoster",c.roster,"formationRosterBack",()=>remove(page))
    text(page,fmt(c.inspectSlot,position,hero(team[index]).name),-22,293,526,30,ivory,true)
    const help=text(page,position===r.guardSeat?fmt(c.frontHint,position):fmt(uiCopy.Medium.limitTitle,tables.channel[0].maxCasters),
        460,293,413,25,pale,true)
    plaque(page,0,-50,1348,562,"paper")
    r.heroes.forEach((u,i)=>{
        const active=team.includes(u.id),current=team[index]===u.id
        const row=Math.floor(i/5),cols=Math.min(5,r.heroes.length-row*5)
        const x=(i%5-(cols-1)/2)*266,y=170-row*110,field=fieldFor(u.id)
        const tile=button(page,"formationHero"+u.id,x,y,255,104,()=>{
            if(active||!ownsHero(u.id)||!page.activeInHierarchy)return
            if(!fitsTeam(team,index,u.id)){help.string=limitHint();return}
            remove(page)
            pick(u.id)
        })
        const h=rosterProfile()?.heroes[u.id]
        if(!ownsHero(u.id))tile.opacity=138
        if(active)plaque(tile,0,0,255,104,current?"jade":"ink")
        portrait(tile,u.id,-77,14,58)
        if(u.guard)glyph(tile,"shield",-105,36,21,active?pale:teal)
        if(active)glyph(tile,"check",-51,35,24,pale)
        text(tile,fmt(c.speed,u.name,u.speed),43,29,158,24,active?ivory:ink,true)
        text(tile,field?fmt(uiCopy.Medium.select,field.name):fmt(c.skill,u.passive.name,uiCopy.Duel[u.passive.effect]),
            43,0,157,22,active?pale:field?theme.gold:teal,true)
        text(tile,h?.stars?fmt(uiCopy.RosterCombat.bonus,h.stars,h.bonusBP/100):uiCopy.RosterCombat.locked,0,-32,244,21,active?ivory:ink)
    })
}

function bonds(team:number[]){
    const c=uiCopy.Formation,pairs=tables.progression.pairs.filter(([a,b])=>team.includes(a)&&team.includes(b))
    return pairs.length?fmt(c.bonds,pairs.map(pair=>pair[2]).join(c.join)):c.alone
}

// Applying only copies the configured lineup into the draft.
function strategy(p:cc.Node,region:number,apply:()=>void){
    const c=uiCopy.Formation,foe=bossForRegion(region),r=huntRules(),plan=r.regions[region]
    const page=sheet(p,"formationPreview",c.plan,"formationStrategyBack",()=>remove(page))
    text(page,fmt(c.foeTitle,tables.abyss.regions[region].name,foe.name),146,293,837,32,pale,true)
    text(page,plan.advice,0,202,1280,31,ivory,true)
    const step=1300/plan.team.length
    plan.team.forEach((id,i)=>{
        const pos=numberAt(plan.cells[i]),u=hero(id),passive=u.passive
        const card=box(page,"previewHero"+id,(i-(plan.team.length-1)/2)*step,1,step-20,326)
        plaque(card,0,0,card.width,card.height,"paper")
        const head=plaque(card,0,131,step-48,54,pos===r.guardSeat?"jade":"ink")
        text(head,fmt(c.squad,pos,u.name),0,0,step-72,26,ivory,true)
        portrait(card,id,0,49,92)
        text(card,fmt(c.actorType,job(id),u.speed),0,-24,step-48,25,ink,true)
        text(card,fmt(c.skill,passive.name,uiCopy.Duel[passive.effect]),0,-63,step-48,25,teal,true)
        wrapped(card,passive.hint,0,-117,step-44,22,teal)
    })
    text(page,bonds(plan.team),0,-202,1120,29,pale,true)
    const missing=plan.team.filter(id=>!ownsHero(id))
    text(page,missing.length?fmt(uiCopy.RosterCombat.missing,missing.map(id=>hero(id).name).join("、")):c.draft,-190,-284,826,28,ivory,true)
    if(missing.length)return
    action(page,"formationApply",c.apply,430,-284,294,"red",()=>{
        remove(page)
        apply()
    })
}

type Finger={id:number,cell:number,start:cc.Vec2,ghost?:cc.Node}
export function openFormation(parent:cc.Node,source:Formation,locked:boolean,region:number,
        done:(value:Formation,play:boolean,saved:boolean)=>void){
    if(parent.getChildByName("formationPanel"))return
    const c=uiCopy.Formation,r=huntRules(),plan=r.regions[region]
    const legacy=locked&&source.team.length<r.team.length
    let team=source.team.slice(),cells=source.cells.slice(),rev=source.rev
    let selected=-1,finger:Finger
    const p=sheet(parent,"formationPanel",c.title,"formationBack",()=>remove(p))
    const help=text(p,locked?c.locked:c.guide,70,293,732,27,pale,true)
    const links=text(p,"",-350,-209,602,27,ivory,true)
    links.node.name="formationBonds"
    const pitchX=199,pitchY=113
    const x=(i:number)=>-350+(i%3-1)*pitchX
    const y=(i:number)=>106-Math.floor(i/3)*pitchY
    const slots:cc.Node[]=[]
    const allies=plaque(p,-350,199,594,62,"jade")
    allies.name="allies"
    const guard=text(allies,"",0,0,342,26,pale,true)
    guard.node.name="formationGuard"
    text(allies,c.back,-220,0,87,22,ivory)
    text(allies,c.front,220,0,87,22,ivory)
    const markers=[c.upper,c.center,c.lower]
    markers.forEach((name,row)=>text(p,name,0,y(row*3),81,25,pale,true))
    for(let i=0;i<9;i++){
        const cell=box(p,"formationCell"+i,x(i),y(i),191,104)
        slots.push(cell)
        if(!locked)wire(cell,i)
    }
    const tide=!locked&&plan.tide
    const foe=bossForRegion(region)
    plaque(p,350,58,596,205,"paper")
    const banner=surface(p,350,199,594,62,theme.tint)
    banner.name="enemies"
    text(banner,fmt(uiCopy.Hunt.boss,foe.name),0,0,229,29,ivory,true)
    text(banner,fmt(c.foeTitle,markers[Math.floor(foe.cell/3)],c[foe.role]),-208,0,135,22,ivory)
    text(banner,fmt(c.pace,foe.speed),204,0,136,23,ivory)
    const stand=box(p,"formationEnemy"+foe.cell,163,88,196,125)
    const base=surface(p,163,-5,190,48,theme.tint)
    base.name="foeSkill"
    text(base,foe.ultimate,0,0,164,25,teal,true)
    text(p,legacy?c.locked:fmt(c.limit,r.roundLimit),455,111,350,27,ink,true)
    const advice=text(p,legacy?uiCopy.Hunt.rejoin:plan.advice,455,38,344,24,teal,true)
    advice.enableWrapText=true
    advice.node.height=102
    preparePaper([],[-foe.id]).then(()=>{
        if(cc.isValid(stand,true)&&stand.activeInHierarchy)paperActor(stand,foe.skin,stand.height)
    }).catch(()=>{
        if(cc.isValid(stand,true))glyph(stand,"boss",0,0,100,teal)
    })
    const editing=()=>!locked&&!finger&&!p.getChildByName("copyParty")&&!p.getChildByName("formationRoster")&&!p.getChildByName("formationPreview")&&!p.getChildByName("huntRulesPanel")&&!p.getChildByName("mediumGuide")
    const detail=button(p,"formationFieldGuide",350,-146,596,174,()=>openFields(p,team))
    surface(detail,0,0,596,174,theme.paper)
    const stats=text(p,"",350,-87,573,25,ivory,true)
    const passive=text(p,"",350,-145,573,25,pale)
    passive.node.name="formationPassive"
    const condition=text(p,"",350,-204,573,24,pale)
    condition.node.name="formationCondition"
    const rules=action(p,"formationRules",uiCopy.Hunt.rules,563,293,208,"jade",()=>{
        if(!finger)openHuntRules(p)
    })
    const change=action(p,"formationChange",c.change,563,293,188,"jade",()=>{
        if(selected<0||!editing())return
        roster(p,team,selected,numberAt(cells[selected]),id=>{
            team[selected]=id
            refresh()
        })
    })
    function refresh(message?:string){
        const chosen=hero(team[selected])
        change.active=!locked&&!!chosen
        rules.active=!legacy&&!change.active
        help.string=message||(locked?c.locked:chosen?fmt(c.selected,chosen.name,job(chosen.id),chosen.speed):c.guide)
        guard.string=legacy?c.self:fmt(guardsFront({team,cells})?c.guard:c.needGuard,r.guardSeat)
        links.string=bonds(team)
        const path:number[]=[]
        if(tide){
            for(let i=0;guardsFront({team,cells})&&i<tide.paths.length;i+=3){
                const route=tide.paths.slice(i,i+3)
                if(route.every(n=>cells.some(c=>numberAt(c)===n))){path.push(...route);break}
            }
            advice.string=fmt(uiCopy.Hunt.tideIntro,tide.guardRounds,tide.guardPct)
        }
        if(legacy){
            stats.string=c.legacy
            passive.string=uiCopy.Hunt.rejoin
        }else if(chosen){
            const a=chosen.passive
            const h=rosterProfile()?.heroes[chosen.id]
            const frozen=locked&&pendingBattle()?.units.find(u=>u.id===chosen.id)
            const hp=frozen?frozen.hp:Math.round(chosen.maxHp*(10000+(h?.bonusBP||0))/10000)
            const rage=frozen?frozen.rage:chosen.rage+talentRage(h)
            stats.string=fmt(c.inspect,chosen.name,hp,chosen.ultimate,rage)
            const field=fieldFor(chosen.id)
            passive.string=field?fmt(uiCopy.Medium.summary,field.name,triggerHint(field)):fmt(c.meter,a.name,uiCopy.Duel[a.effect],a.initial,r.spiritMax,a.gain)
            condition.string=field?benefit(field):a.hint
        }else{
            stats.string=fmt(c.guardIntro,r.guardSeat,r.guardHits,r.guardPct)
            const field=teamField(team)
            passive.string=field?fmt(uiCopy.Medium.summary,field.name,benefit(field)):fmt(c.meterIntro,r.spiritMax)
            condition.string=locked?c.locked:c.tip
            if(tide){
                const h=uiCopy.Hunt,route=(path.length?path:tide.paths.slice(0,3)).join("→")
                stats.string=fmt(h.tideGuide,route)
                passive.string=fmt(h.tideFirst,tide.breakPct,tide.weakenPct)
                if(path.length){
                    const last=hero(team[cells.findIndex(c=>numberAt(c)===path[2])])
                    condition.string=fmt(h.tideReady,route,last.name,last.speed,
                        last.speed>foe.speed?h.tideEarly:last.speed<foe.speed?h.tideLate:h.tideTie)
                }else condition.string=fmt(h.tideRoute,route)
            }
        }
        slots.forEach((tile,i)=>{
            const old=tile.getChildByName("piece")
            if(old)remove(old)
            const n=box(tile,"piece",0,0,191,104)
            const k=cells.indexOf(i),position=numberAt(i),front=position===r.guardSeat
            if(k===-1){
                surface(n,0,0,n.width,n.height,theme.paper,10,chosen?pale:undefined)
                if(!locked)glyph(n,"plus",0,0,chosen?32:25,front?pale:ivory).opacity=chosen?226:113
            }else{
                const u=hero(team[k]),active=k===selected
                surface(n,0,0,n.width,n.height,active?theme.strong:theme.panel,10,active?pale:undefined)
                portrait(n,u.id,-44,-5,72)
                text(n,u.name,40,26,87,26,active?ivory:ink,true)
                const role=legacy?c[tables.units.find(v=>v.id===u.id).role]:fieldFor(u.id)?.name||uiCopy.Duel[u.passive.effect]
                text(n,role,40,-3,92,22,active?pale:teal,true)
                if(!legacy&&u.guard)glyph(n,"shield",-14,29,23,active?pale:teal)
                text(n,fmt(c.pace,u.speed),40,-29,92,21,active?ivory:ink,true)
            }
            const badge=surface(n,-76,32,31,31,path.includes(position)?"#AA4131":front?theme.strong:theme.deep,8)
            badge.name="position"+position
            text(badge,String(position),0,0,30,21,ivory,true)
        })
    }
    function place(from:number,to:number){
        if(from<0||to<0||cells[from]===to)return
        const swap=cells.indexOf(to)
        if(swap>=0)cells[swap]=cells[from]
        cells[from]=to
        selected=-1
        refresh()
    }
    function tap(cell:number){
        const k=cells.indexOf(cell)
        if(selected>=0&&selected!==k)place(selected,cell)
        else{selected=selected===k?-1:k;refresh()}
    }
    const hit=(at:cc.Vec2)=>slots.findIndex(n=>Math.abs(at.x-n.x)<=pitchX/2&&Math.abs(at.y-n.y)<=pitchY/2)
    const here=(e:cc.Event.EventTouch)=>p.convertToNodeSpaceAR(e.getLocation())
    function wire(tile:cc.Node,i:number){
        const event=cc.Node.EventType
        tile.on("click",()=>{if(!finger)tap(i)})
        tile.on(event.TOUCH_START,(e:cc.Event.EventTouch)=>{
            if(!finger)finger={id:e.touch.getID(),cell:i,start:here(e)}
        })
        tile.on(event.TOUCH_MOVE,(e:cc.Event.EventTouch)=>{
            if(!finger||finger.id!==e.touch.getID())return
            const at=here(e),k=cells.indexOf(finger.cell)
            if(!finger.ghost){
                if(k<0||at.sub(finger.start).magSqr()<100)return
                selected=k
                refresh()
                finger.ghost=portrait(p,team[k],0,0,94)
                finger.ghost.name="formationDrag"
                finger.ghost.opacity=224
            }
            finger.ghost.setPosition(at.x,at.y+28)
            const hover=hit(at)
            slots.forEach((n,idx)=>n.scale=idx===hover?1.06:1)
        })
        // Creator dispatches TOUCH_CANCEL when the release leaves the original tile.
        const end=(e:cc.Event.EventTouch)=>{
            if(!finger||finger.id!==e.touch.getID())return
            const f=finger,to=hit(here(e))
            finger=undefined
            if(f.ghost){
                remove(f.ghost)
                slots.forEach(n=>n.scale=1)
            }
            if(to!==f.cell)place(cells.indexOf(f.cell),to)
            else if(!f.ghost)tap(f.cell)
        }
        tile.on(event.TOUCH_END,end)
        tile.on(event.TOUCH_CANCEL,end)
    }
    async function commit(play:boolean){
        if(!editing()||p.getChildByName("saving"))return
        if(!fitsTeam(team)){help.string=limitHint();return}
        const busy=box(p,"saving",0,0,5000,4000)
        busy.addComponent(cc.BlockInputEvents)
        help.string=c.saving
        try{
            const value=await saveHunt({team,cells,rev})
            if(!cc.isValid(p,true))return
            remove(p)
            done(value,play,true)
        }catch(err){
            if(!cc.isValid(p,true))return
            remove(busy)
            if(err.status===409){
                remove(p)
                done(loadFormation(),false,false)
            }else help.string=c.failed
        }
    }
    if(locked){
        action(p,"formationReturn",c.backAction,0,-290,220,"ink",()=>remove(p))
    }else{
        action(p,"formationStrategy",c.example,-512,-290,275,"ink",()=>{
            if(!editing())return
            strategy(p,region,()=>{
                team=plan.team.slice()
                cells=plan.cells.slice()
                selected=-1
                refresh(c.applied)
            })
        })
        action(p,"formationReset",c.restoreCells,-246,-290,220,"ink",()=>{
            if(!editing())return
            cells=r.cells.slice()
            selected=-1
            refresh(c.restoredCells)
        })
        action(p,"formationCopy",uiCopy.FormationCopy.open,-12,-290,206,"ink",()=>{
            if(!editing())return
            copyParty(p,"jade",team.length,{heroes:r.heroes,numbers:tables.board[0].numbers},party=>{
                team=party.team
                cells=party.cells
                selected=-1
                refresh()
            })
        })
        action(p,"formationSave",c.save,222,-290,210,"jade",()=>commit(false))
        action(p,"formationGo",c.ready,499,-290,296,"red",()=>commit(true))
    }
    refresh()
}

import {splitScreen,spotlight,pale} from "../main/HomeUi"
import {copyParty,validOwnership} from "./FormationCopy"
import {ownsHero,rosterProfile,rosterRules,talentRage} from "./RosterService"
import ShanhaiArt from "./ShanhaiArt"
import {bodyFont,box,button,paperCut,plaque,surface,text,theme} from "./BrushUi"
import {plate,portrait} from "./AtlasUi"
import {glyph} from "./BrushGlyph"
import {tables,uiCopy,formatCopy as fmt} from "./ModuTables"
import {benefit,channelHint,deployable,fieldFor,fitsTeam,limitHint,openFields,teamField,triggerHint} from "./MediumGuide"
import {BeastSkill,validBeastSkill} from "./MediumActions"
import type {Formation,Profile,Rules,Skill,Spirit,Tactics,Unit} from "./DuelService"

export const ink=theme.ink,teal=theme.jade,faded=theme.muted,wine=theme.red,paper=theme.white
export const gold="#F4CD86",mint="#9BE2CB",coral="#FFAD95"

export function clear(n:cc.Node){
    if(n&&cc.isValid(n,true)){
        n.active=false
        n.removeFromParent()
        n.destroy()
    }
}
export function key(p:cc.Node,id:string,title:string,x:number,y:number,w:number,run:()=>void,kind:"red"|"jade"|"ink"|"plain"="jade",h=78){
    const n=button(p,id,x,y,w,h,()=>{if(n.activeInHierarchy)run()})
    if(kind==="red")paperCut(n)
    else if(kind!=="plain")plaque(n,0,0,w,h,kind)
    text(n,title,0,0,w-26,kind==="red"?31:28,kind==="plain"?ink:paper,true)
    return n
}
function back(p:cc.Node,close:()=>void,onArt=false){
    const n=button(p,"duelBack",-610,298,152,82,close)
    if(onArt)surface(n,0,0,145,66,theme.deep,10,theme.line,242)
    glyph(n,"back",-40,0,30,teal)
    text(n,uiCopy.Duel.back,17,0,80,27,ink,true)
    return n
}
export function veil(parent:cc.Node,name:string,alpha=210){
    const p=plate(box(parent,name,0,0,5000,4000),"#102527",null,0,alpha)
    p.addComponent(cc.BlockInputEvents)
    return p
}
function rule(p:cc.Node,x:number,y:number,w:number){
    surface(p,x,y,w,2,theme.line,0).name="rule"
}
// Pre-passive rooms may omit zero rates, or lack the mechanic entirely.
export function rates(u:Unit,r:Rules){
    if(!r.critDamagePct||r.spiritMax)return ""
    return fmt(uiCopy.Duel.traits,...[u.blockPct,u.dodgePct,u.immunePct,u.critPct].map(v=>(v??0)+"%"))
}
export function passiveStats(u:Unit,r:Rules,spirit:Spirit,draft=false){
    const c=uiCopy.Duel,a=u.passive
    if(!a)return c.passiveNone
    const extra=spirit?.effect===a.effect?spirit.bonus:0
    return fmt(a.hint.length>=10?c.passiveLong:c.passiveStats,
        a.name,c[a.effect],a.hint,a.gain+extra,extra?fmt(c.passivePlus,extra):"",
        draft?a.initial:u.meter??0,r.spiritMax)
}
export function statLabel(label:cc.Label,r:Rules,live=false){
    label.node.name=r.spiritMax?"duelPassive":"duelRates"
    if(!label.string.includes("\n"))return
    label.fontSize=live?22:24
    label.lineHeight=live?24:28
    label.node.height=live?52:60
    label.enableWrapText=true
}
export type Encounter={name:string,mechanic:string,hint:string,tip:string,foes:number[],beastSkills?:BeastSkill[]}

// A saved encounter predating beast skills has no entries. Never fill gaps
// from another stage or infer a skill from the client's portrait catalog.
export function hasBeastSkills(s:Encounter){
    return Array.isArray(s?.beastSkills)&&s.beastSkills.length===s.foes.length&&s.beastSkills.every(validBeastSkill)
}

export function showBeastSkills(parent:cc.Node,s:Encounter,beasts:string[]){
    if(!hasBeastSkills(s)||parent.getChildByName("beastSkillSheet"))return
    const p=veil(parent,"beastSkillSheet",217),c=uiCopy.Shanhai
    p.zIndex=110
    plaque(p,0,0,1216,674,"paper")
    text(p,fmt(c.vs,s.name,c.beastSkills),0,277,1080,40,theme.gold,true)
    text(p,s.hint,0,221,1120,26,teal,true)
    text(p,s.tip,0,182,1120,24,paper)
    s.beastSkills.forEach((skill,i)=>{
        const species=s.foes[i],group=skill.targets>1
        const row=surface(p,0,117-i*75,1134,69,i%2?theme.deep:theme.panel,8)
        row.name="beastSkill"+i
        const icon=box(row,"beastPortrait",-513,-29,1,1)
        ShanhaiArt.draw(icon,-species-1,species===4||species===5?46:59,true)
            .catch(()=>{if(cc.isValid(icon,true))icon.active=false})
        text(row,beasts[species],-388,0,135,27,i===0?theme.gold:ink,true,true)
        text(row,skill.name,-239,0,164,26,ink,true,true)
        text(row,group?fmt(c.beastGroup,skill.targets):c.beastSingle,-77,0,156,22,group?theme.coral:teal,true)
        const description=text(row,skill.hint,281,0,536,25,paper,false,true)
        description.enableWrapText=true
        description.node.height=65
    })
    key(p,"beastSkillBack",uiCopy.Duel.back,0,-271,245,()=>clear(p),"jade")
}

export function tacticGuide(parent:cc.Node,r:Rules,cfg:Tactics,skills:Skill[],practice=false){
    if(parent.getChildByName("duelTacticGuide"))return
    const p=veil(parent,"duelTacticGuide",181),c=uiCopy.Duel
    plaque(p,0,0,1168,664,"paper")
    text(p,c.tactics,-404,274,280,32,theme.gold,true,true)
    text(p,practice?uiCopy.DuelPractice.untimed:fmt(c.tacticTime,cfg.firstMs/1000,cfg.decisionMs/1000),115,274,836,23,faded)
    text(p,c.tacticIntro,0,208,1080,26,ink,true)
    skills.forEach((s,i)=>{
        const row=surface(p,0,142-i*65,1074,58,i%2?theme.panel:theme.tint,7)
        const ally=s.aim==="ally"
        text(row,s.name,-464,0,118,28,ally?mint:coral,true)
        text(row,fmt(c.vs,ally?c.ally:c.enemy,fmt(c.cost,s.cost)),-324,0,160,23,theme.gold)
        text(row,s.hint,156,0,720,24,ink,false,true)
    })
    text(p,fmt(c.tacticBudget,r.startMana,r.manaMax,r.manaGain,cfg.restBonus,cfg.counterBonus),0,-124,1090,24,mint,true)
    text(p,fmt(c.tacticCooldown,cfg.cooldown)+c.tacticSpeed,0,-170,1090,23,faded)
    text(p,c.tacticTips,-134,-254,780,22,ink,false,true)
    key(p,"duelTacticBack",c.ok,410,-254,227,()=>clear(p),"red")
}
export function guide(parent:cc.Node,r:Rules,encounter?:Encounter,beasts?:string[]){
    if(parent.getChildByName("duelGuide"))return
    const c=uiCopy.Duel,p=veil(parent,"duelGuide",168)
    surface(p,0,0,1200,672,theme.paper,16)
    text(p,encounter?fmt(c.vs,encounter.name,encounter.mechanic):c.guide,-285,278,542,40,ink,true,true)
    text(p,fmt(uiCopy.Medium.limitTitle,tables.channel[0].maxCasters),301,278,520,24,faded)
    const intro=encounter?fmt(uiCopy.Shanhai.counter,encounter.hint,encounter.tip):c.guideIntro
    if(encounter&&intro.length>42){
        text(p,encounter.hint,0,228,1112,25,teal,true,true)
        text(p,encounter.tip,0,192,1112,24,ink,false,true)
    }else text(p,intro,0,218,1112,26,teal,true,true)
    surface(p,0,91,1136,148,theme.panel)
    text(p,channelHint(),0,121,1103,25,teal,true)
    text(p,uiCopy.Medium.persist,0,62,1103,23,ink)
    const hints=[fmt(encounter?uiCopy.Shanhai.order:c.speed,r.rageAttack,r.rageHit,r.rageMax),fmt(c.guard,r.guardSeat,r.guardHits,r.guardPct)]
    if(r.critDamagePct)hints.push(r.spiritMax?fmt(c.spiritHelp,r.spiritMax):c.avoidance,fmt(c.impact,r.critDamagePct,r.blockReductionPct))
    hints.push(fmt(c.ruleLimit,r.roundLimit))
    hints.forEach((h,i)=>text(p,h,0,-18-i*(hints.length>4?37:53),1112,23,i===hints.length-2?ink:faded,false,true))
    key(p,"duelPassiveHelp",uiCopy.Medium.guide,-433,-270,249,()=>openFields(p),"jade")
    if(beasts&&hasBeastSkills(encounter))
        key(p,"duelBeastHelp",uiCopy.Shanhai.beastSkills,0,-270,256,()=>showBeastSkills(p,encounter,beasts))
    if(!encounter&&r.tactics&&r.tacticSkills)
        key(p,"duelTacticHelp",c.tactics,0,-270,256,()=>tacticGuide(p,r,r.tactics,r.tacticSkills),"jade")
    key(p,"duelUnderstood",c.ok,431,-270,250,()=>clear(p),"red")
}

// Only this draft is editable. Starting a room always uses the last
// formation that the server accepted, including on a second device.
function duelJadePanel(parent:cc.Node,r:Rules){
    const c=uiCopy.Duel,g=r.duelGear,p=veil(parent,"duelJadePanel")
    p.zIndex=185
    plaque(p,0,0,1230,680,"paper")
    text(p,c.procTitle,-326,277,490,37,ink,true)
    key(p,"duelJadeBack",c.back,480,278,177,()=>clear(p),"plain")
    text(p,fmt(c.procRules,g.pairBP/100,g.softBP/100),0,215,1160,26,teal,true)
    for(const side of [-1,1])text(p,c.procHead,side*294+158,163,232,21,faded,true)
    g.sets.forEach((s,i)=>{
        const x=i%2?294:-294,y=112-Math.floor(i/2)*69
        surface(p,x,y,569,61,i%4<2?theme.tint:theme.panel,6)
        text(p,s.name,x-226,y,92,28,ink,true)
        text(p,s.hint.replace("{value}",String(s.value)),x-40,y,275,23,faded,true,true)
        text(p,s.baseBP===s.burstBP?s.baseBP/100+"%":s.baseBP/100+"% / "+s.burstBP/100+"%",x+190,y,176,23,theme.coral,true)
    })
    text(p,fmt(c.procFoot,g.sixBP/10000,g.mixBP/10000),0,-235,1150,25,teal,true)
    text(p,c.procFinal,0,-285,1150,23,faded)
}

export function formation(parent:cc.Node,{rules:r,formation:f,mode="pvp"}:Pick<Profile,"rules"|"formation">&{mode?:"story"|"pvp"},save:(draft:Formation)=>void,cancel:()=>void,title?:string,
    teaching?:{save?:string,draw:(body:cc.Node,team:number[],cells:number[],hint:cc.Label,redraw:()=>void)=>boolean}){
    const use=uiCopy.RosterCombat,c=uiCopy.Duel,p=plate(box(parent,"duelFormation",0,0,5000,4000),theme.paper,null,0)
    back(p,cancel)
    text(p,title||c.edit,-400,298,210,42,ink,true,true)
    const hint=text(p,c.spiritEdit,-36,298,454,25,faded,false,true)
    rule(p,0,245,1360)
    const cells=f.cells.slice(),team=f.team.slice()
    const find=(id:number)=>r.heroes.find(u=>u.id===id)
    let selected=0,body:cc.Node
    key(p,"formationCopy",uiCopy.FormationCopy.open,297,298,178,()=>{
        copyParty(p,mode,team.length,r,party=>{
            team.splice(0,team.length,...party.team)
            cells.splice(0,cells.length,...party.cells)
            selected=0
            draw()
        })
    },"ink",70)
    const stepX=203,stepY=124
    const x=(cell:number)=>-382+(cell%3-1)*stepX
    const y=(cell:number)=>114-Math.floor(cell/3)*stepY
    ;[c.rear,c.middle,c.front].forEach((v,i)=>text(p,v,x(i),203,144,25,faded,true))
    // The roster shares one surface. Only the active slot and its matching
    // portrait need a filled state, so a swap is visible on both sides.
    surface(p,311,16,742,419,theme.panel)
    surface(p,0,-286,1440,148,theme.deep,0)
    rule(p,0,-212,1440)
    if(mode==="pvp"&&r.duelGear)key(p,"duelJade",c.duelJade,186,-307,290,()=>duelJadePanel(p,r),"ink",56)
    else text(p,fmt(c.guardBrief,r.guardSeat,r.guardHits,r.guardPct),186,-305,410,22,faded)
    key(p,"duelSave",teaching?.save||c.save,550,-285,260,()=>{
        if(!fitsTeam(team)){hint.string=limitHint();hint.node.active=true;return}
        if(!validOwnership(mode,team)){
            hint.string=mode==="story"?use.limit:use.copy
            hint.node.active=true
            return
        }
        save({team,cells})
    },"red",86)
    function pick(index:number){
        if(index<0)return
        selected=index
        draw()
    }
    function move(cell:number){
        const swap=cells.indexOf(cell)
        if(swap===selected)return
        if(swap>=0)cells[swap]=cells[selected]
        cells[selected]=cell
        draw()
    }
    function draw(){
        clear(body)
        body=box(p,"duelDraft",0,0,1,1)
        const field=teamField(team)
        key(body,"duelMediumGuide",field?fmt(uiCopy.Medium.select,field.name):uiCopy.Medium.guide,
            542,298,262,()=>openFields(p,team),"jade",70)
        let destination:cc.Node
        const locate=(point:cc.Vec2)=>r.numbers.findIndex((_,j)=>
            Math.abs(x(j)-point.x)<stepX/2&&Math.abs(y(j)-point.y)<stepY/2)
        for(let cell=0;cell<r.numbers.length;cell++){
            const i=cells.indexOf(cell),on=i===selected,seat=r.numbers[cell],special=seat===r.guardSeat
            let ghost:cc.Node
            const tile=button(body,"duelCell"+cell,x(cell),y(cell),193,114,()=>{
                if(ghost)return
                if(i<0)move(cell)
                else if(!on)pick(i)
            })
            surface(tile,0,0,tile.width,tile.height,on?theme.strong:i<0?theme.deep:theme.panel,10,i<0?theme.line:undefined)
            const accent=on?paper:special?teal:faded
            text(tile,fmt(c.seat,seat),i<0?0:special?24:36,i<0?0:22,90,22,accent)
            if(special)glyph(tile,"shield",i<0?52:74,i<0?0:22,22,accent)
            if(i<0)continue
            const u=find(team[i])
            portrait(tile,u.id,-49,0,72)
            text(tile,u.name,37,-15,100,28,on?paper:ink,true)
            // A tap selects. The small swap control exchanges these two
            // slots without requiring a drag.
            if(!on){
                const swap=button(tile,"duelSwap"+cell,-68,-31,56,52,()=>move(cell))
                surface(swap,0,0,36,36,theme.tint,18).name="disc"
                glyph(swap,"swap",0,0,25,teal)
            }
            tile.on(cc.Node.EventType.TOUCH_MOVE,(e:cc.Event.EventTouch)=>{
                const touch=e.touch
                if(!ghost&&touch.getLocation().sub(touch.getStartLocation()).mag()>=10){
                    ghost=portrait(body,u.id,0,0,92)
                    ghost.zIndex=20
                    tile.opacity=124
                    destination=surface(body,0,0,tile.width,tile.height,theme.tint,10,teal,168)
                    destination.zIndex=19
                }
                if(ghost){
                    const point=body.convertToNodeSpaceAR(touch.getLocation()),dest=locate(point)
                    ghost.setPosition(point)
                    destination.active=dest>=0&&dest!==cell
                    if(destination.active)destination.setPosition(x(dest),y(dest))
                }
            })
            const drop=(e:cc.Event.EventTouch)=>{
                if(!ghost)return
                const point=body.convertToNodeSpaceAR(e.getLocation())
                clear(ghost);ghost=undefined;tile.opacity=255
                selected=i
                const dest=locate(point)
                if(dest<0||dest===cell)draw()
                else move(dest)
            }
            tile.on(cc.Node.EventType.TOUCH_END,drop)
            tile.on(cc.Node.EventType.TOUCH_CANCEL,drop)
        }
        hint.string=mode==="story"&&team.some(id=>!ownsHero(id))?
            fmt(use.borrowed,team.filter(id=>!ownsHero(id)).length):c.spiritEdit
        const compact=teaching?.draw(body,team,cells,hint,draw)
        hint.node.active=!compact
        if(!compact)r.heroes.forEach((u,i)=>{
            const row=Math.floor(i/5),col=i%5,slot=team.indexOf(u.id),on=slot===selected
            const owned=ownsHero(u.id),locked=!owned&&mode==="pvp",f=fieldFor(u.id)
            const tile=button(body,"duelHero"+u.id,311+(col-2)*147,178-row*81,145,80,()=>{
                if(slot>=0)return pick(slot)
                if(locked){hint.string=fmt(use.missing,u.name);return}
                if(!fitsTeam(team,selected,u.id)){hint.string=limitHint();return}
                team[selected]=u.id
                draw()
            })
            if(locked)tile.opacity=125
            if(on)surface(tile,0,0,tile.width,tile.height,theme.tint,10,teal)
            portrait(tile,u.id,-43,0,49)
            if(slot>=0){
                const stamp=surface(tile,-58,21,26,26,theme.strong,13)
                stamp.name="tick"
                glyph(stamp,"check",0,0,20,paper)
            }
            text(tile,u.name,26,u.passive?14:0,85,23,on?teal:ink,on||slot>=0,true)
            if(u.guard)glyph(tile,"shield",-57,-22,22,teal)
            if(u.passive){
                const badge=box(tile,"passive",26,-15,86,29)
                const tag=!owned?locked?use.locked:use.borrow:mode==="pvp"?rosterProfile().heroes[u.id].stars+"★":c[u.passive.effect]
                text(badge,f?f.name:tag,0,0,85,21,f?theme.gold:!owned?theme.coral:faded,!!f,true)
            }
        })
        const u=find(team[selected]),active=fieldFor(u.id)
        const stats=compact?"":active?fmt(uiCopy.Medium.detail,active.name,benefit(active)):
            r.spiritMax?passiveStats(u,r,undefined,true):rates(u,r)
        const trained=mode==="pvp"||r.automatic&&ownsHero(u.id)
        const build=trained?rosterProfile()?.heroes[u.id]:undefined
        const value=(n:number)=>Math.round(n*(10000+(build?.bonusBP||0))/10000)
        if(build&&(mode==="pvp"||build.bonusBP&&hint.string===c.spiritEdit))
            hint.string=fmt(use.bonus,build.stars,build.bonusBP/100)
        if(active&&!compact)hint.string=triggerHint(active)
        text(body,fmt(c.rank,u.name,active?uiCopy.Medium.job:u.guard?c.shield:u.ranged?c.ranged:c.close,value(u.maxHp),u.speed,u.ultimate,u.rage+talentRage(build)),-359,stats?-252:-285,642,25,ink,true,true)
        if(stats)statLabel(text(body,stats,-359,-307,642,24,teal,false,true),r)
        text(body,fmt(active?uiCopy.Medium.power:c.power,value(u.normalDamage),value(u.ultimateDamage)),186,-252,410,25,ink,true)
    }
    draw()
}

function join(parent:cc.Node,submit:(code:string)=>void,close:()=>void){
    const c=uiCopy.Duel
    text(parent,c.number,0,274,520,38,ink,true)
    const digits=Array.from({length:6},(_,i)=>{
        const x=(i-2.5)*86
        surface(parent,x,188,72,3,theme.line,0)
        const label=text(parent,"",x,219,72,43,teal,true)
        bodyFont(label)
        return label
    })
    let code=""
    const accept=key(parent,"duelEnter",c.enter,0,-262,510,()=>{if(code.length===6)submit(code)},"red",84)
    const refresh=()=>{
        digits.forEach((digit,i)=>digit.string=code.charAt(i))
        const ready=code.length===6
        accept.getComponent(cc.Button).interactable=ready
        accept.opacity=ready?255:122
    }
    refresh()
    for(let i=0;i<=9;i++){
        const pos=i?i-1:10
        const n=button(parent,"duelDigit"+i,(pos%3-1)*174,124-Math.floor(pos/3)*91,162,78,()=>{
            if(code.length<6){code+=i;refresh()}
        })
        surface(n,0,0,n.width,n.height,theme.panel,10)
        text(n,String(i),0,0,112,32,ink,true)
    }
    key(parent,"duelErase",c.erase,174,-149,162,()=>{code=code.slice(0,-1);refresh()},"plain")
    key(parent,"duelJoinBack",c.back,-174,-149,162,close,"plain")
}

type ArenaActions={recruit:()=>void,practice:()=>void,match:()=>void,cancel:(practice:boolean)=>void,record:()=>void,now:()=>number}
export function lobby(p:cc.Node,data:Profile,uid:string,close:()=>void,edit:()=>void,create:()=>void,enter:(code:string)=>void,cancel:()=>void,arena:ArenaActions){
    const {room,rules:r,formation:f,queue}=data,c=uiCopy.Duel,a=uiCopy.DuelPractice
    splitScreen(p)
    spotlight(p,-277,-50)
    const hero=box(p,"duelLeader",-277,-195,1,1)
    ShanhaiArt.draw(hero,f.team[0],296).catch(()=>{if(cc.isValid(hero,true))hero.active=false})
    const center=396
    const right=box(p,"duelDesk",center,0,1,1)
    let clock:cc.Label
    const exit=!room&&!queue&&back(p,close,true)
    surface(p,-277,-276,285,64,theme.deep,10,theme.line,225)
    text(p,fmt(c.id,uid.slice(-6)),-277,-276,260,25,pale)
    const info=button(p,"duelHelp",center+192,272,216,80,()=>guide(p,r))
    glyph(info,"info",-54,0,29,teal)
    text(info,c.guide,26,0,126,26,teal,true)
    if(queue){
        text(right,a.finding,0,151,562,51,ink,true)
        const gap=text(right,"",0,83,568,24,faded)
        clock=text(right,"",0,0,540,39,teal,true)
        const practice=key(right,"duelQueuePractice",a.toPractice,0,-120,392,()=>arena.cancel(true))
        key(right,"duelQueueCancel",a.cancel,0,-227,312,()=>arena.cancel(false),"plain")
        return (remaining:number)=>{
            clock.string=remaining?fmt(a.remaining,remaining):c.sync
            const now=arena.now()
            gap.string=fmt(a.onlineOnly,queue.buildGapPct[now>=queue.suggestAt?2:now>=queue.expandAt?1:0])
            practice.active=now>=queue.suggestAt
        }
    }else if(room){
        text(right,c.ready,0,155,540,56,ink,true)
        text(right,c.invitation,0,82,575,25,faded)
        const code=text(right,room.code,0,-22,570,80,teal,true)
        bodyFont(code)
        code.node.name="duelCode"
        clock=text(right,"",0,-104,500,26,faded)
        key(right,"duelCancel",c.cancelRoom,0,-231,270,cancel,"plain")
    }else{
        if(data.canDuel===false){
            const use=uiCopy.RosterCombat,profile=rosterProfile()
            text(right,c.title,0,163,560,54,theme.gold,true)
            const ready=deployable(data.owned)
            text(right,fmt(use.waiting,ready.length,f.team.length),0,90,564,27,teal,true)
            ready.forEach((id,i)=>portrait(right,id,(i-(ready.length-1)/2)*97,9,79))
            text(right,ready.length<data.owned.length?fmt(uiCopy.Medium.check,tables.channel[0].maxCasters):
                fmt(use.need,rosterRules().firstTickets),0,-76,568,25,faded,true)
            key(right,"duelRecruit",profile?.signin===0?use.signin:use.draw,0,-166,406,arena.recruit,"red")
            key(right,"duelPractice",data.hasDrill?a.resume:a.practice,0,-264,336,arena.practice)
            return ()=>{}
        }
        if(data.recordId)key(right,"duelRecord",a.record,0,192,392,arena.record,"plain",64)
        else text(right,c.badge,0,192,552,24,teal,true)
        text(right,c.title,0,127,572,58,theme.gold,true)
        const hint=data.suggestPractice?a[data.suggestion]||a.loss:c.caption
        text(right,data.queueExpired?a.expired:hint,0,66,574,25,faded)
        const lineup=button(right,"duelEdit",0,-9,574,90,edit)
        surface(lineup,0,0,lineup.width,lineup.height,theme.panel,12)
        f.team.forEach((id,i)=>portrait(lineup,id,-236+i*76,0,66))
        text(lineup,c.arrange,172,0,136,27,teal,true)
        glyph(lineup,"arrow",253,0,23,teal)
        const field=teamField(f.team)
        text(right,field?fmt(uiCopy.Medium.summary,field.name,c.balance):c.balance,0,-87,578,23,faded)
        key(right,"duelPractice",data.hasDrill?a.resume:a.practice,-150,-166,274,arena.practice)
        key(right,"duelMatch",a.match,150,-166,274,arena.match,"red")
        key(right,"duelCreate",c.create,150,-263,274,create,"ink")
        key(right,"duelJoin",c.join,-150,-263,274,()=>{
            exit.active=info.active=right.active=false
            const n=box(p,"duelKeypad",center,0,1,1)
            join(n,enter,()=>{clear(n);exit.active=info.active=right.active=true})
        },"ink")
    }
    return (remaining:number)=>{if(clock)clock.string=fmt(c.hold,remaining)}
}

// The previous combat snapshot, not the editable lobby preset, owns the
// five seats. Re-picking two people replaces the proposed swap in full.
export function adjustDuel(parent:cc.Node,read:()=>Profile,lock:(cells:number[],spirit:number)=>void,leave:()=>void){
    const {room,rules}=read(),c=uiCopy.Duel,a=uiCopy.DuelPractice
    const units=room.battle.units.filter(u=>room.side===0?u.id>0:u.id<0)
    const original=units.map(u=>u.cell),start=room.battle.spirits[room.side]
    const team=units.map(u=>Math.abs(u.id)),field=teamField(team)
    let selected=-1,body:cc.Node,cells=original.slice(),locked=false
    const p=veil(parent,"duelAdjustment")
    surface(p,0,0,1220,672,theme.paper,20)
    text(p,a.adjust,-310,277,517,42,ink,true,true)
    const clock=text(p,"",298,277,525,30,theme.coral,true)
    text(p,a.adjustHint,0,211,1148,26,teal,true,true)
    text(p,a.adjustTimeout,0,-196,1040,22,faded)
    key(p,"duelDecline",c.return,-452,-264,204,leave,"plain",75)
    function draw(){
        clear(body)
        body=box(p,"duelAdjustDraft",0,0,1,1)
        const changed=cells.some((v,i)=>v!==original[i])
        rules.numbers.forEach((seat,cell)=>{
            const index=cells.indexOf(cell),u=units[index],on=selected===index&&!!u
            const x=-272+(cell%3-1)*209,y=114-Math.floor(cell/3)*111
            const tile=button(body,"duelAdjustCell"+cell,x,y,197,99,()=>{
                if(!u||locked)return
                if(selected>=0&&selected!==index){
                    cells=original.slice()
                    cells[index]=original[selected]
                    cells[selected]=original[index]
                    selected=-1
                }else selected=on?-1:index
                draw()
            })
            const swapped=changed&&u&&original[index]!==cell
            surface(tile,0,0,197,99,on?theme.strong:swapped?theme.tint:u?theme.panel:theme.paper,10,swapped?teal:theme.line)
            text(tile,fmt(c.seat,seat),u?36:0,u?19:0,93,22,on?paper:faded)
            if(u){
                portrait(tile,Math.abs(u.id),-54,0,68)
                text(tile,u.name,36,-17,108,26,on?paper:ink,true)
            }
        })
        const m=uiCopy.Medium
        surface(body,327,0,499,322,theme.panel)
        text(body,field?fmt(m.select,field.name):m.free,327,100,455,35,theme.gold,true)
        text(body,field?triggerHint(field):m.none,327,38,457,24,teal,true)
        const desc=text(body,field?benefit(field):fmt(m.limitTitle,tables.channel[0].maxCasters),327,-26,448,24,ink)
        desc.enableWrapText=true
        desc.node.height=64
        key(body,"duelAdjustGuide",m.guide,327,-105,235,()=>openFields(p,team),"ink",69)
        if(locked){
            text(body,a.adjustWait,264,-264,550,31,teal,true)
        }else{
            key(body,"duelAdjustReset",a.keep,0,-264,190,()=>{
                selected=-1
                cells=original.slice()
                draw()
            },"ink",75)
            key(body,"duelAdjustLock",a.adjustLock,384,-264,356,()=>lock(cells.slice(),start),"red",82)
        }
    }
    draw()
    return (seconds:number)=>{
        const v=read().room.again
        if(!v)return
        clock.string=fmt(a.adjustClock,seconds,v.locked[1-room.side]?a.rivalReady:a.rivalEditing)
        if(v.mine&&!locked){
            cells=v.mine.cells.slice()
            selected=-1
            locked=true
            draw()
        }
    }
}

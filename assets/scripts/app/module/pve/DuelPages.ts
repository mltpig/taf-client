import {splitScreen,spotlight,pale} from "../main/HomeUi"
import {copyParty} from "./FormationCopy"
import ShanhaiArt from "./ShanhaiArt"
import {bodyFont,box,button,paperCut,plaque,surface,text,theme} from "./BrushUi"
import {plate,portrait} from "./AtlasUi"
import {glyph} from "./BrushGlyph"
import {uiCopy,formatCopy as fmt} from "./ModuTables"
import type {Formation,Profile,Rules,Spirit,Unit} from "./DuelService"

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
    if(onArt)surface(n,0,0,145,66,paper,10,undefined,242)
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
function spirits(parent:cc.Node,r:Rules,draft?:{team:number[],active:Spirit,pick:(spirit:Spirit)=>void}){
    if(parent.getChildByName("duelSpirits"))return
    const c=uiCopy.Duel,p=veil(parent,"duelSpirits",168)
    plaque(p,0,0,1248,676,"paper")
    text(p,c.spiritTitle,-497,294,192,38,ink,true,true)
    text(p,draft?c.spiritPick:c.passiveGuard,24,294,814,24,faded,false,true)
    text(p,fmt(c.spiritHelp,r.spiritMax),0,-300,1170,23,faded)
    key(p,"duelSpiritBack",c.back,534,294,136,()=>clear(p),"plain",72)
    const icons={block:"shield",dodge:"wind",immune:"plum",crit:"sword"}
    r.spirits.forEach((s,i)=>{
        const name="duelSpirit"+s.id,on=draft?.active.id===s.id,x=i%2?303:-303,y=i<2?128:-135
        const card=draft?button(p,name,x,y,590,249,()=>{clear(p);draft.pick(s)}):box(p,name,x,y,590,249)
        surface(card,0,0,590,249,on?theme.tint:paper,12,on?teal:undefined)
        glyph(card,icons[s.effect],-257,91,31,teal)
        text(card,s.name,-181,91,106,29,ink,true,true)
        text(card,fmt(c.spiritBoost,c[s.effect],s.bonus),-8,91,196,25,teal,true)
        const heroes=r.heroes.filter(u=>u.passive?.effect===s.effect)
        const party=draft?heroes.filter(u=>draft.team.includes(u.id)):heroes
        text(card,fmt(draft?c.spiritParty:c.spiritRoster,party.length),170,91,135,23,faded)
        if(draft)glyph(card,on?"check":"arrow",257,91,30,teal)
        rule(card,0,60,546)
        const step=Math.min(41,174/heroes.length)
        heroes.forEach((u,j)=>{
            const cy=-31+((heroes.length-1)/2-j)*step,active=!!draft&&party.includes(u)
            if(active)glyph(card,"check",-264,cy,22,teal)
            text(card,fmt(c.spiritUnit,u.name,u.passive.name),-165,cy,160,22,active?teal:ink,active,true)
                .node.name="duelSpiritUnit"+u.id
            text(card,u.passive.hint,102,cy,348,22,active?teal:faded,active,true)
                .node.name="duelSpiritHint"+u.id
        })
    })
}
export type Encounter={name:string,mechanic:string,hint:string,tip:string}
export function guide(parent:cc.Node,r:Rules,encounter?:Encounter){
    if(parent.getChildByName("duelGuide"))return
    const c=uiCopy.Duel,p=veil(parent,"duelGuide",168)
    surface(p,0,0,1200,672,paper,16)
    text(p,encounter?fmt(c.vs,encounter.name,encounter.mechanic):c.guide,-285,278,542,40,ink,true,true)
    text(p,fmt(c.energy,r.startMana,r.manaGain,r.manaMax),301,278,520,24,faded)
    text(p,encounter?fmt(uiCopy.Shanhai.counter,encounter.hint,encounter.tip):c.guideIntro,0,218,1112,26,teal,true,true)
    surface(p,0,91,1136,148,theme.paper)
    rule(p,0,91,1088)
    r.skills.forEach((s,i)=>{
        const a=box(p,"explain"+s.id,i%2?281:-281,i<2?128:54,546,72)
        text(a,s.name,-230,0,68,26,ink,true)
        text(a,fmt(c.cost,s.cost),-160,0,62,23,teal)
        text(a,s.hint,74,0,379,23,ink,false,true)
    })
    const hints=[fmt(encounter?uiCopy.Shanhai.order:c.speed,r.rageAttack,r.rageHit,r.rageMax),fmt(c.guard,r.guardSeat,r.guardHits,r.guardPct)]
    if(r.critDamagePct)hints.push(r.spiritMax?fmt(c.spiritHelp,r.spiritMax):c.avoidance,fmt(c.impact,r.critDamagePct,r.blockReductionPct))
    hints.push(fmt(encounter?uiCopy.Shanhai.pace:c.pace,r.firstSeconds,r.turnSeconds,r.missLimit),fmt(c.ruleLimit,r.roundLimit))
    hints.forEach((h,i)=>text(p,h,0,-18-i*(hints.length>4?37:53),1112,23,i===hints.length-2?ink:faded,false,true))
    if(r.spiritMax)key(p,"duelPassiveHelp",c.passiveHelp,-433,-270,249,()=>spirits(p,r),"plain")
    key(p,"duelUnderstood",c.ok,431,-270,250,()=>clear(p),"red")
}

// Only this draft is editable. Starting a room always uses the last
// formation that the server accepted, including on a second device.
export function formation(parent:cc.Node,{rules:r,formation:f,mode="pvp"}:Pick<Profile,"rules"|"formation">&{mode?:"story"|"pvp"},save:(draft:Formation)=>void,cancel:()=>void,title?:string,
    teaching?:{save?:string,draw:(body:cc.Node,team:number[],cells:number[],hint:cc.Label,redraw:()=>void)=>boolean}){
    const c=uiCopy.Duel,p=plate(box(parent,"duelFormation",0,0,5000,4000),theme.paper,null,0)
    let spirit=r.spirits?.find(s=>s.id===(f.spirit||r.defaultSpirit))
    back(p,cancel)
    text(p,title||c.edit,-400,298,210,42,ink,true,true)
    const hint=text(p,spirit?c.spiritEdit:c.editing,spirit?-36:70,298,spirit?448:655,25,faded,false,true)
    rule(p,0,245,1360)
    const cells=f.cells.slice(),team=f.team.slice()
    const find=(id:number)=>r.heroes.find(u=>u.id===id)
    let selected=0,body:cc.Node
    key(p,"formationCopy",uiCopy.FormationCopy.open,spirit?297:532,298,178,()=>{
        copyParty(p,mode,team.length,r,party=>{
            team.splice(0,team.length,...party.team)
            cells.splice(0,cells.length,...party.cells)
            if(party.spirit)spirit=r.spirits.find(s=>s.id===party.spirit)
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
    surface(p,311,16,742,419,paper)
    surface(p,0,-286,1440,148,paper,0)
    rule(p,0,-212,1440)
    text(p,fmt(c.guardBrief,r.guardSeat,r.guardHits,r.guardPct),186,-305,410,22,faded)
    key(p,"duelSave",teaching?.save||c.save,550,-285,260,()=>save(spirit?{team,cells,spirit:spirit.id}:{team,cells}),"red",86)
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
        if(spirit){
            const picker=button(body,"duelSpiritMenu",544,298,272,76,()=>{
                spirits(p,r,{team,active:spirit,pick:s=>{spirit=s;draw()}})
            })
            surface(picker,0,0,272,68,theme.tint,10)
            text(picker,fmt(c.spirit,spirit.name),-18,0,208,27,teal,true)
            glyph(picker,"arrow",102,0,27,teal)
        }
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
            surface(tile,0,0,tile.width,tile.height,on?teal:i<0?theme.paper:paper,10,i<0?theme.line:undefined)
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
        const compact=teaching?.draw(body,team,cells,hint,draw)
        hint.node.active=!compact
        if(!compact)r.heroes.forEach((u,i)=>{
            const row=Math.floor(i/4),col=i%4,slot=team.indexOf(u.id),on=slot===selected
            const tile=button(body,"duelHero"+u.id,311+(col-1.5)*182,178-row*81,178,80,()=>{
                if(slot>=0)return pick(slot)
                team[selected]=u.id
                draw()
            })
            if(on)surface(tile,0,0,178,80,theme.tint,10,teal)
            portrait(tile,u.id,-47,0,58)
            if(slot>=0){
                const stamp=surface(tile,-65,21,29,29,teal,15)
                stamp.name="tick"
                glyph(stamp,"check",0,0,21,paper)
            }
            text(tile,u.name,38,u.passive?14:0,91,24,on?teal:ink,on||slot>=0,true)
            if(u.guard)glyph(tile,"shield",-68,-22,24,teal)
            if(u.passive){
                const match=spirit?.effect===u.passive.effect
                const badge=box(tile,"passive",35,-15,86,29)
                text(badge,c[u.passive.effect],0,0,86,21,match?teal:faded,match,true)
                if(match)glyph(badge,"up",17,0,18,teal)
            }
        })
        const u=find(team[selected])
        const stats=compact?"":spirit?passiveStats(u,r,spirit,true):rates(u,r)
        text(body,fmt(c.rank,u.name,u.guard?c.shield:u.ranged?c.ranged:c.close,u.maxHp,u.speed,u.ultimate),-359,stats?-252:-285,642,25,ink,true,true)
        if(stats)statLabel(text(body,stats,-359,-307,642,24,teal,false,true),r)
        text(body,fmt(c.power,u.normalDamage,u.ultimateDamage),186,-252,410,25,ink,true)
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
        surface(n,0,0,n.width,n.height,theme.paper,10)
        text(n,String(i),0,0,112,32,ink,true)
    }
    key(parent,"duelErase",c.erase,174,-149,162,()=>{code=code.slice(0,-1);refresh()},"plain")
    key(parent,"duelJoinBack",c.back,-174,-149,162,close,"plain")
}

const illustrationKey="modu.duel.illustrations.1"
export function illustrations(){
    try{return cc.sys.localStorage.getItem(illustrationKey)==="on"}catch(_){return false}
}

type ArenaActions={practice:()=>void,match:()=>void,cancel:(practice:boolean)=>void,record:()=>void,now:()=>number}
export function lobby(p:cc.Node,data:Profile,uid:string,close:()=>void,edit:()=>void,create:()=>void,enter:(code:string)=>void,cancel:()=>void,arena:ArenaActions){
    const {room,rules:r,formation:f,queue}=data,c=uiCopy.Duel,a=uiCopy.DuelPractice
    splitScreen(p)
    spotlight(p,-324,0)
    const hero=box(p,"duelLeader",-324,-145,1,1)
    ShanhaiArt.draw(hero,f.team[0],296).catch(()=>{if(cc.isValid(hero,true))hero.active=false})
    const center=396
    const right=box(p,"duelDesk",center,0,1,1)
    let clock:cc.Label
    const exit=!room&&!queue&&back(p,close,true)
    text(p,fmt(c.id,uid.slice(-6)),-324,-274,480,25,pale)
    const info=button(p,"duelHelp",center+192,272,216,80,()=>guide(p,r))
    glyph(info,"info",-54,0,29,teal)
    text(info,c.guide,26,0,126,26,teal,true)
    const toggle=button(p,"duelPortraits",center-172,272,250,80,()=>{
        try{cc.sys.localStorage.setItem(illustrationKey,illustrations()?"off":"on")}catch(_){}
        refresh()
    })
    text(toggle,c.illustrations,-45,0,129,26,ink,true)
    const switchMark=box(toggle,"switch",64,0,80,42)
    const off=surface(switchMark,0,0,80,42,faded,21),enabled=surface(switchMark,0,0,80,42,teal,21)
    off.name="off"
    enabled.name="on"
    const handle=surface(switchMark,0,0,30,30,paper,15)
    const state=text(switchMark,"",0,0,32,21,paper,true)
    const refresh=()=>{
        const on=illustrations()
        state.string=on?uiCopy.Hunt.portraitsOn:uiCopy.Hunt.portraitsOff
        state.node.x=on?-15:15
        handle.x=on?19:-19
        enabled.active=on
        off.active=!on
    }
    refresh()
    if(queue){
        text(right,a.finding,0,151,562,51,ink,true)
        text(right,a.onlineOnly,0,83,566,25,faded)
        clock=text(right,"",0,0,540,39,teal,true)
        const practice=key(right,"duelQueuePractice",a.toPractice,0,-120,392,()=>arena.cancel(true))
        key(right,"duelQueueCancel",a.cancel,0,-227,312,()=>arena.cancel(false),"plain")
        return (remaining:number)=>{
            clock.string=remaining?fmt(a.remaining,remaining):c.sync
            practice.active=arena.now()>=queue.suggestAt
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
        if(data.recordId)key(right,"duelRecord",a.record,0,192,392,arena.record,"plain",64)
        else text(right,c.badge,0,192,552,24,teal,true)
        text(right,c.title,0,127,572,58,ink,true)
        const hint=data.suggestPractice?a[data.suggestion]||a.loss:c.caption
        text(right,data.queueExpired?a.expired:hint,0,66,574,25,faded)
        const lineup=button(right,"duelEdit",0,-9,574,90,edit)
        surface(lineup,0,0,lineup.width,lineup.height,theme.paper,12)
        f.team.forEach((id,i)=>portrait(lineup,id,-236+i*76,0,66))
        text(lineup,c.arrange,172,0,136,27,teal,true)
        glyph(lineup,"arrow",253,0,23,teal)
        const spirit=r.spirits?.find(s=>s.id===(f.spirit||r.defaultSpirit))
        text(right,spirit?fmt(c.spiritHome,spirit.name,c[spirit.effect],spirit.bonus):c.balance,0,-87,578,23,faded)
        key(right,"duelPractice",data.hasDrill?a.resume:a.practice,-150,-166,274,arena.practice)
        key(right,"duelMatch",a.match,150,-166,274,arena.match,"red")
        key(right,"duelCreate",c.create,150,-263,274,create,"ink")
        key(right,"duelJoin",c.join,-150,-263,274,()=>{
            exit.active=toggle.active=info.active=right.active=false
            const n=box(p,"duelKeypad",center,0,1,1)
            join(n,enter,()=>{clear(n);exit.active=toggle.active=info.active=right.active=true})
        },"ink")
    }
    return (remaining:number)=>{if(clock)clock.string=fmt(c.hold,remaining)}
}

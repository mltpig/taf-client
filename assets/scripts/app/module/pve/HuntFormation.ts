import {tables,uiCopy,formatCopy as fmt} from "./ModuTables"
import {plate,portrait} from "./AtlasUi"
import {box,button,picture,text} from "./BrushUi"
import {glyph} from "./BrushGlyph"
import {sweep} from "./BrushPreview"
import {paperActor,preparePaper} from "./HuntPaper"

type Formation={team:number[],cells:number[]}
const key="modu.hunt.formation.1"
const ink="#112F33",red="#A53121",teal="#176550",gold="#F3CC81",ivory="#FFF0CB",paper="#FFF6DD"
const unit=(id:number)=>tables.units.find(u=>u.id===id)
const recommended=()=>tables.board[0].defaultCells.slice()

// Cells are indexed by team slot. Discard both arrays if a saved party is stale.
export function loadFormation(main:number[]):Formation{
    const count=tables.progression.starters.length
    const unique=(a:number[])=>Array.isArray(a)&&a.length===count&&new Set(a).size===count
    try{
        const value=JSON.parse(cc.sys.localStorage.getItem(key)) as Formation
        if(value&&unique(value.team)&&value.team.every(id=>unit(id))&&unique(value.cells)&&
            value.cells.every(i=>Number.isInteger(i)&&i>=0&&i<9))return value
    }catch(_){}
    const team=Array.from(new Set(main.concat(tables.progression.starters))).filter(id=>unit(id)).slice(0,count)
    return {team,cells:recommended()}
}

function remove(n:cc.Node){n.active=false;n.removeFromParent();n.destroy()}
function sheet(parent:cc.Node,name:string,title:string,back:string,close:()=>void){
    const p=plate(box(parent,name,0,0,6000,4000),ink,null,0)
    p.addComponent(cc.BlockInputEvents)
    picture(p,"plainXuan",0,0,3000,1500)
    picture(p,"inkScroll/river5",0,0,1780,1010).opacity=49
    glyph(button(p,back,-633,291,100,88,close),"back",0,0,51,ink)
    text(p,title,-435,291,276,48,red,true)
    return p
}
function action(p:cc.Node,id:string,label:string,x:number,y:number,w:number,color:string,fn:()=>void){
    const n=sweep(button(p,id,x,y,w,80,()=>{if(n.activeInHierarchy)fn()}),color)
    text(n,label,0,0,w-32,30,color===ink?gold:ivory,true)
    return n
}

function roster(p:cc.Node,team:number[],index:number,pick:(id:number)=>void){
    const c=uiCopy.Formation
    const page=sheet(p,"formationRoster",c.roster,"formationRosterBack",()=>remove(page))
    const target=unit(team[index])
    text(page,fmt(c.replace,target.name),-14,291,521,30,ink,true)
    text(page,c.hint,460,291,373,25,teal,true)
    tables.units.forEach((u,i)=>{
        const active=team.includes(u.id),current=team[index]===u.id
        const pair=tables.progression.pairs.find(([a,b])=>u.id===a||u.id===b)
        const partner=pair&&unit(pair[0]===u.id?pair[1]:pair[0])
        const canPair=partner&&team.some((id,k)=>id===partner.id&&k!==index)
        const x=(i%5-2)*262,y=155-Math.floor(i/5)*132
        const tile=button(page,"formationHero"+u.id,x,y,251,120,()=>{
            if(active||!page.activeInHierarchy)return
            remove(page)
            pick(u.id)
        })
        plate(tile,current?teal:active?ink:paper,active?gold:canPair?teal:"#AD9568",7,238)
        portrait(tile,u.id,-73,14,76)
        text(tile,u.name,44,30,137,31,active?ivory:ink,true)
        text(tile,fmt(c.speed,c[u.role],u.speed),44,-3,145,22,active?gold:u.role==="melee"?red:teal,true)
        const sub=current?c.current:active?c.active:canPair?fmt(c.next,pair[2]):
            partner?fmt(c.link,partner.name):u.ultimate
        text(tile,sub,0,-37,224,22,active?gold:canPair?teal:ink,true)
    })
}

type Finger={id:number,cell:number,start:cc.Vec2,ghost?:cc.Node}
export function openFormation(parent:cc.Node,source:Formation,locked:boolean,
        done:(value:Formation,play:boolean,saved:boolean)=>void){
    if(parent.getChildByName("formationPanel"))return
    const c=uiCopy.Formation,team=source.team.slice()
    let cells=source.cells.slice(),selected=-1,finger:Finger
    const p=sheet(parent,"formationPanel",c.title,"formationBack",()=>remove(p))
    const help=text(p,locked?c.locked:c.guide,70,291,694,26,ink,true)
    const bonds=text(p,"",-350,-212,590,27,teal,true)
    bonds.node.name="formationBonds"
    text(p,c.tip,350,-212,597,24,ink,true)
    const pitchX=199,pitchY=113
    const x=(i:number)=>-350+(i%3-1)*pitchX
    const y=(i:number)=>105-Math.floor(i/3)*pitchY
    const slots:cc.Node[]=[]
    const role=(n:cc.Node,name:string,kind:string,speed:number,highlight=false)=>{
        text(n,name,42,17,91,26,highlight?ivory:ink,true)
        text(n,fmt(c.speed,c[kind],speed),42,-18,103,20,highlight?gold:kind==="melee"?red:teal,true)
    }
    const allies=sweep(box(p,"allies",-350,204,566,60),teal)
    text(allies,c.self,0,0,239,29,ivory,true)
    text(allies,c.back,-197,0,116,22,ivory)
    text(allies,c.front,197,0,116,22,ivory)
    const markers=[c.upper,c.center,c.lower]
    markers.forEach((name,row)=>text(p,name,0,y(row*3),93,27,ink,true))
    for(let i=0;i<9;i++){
        const cell=box(p,"formationCell"+i,x(i),y(i),191,104)
        slots.push(cell)
        if(!locked)wire(cell,i)
    }
    // The boss owns the whole opposite bank. Its lane still determines
    // which ally takes the opening blow, so show it beside the speed.
    const foe=tables.enemies[0]
    const banner=sweep(box(p,"enemies",350,204,566,60),red)
    text(banner,fmt(uiCopy.Hunt.boss,foe.name),0,0,239,29,ivory,true)
    text(banner,markers[Math.floor(foe.cell/3)],-197,0,116,22,ivory)
    text(banner,fmt(c.speed,c[foe.role],foe.speed),197,0,126,22,ivory)
    const stand=box(p,"formationEnemy"+foe.cell,350,23,566,260)
    const base=sweep(box(p,"foeSkill",350,-146,337,52),ink)
    text(base,foe.ultimate,0,0,289,27,gold,true)
    preparePaper().then(()=>{
        if(cc.isValid(stand,true)&&stand.activeInHierarchy)paperActor(stand,foe.skin,stand.height)
    }).catch(()=>{
        if(cc.isValid(stand,true))glyph(stand,"boss",0,0,100,red)
    })
    const change=action(p,"formationChange",c.change,551,291,181,teal,()=>{
        if(selected<0||finger||locked||p.getChildByName("formationRoster"))return
        roster(p,team,selected,id=>{
            team[selected]=id
            refresh()
        })
    })
    function refresh(message?:string){
        const chosen=unit(team[selected])
        change.active=!locked&&!!chosen
        help.string=message||(locked?c.locked:chosen?fmt(c.selected,chosen.name,c[chosen.role],chosen.speed):c.guide)
        const pairs=tables.progression.pairs.filter(([a,b])=>team.includes(a)&&team.includes(b))
        bonds.string=pairs.length?fmt(c.bonds,pairs.map(pair=>pair[2]).join(c.join)):c.alone
        slots.forEach((tile,i)=>{
            const old=tile.getChildByName("piece")
            if(old)remove(old)
            const n=box(tile,"piece",0,0,191,104)
            const k=cells.indexOf(i)
            if(k===-1){
                plate(n,"#C4D8BE",teal,6,chosen?161:70)
                if(!locked)glyph(n,"plus",0,0,chosen?31:21,teal).opacity=chosen?215:90
                return
            }
            const u=unit(team[k]),active=k===selected
            plate(n,active?teal:paper,active?gold:teal,6,244)
            portrait(n,u.id,-47,0,79)
            role(n,u.name,u.role,u.speed,active)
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
    function commit(play:boolean){
        if(locked||finger||p.getChildByName("formationRoster"))return
        const value={team,cells}
        let saved=true
        try{cc.sys.localStorage.setItem(key,JSON.stringify(value))}catch(_){saved=false}
        remove(p)
        done(value,play,saved)
    }
    if(locked){
        action(p,"formationReturn",c.backAction,0,-290,220,ink,()=>remove(p))
    }else{
        text(p,c.scope,-425,-290,446,24,ink,true)
        action(p,"formationReset",c.reset,-48,-290,232,ink,()=>{
            if(finger)return
            cells=recommended()
            selected=-1
            refresh(c.restore)
        })
        action(p,"formationSave",c.save,215,-290,236,teal,()=>commit(false))
        action(p,"formationGo",c.ready,510,-290,277,red,()=>commit(true))
    }
    refresh()
}

import {tables,uiCopy,formatCopy} from "./ModuTables"
import { figureDistance2 } from "./InkTerrace"
import {TRAINED} from "./BrushGrowth"
import BrushScene from "./BrushScene"
import { trials, WAVES } from "./BrushTypes"
import {stops} from "./BrushWorkshop"
import { school } from "./BrushSchools"
import { glyph } from "./BrushGlyph"
import { chapterStrip, sealIcon } from "./BrushHud"
import { hearts, waveTrail, gateArrow } from "./BrushSignals"
import { formation } from "./BrushBalance"
import {caption, chooseTeam, plate, towerPortrait as portrait, rememberSelection, tone} from "./AtlasUi"
import RosterDraw from "./RosterDraw"
import { box, button, picture, plaque, text, theme } from "./BrushUi"
import { key, lines } from "./BrushSheets"
import HeroManager from "../../manager/HeroManager"
const {white:cream,coral:pink,ink,red,strong:green,gold:sand,deep}=theme
function panel(n:cc.Node,kind:"paper"|"ink"|"red"|"jade"="ink"){
    plaque(n,0,0,n.width,n.height,kind)
    return n
}
const onPaper=(p:cc.Vec2)=>p.x>=-711&&p.x<=275&&p.y>=-229&&p.y<=277
const d2=(a:{x:number,y:number},b:cc.Vec2)=>(a.x-b.x)**2+(a.y-b.y)**2
const cost=(n:number)=>n>0?formatCopy(uiCopy.BrushAtelier.cost, n):uiCopy.BrushAtelier.cost2
const hero=(id:number)=>HeroManager.getHeroDataById(String(id))
type Finger={id:number,start:cc.Vec2,slot:number,drag:boolean}
/** One draft of the battle plan. The workshop owns all transactions. */
export default class BrushAtelier {
    private root:cc.Node
    private side:cc.Node
    private note:cc.Label
    private top:cc.Node
    private pad:cc.Node
    private change:cc.Node
    private spots:cc.Vec2[]=[]
    private gates:cc.Vec2[]=[]
    private goalFlag:cc.Node
    private silver:cc.Label
    private life:(life:number)=>void
    private choices:cc.Node
    private repair:cc.Node
    private guide:cc.Node
    private portrait:cc.Node
    private panel:cc.Node
    private disposed=false
    private slot:number=null
    private finger:Finger
    private w=this.s.workshop
    private trial=trials.find(t=>t.id===this.s.plan.trial)
    constructor(private s:BrushScene,parent:cc.Node) {
        this.root=box(parent,"BrushAtelier",0,0,6000,4000)
        this.root.zIndex=27000
        this.root.addComponent(cc.BlockInputEvents)
        const world=box(this.root,"paperSpace",0,0,1,1)
        this.wire(box(world,"brushWorkPaper",-218,24,986,506))
        const clip=box(world,"boundary",-218,24,986,506)
        clip.addComponent(cc.Mask)
        this.guide=box(clip,"guide",218,-24,1,1)
        const routes=box(this.guide,"brushEntries",0,0,1,1).addComponent(cc.Graphics)
        const seen=new Set<string>()
        for(const row of formation(s.plan,s.paths,this.w.next)){
            if(row.id===tables.balance.cargo||row.tag==="letter"||row.tag==="skiff")continue
            const a=s.point(row.path,0),b=s.point(row.path,1)
            const id=a.x+","+a.y
            if(seen.has(id))continue
            seen.add(id)
            this.gates.push(a)
            gateArrow(routes,a,b,46)
            const mark=glyph(this.guide,"flag",a.x,a.y+24,38,red)
            if(a.x>b.x)mark.scaleX=-1
        }
        this.choices=box(this.guide,"hireTargets",0,0,1,1)
        const top=this.top=box(this.root,"handHeader",0,0,1440,78)
        this.pad=box(this.root,"hand",0,0,1440,144)
        const hull=panel(box(top,"hull",-507,0,385,74))
        picture(hull,"lamp",-152,-2,34,68)
        this.life=hearts(hull,-56,0,true)
        glyph(hull,"coin",55,0,36,sand)
        this.silver=caption(hull,"",117,0,84,31,sand,true)
        const {wave,trail}=chapterStrip(top,"tide",this.trial?this.trial.name:s.title)
        wave.string=formatCopy(uiCopy.BrushAtelier.create,this.w.next,WAVES)
        trail(this.w.next)
        const exit=button(top,"brushWorkExit",646,0,97,89,()=>this.modal(true))
        sealIcon(exit,"rim",0,0,74,deep)
        glyph(exit,"back",0,0,40,cream)
        const tools=button(top,"brushWorkHelp",556,0,83,84,()=>this.modal(false))
        sealIcon(tools,"rim",0,0,74,deep)
        glyph(tools,"info",0,0,44,cream)
        this.change=panel(button(top,"brushWorkTeam",402,0,190,78,()=>{
            if(this.panel||this.finger||s.started)return
            chooseTeam(this.root,s.plan.team,team=>{
                if(team.every((id,i)=>id===s.plan.team[i]))return
                s.plan.team=team
                s.leave(true)
            },!!s.heroes.length,RosterDraw.towerViewer)
        }))
        glyph(this.change,"swap",-43,0,42,sand)
        text(this.change,uiCopy.BrushAtelier.create2,20,0,84,32,cream,true)
        this.repair=panel(button(top,"brushRepair",402,0,196,82,()=>{
            if(this.finger)return
            const err=this.w.repair()
            if(err)this.warn(err)
            else this.reset(uiCopy.BrushAtelier.create3)
        }),"jade")
        glyph(this.repair,"heart",-52,0,41,pink)
        caption(this.repair,uiCopy.BrushAtelier.create4,27,16,100,26,cream,true)
        caption(this.repair,formatCopy(uiCopy.BrushAtelier.cost, tables.progression.repair),27,-16,101,25,sand)
        this.goalFlag=box(this.root,"guardBoat",0,0,42,48)
        glyph(this.goalFlag,"shield",0,0,42,green)
        glyph(this.goalFlag,"check",0,0,26,cream)
        const slip=plaque(this.root,0,0,772,46,"paper")
        this.note=text(slip,"",0,0,735,26,ink,true)
        this.resize()
        this.refresh()
    }
    resize(){
        const {width,height}=this.s.screen
        const scale=this.root.scale=Math.min(width/1440,height/720)
        const half=height/scale/2
        const world=this.root.getChildByName("paperSpace"),canvas=this.s.canvas
        world.setScale(canvas.scaleX/scale,canvas.scaleY/scale)
        world.setPosition(canvas.x/scale,canvas.y/scale)
        this.top.y=half-46
        this.pad.y=78-half
        this.note.node.parent.y=167-half
        const p=this.s.boat
        this.goalFlag.active=!this.s.started
        this.goalFlag.setPosition(world.x+p.x*world.scaleX-86,Math.min(half-111,world.y+(p.y+57)*world.scaleY))
    }
    private actor(slot:number){return this.s.heroes.findIndex(h=>+h.pid===this.s.plan.team[slot])}
    private reset(message:string){
        this.slot=null
        this.refresh()
        this.say(message,theme.jade)
    }
    private say(message:string,tint:string){
        this.note.node.parent.active=!!message
        this.note.string=message
        this.note.node.color=tone(tint)
    }
    private warn(message:string){this.say(message,pink)}
    private hints(){
        const s=this.s,slot=this.slot
        if(slot!=null){
            const id=s.plan.team[slot]
            this.say(formatCopy(uiCopy.BrushAtelier.hints, hero(id).name, school(id).name),ink)
        }else this.say(s.wave?this.w.hint:"",ink)
    }
    private refresh(){
        this.clearGuide()
        if(this.side){this.side.active=false;this.side.destroy()}
        const s=this.s,w=this.w,n=s.heroes.length,total=s.plan.team.length
        const full=n===total,fix=s.life<tables.progression.life&&!w.repaired&&full
        const row=this.side=box(this.pad,"deck",0,0,1440,138)
        this.silver.string=String(w.silver)
        this.heroes()
        const suggest=panel(button(row,"brushSuggest",285,0,232,87,()=>{
            if(this.finger)return
            const err=w.recommend()
            if(err)this.warn(err)
            else this.reset(uiCopy.BrushAtelier.refresh)
        }),"paper")
        glyph(suggest,"team",-69,1,39,ink)
        text(suggest,uiCopy.BrushAtelier.autoArrange,21,1,133,30,ink,true)
        suggest.active=!full&&w.silver>=w.fee(0)
        const go=panel(button(row,"brushGo",561,0,278,99,()=>{
            if(this.finger)return
            const err=(!s.heroes.length&&w.recommend())||w.go()
            if(err)this.warn(err)
        }),"red")
        glyph(go,"play",-78,0,46,sand)
        text(go,n?formatCopy(uiCopy.BrushAtelier.refresh2, w.next):uiCopy.BrushAtelier.autoStart,22,1,163,36,cream,true)
        const undo=button(row,"brushUndo",94,0,99,102,()=>{
            if(this.finger)return
            if(!w.undoable){this.warn(uiCopy.BrushAtelier.refresh3);return}
            w.undo()
            this.reset(uiCopy.BrushAtelier.refresh4)
        })
        sealIcon(undo,"rim",0,0,84,deep)
        glyph(undo,"reset",0,0,50,sand)
        undo.active=n>0
        undo.opacity=w.undoable?255:115
        this.life(s.life)
        this.repair.active=fix
        this.repair.opacity=w.silver>=tables.progression.repair?255:175
        this.change.active=!s.started&&!fix
        this.placements()
        this.hints()
        if(this.slot!=null&&this.actor(this.slot)>=0)this.details(this.slot)
    }
    // Mark legal stage seats. Nothing snaps to them, so free placement remains intact.
    private placements(){
        this.choices.children.forEach(c=>c.active=false)
        this.choices.destroyAllChildren()
        this.spots=[]
        const s=this.s
        if(s.heroes.length===s.plan.team.length||this.w.silver<this.w.fee(0))return
        const world=this.root.getChildByName("paperSpace")
        const seats=s.towers.map(t=>t.pos).filter(p=>{
            const x=world.x+p.x*world.scaleX,y=world.y+p.y*world.scaleY
            return !this.w.position(p)&&(!this.goalFlag.active||Math.abs(x-this.goalFlag.x)>101||Math.abs(y-this.goalFlag.y)>46)
        })
        if(this.slot!=null)this.spots=seats
        else{
            // Spread the two initial hints across the active entrances, not table order.
            for(const gate of this.gates){
                const seat=seats.filter(p=>this.spots.every(q=>d2(p,q)>125*125))
                    .sort((a,b)=>d2(a,gate)-d2(b,gate))[0]
                if(seat)this.spots.push(seat)
                if(this.spots.length===2)break
            }
            if(!this.spots.length&&seats.length)this.spots.push(seats[0])
        }
        this.spots.forEach((p,i)=>{
            const n=sealIcon(this.choices,"brushSpot"+i,p.x,p.y+6,45,this.slot==null?deep:green)
            n.scaleY=world.scaleX/world.scaleY
            glyph(n,"plus",0,0,32,cream)
        })
    }
    private hireAt(p:cc.Vec2){
        const world=this.root.getChildByName("paperSpace")
        const x=world.x+p.x*world.scaleX,y=world.y+p.y*world.scaleY
        const mask=this.panel=box(this.root,"recruitHere",0,0,5000,4000)
        const close=()=>{mask.active=false;mask.destroy();this.panel=null}
        plate(button(mask,"spotBack",0,0,5000,4000,close),deep,null,0,110)
        const cancel=button(mask,"spotCancel",x,y,83,83,close)
        sealIcon(cancel,"spot",0,0,65,red)
        glyph(cancel,"close",0,0,41,cream)
        const ids=this.s.plan.team.map((_,i)=>i).filter(i=>this.actor(i)<0)
        const dir=y>=40?-1:1,span=ids.length*116+13
        const deck=panel(box(mask,"spotChoices",Math.max(-693+span/2,Math.min(x,693-span/2)),y+dir*119,span,138))
        ids.forEach((slot,i)=>{
            const face=button(deck,"spotHire"+slot,(i-(ids.length-1)/2)*116,0,112,130,()=>{
                close()
                const err=this.w.recruit(slot,p)
                if(err)this.warn(err)
                else this.reset(formatCopy(uiCopy.BrushAtelier.hireAt, hero(this.s.plan.team[slot]).name))
            })
            const id=this.s.plan.team[slot]
            portrait(face,id,0,15,87)
            text(face,hero(id).name,0,-41,112,24,cream,true)
        })
    }
    private heroes(){
        const s=this.s,w=this.w,n=s.heroes.length,total=s.plan.team.length
        // All recruits share one price. All deployed portraits open their own upgrade.
        const next=s.plan.team.findIndex((_,i)=>this.actor(i)<0)
        const price=next<0?w.trainCost(0):w.fee(next)
        const upgrade=s.plan.team.findIndex((_,i)=>!s.schools.branches[this.actor(i)])
        const pay=panel(button(this.side,"brushRate",-622,0,147,91,()=>{
            if(this.finger||this.panel)return
            if(next<0)this.choose(upgrade)
            else if(w.silver<price)this.warn(formatCopy(uiCopy.BrushAtelier.heroes, (price-w.silver)))
            else if(this.spots.length)this.hireAt(this.spots[0])
            else this.choose(next)
        }))
        pay.active=next>=0||upgrade>=0
        text(pay,n===total?uiCopy.BrushAtelier.train:uiCopy.BrushAtelier.recruit,0,18,109,29,cream,true)
        const color=price>w.silver?pink:sand
        glyph(pay,"coin",-29,-17,27,color)
        caption(pay,price===0?uiCopy.BrushAtelier.cost2:String(price),18,-17,61,25,color,true)
        s.plan.team.forEach((id,slot)=>{
            const index=this.actor(slot),ready=index>=0,selected=this.slot===slot
            const x=(slot-(total-1)/2)*138-253
            const card=box(this.side,"brushHire"+slot,x,0,132,139)
            this.wire(card,slot)
            const branch=ready&&s.schools.branches[index]
            const lift=selected?18:14
            sealIcon(card,"portraitBase",0,lift,106,selected?red:deep)
            const face=portrait(card,id,0,lift,94)
            plaque(card,0,-43,118,41,selected?"red":"ink")
            text(card,hero(id).name,0,-43,96,24,cream,true)
            if(!ready&&price>w.silver)face.opacity=142
            if(ready){
                const mark=sealIcon(card,"status",40,40,39,green)
                glyph(mark,branch?"star":"check",0,0,28,branch?sand:cream)
            }
        })
    }
    private details(slot:number){
        const s=this.s,index=this.actor(slot),id=s.plan.team[slot],h=hero(id),role=school(id)
        const branch=s.schools.branches[index],price=this.w.trainCost(index)
        this.note.node.parent.active=false
        const mask=this.panel=plate(box(this.root,"upgradeSheet",0,0,5000,4000),deep,null,0,213)
        mask.addComponent(cc.BlockInputEvents)
        const close=()=>{mask.active=false;mask.destroy();this.panel=null;this.slot=null}
        const page=panel(box(mask,"paper",0,0,904,464),"paper")
        picture(page,"moonAction",0,166,564,100)
        text(page,h.name+" · "+role.name,0,166,374,40,cream,true)
        glyph(button(page,"brushHeroes",381,167,94,88,()=>{close();this.refresh()}),"close",0,0,54,cream)
        portrait(page,id,-361,72,77)
        caption(page,role.desc,-46,71,516,24,ink)
        caption(page,formatCopy(uiCopy.BrushAtelier.details, this.w.silver),296,72,204,26,sand,true)
        const hint=caption(page,branch?uiCopy.BrushAtelier.details2:formatCopy(uiCopy.BrushAtelier.details3, Math.round((TRAINED-1)*100)),0,-184,806,24,pink,true)
        role.branches.forEach((b,i)=>{
            const selected=branch===i+1
            const n=button(page,"brushTrain"+(i+1),i?201:-201,-65,382,155,()=>{
                if(this.finger||branch)return
                const err=this.w.train(index,i+1)
                if(err){hint.string=err;return}
                close()
                this.reset(formatCopy(uiCopy.BrushAtelier.details4, h.name, b.name))
            })
            panel(n,selected?"jade":"ink")
            text(n,b.name,0,44,309,30,sand,true)
            text(n,selected?uiCopy.BrushAtelier.details5:branch?uiCopy.BrushAtelier.details6:formatCopy(uiCopy.BrushAtelier.details7,cost(price)),0,-44,303,24,selected?sand:pink,true)
            lines(n,b.desc,0,0,350,22,46,cream)
            if(branch&&!selected)n.opacity=166
        })
    }
    private clearGuide(){
        if(this.portrait){
            this.portrait.active=false
            this.portrait.destroy()
            this.portrait=null
        }
    }
    private point(slot:number,p:cc.Vec2,moving:boolean){
        if(!this.portrait){
            const n=this.portrait=box(this.guide,"brushGhost",0,0,1,1)
            const id=this.s.plan.team[slot],role=school(id)
            const branch=this.s.schools.branches[this.actor(slot)]
            const r=branch?role.branches[branch-1].reach:role.reach
            const g=n.addComponent(cc.Graphics)
            g.lineWidth=2
            g.strokeColor=cc.color(18,75,73,138)
            if(r>0){g.circle(0,0,r);g.stroke()}
            g.strokeColor=cc.color(142,32,16,203)
            g.ellipse(0,-24,36,9);g.stroke()
            if(moving){
                const data=hero(id)
                portrait(n,id,0,15,66).opacity=210
                this.say(data.name+" · "+role.name+" · "+(this.actor(slot)<0?cost(this.w.fee(slot)):uiCopy.BrushAtelier.point),ink)
            }
        }
        this.portrait.setPosition(p)
    }
    private choose(slot:number){
        this.slot=this.slot===slot?null:slot
        this.refresh()
    }
    private nearest(p:cc.Vec2){
        let best=43*43,slot:number
        for(const h of this.s.heroes){
            const d=figureDistance2(h.node,p)
            if(d>=best)continue
            best=d;slot=this.s.plan.team.indexOf(+h.pid)
        }
        return slot
    }
    private preview(p:cc.Vec2){
        const f=this.finger
        if(!onPaper(p)){this.clearGuide();this.hints();return}
        if(f.slot!=null)this.point(f.slot,p,true)
    }
    // The touch remains captured by the starting card when it leaves that card.
    // Cocos dispatches TOUCH_CANCEL for such a release even when the drop is valid.
    private wire(n:cc.Node,cardSlot?:number){
        const card=cardSlot!=null
        const ev=cc.Node.EventType
        const local=(e:cc.Event.EventTouch)=>this.s.canvas.convertToNodeSpaceAR(e.getLocation())
        const active=(e:cc.Event.EventTouch)=>this.finger&&this.finger.id===e.touch.getID()
        if(card)n.on("click",()=>{if(!this.finger)this.choose(cardSlot)})
        n.on(ev.TOUCH_START,(e:cc.Event.EventTouch)=>{
            if(this.finger||this.panel||!this.w.open)return
            const p=local(e)
            const slot=card?cardSlot:(this.nearest(p)??this.slot)
            this.clearGuide()
            this.finger={start:p,id:e.touch.getID(),slot,drag:false}
            if(!card)this.preview(p)
        })
        n.on(ev.TOUCH_MOVE,(e:cc.Event.EventTouch)=>{
            if(!active(e))return
            const p=local(e)
            if(d2(this.finger.start,p)>16*16)this.finger.drag=true
            if(this.finger.drag)this.preview(p)
        })
        const end=(e:cc.Event.EventTouch)=>{
            if(!active(e))return
            const f=this.finger,p=local(e)
            this.finger=null
            this.clearGuide()
            if(!this.w.open)return
            if(!onPaper(p)){
                if(card&&!f.drag&&d2(f.start,p)<24*24)this.choose(cardSlot)
                else this.refresh()
                return
            }
            const slot=f.slot
            if(slot==null){
                const seat=!f.drag&&this.spots.find(q=>d2(p,q)<34*34)
                if(seat)this.hireAt(seat)
                else this.hints()
                return
            }
            const index=this.actor(slot)
            if(!card&&index>=0&&this.nearest(p)===slot&&d2(f.start,p)<16*16){
                this.choose(slot)
                return
            }
            const error=index<0?this.w.recruit(slot,p):this.w.move(index,p)
            if(error){
                this.slot=index<0?slot:null
                this.refresh()
                this.warn(error)
            }else{
                this.reset(hero(this.s.plan.team[slot]).name+(index<0?uiCopy.BrushAtelier.end:uiCopy.BrushAtelier.end2))
                if(this.s.heroes.length===1)this.say(uiCopy.BrushAtelier.end3,theme.jade)
            }
        }
        n.on(ev.TOUCH_END,end)
        n.on(ev.TOUCH_CANCEL,end)
    }
    private modal(quit:boolean){
        if(this.finger||this.panel)return
        const n=this.panel=box(this.root,"brushWorkModal",0,0,6000,4000)
        n.addComponent(cc.BlockInputEvents)
        const g=n.addComponent(cc.Graphics)
        g.fillColor=cc.color(10,16,35,200);g.rect(-3000,-2000,6000,4000);g.fill()
        const close=()=>{n.active=false;n.destroy();this.panel=null}
        if(quit){
            const page=plaque(n,0,0,766,344,"paper")
            text(page,this.s.started?uiCopy.BrushAtelier.modal:uiCopy.BrushAtelier.modal2,0,93,650,41,sand,true)
            text(page,this.s.started?uiCopy.BrushAtelier.modal3:uiCopy.BrushAtelier.modal4,0,12,662,30,ink)
            key(page,"brushWorkLeave",this.s.started?uiCopy.BrushAtelier.modal5:uiCopy.BrushAtelier.modal6,-154,-92,262,88,()=>{
                if(!this.s.started)rememberSelection(this.s.plan)
                this.dispose()
                this.s.leave()
            })
            key(page,"brushWorkClose",uiCopy.BrushAtelier.modal7,154,-92,262,88,close,true)
            return
        }
        const page=plaque(n,0,0,1130,601,"paper")
        text(page,uiCopy.BrushAtelier.modal8,0,224,300,41,sand,true)
        hearts(page,-360,224)(this.s.life)
        plaque(page,347,224,290,49)
        waveTrail(page,347,224)(this.w.next)
        text(page,formatCopy(uiCopy.BrushAtelier.modal9, WAVES),0,163,1050,29,ink,true)
        const tips=[
            [uiCopy.BrushAtelier.modal10,uiCopy.BrushAtelier.modal11],
            [uiCopy.BrushAtelier.modal12,uiCopy.BrushAtelier.modal13],
            [uiCopy.BrushAtelier.modal14,uiCopy.BrushAtelier.modal15],
            [uiCopy.BrushAtelier.train,uiCopy.BrushAtelier.modal16],
            [uiCopy.BrushAtelier.modal17,formatCopy(uiCopy.BrushAtelier.modal18, stops.join("、"))]
        ]
        tips.forEach(([name,desc],i)=>{
            const y=99-i*51
            glyph(page,["team","map","shield","up","move"][i],-487,y,34,sand)
            text(page,name,-399,y,121,29,theme.jade,true)
            text(page,desc,93,y,825,27,ink,false,true)
        })
        text(page,this.trial?this.trial.name+" · "+this.trial.hint:formatCopy(uiCopy.BrushAtelier.modal19, tables.progression.repair),0,-154,1044,26,sand,true)
        key(page,"brushWorkClose",uiCopy.BrushAtelier.modal7,0,-223,267,80,close,true)
    }
    dispose(){
        if(this.disposed)return
        this.disposed=true
        this.finger=null
        if(!cc.isValid(this.root,true)||!cc.isValid(this.s.canvas,true))return
        this.root.active=false
        this.root.destroy()
    }
}

import {tables,uiCopy,formatCopy} from "./ModuTables"
import BrushScene from "./BrushScene"
import MonsterActor from "../../model/monster/MonsterActor"
import {art, box, button, picture, text} from "./BrushUi"

type Dot={x:number,y:number,tag:string}
type Frame={
    at:number, wave:number, life:number,
    foes:Map<number,Dot>, heroes:{x:number,y:number}[],
    threat:number, progress:number, warning:string,
    chains:number, prevented:number
}

const span=5
const brown="#342419",red="#922617",gold="#F1C684",pine="#17483D",ivory="#FFF2CF"

// This is a short spatial history, never a second simulation. Monster actors
// may leave the pool before playback, so keep only their numeric identities.
export default class BrushDiary {
    private samples:Frame[]=[]
    private ids=new WeakMap<MonsterActor,number>()
    private serial=0
    private pane:cc.Node
    private animate:()=>void

    constructor(private s:BrushScene){}

    private key(m:MonsterActor){
        let id=this.ids.get(m)
        if(!id)this.ids.set(m,id=++this.serial)
        return id
    }

    record(force=false) {
        const s=this.s,t=s.time,frames=this.samples
        const prev=frames[frames.length-1]
        const h=s.harbor
        if(!h)return
        const threat=h.active?this.key(h.active):0
        if(prev && t<prev.at+.099 && !force && s.life===prev.life &&
           prev.threat===threat && prev.chains===h.chains && prev.prevented===h.prevented)return
        if(prev&&prev.at===t)frames.pop()
        const foes=new Map<number,Dot>()
        for(const m of s.enemies){
            if(!m.isDead&&m.node)foes.set(this.key(m),{
                x:m.node.x,y:m.node.y,tag:s.field.get(m).spec.tag
            })
        }
        frames.push({at:t,wave:s.wave,life:s.life,foes,
            heroes:s.heroes.map(a=>({x:a.node.x,y:a.node.y})),
            threat,progress:h.progress,warning:s.warning,
            chains:h.chains,prevented:h.prevented})
        while(frames[0].at<t-span-1e-5)frames.shift()
    }

    replay(parent:cc.Node,onClose?:()=>void) {
        if(this.pane)return
        this.record(true)
        const frames=this.samples,s=this.s,harbor=s.harbor
        if(!frames.length){if(onClose)onClose();return}
        const start=frames[0].at, finish=frames[frames.length-1].at
        const length=finish-start,boat=harbor.boat
        const sheet=this.pane=box(parent,"brushReplayView",0,0,6000,4000)
        sheet.zIndex=30000
        sheet.addComponent(cc.BlockInputEvents)
        const dim=sheet.addComponent(cc.Graphics)
        dim.fillColor=cc.color(8,21,19,238)
        dim.rect(-3000,-2000,6000,4000);dim.fill()
        const page=picture(sheet,"paper",0,0,1350,665)
        for(const sign of [-1,1])picture(page,"inkScroll/roller",0,sign*332,1390,31).scaleY=sign
        const title=text(page,uiCopy.BrushDiary.replay,-493,283,315,39,red,true)
        const wave=text(page,"",-128,283,378,29,pine,true)
        const fire=text(page,"",329,283,420,32,red,true)
        const area=box(page,"traceMap",-135,1,986,506)
        picture(area,"plainXuan",0,0,986,506)
        picture(area,"stageFrame",0,0,1001,520)
        // Keep the recording and route positions in battle canvas coordinates.
        const layer=box(area,"tracks",218,-24,1,1)
        const paper=layer.addComponent(cc.Graphics)
        paper.strokeColor=cc.color(86,53,26,76)
        paper.lineWidth=2.2
        for(const route of harbor.routes){
            if(!route.length) continue
            paper.moveTo(route[0].x,route[0].y)
            for(let i=1;i<route.length;i++)paper.lineTo(route[i].x,route[i].y)
            paper.stroke()
        }
        picture(layer,"homeFerry",boat.x,boat.y,155,55)
        const lamp=picture(layer,"lamp",boat.x+21,boat.y+35,26,46)
        const heroNodes=s.heroes.map(h=>picture(layer,"icon/hero/"+h.data.res,0,0,58,58))
        const g=box(layer,"ink",0,0,1,1).addComponent(cc.Graphics)
        const rail=picture(page,"lacquer",512,0,271,510)
        text(rail,uiCopy.BrushDiary.replay2,0,201,233,31,gold,true)
        const message=text(rail,"",0,123,222,25,ivory,true)
        message.enableWrapText=true
        message.node.setContentSize(218,107)
        const danger=text(rail,"",0,29,232,25,gold)
        const saved=text(rail,"",0,-20,210,24,ivory)
        const act=(name:string,label:string,y:number,hot:boolean,run:()=>void)=>{
            const n=button(rail,name,0,y,207,74,run)
            art(n,hot?"confirm":"jade")
            text(n,label,0,0,181,28,ivory,true)
        }
        let current=0, clock=0, lastDraw=-1, lastTime=Date.now(), dragging=false
        const dark=cc.color(39,25,17),blood=cc.color(166,29,18),green=cc.color(13,81,70)
        const row=box(page,"brushReplayTrack",-135,-285,986,65)
        const track=row.addComponent(cc.Graphics)
        const timeLabel=text(page,"",510,-282,257,25,brown,true)
        const render=()=>{
            const t=start+clock
            while(current>0&&frames[current].at>t)current--
            while(current+1<frames.length&&frames[current+1].at<=t+1e-6)current++
            const f=frames[current],next=frames[current+1]
            const progress=next?(t-f.at)/(next.at-f.at):0
            const recent=harbor.hits.filter(h=>h.at<=t+1e-6&&h.at>=start).pop()
            const hit=recent&&t-recent.at<1
            const over=clock>=length
            const assign=(l:cc.Label,value:string)=>{if(l.string!==value)l.string=value}
            assign(title,over?uiCopy.BrushDiary.render:uiCopy.BrushDiary.replay)
            assign(wave,formatCopy(uiCopy.BrushDiary.render2, s.title, f.wave))
            assign(fire,formatCopy(uiCopy.BrushDiary.render3, f.life, tables.progression.life))
            assign(danger,f.chains?formatCopy(uiCopy.BrushDiary.render4, f.chains):f.threat?formatCopy(uiCopy.BrushDiary.render5, Math.floor(f.progress*100)):"")
            assign(saved,formatCopy(uiCopy.BrushDiary.render6, f.prevented))
            assign(message,hit?formatCopy(uiCopy.BrushDiary.render7, recent.gate, recent.source, recent.cost):
                f.warning|| (over?s.cause:uiCopy.BrushDiary.render8))
            assign(timeLabel,formatCopy(uiCopy.BrushDiary.render9, clock.toFixed(1), length.toFixed(1)))
            lamp.active=f.life>0
            heroNodes.forEach((node,i)=>{
                const h=f.heroes[i]
                node.active=!!h
                if(h)node.setPosition(h.x,h.y)
            })
            g.clear()
            f.foes.forEach((p,id)=>{
                const active=id===f.threat
                const q=next&&next.foes.get(id)
                const x=q?p.x+(q.x-p.x)*progress:p.x
                const y=q?p.y+(q.y-p.y)*progress:p.y
                const boss=p.tag==="boss"||p.tag==="captain"
                const cargo=p.tag==="letter"||p.tag==="lamp"||p.tag==="night"||p.tag==="skiff"
                const r=boss?20:13
                let dx=boat.x-x,dy=boat.y-y,px=x,py=y
                let moved=false
                g.strokeColor=active?blood:cc.color(68,39,28,152)
                g.lineWidth=active?5:3
                g.moveTo(x,y)
                for(let i=current-1;i>=0&&frames[i].at>=t-1.15;i--){
                    const prev=frames[i].foes.get(id)
                    if(!prev||Math.hypot(prev.x-px,prev.y-py)>110)break
                    if(!moved&&Math.hypot(x-prev.x,y-prev.y)>1){
                        dx=x-prev.x;dy=y-prev.y;moved=true
                    }
                    px=prev.x;py=prev.y
                    g.lineTo(px,py)
                }
                g.stroke()
                const angle=Math.atan2(dy,dx),u=Math.cos(angle)*r,v=Math.sin(angle)*r
                g.fillColor=active?blood:cargo?green:dark
                g.moveTo(x+1.4*u,y+1.4*v);g.lineTo(x-u-v,y-v+u)
                g.lineTo(x-.45*u,y-.45*v);g.lineTo(x-u+v,y-v-u);g.close();g.fill()
                if(active){
                    g.strokeColor=blood;g.lineWidth=4
                    g.moveTo(x,y);g.lineTo(boat.x,boat.y);g.stroke()
                    if(f.progress>0){
                        g.arc(x,y,r+12,Math.PI*.5,Math.PI*(.5-f.progress*2),false)
                        g.stroke()
                    }
                }
            })
            if(hit){
                g.strokeColor=blood;g.lineWidth=4
                g.circle(boat.x+21,boat.y+35,28+(t-recent.at)*26);g.stroke()
            }
            track.clear()
            track.fillColor=cc.color(127,85,48,80);track.rect(-493,-4,986,8);track.fill()
            const ratio=length?clock/length:1
            track.fillColor=green;track.rect(-493,-4,ratio*986,8);track.fill()
            track.fillColor=blood
            for(const event of harbor.hits)if(event.at>=start&&length){
                track.rect(-496+(event.at-start)/length*986,-12,6,24)
            }
            track.circle(-493+ratio*986,0,10);track.fill()
        }
        const seek=(e:cc.Event.EventTouch)=>{
            const p=row.convertToNodeSpaceAR(e.getLocation())
            clock=length*Math.min(1,Math.max(0,p.x/986+.5))
            lastTime=Date.now()
            render()
        }
        row.on(cc.Node.EventType.TOUCH_START,(e:cc.Event.EventTouch)=>{dragging=true;seek(e)})
        row.on(cc.Node.EventType.TOUCH_MOVE,seek)
        row.on(cc.Node.EventType.TOUCH_END,()=>{dragging=false})
        row.on(cc.Node.EventType.TOUCH_CANCEL,()=>{dragging=false})
        act("brushReplayAgain",uiCopy.BrushDiary.replay3,-104,false,()=>{clock=0;lastTime=Date.now();render()})
        act("brushReplayClose",uiCopy.BrushDiary.replay4,-192,true,()=>{
            if(this.pane!==sheet)return
            this.close()
            if(onClose)onClose()
        })
        // Use wall time: the game is paused and the previous battle speed may
        // be 3x. Only redraw while the track is moving.
        this.animate=()=>{
            if(!cc.isValid(sheet,true)){this.close();return}
            const now=Date.now()
            if(!dragging&&clock<length){
                clock=Math.min(length,clock+Math.max(0,Math.min(100,now-lastTime))/1000)
                if(now-lastDraw>32||clock===length){render();lastDraw=now}
            }
            lastTime=now
        }
        render()
        cc.director.on(cc.Director.EVENT_AFTER_UPDATE,this.animate,this)
    }

    private close(){
        if(this.animate)cc.director.off(cc.Director.EVENT_AFTER_UPDATE,this.animate,this)
        if(this.pane&&cc.isValid(this.pane,true)){this.pane.active=false;this.pane.destroy()}
        this.animate=null
        this.pane=null
    }
    dispose(){this.close();this.samples.length=0}
}

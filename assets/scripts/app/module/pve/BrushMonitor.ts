import {OPENING_TTK} from "./BrushBalance"
import {art, box, picture, text} from "./BrushUi"

// All values come from the battle clock. A negative measurement means
// "not observed", whereas a zero rate is a valid observation.
export interface MeterData {
    time:number
    wave:number
    waves:number
    phase:number
    title:string
    pressure:number[]
    lambda:number
    mu:number
    rho:number
    ttk:number
    samples:number
    upgrade:number
    life:number
    maxLife:number
    alive:number
    enemyLimit?:number
}

const w=494, h=352, tab=236, bar=64
const gold="#FFDA93", ivory="#FFF6D8", pine="#10504B", ink="#382719", red="#9A261A"
const stages="一二三四五六"
const valid=(n:number)=>Number.isFinite(n)&&n>=0
const pad=(n:number)=>n<10?"0"+n:String(n)
const rate=(n:number)=>valid(n)?n.toFixed(2)+" 只/秒":"待测"

function write(label:cc.Label,value:string,tint?:string){
    if(label.string!==value)label.string=value
    if(tint&&!label.node.color.equals(colors[tint]))label.node.color=colors[tint]
}
const colors:{[key:string]:cc.Color}={}

/** Opt-in observer. Only touches starting on this panel belong to the meter.
 * No battle state, time scale or input modes are modified here. */
export default class BrushMonitor {
    private root:cc.Node
    private head:cc.Node
    private panel:cc.Node
    private clock:cc.Label
    private wave:cc.Label
    private toggle:cc.Label
    private title:cc.Label
    private stage:cc.Label
    private graph:cc.Graphics
    private chartKey=""
    private incoming:cc.Label
    private throughput:cc.Label
    private load:cc.Label
    private lamps:cc.Label
    private count:cc.Label
    private growth:cc.Label
    private ttk:cc.Label
    private folded=false
    private wait=0
    private finger:{id:number,p:cc.Vec2,x:number,y:number,drag:boolean}

    static enabled(){
        return typeof window!=="undefined"&&/[?&]balance=1(?:&|$)/.test(window.location?.search||"")
    }
    constructor(private canvas:cc.Node,private read:()=>MeterData){
        if(typeof window!=="undefined"&&window.addEventListener){
            window.addEventListener("keydown",this.key,true)
            if(BrushMonitor.enabled())this.show()
        }
    }
    get visible(){return !!this.root?.active}
    private key=(e:KeyboardEvent)=>{
        if((e.key!=="F8"&&e.code!=="F8")||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return
        e.preventDefault()
        if(this.visible){
            this.root.active=false
            this.finger=null
        }else this.show()
    }
    private show(){
        if(!this.root)this.build()
        this.root.active=true
        this.resize()
        this.wait=0
    }
    private build(){
        for(const c of [pine,red,ink,ivory,gold])colors[c]=new cc.Color().fromHEX(c)
        const r=this.root=box(this.canvas,"BrushMonitor",-660,269,w,h)
        r.setAnchorPoint(0,1)
        r.zIndex=31000
        const n=this.panel=picture(r,"paper",w/2,-203,w,298)
        n.name="monitorDetails"
        this.stage=text(n,"",-151,92,166,30,red,true)
        text(n,"预设波强",-151,57,160,24,pine,true)
        this.graph=box(n,"monitorWaveform",78,48,1,1).addComponent(cc.Graphics)
        const rule=box(n,"rules",0,0,1,1).addComponent(cc.Graphics)
        rule.fillColor=cc.color(106,65,31,90)
        for(const y of [27,-51,-95])rule.rect(-227,y,454,1.5)
        for(const x of [-80,80])rule.rect(x,-41,1.4,59)
        rule.fill()
        const cell=(col:number,y:number,v:string,size:number,c=ink)=>text(n,v,col*156,y,148,size,c,true)
        cell(-1,6,"来敌 λ",25)
        cell(0,6,"清敌 μ",25)
        cell(1,6,"负荷 ρ",25)
        this.incoming=cell(-1,-26,"",26,pine)
        this.throughput=cell(0,-26,"",26,pine)
        this.load=cell(1,-26,"",29)
        this.lamps=cell(-1,-73,"",25)
        this.count=cell(0,-73,"",25)
        this.growth=cell(1,-73,"",25)
        this.ttk=text(n,"",-86,-117,279,23,ink,true)
        text(n,"目标 "+OPENING_TTK.join("–")+" 秒",141,-117,163,21,ink)

        const top=this.head=art(box(r,"monitorTab",w/2,-bar/2,w,bar),"jade")
        this.title=text(top,"战势",-169,0,122,30,gold,true)
        this.clock=text(top,"",-36,0,116,29,ivory,true)
        this.wave=text(top,"",100,0,146,26,ivory)
        this.toggle=text(top,"−",198,0,58,35,gold,true)
        this.canvas.on(cc.Node.EventType.SIZE_CHANGED,this.resize,this)
        this.wire(r)
    }
    private resize(){
        const r=this.root
        r.setContentSize(this.folded?tab:w,this.folded?bar:h)
        this.panel.active=this.clock.node.active=this.wave.node.active=!this.folded
        this.head.width=r.width
        this.head.x=r.width/2
        this.title.node.x=this.folded?-18:-169
        this.title.node.width=this.folded?144:122
        this.toggle.node.x=this.folded?73:198
        this.toggle.string=this.folded?"+":"−"
        this.move(r.x,r.y)
    }
    private move(x:number,y:number){
        const r=this.root, a=cc.winSize.width/2-10, b=cc.winSize.height/2-10
        r.setPosition(Math.max(-a,Math.min(a-r.width,x)),Math.min(b,Math.max(r.height-b,y)))
    }
    private wire(n:cc.Node){
        const ev=cc.Node.EventType
        const local=(e:cc.Event.EventTouch)=>this.canvas.convertToNodeSpaceAR(e.getLocation())
        n.on(ev.TOUCH_START,(e:cc.Event.EventTouch)=>{
            e.stopPropagation()
            if(!this.finger)this.finger={id:e.touch.getID(),p:local(e),x:n.x,y:n.y,drag:false}
        })
        n.on(ev.TOUCH_MOVE,(e:cc.Event.EventTouch)=>{
            e.stopPropagation()
            const f=this.finger
            if(!f||f.id!==e.touch.getID())return
            const p=local(e),dx=p.x-f.p.x,dy=p.y-f.p.y
            if(dx*dx+dy*dy>100)f.drag=true
            if(f.drag)this.move(f.x+dx,f.y+dy)
        })
        const end=(e:cc.Event.EventTouch)=>{
            e.stopPropagation()
            const f=this.finger
            if(!f||f.id!==e.touch.getID())return
            this.finger=null
            if(f.drag||e.type===ev.TOUCH_CANCEL||f.p.y<f.y-bar)return
            this.folded=!this.folded
            this.resize()
            this.wait=0
        }
        n.on(ev.TOUCH_END,end)
        n.on(ev.TOUCH_CANCEL,end)
    }
    private chart(data:MeterData){
        const {pressure,wave,phase}=data
        const key=wave+"|"+phase+"|"+pressure.join(",")
        if(key===this.chartKey)return
        this.chartKey=key
        const g=this.graph
        g.clear()
        if(!pressure.length)return
        const dx=300/pressure.length
        if(phase>=1&&phase<=6){
            g.fillColor=cc.color(128,54,25,34)
            g.rect(-150+(phase-1)*50,-9,50,85)
            g.fill()
        }
        g.lineWidth=1.4
        g.strokeColor=cc.color(93,71,28,101)
        for(let i=0;i<=6;i++){
            const x=-150+i*50
            g.moveTo(x,-9);g.lineTo(x,76)
        }
        g.moveTo(-150,-9);g.lineTo(150,-9);g.stroke()
        const x=(i:number)=>-150+(i+.5)*dx
        const y=(i:number)=>Math.max(0,Math.min(1.5,pressure[i]))*50-7
        g.fillColor=cc.color(25,100,88,60)
        g.moveTo(x(0),-9)
        for(let i=0;i<pressure.length;i++)g.lineTo(x(i),y(i))
        g.lineTo(x(pressure.length-1),-9)
        g.close();g.fill()
        g.lineWidth=4
        g.strokeColor=cc.color(18,87,81)
        g.moveTo(x(0),y(0))
        for(let i=1;i<pressure.length;i++)g.lineTo(x(i),y(i))
        g.stroke()
        if(wave>0&&wave<=pressure.length){
            const i=wave-1
            g.fillColor=cc.color(163,37,19)
            g.circle(x(i),y(i),7);g.fill()
        }
    }
    tick(dt:number){
        if(!this.visible)return
        this.wait-=dt
        if(this.wait>0)return
        this.wait=.25
        const d=this.read()
        const load=d.rho===Infinity?"∞":valid(d.rho)?d.rho.toFixed(2):"待测"
        if(this.folded){write(this.title,"负荷 "+load,gold);return}
        write(this.title,"战 势",gold)
        write(this.clock,pad(Math.floor(d.time/60))+":"+pad(Math.floor(d.time%60)))
        write(this.wave,d.wave?d.wave+" / "+d.waves+" 波":"布阵中")
        write(this.stage,d.phase?stages[d.phase-1]+" · "+d.title:"待开战")
        this.chart(d)
        write(this.incoming,rate(d.lambda))
        write(this.throughput,rate(d.mu))
        write(this.load,d.rho>=1?load+" 积压":load,d.rho>=1?red:valid(d.rho)?pine:ink)
        if(d.maxLife>0)write(this.lamps,"船灯 "+d.life+"/"+d.maxLife,d.life<=2?red:ink)
        else write(this.lamps,d.enemyLimit?"上限 "+d.enemyLimit+" 只":"无船灯",ink)
        write(this.count,"在途 "+d.alive)
        write(this.growth,valid(d.upgrade)?"升级 +"+Math.round(d.upgrade*1000)/10+"%":"升级 —")
        const measured=valid(d.ttk)&&d.samples>0
        const target=d.ttk>=OPENING_TTK[0]-1e-6&&d.ttk<=OPENING_TTK[1]+1e-6
        write(this.ttk,"首波 TTK "+(measured?d.ttk.toFixed(2)+" 秒 · "+d.samples+"只":"待测"),measured?target?pine:red:ink)
    }
    dispose(){
        if(typeof window!=="undefined"&&window.removeEventListener)window.removeEventListener("keydown",this.key,true)
        if(!this.root)return
        if(cc.isValid(this.canvas,true))this.canvas.off(cc.Node.EventType.SIZE_CHANGED,this.resize,this)
        if(cc.isValid(this.root,true))this.root.destroy()
        this.root=null
        this.finger=null
    }
}

import type HuntPlayback from "./HuntPlayback"
import type {Battle, BattleUnit} from "./JadeService"
import {bossForRegion} from "./ModuTables"
import {box, text} from "./BrushUi"

// Brush angle, pigment, debris, start of the large painting and its glint
// measured from the top left of the 1280 x 640 drawing. Both sides have
// their own artwork, so only the wipe reverses for the opposing side.
type Stroke=[number,number,"petal"|"fleck"|"steel"|"silk",9|12|15|18,number,number]
const strokes:Record<string,Stroke>={
    rain:    [.22,0xe63222,"steel",18,1016,390],
    hammer:  [-.54,0xffbc42,"fleck",9,1106,104],
    needle:  [.08,0x9dc8ff,"steel",15,1125,285],
    moon:    [.31,0xb8a1ff,"silk",15,978,176],
    wheel:   [.42,0xff833e,"fleck",15,1086,201],
    spear:   [-.09,0x54cfad,"steel",15,1018,267],
    seal:    [.18,0x50d4ca,"fleck",15,1046,177],
    frost:   [.35,0xc0edff,"petal",18,956,260],
    brush:   [-.28,0xe84525,"fleck",18,810,523],
    arrow:   [.06,0xffcd6a,"steel",15,1157,251],
    lance:   [-.24,0x9edaff,"steel",15,987,401],
    halberd: [.45,0xfbd079,"fleck",12,1001,305],
    mirror:  [-.15,0xdfafff,"silk",18,1101,161],
    sheath:  [.12,0xaadfff,"steel",15,300,213],
    smoke:   [.37,0x98ffcb,"silk",15,1071,394],
    lotus:   [.53,0xff6847,"petal",18,900,91],
    string:  [-.42,0xffcc84,"silk",15,252,198],
    fist:    [.21,0xffac42,"fleck",15,1040,330],
    lute:    [.24,0xffb5cf,"petal",18,827,439],
    flood:   [-.32,0x67d5ea,"silk",9,755,206],
    cinder:  [.51,0xff8728,"fleck",18,418,263],
    thunder: [-.1,0x83adff,"steel",9,932,306],
    phantom: [.24,0xe694fe,"silk",12,192,337],
    tide:    [.18,0xf45121,"fleck",18,282,122]
}
// A large key drawing and six sequential action cels share one texture.
// Hold the key drawing for the name, then accelerate into the follow-through.
function cel(t:number,art:string){
    // The raised hammer and the tide start with a pull-back. Placing their
    // portrait after the downswing would send the weapon backwards.
    if(art==="hammer"||art==="tide"){
        if(t<.17)return 0
        if(t<.28)return 1
        if(t<.55)return 6
        if(t<.65)return 2
        if(t<.77)return 3
    }else{
        if(t<.16)return 0
        if(t<.26)return 1
        if(t<.36)return 2
        if(t<.46)return 3
        if(art==="rain"||art==="brush"){
            if(t<.55)return 4
            return t<.83?6:5
        }
        if(t<.76)return 6
    }
    return t<.85?4:5
}
function frames(tex:cc.Texture2D){
    const w=tex.width/2,h=tex.height/5
    const out:cc.SpriteFrame[]=[]
    for(let i=0;i<6;i++){
        const rect=cc.rect((i%2)*w+3,(2+Math.floor(i/2))*h+3,w-6,h-6)
        out.push(new cc.SpriteFrame(tex,rect))
    }
    out.push(new cc.SpriteFrame(tex,cc.rect(0,0,2*w,2*h-1)))
    return out
}
const clamp=(t:number)=>Math.max(0,Math.min(1,t))
const ease=(t:number)=>1-(1-clamp(t))**3

// About 36 exposures at 60 fps. Insert the 12-exposure close-up at the
// matching pose: hammer before the lift, bow at full draw, sword on release.
// Sampling this sheet never advances the battle or schedules another hit.
const revealAt=.88
// Seven camera cuts: footfall, shield, shut eyes, ignition, panorama,
// gauntlet and raised blade. Leave the longest hold for the eclipse.
const mountainCuts=[0,.108,.231,.358,.486,.767,.858,1]
const mountainFrames=[0,1,2,3,6,4,5]
// Cut times are fractions of the illustrated part of the frozen turn.
// Frame 6 is the wide shot. Each sequence holds it at a different beat.
const deities:Record<number,{cuts:number[],frames:number[]}>={
    [-4]:{cuts:[0,.13,.234,.52,.62,.74,.87,1],frames:[0,1,6,2,3,4,5]},
    [-5]:{cuts:[0,.169,.26,.36,.459,.568,.88,1],frames:[0,1,2,3,4,6,5]},
    [-6]:{cuts:[0,.132,.438,.552,.637,.756,.9,1],frames:[0,6,1,2,3,4,5]},
    [-7]:{cuts:[0,.147,.254,.366,.684,.79,.928,1],frames:[0,1,2,6,3,4,5]}
}
function stagedCel(beat:number,hold:number){
    if(beat>=hold){
        if(beat<hold+12)return 6
        beat-=12
    }
    return beat<5?0:beat<9?1:beat<12?2:beat<15?3:beat<18?4:5
}

// Everything here is sampled from the replay clock, including the drifting
// debris and the ink wipe. No pending tweens survive a pause or a scene exit.
export default class HuntPortrait {
    private readonly root:cc.Node
    private readonly painting:cc.Sprite
    private readonly wash:cc.Graphics
    private readonly name:cc.Label[]=[]
    private readonly title:cc.Label[]=[]
    private readonly stamp:cc.Node
    private readonly frames=new Map<number,cc.SpriteFrame[]>()
    private loaded=false
    private subject:Pick<BattleUnit,"name"|"ultimate">

    constructor(screen:cc.Node,private battle?:Battle){
        const root=this.root=box(screen,"inkPortrait",0,0,1440,720)
        root.zIndex=26499
        root.active=false
        const black=box(root,"night",0,0,1,1).addComponent(cc.Graphics)
        black.fillColor=cc.Color.BLACK
        black.rect(-4096,-2048,8192,4096)
        black.fill()
        this.painting=box(root,"painting",0,0,1440,720).addComponent(cc.Sprite)
        this.painting.sizeMode=cc.Sprite.SizeMode.CUSTOM
        this.wash=box(root,"brush",0,0,1,1).addComponent(cc.Graphics)
        for(let i=0;i<4;i++){
            const l=text(root,"",0,0,144,i?98:124,"#FFF0CE",true)
            l.node.angle=i%2?4:-3
            this.title.push(l)
        }
        const seal=this.stamp=box(root,"seal",-613,-200,42,140)
        seal.angle=-4
        const g=seal.addComponent(cc.Graphics)
        g.fillColor=cc.color(180,33,18)
        g.roundRect(-21,-67,42,134,5);g.fill()
        g.strokeColor=cc.color(255,195,139);g.lineWidth=1.5
        g.roundRect(-17,-63,34,126,3);g.stroke()
        for(let i=0;i<4;i++)this.name.push(text(seal,"",0,0,34,27,"#FFEAC1",true))
    }

    // Fetch only performers in this report. Missing art leaves the staged
    // actors and title visible. No image request gates server settlement.
    private prepare(){
        const actors=this.battle.strategy?.mode==="manual"?this.battle.units.map(u=>u.id):
            this.battle.events.filter(e=>e.kind==="ultimate").map(e=>e.hero)
        this.load(actors.map(id=>id<0?-bossForRegion(this.battle.region).id:id))
    }

    load(ids:number[]){
        if(this.loaded)return
        this.loaded=true
        new Set(ids).forEach(id=>{
            cc.resources.load<cc.Texture2D>("inkPortrait/"+id,cc.Texture2D,(error,tex)=>{
                if(error||!tex||!cc.isValid(this.root,true))return
                tex.addRef()
                this.frames.set(id,frames(tex))
            })
        })
    }

    tick(p:HuntPlayback){
        if(!this.loaded&&p.portraitsEnabled&&!p.compact)this.prepare()
        const u=p.cutIn
        if(u<0)return this.hide()
        const f=p.fighters[p.current.hero],unit=f.unit
        this.draw(unit,f.artId,f.style.art,f.illustrated,u,unit.id>0?1:-1)
    }

    hide(){if(this.root.active)this.root.active=false}

    // Hero art and the physical bank are independent in a mirror match.
    draw(unit:Pick<BattleUnit,"name"|"ultimate">,id:number,style:string,illustrated:boolean,u:number,
         dir:number,view?:{width:number,height:number}){
        const shen=id===10001
        const staged=shen||illustrated
        const stroke=strokes[style]||strokes.rain
        const [angle,pigment,kind,hold]=stroke
        const beat=u*36/revealAt
        const titan=id===-1&&staged
        const plan=staged&&deities[id],cuts=plan?plan.cuts:mountainCuts
        const shot=(titan||plan)&&u<revealAt?cuts.findIndex(t=>t>u/revealAt)-1:6
        const index=plan?plan.frames[shot]:titan?mountainFrames[shot]:staged?stagedCel(beat,hold):cel(u,style)
        const frame=this.frames.get(id)?.[index]
        if(view&&!frame)return this.hide()
        const tx=Math.cos(angle)*dir,ty=Math.sin(angle)
        if(this.subject!==unit){
            this.subject=unit
            this.title.forEach((l,i)=>l.string=unit.ultimate[i]||"")
            this.name.forEach((l,i)=>{
                l.string=unit.name[i]||""
                l.node.y=((unit.name.length-1)*.5-i)*(unit.name.length===3?36:30)
            })
        }
        this.root.active=true
        const screen=view||cc.winSize
        this.root.scale=Math.min(screen.width/1440,screen.height/720)
        const enter=ease(u/.24),exit=clamp((u-.80)/.20)**2
        const aperture=Math.min(enter,1-exit)
        // Reveal the paper actor at the end of the illustrated release.
        const alpha=staged?(u<revealAt?1:0):Math.min(1,(1-u)*14)
        this.root.opacity=Math.round(255*Math.min(alpha,u*14))
        const art=this.painting.node
        art.angle=0
        art.active=!!frame
        // Graphics bake black into their vertices, independent of opacity.
        this.root.getChildByName("night").active=art.active&&(!staged||u<revealAt)
        const g=this.wash
        g.clear()
        if(frame&&this.painting.spriteFrame!==frame){
            this.painting.spriteFrame=frame
            art.setContentSize(1440,720)
        }
        if(titan||plan){
            if(u<revealAt){
                const progress=u/revealAt,v=clamp((progress-cuts[shot])/(cuts[shot+1]-cuts[shot]))
                if(plan){
                    this.deity(g,art,id,shot,v,progress)
                    const wide=plan.frames.indexOf(6),start=cuts[wide]-.078
                    this.inscribe(g,clamp((progress-start)/(cuts[wide+1]+.104-start)),stroke,index===6?Math.sin(v*Math.PI):0)
                }else{
                    this.mountain(g,art,shot,v)
                    this.inscribe(g,clamp((progress-.425)/.51),stroke,shot===4?Math.sin(v*Math.PI):0)
                }
            }else{
                this.stamp.active=false
                for(const label of this.title)label.node.opacity=0
            }
            return
        }
        if(staged){
            const closeup=frame&&index===6
            if(frame){
                const draw=ease(beat/17),release=ease((beat-hold-12)/6)
                const x=shen?-112+41*draw:-58+32*draw
                art.setPosition(dir*(x+(closeup?26:0)+16*release),8*(draw-1))
                art.scale=(shen?1.22-.085*draw:1.14-.056*draw)+(closeup?.058:0)
                if(view&&dir<0)art.scaleX*=-1
                if(u<revealAt)this.wipe(g,ease(u/.17),dir,angle,64)
            }
            if(u<revealAt)this.inscribe(g,u/revealAt,stroke,closeup?Math.sin(Math.PI*(beat-hold)/12):0)
            else{
                this.stamp.active=false
                for(const label of this.title)label.node.opacity=0
            }
            return
        }
        if(frame){
            const offset=104*(enter-1)+50*(u-.5)+98*exit
            art.setPosition(offset*tx,offset*ty)
            art.scale=1.12+.1*(1-enter)-.058*u+.1*exit
        }
        if(frame)this.wipe(g,aperture,dir,angle)
        const red=pigment>>16,green=(pigment>>8)&255,blue=pigment&255
        // A near plane of petals, brush filaments or steel flies past the
        // silhouette. Its velocity is independent of the camera push.
        for(let i=0;i<26;i++){
            const t=(i*.618+u*(.21+i%5*.12))%1
            const x=(t-.5)*1640*dir
            const y=(((i*137)%577)-283)+ty*(t-.5)*670+Math.sin(t*9+i)*28
            if(Math.abs(x)<230&&y>-70)continue
            const r=(i%4+2)*aperture
            const a=kind==="petal"?i+t*8:angle
            const length=r*(kind==="steel"?19:kind==="silk"?42:kind==="petal"?4:2.4)
            const dx=length*Math.cos(a)*dir,dy=length*Math.sin(a)
            const width=r*(kind==="silk"?.21:kind==="steel"?.32:1)
            g.fillColor=cc.color(red,green,blue,Math.round((135+i%4*35)*aperture))
            g.moveTo(x,y)
            if(kind==="petal"||kind==="silk"){
                const bend=kind==="silk"?45*Math.sin(i+u*4):0
                g.quadraticCurveTo(x+dx*.5-2*width*Math.sin(a),y+dy*.5+2*width*Math.cos(a)+bend,x+dx,y+dy)
                g.quadraticCurveTo(x+dx*.5+width*Math.sin(a),y+dy*.5-width*Math.cos(a)+bend,x,y)
            }else{
                g.lineTo(x+dx*.4,y+dy*.4+width)
                g.lineTo(x+dx,y+dy)
                g.lineTo(x+dx*.4,y+dy*.4-width)
            }
            g.close();g.fill()
        }
        this.inscribe(g,u,stroke)
    }

    private deity(g:cc.Graphics,art:cc.Node,id:number,shot:number,t:number,progress:number){
        const k=ease(t)
        if(id===-4){
            // From the skiff down the funnel, then follow the rain upwards.
            art.scale=shot===0?1.04+.25*t:shot===2?1.23-.17*k:1.16
            art.setPosition((shot===1?78:17)*Math.sin(t*Math.PI),shot>=3?45-90*k:0)
            art.angle=shot===4?6*(1-k):0
            for(let j=0;j<24;j++){
                const x=(j*157)%1450-725,y=(820*(j*.618+progress*2.6))%820-425
                g.fillColor=cc.color(175,243,255,105)
                g.moveTo(x,y);g.lineTo(x+3,y+1);g.lineTo(x+14,y+48+j%4*13);g.close();g.fill()
            }
        }else if(id===-5){
            // Follow the falling feather, then race the fire across the trees.
            art.scale=shot===5?1.24-.2*k:1.14
            art.setPosition(shot===5?0:shot<3?23*t:90-180*k,shot<3?79*k-40:0)
            for(let j=0;j<29;j++){
                const f=(j*.372+progress*1.76)%1,x=(j*239)%1670-750-212*f,y=-371+f*f*792
                g.fillColor=cc.color(255,158+j%5*20,56,208)
                g.moveTo(x,y);g.lineTo(x+6,y+9);g.lineTo(x-11,y+15+j%5*5);g.close();g.fill()
            }
        }else if(id===-6){
            // The drum skin dents once. Follow the leap in a held wide shot.
            const impact=shot===3||shot===6?1-k:0
            art.scale=1.1+.24*impact+(shot===2?.17*t:0)
            art.setPosition(0,impact*61*Math.cos(t*27)+(shot===5?34-68*k:0))
            if(impact>0){
                g.fillColor=cc.color(170,211,255,Math.round(189*impact))
                g.rect(-720,-360,1440,720);g.fill()
            }
        }else{
            // Breathing reflections. A hard-edged glint crosses the glass
            // before the final cut scatters it towards the camera.
            art.scale=shot===6?1.03+.39*t*t:1.085+.045*Math.cos(progress*12)
            art.setPosition(shot===6?0:Math.sin(progress*15)*24,0)
            if(shot===1||shot===4||shot===5){
                const x=1940*t-850
                g.fillColor=cc.color(251,214,255,52)
                g.moveTo(x-220,-360);g.lineTo(x-112,-360);g.lineTo(x+219,360);g.lineTo(x+190,360);g.close();g.fill()
            }
        }
    }

    private mountain(g:cc.Graphics,art:cc.Node,shot:number,t:number){
        const k=ease(t),slam=1-k
        art.setPosition(0,0)
        art.scale=1.02
        if(shot===0){
            art.scale=1.19-.1*k
            art.y=58*slam-12*Math.sin(t*Math.PI)
        }else if(shot===1){
            art.scale=1.03+.37*t*t
            art.x=-120*t*t
        }else if(shot===2||shot===3){
            art.scale=1.02+.06*(shot===2?t:slam)
            if(shot===2)return
            // The light escapes along the carved lids, followed by a brief
            // dark beat before we cut all the way out to the mountains.
            for(const side of [-1,1]){
                const x=side*321
                g.fillColor=cc.color(255,238,173,Math.round(255*slam))
                g.moveTo(x-580*k,9);g.lineTo(x,9+18*slam)
                g.lineTo(x+580*k,9);g.lineTo(x,9-18*slam);g.close();g.fill()
            }
        }else if(shot===4){
            art.scale=1.38-.36*k
            art.y=-76*slam
        }else if(shot===5){
            art.scale=1.05+.14*k
            art.x=36*k
        }else{
            art.scale=1.2-.14*k
            art.y=-59*slam
        }
        if(shot===3||shot===4)return
        // Broken stone at the footfall, radial sparks off the bronze face.
        for(let i=0;i<24;i++){
            const a=i*2.4,fast=shot===1
            const r=fast?250+700*t*t:100+435*k
            const x=Math.cos(a)*r,y=(fast?0:-305)+Math.sin(a)*r-86*t*t
            const l=(fast?145:37)*(1-t)*(1+i%4*.23)
            g.fillColor=cc.color(255,183,88,Math.round(211*(1-t)))
            g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l)
            g.lineTo(x+Math.sin(a)*6,y-Math.cos(a)*6);g.close();g.fill()
        }
    }

    private wipe(g:cc.Graphics,open:number,dir:number,angle:number,axis=54){
        // Two ragged banks peel away from the eye line. The opaque sections
        // also crop the outermost edge of the painting in wide windows.
        g.fillColor=cc.Color.BLACK
        for(const side of [-1,1]){
            g.moveTo(-960,side*720)
            for(let i=0;i<=80;i++){
                const x=i*24-960
                const edge=9*Math.sin(i*1.17)+5*Math.sin(i*4.3)+7*Math.cos(i*.38)+side*3*Math.sin(i*9.1)
                const y=side*(358*open-9+edge)+dir*x*(.04+angle*(1-open))+(1-open)*axis
                g.lineTo(x,y)
            }
            g.lineTo(960,side*720)
            g.close();g.fill()
        }
    }

    private inscribe(g:cc.Graphics,u:number,stroke:Stroke,light=0){
        const [angle,colour,,,px,py]=stroke
        const pigment=stroke===strokes.rain?0xd52715:colour
        const r=pigment>>16,v=(pigment>>8)&255,b=pigment&255
        if(u===0||u===1){
            this.stamp.active=false
            for(const label of this.title)label.node.opacity=0
            return
        }
        if(light>0){
            // One fine, four-point reflection on the hardware in the title
            // drawing. It leaves with that drawing, before the combat effects.
            const art=this.painting.node
            const x=art.x+(px/1280-.5)*art.width*art.scale
            const y=art.y+(.5-py/640)*art.height*art.scale
            g.fillColor=cc.color(r,v,b,Math.round(60*light))
            g.circle(x,y,24*light);g.fill()
            g.fillColor=cc.color(255,243,193,Math.round(246*light))
            for(let i=0;i<2;i++){
                const a=angle+i*Math.PI/2
                const dx=Math.cos(a)*light,dy=Math.sin(a)*light,len=i?32:76
                g.moveTo(x-dx*len,y-dy*len)
                g.quadraticCurveTo(x-dy*6,y+dx*6,x+dx*len,y+dy*len)
                g.quadraticCurveTo(x+dy*6,y-dx*6,x-dx*len,y-dy*len)
                g.close();g.fill()
            }
            g.circle(x,y,7*light);g.fill()
        }
        const sweep=ease((u-.085)/.24)*(1-ease((u-.82)/.19))
        const x=-700+620*sweep
        g.fillColor=cc.color(0,0,0,221)
        g.moveTo(-850,-342);g.lineTo(-850,-152)
        g.quadraticCurveTo(x-196,-112,x+54,-70)
        g.lineTo(x-59,-114);g.lineTo(x+18,-112)
        g.lineTo(x-42,-145);g.lineTo(x+100,-206)
        g.lineTo(x-82,-208);g.lineTo(x+4,-232)
        g.close();g.fill()
        g.fillColor=cc.color(r,v,b,225)
        g.moveTo(-578,-289);g.quadraticCurveTo(-412,-251,x+96,-214)
        g.lineTo(x-8,-232);g.lineTo(x+38,-234)
        g.quadraticCurveTo(-435,-277,-578,-289)
        g.close();g.fill()
        this.title.forEach((l,i)=>{
            const t=ease((u-.12-i*.047)/.15)
            l.node.opacity=Math.round(255*t*(1-ease((u-.81-i*.014)/.13)))
            l.node.setPosition(-512+i*104-42*(1-t),-206+13*i+7*(i%2)+20*(1-t))
            l.node.scale=1+.48*(1-t)
        })
        const fall=ease((u-.31)/.1)
        this.stamp.active=fall*sweep>.08
        this.stamp.opacity=Math.round(255*fall*sweep)
        this.stamp.scale=1+.64*(1-fall)
    }

    dispose(){
        if(cc.isValid(this.root,true)){
            this.painting.spriteFrame=null
            this.root.destroy()
        }
        this.frames.forEach(clip=>{
            const texture=clip[0].getTexture()
            clip.forEach(f=>f.destroy())
            texture.decRef()
        })
        this.frames.clear()
    }
}

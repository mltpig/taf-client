import HuntHalo from "./HuntHalo"
import {UI_ZORDER} from "../../../framework/utils/Enumer"
import type HuntFighter from "./HuntFighter"
import {PaperActor} from "./HuntPaper"
import {box} from "./BrushUi"
import {brush,falloff} from "./HuntRift"
import {score} from "./HuntCastScore"

const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const ease=(v:number)=>{const x=clamp(v);return x*x*(3-2*x)}
const colour=(v:number)=>cc.color(v>>16,(v>>8)&255,v&255)
const white=0xfffbe7

// The gesture, light and projectile all follow the same report clock.
// Every later contact, including equipment, can still illuminate the victim.
export default class HuntCast{
    readonly pose={id:0,cel:0,x:0,y:0,tipX:0,tipY:0,cx:0,cy:0,index:0,age:0,flight:0}
    readonly root:cc.Node
    readonly halo:HuntHalo
    readonly flash:cc.Node
    private readonly front:cc.Node
    private readonly soft=falloff()
    private readonly paints:cc.SpriteFrame[]=[]
    private readonly marks:cc.Sprite[]=[]
    private readonly miniatures=new Map<number,PaperActor>()
    private count=0
    private disposed=false

    constructor(private readonly board:cc.Node,ids:number[]){
        this.root=box(board,"inkSpirit",0,0,1,1)
        this.root.zIndex=UI_ZORDER.hitDownZoder
        this.halo=new HuntHalo(this.root,ids.some(id=>id>0&&id!==10001))
        this.front=box(board,"inkBurst",0,0,1,1)
        this.front.zIndex=UI_ZORDER.hitUpZoder+3
        const core=this.spriteAt(this.front,"contact")
        core.spriteFrame=this.soft
        this.flash=core.node
        this.hide()
        const fx=new Set([2])
        for(const id of ids)if(score[id])fx.add(Math.floor(score[id].motif/9))
        this.expected=fx.size
        if(ids.includes(-1)){
            this.expected++
            this.load("xingtian",tex=>{
                const cuts=[[50,40,520,528],[618,160,626,330],[0,642,616,560],[624,679,620,534]]
                cuts.forEach(([x,y,w,h],j)=>this.paints[27+j]=new cc.SpriteFrame(tex,cc.rect(x,y,w,h)))
                this.loaded++
            })
        }
        fx.forEach(page=>this.load("castFx"+page,tex=>{
            const w=tex.width/3,h=tex.height/3
            // The second sheet's bird and horse sit above the lower third.
            const cuts=page===1?[0,397,777,1212]:[0,h,h*2,h*3]
            for(let i=0;i<9;i++){
                const r=Math.floor(i/3)
                const clip=cc.rect(i%3*w+3,cuts[r]+4,w-6,cuts[r+1]-cuts[r]-8)
                this.paints[9*page+i]=new cc.SpriteFrame(tex,clip)
            }
            this.loaded++
        }))
    }
    private expected=0
    private loaded=0
    get fxReady(){return this.loaded===this.expected}
    ready(id:number){return !this.disposed&&!!score[id]}

    private load(path:string,apply:(tex:cc.Texture2D)=>void){
        cc.resources.load<cc.Texture2D>("inkPortrait/"+path,cc.Texture2D,(error,tex)=>{
            if(error||!tex||this.disposed||!cc.isValid(this.root,true))return
            tex.addRef()
            apply(tex)
        })
    }

    private spriteAt(parent:cc.Node,name:string){
        const s=box(parent,name,0,0,1,1).addComponent(cc.Sprite)
        s.sizeMode=cc.Sprite.SizeMode.CUSTOM
        return s
    }

    hide(){
        this.halo.hide()
        this.root.active=this.front.active=this.flash.active=false
    }

    paint(g:cc.Graphics,front:cc.Graphics,actor:HuntFighter,target:HuntFighter,now:number,fade:number){
        const id=actor.unit.id,card=score[id],p=this.pose
        if(fade<.02||!this.ready(id))return this.hide()
        const source=actor.action,first=actor.beats[0].at
        const age=now-first,dir=id>0?1:-1
        const h=cc.winSize.height/this.board.scaleY,w=cc.winSize.width/this.board.scaleX
        const u=Math.min(h,w*.53)
        const span=Math.min(1,Math.max(.001,(first-source.at)*.69/card.windup))
        const lead=age/span
        const cel=lead< -card.windup?0:lead< -card.flight-39?1:lead< -card.flight?2:3
        const cx=target.foot.x-dir*.525*w,cy=target.foot.y+.385*h
        if(p.id!==id){
            const old=this.miniatures.get(p.id)
            if(old)old.node.active=false
        }
        let paper=this.miniatures.get(id)
        if(!paper){
            paper=new PaperActor(this.root,id,100)
            paper.node.zIndex=4
            paper.sample("breath",.1)
            this.miniatures.set(id,paper)
        }
        const node=paper.node,k=paper.zoom*u*(id===-1?.00354:.00244)
        node.active=true
        node.setPosition(cx,cy-u*.301)
        node.scale=k

        // PaperActor is anchored at the registered foot, even for floating
        // poses. The atlas already contains the correct facing for each side.
        const last=actor.beats[actor.beats.length-1].at,start=Math.max(source.at,first-430)
        const row=id===-1?paper.quake(now,start,first,actor.beats[1]?.at??last,last,source.end)
            :paper.ritual(now,start,first-card.flight*span,first,last,source.end)
        const [gx,gy,tx,ty]=card.pins
        p.cx=cx;p.cy=cy;p.id=id;p.cel=cel
        p.x=node.x+(row?row[7]-row[5]:gx)*k;p.y=node.y+(row?row[6]-row[8]:gy)*k
        p.tipX=node.x+(row?row[9]-row[5]:tx)*k;p.tipY=node.y+(row?row[6]-row[10]:ty)*k
        p.flight=clamp(1+lead/card.flight)
        p.index=0
        while(p.index+1<actor.beats.length&&actor.beats[p.index+1].at<=now)p.index++
        p.age=now-actor.beats[p.index].at
        this.front.active=this.root.active=true
        this.front.opacity=this.root.opacity=Math.round(255*fade*fade)
        this.count=0
        this.flash.active=false
        let i=source.hits.length-1
        while(i>=0&&source.hits[i].at>now)i--
        const dt=i<0?Infinity:now-source.hits[i].at
        this.effects(g,front,actor,target,u,age,i,dt,fade*fade)
        for(let j=this.count;j<this.marks.length;j++)this.marks[j].node.active=false
    }

    // -3 to -1 behind the paper actor, 1 to 5 around the caster, 8+ over
    // the target. Use the same sprite slots again after every time jump.
    private mark(key:number,x:number,y:number,w:number,h:number,a:number,angle=0,tint=0xffffff,z=1,mirror=false){
        const frame=key<0?this.soft:this.paints[key]
        if(!frame||a<.012||w<.1||h<.1)return
        const parent=z>=8?this.front:this.root
        let s=this.marks[this.count++]
        if(!s){
            s=this.spriteAt(parent,"pigment")
            this.marks.push(s)
        }
        const n=s.node
        if(n.parent!==parent)n.parent=parent
        if(n.zIndex!==z)n.zIndex=z
        if(s.spriteFrame!==frame)s.spriteFrame=frame
        n.active=true
        n.setPosition(x,y)
        n.setContentSize(w,h)
        n.color=colour(tint)
        n.opacity=Math.round(255*clamp(a))
        n.scaleX=mirror?-1:1
        n.angle=angle
    }

    private effects(g:cc.Graphics,front:cc.Graphics,actor:HuntFighter,target:HuntFighter,h:number,
                    age:number,i:number,dt:number,a:number){
        const p=this.pose,{cx,cy,cel,id,tipX,tipY,flight:t}=p
        const card=score[id],{dark,light,motif}=card
        const dir=id<0?-1:1
        const x=target.node.x,y=target.node.y,floor=target.foot.y
        const charge=ease((age+442)/315)*(1-ease((age+24)/130))
        const release=1-ease(age/120)
        const time=age+450
        const strong=p.age===dt||i===actor.action.hits.length-1
        const pulse=1-ease(dt/(strong?86:36))
        const weight=strong?1:.48
        const bright=pulse*weight
        // The feet overlap the south edge. Keep the background behind the
        // upper body clear so the silhouette reads through the charge.
        const centre=cy-h*.017
        this.halo.paint(id,cx,centre,h*.267,age)
        if(id===-1)return this.splitPeak(g,front,actor,target,h,age,dt,a)
        this.mark(-1,cx,centre,h*.87,h*.86,.23+.14*charge,0,dark,-3)
        this.mark(-1,cx,cy-h*.225,h*.48,h*.33,.24+.22*charge,0,light,-2)
        if(release>0){
            const heat=(.18+.82*charge)*release
            // Keep the hand visible even when the wrist passes the face.
            // A long shaft can carry a larger spark than a finger or a pick.
            const size=.38+.27*clamp(Math.hypot(tipX-p.x,tipY-p.y)/(h*.12))
            const gleam=h*(.066+.054*heat)*size
            this.mark(-1,tipX,tipY,gleam*1.74,gleam*1.6,heat*.81,0,light,3)
            this.mark(23,tipX,tipY,gleam,gleam,heat*.73,time*.36,white,5)
            brush(g,p.x,p.y,tipX,tipY,0,0,h*.008*size,light,heat*a*.77)
        }
        // Sheet colours are authored per hero. Motifs have distinct travel
        // paths, including leftward attacks by the three shadow guards.
        const art=actor.style.art
        const sx=tipX,sy=tipY
        const distance=x-sx
        const arc=art==="hammer"||art==="brush"?.39:art==="smoke"||art==="moon"?.19:
            art==="spear"?-.19:art==="arrow"?.05:0
        const mx=sx+distance*t,my=sy+(y-sy)*t+4*h*arc*t*(1-t)
        const travelling=cel===3
        const tail=travelling?release:0
        if(travelling&&tail>0){
            // Only the narrow weapons leave a continuous edge. The other
            // paintings carry their own motion, with loose pigment in tow.
            if(art==="lance"||art==="sheath"||art==="needle"){
                const bend=2*h*arc*t*t
                const size=h*(art==="needle"?.009:.023)
                brush(g,sx,sy,mx,my,0,bend,size*2,light,tail*a*.49)
                brush(g,sx,sy,mx,my,0,bend,size*.35,white,tail*a)
            }
            if(art!=="arrow"&&art!=="string"){
                for(let j=0;j<22;j++){
                    const k=Math.cos(j*71.81),f=t*(.5+.455*Math.sin(j*17.02))
                    const u=sx+distance*f,v=sy+(y-sy)*f+h*f*(1-f)*(4*arc+.39*k)
                    const bend=h*(1-2*f)*(4*arc+.39*k)
                    const length=(.07+.046*k)*tail
                    brush(g,u,v,u-distance*length,v-(y-sy+bend)*length,0,0,h*(j%5?.004:.018),
                        j%3?light:dark,a*tail*.84)
                }
                this.mark(-1,mx,my,h*.46,h*.34,tail*.55,0,light)
            }
        }
        const hits=actor.action.hits,last=hits[hits.length-1].at-actor.beats[0].at
        const trail=1-ease((age-last)/201)
        const live=i>=0?trail:0,decay=1-ease(age/202)
        const spread=ease((age+55)/227),power=live*(.48+.52*bright)
        const theta=age*.13
        const accent=bright*live
        const dx=h*dir
        // Grow the painted motif out of the pin. Its full-size offset
        // belongs at impact, never a weapon-length behind the caster.
        const extent=h*(.19+.81*ease(t*1.48))
        switch(art){
            case "arrow":{
                const arrows=6
                if(!travelling)break
                const shots=hits.filter(hit=>hit.kind==="ultimate")
                for(let j=0;j<arrows;j++){
                    const beat=shots[j]
                    if(!beat)break
                    const eta=beat.at-actor.beats[0].at
                    const f=clamp((age+card.flight)/(eta+card.flight))
                    const lift=(j-(arrows-1)*.5)*.122
                    const life=1-ease((age-eta)/75)
                    const u=sx+distance*f,v=sy+(y-sy)*f+h*4*lift*f*(1-f)
                    const angle=Math.atan2((y-sy)+h*lift*4*(1-2*f),Math.abs(distance))*dir*57
                    const size=h*.254*ease(f*5)
                    this.mark(motif,u-dir*size*.29,v,size,size*.74,life,angle)
                    brush(g,sx,sy,u,v,0,h*lift*2*f*f,h*.01,light,a*life)
                    brush(g,u-dir*size*.41,v-Math.sin(angle/57)*dir*size*.41,u+dir*size*.12,v,0,0,h*.009,white,life*a)
                }
                break
            }
            case "hammer":{
                const handY=my+h*t*(.138+.45*(1-t))
                if(cel>=2)this.mark(motif,mx,handY,extent*.53,extent*.76,decay)
                if(t>0)this.mark(24,mx,handY+h*.21*t,extent*.92,extent*.29,tail,-90,light)
                this.mark(25,x,floor+h*.104,h*(.6+.96*spread),h*(.47+.73*bright),live,0,light)
                for(let k=-2;k<=2;k++){
                    const b=x+k*h*.141
                    brush(g,b,floor+h*.83,b,floor,0,0,h*(k?.005:.023),k?light:white,accent*a*.63)
                }
                break
            }
            case "spear":case "halberd":case "moon":{
                const tide=art==="moon",lion=art==="halberd"
                if(cel>0)this.mark(26,sx+distance*.5*t,sy+(my-sy)*.5,extent*.81,extent*.95,decay,-81+121*t,light,1)
                if(travelling){
                    const d=h*(.24+.42*t+spread*.16)
                    this.mark(motif,mx-dx*.104*t,my+h*t*(.018+spread*.145),d,d,decay,lion?0:tide?-34+52*t:theta)
                }
                if(lion&&i>=0){
                    for(let j=-2;j<=2;j++){
                        const fall=(age/138+j*.631+4)%1
                        const u=x+h*.168*j,v=floor+h*(1-fall)
                        brush(g,u,v,u-h*.093,v+h*.38,0,0,h*.024,light,live*a*Math.sin(fall*Math.PI))
                    }
                }
                this.mark(tide?22:25,x,floor+h*(tide?.17:.09),h*(.92+.39*spread),h*(.52+.44*bright),power,0,light)
                if(!lion&&i>=0)this.mark(26,x,y,h*.83,h*.39,.86*power,theta+23*p.index,light,8)
                break
            }
            case "needle":case "frost":{
                const frost=art==="frost"
                if(travelling)this.mark(motif,mx-dx*.12*t,my,extent*.52,extent*.41,decay,frost?0:17)
                if(i<0)break
                // Each pin crosses the shoulder at its own report time.
                for(let j=0;j<hits.length;j++){
                    const beat=hits[j]
                    if(beat.kind!=="ultimate")continue
                    const drop=age+actor.beats[0].at-beat.at
                    if(drop< -99||drop>83)continue
                    const b=1+drop/99,k=Math.sin(j*72)
                    const tx=x+h*(.27+.23*k)*(b-1),ty=y+h*(1-b)*.73
                    const size=1-ease(drop/81)
                    brush(g,tx,ty,tx-h*(.18+.13*k),ty+h*.41,0,0,h*(frost?.026:.012),light,size*a)
                    brush(g,tx,ty,tx-h*(.18+.13*k),ty+h*.41,0,0,h*.005,white,size*a)
                    if(frost)this.mark(motif,tx,ty,h*.15,h*.147,size,73*j+theta)
                }
                if(frost){
                    const d=h*(.26+.61*spread)
                    this.mark(motif,x,y,d,d,live,-9)
                    this.mark(25,x,floor+h*.045,h*.94,h*.55,power,0,light)
                }
                break
            }
            case "seal":case "lance":
                if(travelling){
                    const d=h*(.14+.61*t)
                    this.mark(motif,mx-dx*.24*t,my+h*t*(.144-.13*t),d*1.22,d,decay,art==="seal"?-16:5)
                    this.mark(24,mx-dx*.45*t,my,extent*.88,extent*.32,tail,0,light)
                }
                this.mark(25,x,floor+h*.1,h*1.26,h*(.68+.39*bright),power,0,light)
                if(art==="seal")this.mark(21,x,y,h*.65,h*.65,live,theta,light)
                break
            case "wheel":case "mirror":{
                const wheel=art==="wheel"
                if(cel>0)this.mark(motif,mx,my,h*(.18+.39*t),h*(.18+.39*t),cel===1?.49:decay,wheel?time*.8:0)
                if(i>=0)for(let j=0;j<3;j++){
                    const b=j*2.094+age*.015
                    const u=x+Math.cos(b)*h*.276,v=y+Math.sin(b)*h*.235
                    if(wheel)this.mark(motif,u,v,h*.24,h*.24,live,theta*8)
                    else brush(front,u,v,x,y,0,0,h*.012,light,a*power)
                    this.mark(26,x,y,h*.65,h*.75,live*.54,b*57,light)
                }
                break
            }
            case "sheath":case "brush":{
                const ink=art==="brush"
                if(cel>0&&ink)this.mark(26,sx+dx*.24*t,sy+h*.19*t,extent*.65,extent*.82,release,88-151*t,dark)
                if(travelling){
                    const d=extent*(.65+.25*spread)
                    this.mark(motif,ink?mx:mx-dx*.34*t,my,ink?d:extent*1.16,ink?d:extent*.42,decay,ink?42-theta:4)
                    if(ink)this.mark(24,mx,my,extent*1.08,extent*.42,tail,-54,dark)
                }
                if(i>=0){
                    const lift=h*(ink?-.45:.048)
                    for(let j=0;j<3;j++)brush(front,x-h*.65,y-lift,x+h*.65,y+lift,0,0,h*[.12,.039,.008][j],
                        [dark,light,white][j],a*live)
                }
                break
            }
            case "string":
                if(cel<3)break
                for(let j=0;j<4;j++){
                    const f=age*.012+j*1.571,u=mx+h*.23*t*Math.cos(f),v=my+h*.22*t*Math.sin(f)
                    brush(g,sx,sy,u,v,0,-h*.42*t*(1-t),h*.004,light,a*trail)
                    this.mark(motif,u,v,extent*.21,extent*.26,trail,24*Math.sin(f))
                }
                break
            case "lute":
                if(travelling)for(let j=0;j<4;j++){
                    const f=clamp((age+card.flight-32*j)/card.flight)
                    const b=sx+distance*f,v=sy+(y-sy)*f,r=h*(.11+.28*f+.09*j)
                    this.mark(motif,b,v,r,r,trail*f,-26+12*j,0xffffff,2)
                    this.mark(21,b,v,r*.57,r*1.28,trail*f,6,light)
                }
                break
            case "smoke":case "lotus":{
                const smoke=art==="smoke"
                if(travelling){
                    this.mark(motif,mx-dx*.09*t,my,extent*.56,extent*.53,decay,smoke?theta:0)
                    for(let j=0;j<5;j++){
                        const f=Math.sin(j*14.7)
                        const size=h*(smoke?.47:.29)*(1+.26*f)
                        const u=x+dx*(j-2)*.155,v=floor+h*(.084+.1*f+spread*(smoke?.31:.145))
                        const bloom=smoke?1:ease((age+56-46*j)/88)
                        this.mark(motif,u,v,size,size*bloom,live*(smoke?.72:.97)*bloom,smoke?theta*(j%2?1:-1):f*21)
                    }
                }
                break
            }
            case "fist":
                if(cel>=2){
                    this.mark(24,mx-dx*.24*t,my,extent*.86,extent*.37,tail,3,light)
                    this.mark(motif,mx,my,extent*.72,extent*.78,decay,38)
                    if(i>=0)for(let j=0;j<3;j++){
                        const b=1.27*j
                        this.mark(motif,x+Math.cos(b)*h*.19,y+Math.sin(b)*h*.22,h*.58,h*.59,live,62*j)
                    }
                }
                break
        }
        if(i<0)return
        this.impact(front,x,y,floor,h,dt,bright,a,i===hits.length-1,light,dark)
    }

    // Three different contacts, one clock. Do not schedule the axe or the
    // rupture if an earlier blow killed the target.
    private splitPeak(g:cc.Graphics,front:cc.Graphics,actor:HuntFighter,target:HuntFighter,
                      h:number,age:number,dt:number,a:number){
        const {cx,cy,flight,tipX,tipY,index}=this.pose
        const x=target.node.x,y=target.node.y,floor=target.foot.y,beats=actor.beats
        const chop=beats[1]?.at-beats[0].at,rift=beats[2]?.at-beats[0].at
        const rise=ease((age+430)/270),dark=0xa11011,gold=0xffc474
        const cleave=beats[1]?ease((age-chop+38)/167):0
        const burst=beats[2]?ease((age-rift)/242):0
        const heat=1-ease(dt/103)
        const base=floor-h*(.03+.38*(1-rise))
        // Opposing rock faces frame the victim. Split along the same seam
        // into which the axe is about to fall.
        for(const s of [-1,1]){
            const rock=x+s*h*(.19+.39*cleave+.15*burst)
            const height=h*(s===1?.56:.49)
            this.mark(29,rock,base+height*.46-h*(.08*cleave+.16*burst),h*.68,height,
                .79*rise*(1-.91*burst),s*(-4-22*cleave),s===1?0xffdbaa:0xffac90,-3,s===1)
        }
        this.mark(-1,cx,cy-h*.11,h*.95,h*.78,.58*rise,0,dark,-3)
        this.mark(-1,tipX,tipY,h*.22,h*.19,.78*rise,0,gold,3)
        const drift=ease((age+408)/300)
        // The solar shield travels edge first. Its visible width changes
        // as it turns out of the hand and strikes the near side of the hero.
        if(age<127){
            const f=flight*flight,sx=cx+h*(.12+.022*drift)
            const bx=sx+(x-sx+h*.105)*f,by=cy-h*.12+(y-cy+h*.12)*f+h*.09*Math.sin(Math.PI*f)
            const size=h*(.15+.116*drift+.27*f),fade=rise*(1-ease(age/127))
            this.mark(-1,bx,by,size*1.36,size,fade*.7,0,0xf35011,2)
            this.mark(27,bx,by,size*(.57+.43*Math.sin(drift*2.28)-.52*f),size,fade,22+drift*81+f*60,0xffffff,5)
            if(f>0)for(let j=-3;j<=3;j++){
                const sy=by+h*j*.037
                brush(g,bx,sy,bx+h*f*(.62-.043*Math.abs(j)),sy+h*j*.011,0,0,h*.007,
                    j%2?dark:gold,a*fade)
            }
        }
        if(beats[1]&&age>=0){
            const v=clamp(age/Math.max(chop,1)),fall=v*v*v
            const after=ease((age-chop)/170)
            // Rotate around the cutting edge, not the centre of the handle.
            const angle=-34+103*fall+11*after,r=angle*Math.PI/180
            const w=h*(.44+.51*ease(v)),u=ease(v*1.48)
            const ax=tipX+(x-tipX)*u,ay=tipY+(floor+h*(.74-.62*fall-.08*after)-tipY)*u
            const fade=1-ease((age-chop-45)/163)
            if(fade>0){
                this.mark(28,ax+w*.47*Math.cos(r),ay+w*.47*Math.sin(r),w,w*.527,
                    fade*ease(v*5),angle,0xffffff,5)
                if(v>.36){
                    const top=floor+h*.94
                    const bottom=floor+h*(.65-.65*fall)
                    // Vary taper and length along the outside of the blade.
                    for(let j=0;j<13;j++){
                        const r=Math.sin(j*19),dx=(.24+.095*r)*h
                        const tail=top-h*.24*Math.abs(r)
                        brush(g,x+dx,tail,x+h*.03*r,bottom+h*.075*r,h*(.26+.06*r),0,
                            h*(j<4?.048:.009)*fall,j%3?dark:gold,.77*fade*a)
                    }
                    brush(front,x+h*.27,top,x,bottom,h*.29,0,h*.006*fall,white,fade*a)
                }
            }
        }
        if(age<0)return
        if(beats[1]&&age>=chop){
            const shine=1-ease((age-chop)/350)
            this.mark(-1,x,floor+h*.014,h*(.47+1.4*cleave),h*.16,shine,0,gold,-1)
            for(const s of [-1,1])for(let j=0;j<4;j++){
                const end=x+s*h*(.16+j*.116)*cleave
                const yy=floor+h*.036*Math.sin(j*7+s)
                brush(front,x,floor,end,yy,0,h*.038*(j%2?1:-1),h*(j%2?.012:.005),gold,a*shine)
            }
        }
        if(beats[2]&&age>=rift){
            const lift=ease((age-rift+46)/141),height=h*(.38+.48*lift)
            this.mark(30,x,floor+height*.35,h*(.68+.56*lift),height,1-burst,0,0xffffff,2)
            // Ballistic stone debris, with an unlit back edge.
            for(let j=0;j<25;j++){
                const t=clamp((age-rift+29)/240),s=j%2?1:-1
                const px=x+s*h*t*(.14+.76*Math.abs(Math.cos(j*41)))
                const py=floor+h*t*(1.15+.53*Math.sin(j*11)-1.32*t)
                const d=h*(.019+.035*Math.abs(Math.sin(j*5)))*(1-burst)
                const end=py+d*(1.75-2.4*t),opacity=Math.round(245*a*(1-burst))
                front.fillColor=cc.color(54,25,19,opacity)
                front.moveTo(px,py);front.lineTo(px+s*d*.58,py-d*.34)
                front.lineTo(px+s*d,end);front.lineTo(px+s*d*.24,end+d*.14)
                front.close();front.fill()
                front.fillColor=cc.color(239,142,61,opacity)
                front.moveTo(px+s*d,end);front.lineTo(px+s*d*.24,end+d*.14)
                front.lineTo(px,py);front.lineTo(px+s*d*.47,end-d*.13)
                front.close();front.fill()
            }
        }
        if(heat>0){
            const v=index===0?.17:index===1?.64:.48
            this.mark(-1,x,y,h*v*1.8,h*v,heat*.94,0,0xf03710,8)
            this.mark(23,x,y,h*v,h*v,heat,index===0?0:49,white,9)
        }
    }

    private impact(g:cc.Graphics,x:number,y:number,floor:number,h:number,dt:number,pulse:number,a:number,
                   last:boolean,light:number,dark:number){
        const u=clamp(dt/(last?212:132)),fade=1-u
        const size=h*(last?.44:.32)*(1+u)
        if(pulse>.005){
            const n=this.flash
            n.active=true
            n.zIndex=11
            n.setPosition(x,y)
            n.setContentSize(size,size*.68)
            n.opacity=Math.round(255*pulse)
            this.mark(-1,x,y,size*1.68,size*1.12,pulse*.88,0,dark,8)
            this.mark(23,x,y,size*1.41,size*1.34,pulse,43*u,light,9)
            this.mark(23,x,y,size,size*.72,pulse,-28,white,10)
        }
        this.mark(-1,x,floor,h*1.46,h*.13,.78*fade,0,light)
        if(!fade)return
        for(let j=0;j<(last?30:16);j++){
            const v=j*2.4,b=Math.sin(j*74),r=size*(.07+.45*u+.18*b)
            const dx=Math.cos(v),dy=Math.sin(v)
            const tx=x+r*dx,ty=y+r*dy-h*u*u*.14
            const length=size*(.21+.115*b)*fade
            brush(g,tx,ty,tx+length*dx,ty+length*dy,0,0,h*(j%4?.005:.024)*fade,
                j%3?light:white,a*fade)
        }
    }

    dispose(){
        if(this.disposed)return
        this.disposed=true
        this.halo.dispose()
        this.miniatures.forEach(p=>p.dispose())
        for(const sprite of this.marks)if(cc.isValid(sprite.node,true))sprite.spriteFrame=null
        const textures=new Set<cc.Texture2D>()
        const drop=(f:cc.SpriteFrame)=>{textures.add(f.getTexture());f.destroy()}
        this.paints.forEach(drop)
        textures.forEach(tex=>tex.decRef())
        for(const n of [this.root,this.front])if(cc.isValid(n,true))n.destroy()
        const mask=this.soft.getTexture()
        this.soft.destroy()
        mask.destroy()
    }
}

import { UI_ZORDER } from '../../framework/utils/Enumer'
import { Beat } from './InkRepertoire'

type Point = { x:number, y:number }
type Art = {
    id:number, node:cc.Node, paint:cc.Sprite, frame:number,
    x:number, y:number, sx:number, sy:number, age:number,
    impact:number, swells:number[], pending:Point[]
}
type Mark = { x:number, y:number, age:number, ink:boolean, seed:number, ox:number, oy:number }
const FIRE=100062, STORM=100292
const vermilion=0xc62816, ochre=0xff7331, coal=0x5e1a23, cream=0xfff3b6
const sumi=0x14234e, lapis=0x1551a3, azure=0x68d9ff, white=0xf7ffff
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const noise=(x:number)=>{const n=Math.sin(x*123.876+23.4)*3412.1;return n-Math.floor(n)}
const visible=(a:number)=>Math.round(clamp(a)*255)
const pages = new Map<number,cc.SpriteFrame[]>()
const requested = new Set<number>()
function prepare(id:number){
    if(requested.has(id)||pages.has(id))return
    requested.add(id)
    const key=id===FIRE?'inkFx/duetFire':'inkFx/duetThunder'
    cc.resources.load(key,cc.Texture2D,(error,tex:cc.Texture2D)=>{
        if(error||!tex){cc.warn('duet load failed',key);return}
        const poses:cc.SpriteFrame[]=[]
        tex.setFilters(cc.Texture2D.Filter.LINEAR,cc.Texture2D.Filter.LINEAR)
        // Keep a constant, untrimmed registration for the full animation.
        for(let i=0;i<16;i++){
            const x=Math.round(i%4*tex.width/4),y=Math.round((i>>2)*tex.height/4)
            poses.push(new cc.SpriteFrame(tex,cc.rect(x,y,313,313),false,cc.v2(),cc.size(313,313)))
        }
        pages.set(id,poses)
    })
}
const colors=new Map<number,cc.Color>()
function ink(rgb:number,alpha=1){
    const a=visible(alpha),key=rgb*256+a
    let c=colors.get(key)
    if(!c)colors.set(key,c=cc.color(rgb>>16,(rgb>>8)&255,rgb&255,a))
    return c
}
// A moving pressure tip, tapered at both ends. Spread is perpendicular
// to the flight direction, not a fixed point sprite on top of the victim.
function tip(g:cc.Graphics,x:number,y:number,dx:number,dy:number,w:number,col:number,a=1){
    if(a<.03||w<.08)return
    const h=w/Math.max(.01,Math.sqrt(dx*dx+dy*dy)),u=-dy*h,v=dx*h
    g.fillColor=ink(col,a)
    g.moveTo(x,y)
    g.lineTo(x+dx*.28+u,y+dy*.28+v)
    g.lineTo(x+dx,y+dy)
    g.lineTo(x+dx*.45-u*.8,y+dy*.45-v*.8)
    g.close();g.fill()
}
// Variable-width quadratic ribbons. The dry edges travel independently.
function stroke(g:cc.Graphics,x:number,y:number,mx:number,my:number,ex:number,ey:number,
                lo:number,hi:number,width:number,col:number,a:number){
    lo=clamp(lo);hi=clamp(hi)
    if(hi-lo<.015||a<.025)return
    g.fillColor=ink(col,a)
    const n=12
    for(let i=0;i<2*n;i++){
        const k=i<=n?i/n:2-i/n, t=lo+(hi-lo)*k,s=1-t
        const dx=s*(mx-x)+t*(ex-mx),dy=s*(my-y)+t*(ey-my)
        const w=(i<=n?1:-1)*width*Math.sin(Math.PI*k)*(.57+.76*k)/Math.max(1,Math.sqrt(dx*dx+dy*dy))
        const px=s*s*x+2*s*t*mx+t*t*ex-dy*w,py=s*s*y+2*s*t*my+t*t*ey+dx*w
        if(i===0)g.moveTo(px,py)
        else g.lineTo(px,py)
    }
    g.close();g.fill()
}
function flash(g:cc.Graphics,x:number,y:number,age:number,cold:boolean,scale:number){
    const t=clamp(age/.146),w=1-t
    if(w<=0)return
    const l=scale*(16+20*t)*w
    tip(g,x-l*.69,y-l*.18,l*1.66,l*.42,l*.18,cold?lapis:vermilion,w)
    tip(g,x-l*.78,y-l*.2,l*1.85,l*.47,l*.088,cold?white:cream,1-t*t)
    tip(g,x-l*.078,y-l*.44,l*.17,l*1.2,l*.074,white,w)
}

export default class InkDuet {
    private active:Art[]=[]
    private free:Art[]=[]
    private marks:Mark[]=[]
    private ground:cc.Node
    private top:cc.Node
    private high:cc.Graphics
    private base:cc.Graphics
    private ordinal=0
    private start(root:cc.Node){
        this.ground=new cc.Node('Duet / pigment')
        this.top=new cc.Node('Duet / flecks')
        this.base=this.ground.addComponent(cc.Graphics)
        this.high=this.top.addComponent(cc.Graphics)
        root.addChild(this.ground,UI_ZORDER.hitDownZoder-1)
        root.addChild(this.top,UI_ZORDER.hitUpZoder+1)
    }
    private make(){
        const node=new cc.Node('Duet / cel')
        const paint=node.addComponent(cc.Sprite)
        paint.sizeMode=cc.Sprite.SizeMode.CUSTOM
        this.ground.addChild(node)
        return {node,paint,swells:[],pending:[]} as Art
    }
    cue(id:number,beat:Beat,from:Point,target?:Point){
        if((id!==FIRE&&id!==STORM)||!pages.has(id)||!this.ground)return false
        const cold=id===STORM
        if(beat==='release'){
            if(!target||this.active.length>=8)return false
            const a=this.free.pop()||this.make()
            a.id=id;a.sx=from.x;a.sy=from.y;a.x=target.x;a.y=target.y
            a.age=0;a.impact=-1;a.frame=-1;a.pending.length=0;a.swells.length=0
            a.node.active=false
            a.node.setAnchorPoint(cold?.5:.478,cold?.04:.073)
            const side=cold?228:238
            a.node.setContentSize(side,side)
            a.node.setPosition(a.x,a.y-20)
            this.active.push(a)
            return true
        }
        let close:Art=null,best=Infinity
        for(const a of this.active){
            if(a.id!==id)continue
            if(beat==='pulse'&&a.pending.indexOf(from)>=0){close=a;break}
            const d=(from.x-a.x)**2+(from.y-a.y)**2
            if(d<best){close=a;best=d}
        }
        if(!close)return false
        if(beat==='field'&&cold){
            close.x=from.x;close.y=from.y
            close.node.setPosition(close.x,close.y-20)
        }
        if(beat==='field')close.pending.push(from)
        if(beat==='pulse'){
            if(close.impact<0)close.impact=close.age
            // Each hurt node has many ticks. Start the next stroke only
            // on that node's own first pulse, even with overlapping fields.
            const i=close.pending.indexOf(from)
            if(i>=0){
                close.pending.splice(i,1)
                close.swells.push(close.age)
            }
        }
        if(beat==='strike'){
            // Coalesce same-frame hits at the same point, never modify damage.
            for(const m of this.marks)if(m.ink===cold&&m.age<.049&&
                Math.abs(m.x-from.x)<6&&Math.abs(m.y-from.y)<6)return true
            if(this.marks.length<48)this.marks.push({ink:cold,x:from.x,y:from.y,age:0,
                seed:++this.ordinal,ox:close.x,oy:close.y})
        }
        return true
    }
    private pose(a:Art,i:number,alpha:number){
        a.node.active=true
        a.node.opacity=visible(alpha)
        i=Math.min(15,Math.max(0,i))
        if(a.frame===i)return
        a.frame=i
        a.paint.spriteFrame=pages.get(a.id)[i]
    }
    private fire(a:Art){
        const t=a.age,g=this.high,x=a.x,y=a.y-18
        if(t<.39){
            const v=t/.23
            for(let i=0;i<4;i++){
                const h=i===0?9:i===1?5:i===2?1.8:1
                stroke(g,a.sx,a.sy+i*2,a.sx+(x-a.sx)*.65,a.sy+66-i*14,x,y,
                    (v-.59)*1.23,v-i*.035,h,[coal,vermilion,cream,ochre][i],i===0?.72:.96)
            }
        }
        if(t<.4){
            for(let j=0;j<12;j++){
                const u=noise(j+7),v=noise(j+27),s=(t-.11*u)/.26
                if(s<=0||s>=1)continue
                const q=1-s,bx=a.sx+(x-a.sx)*.65,by=a.sy+31+v*56
                const px=q*q*a.sx+2*q*s*bx+s*s*x+(u-.5)*26,py=q*q*a.sy+2*q*s*by+s*s*y
                tip(g,px,py,(x-a.sx)*.081,(by-a.sy)*(1-s)*.105+(y-by)*s*.12,1.88*u+.72,
                    j%3===0?coal:vermilion,Math.sin(s*3.14))
            }
        }
        if(t<.158)return
        // Each pose is painted separately. Do not grow, spin or shear a still.
        const frames=[.16,.235,.296,.352,.426,.512,.608,.68,.78,.868,.96,1.07,1.2,1.33,1.46,1.58]
        let i=0
        while(i<15&&t>=frames[i+1])i++
        this.pose(a,i,Math.min((t-.158)*22,(1.7-t)*6,1))
        for(let k=0;k<a.swells.length;k++){
            const dt=t-a.swells[k],v=dt/.47
            if(v<0||v>1)continue
            const sign=k===1?-1:1,b=108+k*15,z=v*1.73,weight=1-v*v
            for(let j=0;j<4;j++){
                const l=z-.72+j*.039,r=z-j*.034
                const col=[coal,vermilion,ochre,cream][j]
                stroke(g,x-sign*b*.34,y+12-j*2,x+sign*b*.88,y-15+j*5,
                    x+sign*b,y+62+k*13+j*5,l,r,[7,6,3,1.3][j],col,weight*(j===0?.77:1))
                if(j===0||j===2)stroke(this.base,x+sign*20,y,x-sign*94,y+9+j*11,
                    x-sign*(86+k*13),y+91+k*16,l+.074,r-.08,4-j,col,weight*.9)
            }
            flash(g,x,y+5,dt,false,1.55)
        }
        for(let j=0;j<33;j++){
            const u=noise(j+9),v=noise(j+81),q=(t-.22-(j%11)*.08-u*.32)/(.41+v*.41)
            if(q<0||q>=1)continue
            const dx=(u-.43)*230,dy=53+v*152
            const px=x+dx*q+Math.sin(q*5+u*6)*19,py=y+dy*q
            tip(j%3===1?this.base:g,px,py,dx*.075+Math.sin(q*5)*7,3+v*8,
                (.85+v*1.25)*(1-q*.48),j%5===0?coal:j%3===1?ochre:vermilion,Math.sin(q*3.14))
        }
    }
    private storm(a:Art){
        const dt=a.impact<0?-1:a.age-a.impact
        const g=this.high,x=a.x,y=a.y-18
        if(dt<0){
            this.pose(a,Math.min(4,Math.floor(a.age*19)),a.age*19)
            // Updraft over the caster and two descending feeder strokes.
            const v=a.age*4
            stroke(g,a.sx-28,a.sy-14,a.sx+22,a.sy+14,a.sx-2,a.sy+77,
                v-.55,v*1.6,3.4,sumi,.81)
            stroke(g,a.sx,a.sy+11,a.sx+14,a.sy+31,a.sx-12,a.sy+81,
                v-.52,v*1.5,1.75,azure,.9)
            for(let i=0;i<2;i++){
                const sign=i===0?1:-1
                stroke(g,x+sign*119,y+210,x+sign*38,y+155-i*4,x-13*sign,y+164,
                    v-.37,v+.13,i?1:2,sumi,.85)
            }
            return
        }
        const key=dt<.17?5+Math.floor(dt*21):9+Math.floor((dt-.17)*11.6)
        this.pose(a,key,Math.min((.825-dt)*6,1))
        flash(g,x,y+1,dt,true,2.6)
        if(dt<.215){
            const fade=1-dt/.215
            const oy=y+154
            for(let side=-1;side<=1;side+=2){
                for(let i=0;i<2;i++){
                    const off=side*(18+i*15),drift=side*(45+i*15)
                    const reach=dt*5
                    stroke(this.base,x,oy,x+off*3,oy-66,x+drift,y+7,
                        reach-.35,reach+.29,2.5-i*1.7,i?azure:lapis,fade)
                }
            }
        }
        for(let j=0;j<31;j++){
            const u=noise(j*5),v=noise(j*9+2)
            const t=(dt-.051*u)/(.36+.27*v)
            if(t<=0||t>=1)continue
            const dx=(u-.48)*281,dy=v*187+34
            const px=x+dx*(2*t-t*t),py=y+dy*t-117*t*t
            const speed=1-t*.87
            tip(g,px,py,dx*.12*speed,(dy-234*t)*.11*speed,(1.6+u*1.6)*speed,
                j%3===0?sumi:j%3===1?lapis:azure,1-t*t)
        }
    }
    private contact(m:Mark){
        const {age:t,ink:cold,x,y,seed}=m
        const g=this.high
        if(cold&&t<.17){
            // One fork per real recipient, torn along a stable stepped path.
            const alpha=1-(t/.17)**2,key=seed*13+Math.floor(t*21)
            const sx=m.ox,sy=m.oy+35,dx=x-sx,dy=y-sy
            for(let layer=0;layer<3;layer++){
                let px=sx,py=sy
                const w=[4.1,2.41,1.23][layer]*(1-.47*t/.17)
                for(let i=1;i<=6;i++){
                    const rx=sx+dx*i/6+(i===6?0:(noise(key+i)-.5)*18)
                    const ry=sy+dy*i/6+(i===6?0:(noise(key+i+27)-.5)*22)
                    tip(g,px,py,(rx-px)*1.24,(ry-py)*1.24,w,[sumi,azure,white][layer],alpha)
                    px=rx;py=ry
                }
            }
        }
        if(!cold&&t<.22){
            const side=seed%2?-1:1,v=t/.22
            stroke(g,x-side*7,y-6,x+side*24,y+8,x+side*5,y+38,v*1.4-.24,v*1.6+.26,
                3.4,vermilion,1-v*v)
            stroke(g,x-side*8,y-6,x+side*18,y+8,x+side*3,y+34,v*1.6-.18,v*1.73+.26,
                1.4,cream,1-v*v)
        }
        flash(g,x,y,t,cold,cold?1.24:.8)
        for(let j=0;j<(cold?6:3);j++){
            const u=noise(seed*7+j),v=noise(seed*9+j+10),q=t/(.19+.09*u)
            if(q>1)continue
            const dx=(u-.5)*(cold?82:47),dy=(cold?48:37)*(v+.46)
            const px=x+dx*(q*1.8-q*q),py=y+dy*q-(cold?34:12)*q*q
            const w=(cold?2.42:1.78)*(1-q*.69)
            tip(g,px,py,dx*.26,dy*.23-q*6,w,cold?(j%2?lapis:azure):j%2?ochre:vermilion,1-q*q)
            if(j===0)tip(g,px,py,dx*.19,dy*.18-q*4,w*.69,cream,1-q*q)
        }
    }
    tick(root:cc.Node,dt:number,show:boolean){
        if(!show){if(this.ground)this.clear();return}
        if(!this.ground){
            prepare(FIRE);prepare(STORM)
            this.start(root)
        }
        if(!dt||(!this.active.length&&!this.marks.length))return
        this.high.clear();this.base.clear()
        let n=0
        for(const a of this.active){
            a.age+=dt
            if(a.age>=(a.id===FIRE?1.7:a.impact<0?1.16:a.impact+.825)){
                a.node.active=false
                a.pending.length=0
                this.free.push(a)
            }else{
                if(a.id===FIRE)this.fire(a)
                else this.storm(a)
                this.active[n++]=a
            }
        }
        this.active.length=n
        n=0
        for(const m of this.marks){
            if(m.age<.28){
                this.contact(m)
                m.age+=dt
                this.marks[n++]=m
            }
        }
        this.marks.length=n
    }
    clear(){
        if(cc.isValid(this.top,true))this.top.destroy()
        if(cc.isValid(this.ground,true))this.ground.destroy()
        this.high=this.base=null
        this.ground=this.top=null
        this.active.length=this.free.length=this.marks.length=0
        this.ordinal=0
    }
}

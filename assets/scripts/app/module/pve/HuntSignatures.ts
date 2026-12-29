const black=0x271e27,wine=0x761825,red=0xd62924,ochre=0xa05216,amber=0xffb337,paper=0xfff5cf
const teal=0x075766,mint=0x73e4c9,blue=0x235486,ice=0xc4f7ff,plum=0x5e336c,rose=0xed627b
const turn=Math.PI*2

// The graphics component copies its fill colour. Reuse a single local frame
// and colour scratch for all of the small ornaments in this render pass.
class Pen {
    private g:cc.Graphics
    private dye:cc.Color
    private x:number
    private y:number
    private a:number
    private b:number
    private scale:number
    private alpha:number

    place(g:cc.Graphics,x:number,y:number,angle:number,scale:number,alpha:number){
        if(!this.dye)this.dye=cc.color()
        this.g=g
        this.x=x;this.y=y
        this.a=Math.cos(angle)*scale;this.b=Math.sin(angle)*scale
        this.scale=scale;this.alpha=alpha
    }
    release(){this.g=null}
    move(x:number,y:number){
        this.g.moveTo(this.x+this.a*x-this.b*y,this.y+this.b*x+this.a*y)
    }
    line(x:number,y:number){
        this.g.lineTo(this.x+this.a*x-this.b*y,this.y+this.b*x+this.a*y)
    }
    private curve(u:number,v:number,x:number,y:number){
        this.g.quadraticCurveTo(this.x+this.a*u-this.b*v,this.y+this.b*u+this.a*v,
            this.x+this.a*x-this.b*y,this.y+this.b*x+this.a*y)
    }
    finish(color:number,opacity=1){
        const c=this.dye
        c.r=color>>16;c.g=(color>>8)&255;c.b=color&255;c.a=Math.round(this.alpha*opacity*255)
        this.g.fillColor=c
        this.g.close();this.g.fill()
    }
    dot(x:number,y:number,r:number,color:number,opacity=1){
        this.g.circle(this.x+this.a*x-this.b*y,this.y+this.b*x+this.a*y,r*this.scale)
        this.finish(color,opacity)
    }
    // Signed bend is measured perpendicular to the stroke in the local frame.
    stroke(x:number,y:number,dx:number,dy:number,bend:number,width:number,color:number,opacity=1){
        const len=Math.max(.01,Math.hypot(dx,dy)),nx=-dy/len,ny=dx/len
        const cx=x+dx*.5+nx*bend,cy=y+dy*.5+ny*bend
        this.move(x,y)
        this.curve(cx+nx*width,cy+ny*width,x+dx,y+dy)
        this.curve(cx-nx*width,cy-ny*width,x,y)
        this.finish(color,opacity)
    }
    facet(x:number,y:number,dx:number,dy:number,w:number,color:number,opacity=1){
        const k=w/Math.max(.01,Math.hypot(dx,dy))
        this.move(x,y)
        this.line(x+dx*.43-dy*k,y+dy*.43+dx*k)
        this.line(x+dx,y+dy)
        this.line(x+dx*.43+dy*k,y+dy*.43-dx*k)
        this.finish(color,opacity)
    }
}
const pen=new Pen()

// u = -1 at release, 0 on the first contact, 1 at the end of the short
// afterstroke. The caller owns the clock, visibility and primary trail.
export function signature(g:cc.Graphics,art:string,from:cc.Vec2,to:cc.Vec2,u:number,major:boolean,side:number,arc=0){
    if(!art||art==="rain"||art==="tide"||u<=-1||u>=1)return
    const hit=u>=0,t=hit?1:1+u,age=hit?u:0,open=age*(2-age)
    const dx=to.x-from.x,dy=to.y-from.y
    const x=from.x+t*dx,y=from.y+t*(dy+arc*(1-t))
    const angle=Math.atan2(dy+arc*(1-2*t),dx)
    const size=(major?1.17:1)*(.69+.31*t)
    const alpha=(major?.94:.84)*Math.min(1,3*t)*(1-age*age)
    const p=pen
    p.place(g,x,y,angle,size,alpha)
    switch(art){
        case "flood":{
            // A hooked wave rolls over its own tip. Its high fringe breaks
            // off in droplets when the leading edge reaches the opponent.
            const curl=side*(14+5*Math.sin(t*6)),len=24+42*t
            p.stroke(-len,-curl*.62,len,curl*.62,curl*2,16,teal)
            p.stroke(-len*.84,-curl*.74,len*.84,curl*.74,curl*1.7,8,mint)
            p.stroke(-len*.63,-curl*.44,len*.63,curl*.44,curl*1.87,3,ice)
            p.stroke(0,0,-13,-curl,curl*1.6,8,blue)
            p.stroke(-1,0,-13,-curl,curl*1.3,4,ice)
            for(let i=0;i<5;i++){
                const a=(i-2)*.68+.2*side
                const r=6+4*(i%2)+open*(26+3*i)
                p.dot(Math.cos(a)*r-11,Math.sin(a)*r+curl*.65,3-i*.29,i%2?mint:ice)
            }
            break
        }
        case "cinder":{
            // A single primary feather sheds the vanes into the updraft.
            const length=53+10*t
            p.facet(-length,0,length,0,2.8,wine)
            for(let i=1;i<=5;i++){
                const wave=side*3*Math.sin(i*.5+8*u)
                for(let j=-1;j<=1;j+=2){
                    const x0=-7*i+open*(39-5*i),y0=j*open*(9+3*i)
                    const h=j*(10+6*Math.sin(i*.8))+wave
                    p.stroke(x0,y0,-23,h,-j*6,8.5,i%2?red:wine)
                    p.stroke(x0,y0,-22,h,-j*8,3,amber)
                }
            }
            p.facet(-length,0,length,0,1.3,paper)
            if(hit){
                p.place(g,x,y,0,size,alpha)
                for(let i=-1;i<=1;i++){
                    const h=12+open*(i?26:46)
                    p.stroke(8*i,-4,i*10,h,9-8*i,12,red)
                    p.stroke(8*i,-4,i*6,h*.87,6-7*i,5,amber)
                }
            }
            break
        }
        case "thunder":{
            if(side>0){
                // The shoulder charge starts at the horn and forks wide
                // behind the victim. The other move lands on one hoof.
                for(let j=-1;j<=1;j+=2){
                    const d=j*(15+18*open)
                    p.stroke(-32,0,34,d,1.8*d,12,black)
                    p.stroke(-32,0,34,d,1.93*d,6,amber)
                    p.facet(0,d,14*open,-d*.83,2,ice)
                    p.facet(-21,d*.89,-27,d*.42,2.4,0x5b5d98)
                }
                p.facet(-39,0,41+22*open,0,4,paper)
                break
            }
            // A blunt hoof print. The split lightning changes direction
            // exactly once at the knee, then runs along the ground.
            p.place(g,x,y,side*.21,size,alpha)
            for(let j=-1;j<=1;j+=2){
                const a=j*(8+22*open)
                p.move(j*3,19);p.line(a*1.72,10);p.line(a,-10)
                p.line(j*3,-12);p.finish(black)
                p.facet(a,13,-j*2,-21,3.5,amber)
                if(!hit)continue
                p.move(0,-11);p.line(a,-16);p.line(a*.83,-9)
                p.line(2.2*a,-14);p.line(a*1.15,-16);p.line(1.31*a,-25)
                p.finish(0x5b5d98)
                p.facet(0,-12,a,-6,2.4,ice)
                p.facet(a,-13,1.2*a,-1,1.8,paper)
            }
            const h=14+27*t
            p.move(8,h);p.line(-8,3);p.line(0,5);p.line(-4,-16)
            p.line(9,11);p.line(1,9);p.finish(paper)
            break
        }
        case "phantom":{
            // Three tapering wisps turn inwards, closing like a fox's eye.
            const close=1-open
            for(let i=-1;i<=1;i++){
                const a=side*(i*.79+.39*Math.sin(6*t)+open*2.3)
                p.place(g,x,y,angle+a,size,alpha)
                const len=(i?43:63)*close
                p.stroke(0,0,-len,14*i,20*side,13,plum,.89)
                p.stroke(-3,0,-len,14*i,17*side,6,0xf6b4ff)
                p.dot(-len*.9,14*i+6*side,2.2,paper)
            }
            p.place(g,x,y,side*.23,size,alpha)
            p.stroke(-17,0,34,0,0,23*close,plum)
            p.stroke(-13,0,26,0,0,17*close,0xffccea)
            p.facet(0,-8*close,0,16*close,2.6,black)
            p.dot(3,3,1.6,paper)
            break
        }
        case "hammer":{
            // Staggered corners of an octagonal brass boss.
            const r=8+4*t+16*open
            for(let i=0;i<4;i++){
                const a=i*turn/4+side*(t*.65+open*.4),c=Math.cos(a),s=Math.sin(a)
                const w=r*.62
                p.move(c*r+s*w,s*r-c*w)
                p.line(c*(r+5),s*(r+5))
                p.line(c*r-s*w,s*r+c*w)
                p.line(c*(r-2),s*(r-2))
                p.finish(ochre)
                p.facet(c*r+s*w,s*r-c*w,-2*s*w,2*c*w,1.7,amber)
                p.facet(c*(r+2),s*(r+2),c*(6+5*open),s*(6+5*open),1.95,amber)
            }
            break
        }
        case "needle":{
            const n=major?3:2
            for(let i=-n;i<=n;i++)if(i){
                const s=i/n,b=s*(12+19*open),a=hit?open*18:0
                p.facet(a-25,b*.33,24,b*.9,1.23,blue)
                p.dot(a-24,b*.33,1.55,ice)
            }
            break
        }
        case "moon":{
            const r=10+8*open
            p.place(g,x,y,side*(.86*t+open*.94),size,alpha)
            p.stroke(0,-r,0,2*r,r*1.86,7,plum)
            p.stroke(-1,-r,0,2*r,r*1.66,3.6,paper)
            for(let i=0;i<3;i++){
                const a=t*2.7+open+i*turn/3,xx=(r+4)*Math.cos(a),yy=(r+4)*Math.sin(a)
                p.facet(xx-2.3,yy,4.6,0,1.2,amber)
                p.facet(xx,yy-4.2,0,8.4,1.4,paper)
            }
            if(hit){
                p.place(g,x,y-r*.87,side*.28*open,size,alpha)
                p.stroke(-21,0,42,3,-13*open,3.2,teal)
                p.stroke(-11,-4,30,1,-10*open,1.6,mint)
            }
            break
        }
        case "wheel":{
            const r=10+13*open
            for(let i=0;i<3;i++){
                const a=i*turn/3+side*(4.1*t+3.1*open),c=Math.cos(a),s=Math.sin(a)
                const tx=(c-s*1.36)*r,ty=(s+c*1.36)*r
                p.stroke(-c*r*.6,-s*r*.6,tx,ty,-1.46*r,6.4,red)
                p.stroke(-c*r*.54,-s*r*.54,tx*.89,ty*.89,-1.31*r,2.7,amber)
            }
            break
        }
        case "spear":{
            const curl=5*Math.sin(8*u)
            for(let j=-1;j<=1;j+=2){
                const y0=j*(7+open*10)
                p.stroke(-28,y0+curl,35,-y0*.5,j*11,3.6,teal)
                p.stroke(-20,y0+curl,24,-y0*.5,j*10,1.5,mint)
            }
            p.facet(-12,0,25+open*13,0,2.2,ice)
            break
        }
        case "seal":{
            p.place(g,x,y+7+open*7,side*(.43-.8*t+.52*open),size*(1+open*.29),alpha)
            p.move(-7,13);p.line(7,13);p.line(7,-8);p.line(2,-13);p.line(-7,-13);p.finish(wine)
            p.move(-6,12);p.line(6,12);p.line(6,-7);p.line(1,-12);p.line(-6,-12);p.finish(red)
            p.facet(-5,8,10,0,1.1,amber)
            p.facet(-4,5,8,0,1.1,paper)
            p.move(-1,10);p.line(1,9);p.line(1,2);p.line(4,3);p.line(4,-3)
            p.line(-2,-2);p.line(1,-8);p.line(-4,-1);p.line(2,-1);p.line(2,1)
            p.line(-4,0);p.line(-1,2);p.finish(paper)
            break
        }
        case "frost":{
            const r=4+20*open
            for(let i=0;i<5;i++){
                const a=i*turn/5+side*(t*1.48+open*.67),c=Math.cos(a),s=Math.sin(a)
                const x0=c*r,y0=s*r
                p.stroke(x0,y0,c*13,s*13,2,7.7,teal)
                p.stroke(x0,y0,c*12,s*12,2,5.9,ice)
                p.dot(x0+c*3,y0+s*3,1.25,amber)
            }
            break
        }
        case "brush":{
            p.place(g,x,y,side*(.45-.99*open),size,alpha)
            const len=17+19*open
            p.stroke(-3,13,10,-len,12,8.1,black)
            p.stroke(-7,10,7,-len,8,2.2,wine)
            p.facet(-6,18,6,-12,2.5,amber)
            p.dot(9,-len+10,2.5,black)
            p.dot(15,-len+5+6*open,1.8,red)
            break
        }
        case "arrow":{
            // Two pale goose feathers peel away from the shaft.
            for(let j=-1;j<=1;j+=2){
                const bend=6+open*11+2*Math.sin(7*t+j)
                const x0=-5+open*10,y0=j*(3+14*open)
                p.stroke(x0,y0,-22,j*bend,-j*7,7,ochre)
                p.stroke(x0,y0,-21,j*bend,-j*7,5,paper)
                p.facet(x0+3,y0,-20,j*bend,1,amber)
            }
            break
        }
        case "lance":{
            const x0=-5+open*12
            for(let i=-1;i<=1;i++){
                const wave=7*Math.sin(u*8+i*1.12)
                p.stroke(x0,0,-21+i*6,i*(10+open*14)+wave,wave*1.4,3.6,i===0?wine:red)
            }
            p.facet(x0,-6,0,12,2.7,ochre)
            p.dot(x0,0,2.4,amber)
            break
        }
        case "halberd":{
            if(!hit){
                const w=9+4*t
                for(let j=-1;j<=1;j+=2){
                    p.stroke(-7,0,13,j*w,-j*10,5.5,ochre)
                    p.facet(0,j*w,9,-j*w*.43,2.5,amber)
                }
                p.facet(-6,0,19,0,2.8,paper)
            }else{
                p.place(g,x,y-35-8*open,0,size,alpha)
                for(let j=-1;j<=1;j+=2){
                    const r=j*(6+24*open)
                    p.move(0,3);p.line(r*.42,-2);p.line(r*.56,2);p.line(r,-5)
                    p.line(r*.59,-1);p.line(r*.42,-6);p.line(0,-1);p.finish(ochre)
                    p.facet(r*.42,-1,r*.54,-3,1.6,amber)
                    p.facet(r*.38,2,r*.37,17*Math.sin(Math.PI*age)+3,3,amber)
                }
            }
            break
        }
        case "mirror":{
            const spin=side*(u*1.35+.45),w=9+3*Math.cos(8*u)
            p.place(g,x,y+6*(1-open),spin,size,alpha)
            for(let j=-1;j<=1;j+=2){
                const sep=j*open*13
                p.move(sep,15);p.line(sep+j*w,0);p.line(sep,-15)
                p.finish(j>0?plum:blue)
                p.move(sep,12);p.line(sep+j*w*.79,1);p.line(sep,-9);p.finish(j>0?rose:ice)
                p.facet(sep,-14,0,28,1,paper)
            }
            break
        }
        case "sheath":{
            const s=side*(.78-.35*t-.21*open)
            p.place(g,x,y,angle+s,size,alpha)
            const len=8+t*11+open*17,glint=len*(.65-open*1.4)
            p.facet(-len,0,2*len,0,2.8,black)
            p.facet(-len,.9,2*len,0,.98,ice)
            p.facet(glint-4,-9,8,18,1.45,paper)
            p.dot(glint,0,2,ice)
            break
        }
        case "smoke":{
            p.place(g,x,y+open*13,0,size,alpha)
            for(let i=0;i<3;i++){
                const a=i*turn/3+side*(1.45*t+open),r=7+open*(6+4*i)
                const dx=Math.cos(a)*r,dy=Math.sin(a)*r
                const pigment=i===1?plum:teal
                p.stroke(-dy*.48,dx*.48,dx+dy*.48,dy-dx*.48,r*1.56,6.3,pigment,.59)
                p.dot(dx,dy,6-i*.62,pigment,.5)
                p.dot(dx,dy,2.8-i*.55,i===1?rose:mint,.83)
                p.dot(dx*1.25,dy+6+7*open,1.5,plum)
            }
            break
        }
        case "lotus":{
            p.place(g,x,y+7+8*open,side*Math.sin(7*u)*.11,size,alpha)
            const flame=14+Math.sin(9*u)*3
            p.stroke(0,-3,2,flame,3,7.5,red)
            p.stroke(0,-3,2,flame,-1,4.9,amber)
            for(let i=-2;i<=2;i++){
                const w=i*(5+6*open),h=12-Math.abs(i)*1.7
                p.stroke(0,-9,w,h,3*i,7,i%2?rose:wine)
            }
            p.facet(-10,-8,20,0,2.3,amber)
            break
        }
        case "string":{
            p.place(g,x,y,side*(.22*Math.sin(9*u)-open*.43),size,alpha)
            const top=14+open*9
            p.facet(-12,top,24,0,2.5,black)
            p.facet(-5,top-5,10,10,2.5,ochre)
            for(let j=-1;j<=1;j+=2){
                const tilt=4*Math.sin(11*u+j),spread=j*(8+open*9)
                p.stroke(j*9,top,spread-j*9,tilt-top-8,tilt,1.5,blue)
                p.facet(spread,tilt-6,j*3,-8,2.7,teal)
                p.dot(j*9,top,1.5,amber)
            }
            break
        }
        case "fist":{
            const len=16+15*open
            for(let j=-1;j<=1;j+=2){
                const d=j*(7+open*6+2*Math.sin(13*u))
                p.move(-6,d*.66);p.line(len*.48,d*1.67);p.line(len*.41,d*1.03)
                p.line(len,d*1.95);p.line(len*.25,d*.44);p.line(len*.31,d*1.13)
                p.finish(wine)
                p.facet(len*.26,d*.66,len*.68,d*1.24,1.42,amber)
            }
            for(let i=-1;i<=1;i++)p.facet(-7,i*4.8,12-i*i*3,0,2.25,amber)
            break
        }
        case "lute":{
            // Plucked strings bow forwards in succession, then spread apart.
            for(let i=0;i<3;i++){
                const r=10+3*i+open*9
                const d=6+9*Math.sin(9*u-i*1.15)+12*open
                const x0=(i-1)*(4+8*open)
                p.stroke(x0,-r,0,2*r,-d,1.8,i===1?wine:rose)
                const v=.5+.43*Math.sin(6*u+i)
                p.dot(x0+2*d*v*(1-v),r*(2*v-1),1.85,i===1?amber:wine)
            }
            break
        }
    }
    p.release()
}

// The four thrown props leave the painted hand on the first hit exposure.
// The flight uses the same design units as its complete body drawing.
export function hasMissile(art:string){
    return art==="arrow"||art==="needle"||art==="wheel"||art==="seal"
}

export function missile(g:cc.Graphics,art:string,x:number,y:number,a:number,t:number,k:number){
    const p=pen
    const side=Math.cos(a)<0?-1:1
    p.place(g,x,y,a,k,1)
    const trail=Math.min(1,t*6)
    if(art==="arrow"){
        // Register the head at the contact, with the full nocked shaft behind.
        p.stroke(-86,0,-68*trail,0,0,4,amber,.4*trail)
        for(const j of [-1,1]){
            p.move(-70,0);p.line(-83,5*j);p.line(-91,5*j);p.line(-86,0);p.finish(paper)
            p.stroke(-85,4*j,6,-4*j,0,1,ochre)
        }
        p.move(-90,-1.6);p.line(-9,-1.6);p.line(-9,1.6);p.line(-90,1.6);p.finish(0x391f1d)
        p.stroke(-90,0,86,0,0,1.65,0xe5aa44)
        p.facet(0,0,-14,0,4,0x391f1d)
        p.facet(-1,0,-12,0,3,0xe5aa44)
        p.stroke(-1,0,-9,1,0,1.3,paper)
    }else if(art==="needle"){
        const fan=Math.sin(Math.PI*t)*8
        for(const j of [-1,0,1]){
            const v=j*(4+fan)
            p.stroke(-22,v,-55*trail,0,-j*fan*.5,2.1,ice,.55*trail)
            p.facet(0,v,-24,-j*2,1.8,blue)
            p.facet(0,v,-23,-j*2,1,0xddf0f9)
            p.dot(-22,v-j*2,1.65,0xd8a350)
        }
    }else if(art==="wheel"){
        for(const j of [-1,1])p.stroke(-5,j*9,-52*trail,-j*5,j*9,4,amber,.52*trail)
        for(let i=0;i<12;i++){
            p.place(g,x,y,side*(i*turn/12+turn*t),k,1)
            p.move(6,-3);p.line(12,-4);p.line(17,4);p.line(11,2);p.line(7,3);p.finish(0x7d2e19)
            p.move(7,-2);p.line(12,-3);p.line(16,3);p.line(11,1);p.line(7,2);p.finish(0xf4a736)
            p.facet(9,-3,0,6,1.1,paper)
        }
    }else if(art==="seal"){
        p.stroke(-4,0,-42*trail,0,5,6,red,.68*trail)
        p.place(g,x,y,side*.26*Math.sin(turn*t),k,1)
        for(let i=0;i<4;i++){
            const w=6-i*.75,h=10.5-i*.75
            p.move(-w,h);p.line(w,h);p.line(w,-h);p.line(-w,-h)
            p.finish([0x601514,0xffcc66,0x882019,0xae231d][i])
        }
        p.facet(-3,5,6,0,1.1,0xffcc66)
        p.move(0,7);p.line(1,2);p.line(3,2);p.line(-1,-3);p.line(2,-6)
        p.line(-3,-4);p.line(0,1);p.line(-2,0);p.finish(0xffcc66)
    }
    p.release()
}

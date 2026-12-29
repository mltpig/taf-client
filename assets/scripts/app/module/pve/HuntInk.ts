export const clamp=(v:number)=>Math.min(1,Math.max(0,v))
export const ease=(v:number)=>{const u=clamp(v);return u*u*(3-2*u)}

// The score is written on a 600-unit high sheet, Y up. Flip the sheet
// about the victim's foot when the attacker comes from the other bank.
// Pressure and dry edges are functions of distance along the stroke. They
// never crawl during a hold and don't depend on the browser's frame rate.
export class InkPen {
    private g:cc.Graphics
    private dye:cc.Color
    private ox=0
    private oy=0
    private dx=1
    private dy=1
    private alpha=1
    private left:number[]=[]
    private right:number[]=[]
    private dry:number[]=[]
    count=0

    bind(g:cc.Graphics,x:number,y:number,unit:number,face:number,alpha:number){
        this.g=g
        if(!this.dye)this.dye=cc.color()
        this.ox=x;this.oy=y;this.dx=unit*face;this.dy=unit
        this.alpha=alpha;this.count=0
    }

    private fill(color:number,opacity:number){
        const c=this.dye,g=this.g
        c.r=color>>16;c.g=(color>>8)&255;c.b=color&255;c.a=Math.round(255*clamp(opacity*this.alpha))
        g.fillColor=c
        g.close();g.fill()
        this.count++
    }

    poly(xy:number[],color:number,alpha=1){
        if(alpha<.005||xy.length<6)return
        const g=this.g
        g.moveTo(this.ox+this.dx*xy[0],this.oy+this.dy*xy[1])
        for(let i=2;i<xy.length;i+=2)g.lineTo(this.ox+this.dx*xy[i],this.oy+this.dy*xy[i+1])
        this.fill(color,alpha)
    }

    dot(x:number,y:number,r:number,color:number,alpha=1){
        if(r<.16||alpha<.005)return
        this.g.circle(this.ox+this.dx*x,this.oy+this.dy*y,this.dy*r)
        this.fill(color,alpha)
    }

    line(x:number,y:number,u:number,v:number,width:number,color:number,alpha=1){
        if(width<.1||alpha<.005)return
        const g=this.g,a=u-x,b=v-y,k=.5*width/Math.max(1,Math.sqrt(a*a+b*b))
        const mx=x+.32*a,my=y+.32*b
        g.moveTo(this.ox+x*this.dx,this.oy+y*this.dy)
        g.lineTo(this.ox+(mx-b*k)*this.dx,this.oy+(my+a*k)*this.dy)
        g.lineTo(this.ox+u*this.dx,this.oy+v*this.dy)
        g.lineTo(this.ox+(mx+a*.16+b*k)*this.dx,this.oy+(my+b*.16-a*k)*this.dy)
        this.fill(color,alpha)
    }

    stroke(x:number,y:number,cx:number,cy:number,u:number,v:number,width:number,color:number,alpha=1,seed=0){
        if(alpha<.005||width<.15)return
        const size=Math.abs(cx-x)+Math.abs(cy-y)+Math.abs(u-cx)+Math.abs(v-cy)
        if(size<.5)return
        this.ribbon(x,y,cx,cy,u,v,Math.min(27,6+Math.floor(size/26)),width,color,alpha,seed,false)
    }

    arc(x:number,y:number,rx:number,ry:number,start:number,end:number,width:number,color:number,alpha=1,seed=0){
        if(alpha<.005||width<.15||Math.abs(end-start)<.001||!rx||!ry)return
        this.ribbon(x,y,rx,ry,start,end,Math.min(48,5+Math.ceil(7*Math.abs(end-start))),width,color,alpha,seed,true)
    }

    // Outline the moving brush with two differently loaded edges. A few
    // dry hairs leave a separate, broken filament on the outside of a turn.
    private ribbon(x:number,y:number,a:number,b:number,u:number,v:number,n:number,w:number,color:number,alpha:number,seed:number,arc:boolean){
        const l=this.left,r=this.right,d=this.dry,g=this.g
        const fine=w<5,bristles=w>=8&&n>8
        const k=.5*w,phase=seed*2.71+1.2
        const split=Math.floor(n*(.65+.17*Math.sin(phase)))
        for(let j=0;j<=n;j++){
            const t=j/n,s=1-t,i=j*2
            let px:number,py:number,tx:number,ty:number
            if(arc){
                const rad=u*s+v*t,c=Math.cos(rad),h=Math.sin(rad)
                px=x+a*c;py=y+b*h
                tx=-a*h;ty=b*c
            }else{
                px=s*s*x+2*s*t*a+t*t*u;py=s*s*y+2*s*t*b+t*t*v
                tx=s*(a-x)+t*(u-a);ty=s*(b-y)+t*(v-b)
            }
            const pressure=Math.sqrt(4*t*s)*(1.33-.88*t)
            const noise=fine?0:Math.sin(phase+2.74*j)*.13+Math.sin(phase*.9+j*1.38)*.1
            const q=k*pressure/Math.max(.001,Math.sqrt(tx*tx+ty*ty))
            const nx=-ty*q*this.dx,ny=tx*q*this.dy
            const X=this.ox+px*this.dx,Y=this.oy+py*this.dy
            const bite=!fine&&j===split?.39:0
            l[i]=X+nx*(1+noise-bite);l[i+1]=Y+ny*(1+noise-bite)
            r[i]=X-nx*(1-noise*.73);r[i+1]=Y-ny*(1-noise*.73)
            if(bristles){
                d[i]=X+nx*(1.25+noise*.48);d[i+1]=Y+ny*(1.25+noise*.48)
            }
        }
        g.moveTo(l[0],l[1])
        for(let i=2;i<=n*2;i+=2)g.lineTo(l[i],l[i+1])
        for(let i=n*2-2;i>0;i-=2)g.lineTo(r[i],r[i+1])
        this.fill(color,alpha)
        if(!bristles)return
        const begin=2*Math.floor(.24*n),end=2*(n-1)
        g.moveTo(d[begin],d[begin+1])
        for(let i=begin+2;i<=end;i+=2)g.lineTo(d[i],d[i+1])
        for(let i=end-2;i>begin;i-=2){
            const f=.34*(end-i)/(end-begin)
            g.lineTo(d[i]+f*(l[i]-d[i]),d[i+1]+f*(l[i+1]-d[i+1]))
        }
        this.fill(color,alpha*.78)
        if(w<19)return
        // Skip narrow, irregular slivers where the near-dry brush parts.
        // The streaks share the centreline, even around a tight hairpin.
        const ink=0x090c17
        for(let j=0;j<4;j++){
            const q=Math.sin(phase+j*41.88),outside=j===3
            const m=2*Math.floor(n*(.09+.07*j+.08*q))
            const h=Math.min(2*n,m+2*Math.max(3,Math.floor(n*(.52-.18*q))))
            const ratio=outside?1.14:.12+j*.32+q*.095
            const width=j===0?.063:.024
            for(let i=m;i<=h;i+=2){
                const t=(i-m)/(h-m),f=ratio+.042*Math.sin(5*t+phase)
                const X=r[i]+(l[i]-r[i])*f,Y=r[i+1]+(l[i+1]-r[i+1])*f
                d[i]=X;d[i+1]=Y
                if(i===m)g.moveTo(X,Y)
                else g.lineTo(X,Y)
            }
            for(let i=h-2;i>m;i-=2){
                const t=(i-m)/(h-m),f=width*4*t*(1-t)*(1+.38*Math.sin(i*4.2))
                g.lineTo(d[i]+(l[i]-r[i])*f,d[i+1]+(l[i+1]-r[i+1])*f)
            }
            this.fill(outside?color:ink,alpha*(outside?.91:.47))
        }
    }
}

export class InkScene {
    id:number
    art:string
    hits:number[]
    age:number;end:number
    startAge:number;finishAge:number
    index:number;dt:number
    flight:number
    flightMs:number
    avoided=false
    blocked=false
    private action:{at:number,hits:{kind:string,at:number}[]}

    time(id:number,art:string,action:{at:number,end?:number,hits:{kind:string,at:number}[],dodge?:boolean,immune?:boolean,block?:boolean},now:number,flight:number){
        this.avoided=!!(action.dodge||action.immune)
        this.blocked=!this.avoided&&!!action.block
        if(action!==this.action){
            this.action=action
            this.id=id;this.art=art
            this.hits=action.hits.filter(h=>h.kind==="ultimate").map(h=>h.at-action.hits[0].at)
            if(!this.hits.length)this.hits.push(0)
            this.startAge=action.at-action.hits[0].at
            this.finishAge=(action.end??action.hits[action.hits.length-1].at)-action.hits[0].at
        }
        const age=this.age=now-action.hits[0].at
        this.flightMs=Math.max(1,flight)
        this.flight=clamp(1+age/this.flightMs)
        this.end=age-this.hits[this.hits.length-1]
        let i=this.hits.length-1
        while(i>=0&&age<this.hits[i])i--
        this.index=i
        this.dt=i<0?Infinity:age-this.hits[i]
    }
}

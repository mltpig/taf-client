import {box,inkStroke} from "./BrushUi"

// Draw on a 100-unit square so the same silhouette works on a menu, a badge
// or a compact combat button. Icons never depend on Unicode font coverage.
export function heartShape(g:cc.Graphics,x:number,k:number){
    g.moveTo(x,-41*k)
    g.bezierCurveTo(x+13*k,-25*k,x+46*k,-6*k,x+44*k,16*k)
    g.bezierCurveTo(x+42*k,40*k,x+12*k,46*k,x,21*k)
    g.bezierCurveTo(x-12*k,46*k,x-42*k,40*k,x-44*k,16*k)
    g.bezierCurveTo(x-46*k,-6*k,x-13*k,-25*k,x,-41*k)
    g.close();g.fill()
}

export function glyph(p:cc.Node,kind:string,x:number,y:number,size:number,color="#182846",background="#0C1C27"){
    const n=box(p,"glyph-"+kind,x,y,size,size)
    const g=n.addComponent(cc.Graphics)
    const k=size/100
    g.fillColor=g.strokeColor=new cc.Color().fromHEX(color)
    g.lineCap=cc.Graphics.LineCap.ROUND
    g.lineJoin=cc.Graphics.LineJoin.ROUND
    const path=(a:number[],w=0)=>{
        if(w)g.lineWidth=Math.max(3,w*k)
        g.moveTo(a[0]*k,a[1]*k)
        for(let i=2;i<a.length;i+=2)g.lineTo(a[i]*k,a[i+1]*k)
        if(w)g.stroke()
        else{g.close();g.fill()}
    }
    const line=(...a:number[])=>path(a,9)
    const dot=(a:number,b:number,r:number)=>{g.circle(a*k,b*k,r*k);g.fill()}
    const ring=(r:number,w=8)=>{g.lineWidth=Math.max(3,w*k);g.circle(0,0,r*k);g.stroke()}
    // Broad cuts stay readable at the 18–24px sizes of the ferry dock.
    const cut=()=>g.fillColor=g.strokeColor=new cc.Color().fromHEX(background)
    const triangle=(cx:number)=>path([cx-19,31,cx+22,0,cx-19,-31])
    const star=(r:number,small:number,tips=5)=>{
        const a:number[]=[]
        for(let i=0;i<2*tips;i++){
            const t=i*Math.PI/tips,s=i%2?small:r
            a.push(Math.sin(t)*s,Math.cos(t)*s)
        }
        path(a)
    }
    const sword=(dir:number)=>{
        const flip=(xs:number[])=>xs.map((v,i)=>i%2?v:v*dir)
        path(flip([-23,-8,21,36,44,44,36,21,-8,-23]))
        path(flip([-35,-4,-4,-35]),9)
        path(flip([-20,-20,-38,-38]),10)
    }
    const head=(a:number,b:number,r:number)=>{
        dot(a,b,r)
        const w=r*1.53,h=b-r-5
        path([a-w,h-r,a-w*.8,h-3,a-w*.4,h,a+w*.4,h,a+w*.8,h-3,a+w,h-r,a+w,h-r*1.4,a-w,h-r*1.4])
    }
    switch(kind){
        case "pagoda":
            line(0,43,0,28)
            for(const [y,w] of [[31,36],[8,41],[-15,46]]){
                path([-w,y-8,-17,y,0,y+11,17,y,w,y-8,w-10,y-14,10,y-12,0,y-6,-10,y-12,-w+10,y-14])
            }
            path([-24,-29,24,-29,28,-41,7,-41,5,-31,-5,-31,-7,-41,-28,-41])
            break
        case "fox":
            path([-43,43,-14,28,0,21,14,28,43,43,37,7,42,-9,9,-41,0,-45,-9,-41,-42,-9,-37,7])
            cut()
            for(const s of [-1,1]){
                path([s*32,7,s*12,0,s*6,-13,s*23,-8])
                path([s*31,26,s*14,17,s*28,14])
            }
            path([0,21,6,12,0,1,-6,12])
            path([-8,-27,8,-27,0,-34])
            break
        case "fan":
            path([-47,19,-29,35,0,41,29,35,47,19,20,-21,6,-18,0,-29,-6,-18,-20,-21])
            dot(0,-32,7)
            cut()
            path([-5,31,5,31,0,-7])
            for(const s of [-1,1])path([s*34,16,s*25,22,s*10,-9])
            break
        case "lantern":
            line(-14,36,14,36);line(-14,-26,14,-26)
            g.roundRect(-36*k,-18*k,72*k,46*k,19*k);g.fill()
            path([-6,-26,6,-26,10,-45,-10,-45])
            cut()
            path([-5,20,5,20,5,-10,-5,-10])
            break
        case "folio":
            path([-38,25,0,30,38,25,38,-36,0,-32,-38,-36])
            for(const s of [-1,1])line(30*s,34,30*s,-40)
            cut()
            path([-18,14,17,14,17,6,-18,6])
            path([-18,-3,7,-3,7,-11,-18,-11])
            break
        case "chat":
            g.roundRect(-41*k,-21*k,82*k,58*k,24*k);g.fill()
            path([-22,-16,-27,-40,6,-18])
            cut()
            for(const i of [-1,0,1])dot(i*19,7,6)
            break
        case "more":for(const i of [-1,0,1])dot(i*30,0,9);break
        case "plum":
            for(let i=0;i<5;i++)dot(25*Math.sin(i*2*Math.PI/5),25*Math.cos(i*2*Math.PI/5),18)
            dot(0,0,15)
            cut();dot(0,0,11)
            break
        case "gourd":
            path([-13,43,13,43,11,35,-11,35])
            dot(0,18,18);dot(0,-16,28)
            cut()
            path([-24,5,24,5,24,-1,-24,-1])
            path([-14,-15,0,-6,14,-15,0,-28])
            break
        case "jade":
            ring(31,19);dot(0,36,9)
            path([-7,-28,7,-28,10,-47,0,-42,-10,-47])
            break
        case "play":path([-28,40,40,0,-28,-40]);break
        case "pause":path([-31,35,-9,35,-9,-35,-31,-35]);path([9,35,31,35,31,-35,9,-35]);break
        case "speed":triangle(-21);triangle(22);break
        case "arrow":case "back":case "down":case "up":
            path([-42,8,4,8,4,31,43,0,4,-31,4,-8,-42,-8])
            n.angle=kind==="up"?90:kind==="down"?-90:kind==="back"?180:0
            break
        case "close":line(-27,-27,27,27);line(-27,27,27,-27);break
        case "check":path([-42,0,-30,12,-12,-9,35,35,44,23,-12,-35]);break
        case "plus":line(-32,0,32,0);line(0,-32,0,32);break
        case "lock":
            g.roundRect(-33*k,-36*k,66*k,45*k,6*k);g.fill()
            line(-20,10,-20,27,-12,38,12,38,20,27,20,10)
            break
        case "info":ring(40);dot(0,18,6);line(-5,2,1,2,1,-20);line(-6,-20,9,-20);break
        case "star":star(47,22);break
        case "drop":
            g.moveTo(0,47*k)
            g.bezierCurveTo(-5*k,28*k,-33*k,5*k,-33*k,-11*k)
            g.bezierCurveTo(-33*k,-52*k,29*k,-57*k,33*k,-13*k)
            g.bezierCurveTo(33*k,5*k,9*k,29*k,0,47*k)
            g.fill();break
        case "sword":sword(1);break
        case "swords":sword(1);sword(-1);break
        case "shield":path([0,43,37,29,32,-9,22,-26,0,-44,-22,-26,-32,-9,-37,29]);break
        case "heart":heartShape(g,0,k);break
        case "snow":
            for(let i=0;i<6;i++){
                const t=Math.PI*i/3,c=Math.cos(t),s=Math.sin(t)
                path([0,0,c*43,s*43],7)
                path([c*33-s*11,s*33+c*11,c*23,s*23,c*33+s*11,s*33-c*11],6)
            }
            break
        case "slow":line(-33,26,0,3,33,26);line(-33,-7,0,-31,33,-7);break
        case "fire":path([-7,48,14,31,19,7,32,24,39,-9,29,-30,8,-43,14,-19,0,-4,-14,-27,-9,-43,-30,-29,-39,-7,-30,17,-22,3,-6,26]);break
        case "boss":case "poison":
            if(kind==="boss"){
                path([-44,45,-25,24,-13,23,-33,2,-44,18])
                path([44,45,25,24,13,23,33,2,44,18])
            }
            path([-30,-7,-35,8,-28,26,-16,33,16,33,28,26,35,8,30,-7,17,-17,16,-31,-16,-31,-17,-17,-30,-7],8)
            dot(-14,5,7);dot(14,5,7);line(0,-24,0,-33)
            break
        case "bolt":path([3,43,33,43,7,10,36,10,-20,-46,-5,-7,-34,-7]);break
        case "music":dot(-25,-23,14);dot(22,-13,14);line(-15,-23,-15,26,32,38,32,-13);line(-13,14,30,25);break
        case "wind":line(-39,14,11,14,20,22,20,30,12,36,4,32);line(-22,-2,31,-2,40,6);line(-40,-19,8,-19,15,-27,10,-36,-1,-35);break
        case "bleed":for(let i=-1;i<=1;i++)path([-18+i*21,-37,-4+i*21,20,17+i*21,39,5+i*21,-14]);break
        case "crack":path([-33,26,1,40,-15,5,0,5,-24,-23,-33,-6]);path([34,26,11,37,1,13,20,13,-15,-32,0,-44,27,-19]);break
        case "burst":star(45,19,8);break
        case "target":ring(31);dot(0,0,11);for(const i of [-1,1]){line(i*25,0,i*44,0);line(0,i*25,0,i*44)}break
        case "coin":ring(38,11);path([-11,11,11,11,11,-11,-11,-11]);break
        case "team":head(-20,12,15);head(21,12,15);break
        case "map":path([-40,26,-14,38,14,27,40,38,40,-27,14,-38,-14,-27,-40,-38,-40,26],7)
            path([-14,35,-14,-24],6);path([14,24,14,-35],6);break
        case "reset":case "retry":case "auto":
            g.lineWidth=9*k
            g.arc(0,0,34*k,Math.PI*.83,-Math.PI*.97,false);g.stroke()
            path([-46,35,-38,1,-6,20])
            if(kind==="auto")path([-8,15,16,0,-8,-15])
            break
        case "clock":ring(38);line(0,23,0,0,18,-10);break
        case "wave":for(const y of [-16,12])path([-42,y,-25,y+9,0,y-4,24,y+9,42,y],9);break
        case "hand":
            path([-24,-25,-42,2,-38,10,-29,11,-18,-1,-18,35,-12,43,-4,37,-4,11,6,20,16,14,28,14,36,5,34,-20,22,-38,-10,-38])
            break
        case "flag":line(-29,-41,-29,38);path([-28,36,-1,39,19,31,41,36,33,14,41,-6,14,-10,-6,-1,-28,-4]);break
        case "trophy":
            path([-25,36,25,36,21,4,6,-16,-6,-16,-21,4])
            line(-21,28,-40,28,-36,7,-17,-6);line(21,28,40,28,36,7,17,-6)
            line(0,-13,0,-33);line(-21,-36,21,-36);break
        case "move":
            line(0,34,0,-34);line(34,0,-34,0)
            for(const i of [-1,1]){line(-12,26*i,0,40*i,12,26*i);line(26*i,-12,40*i,0,26*i,12)}
            break
        case "ticket":path([-41,27,41,27,41,9,32,0,41,-9,41,-27,-41,-27,-41,-9,-32,0,-41,9,-41,27],7)
            line(-12,-22,-12,22);dot(13,0,8);break
        case "swap":path([-42,9,8,9,8,-1,36,18,8,38,8,25,-42,25]);path([42,-9,-8,-9,-8,1,-36,-18,-8,-38,-8,-25,42,-25]);break
        case "tune":for(let i=-1;i<=1;i++){line(-36,24*i,36,24*i);dot(i===0?16:-16,24*i,11)}break
        default:star(42,14,4)
    }
    return n
}

export function brushWash(n:cc.Node,w:number,h:number,paint="#112F33"){
    inkStroke(n,w,h,paint)
}

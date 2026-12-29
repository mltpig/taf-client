// Build-time illustration. The profiles come from the project's own texture
// sheets. Everything below the collars, the hair, props and cloth are drawn
// in pose space. Runtime playback needs no rig, vectors or source sheets.
const {Path2D}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const ink='#281a1b',hair='#302022',cream='#ffe9c8',skin='#ffe4c5',gold='#e7aa45'
const red='#ba3028',dark='#771e21',black='#342220',grey='#55413a',rad=Math.PI/180
const add=([x,y],a,d)=>[x+d*Math.cos(a*rad),y+d*Math.sin(a*rad)]
function brush(c){
    c.lineJoin=c.lineCap='round'
    function path(d,fill,stroke=ink,w=1.7){
        const p=new Path2D(d)
        if(fill){c.fillStyle=fill;c.fill(p)}
        if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p)}
    }
    const line=(d,col,w=1.3)=>path(d,null,col,w)
    function at(x,y,a,fn){
        c.save();c.translate(x,y);c.rotate(a*rad);fn();c.restore()
    }
    function texture(img,x,y,scale,d){
        c.save()
        c.scale(scale,scale);c.translate(-x,-y)
        c.clip(new Path2D(d));c.drawImage(img,0,0)
        c.restore()
    }
    function link([x,y],[u,v],fn){
        at(x,y,Math.atan2(v-y,u-x)/rad,()=>fn(Math.hypot(u-x,v-y)))
    }
    function petal(x,y,s,a=0){
        at(x,y,a,()=>{
            c.scale(s,s)
            for(let i=-2;i<=2;i++)at(0,0,i*38,()=>{
                path('M0 1 Q-11 -9 0 -21 Q10 -10 0 1',i%2?dark:red,cream,1.5)
                line('M0 0L0 -10',gold)
            })
            path('M-6 0L-3 -6L0 -4L4 -6L6 0L1 3Z',gold,ink,.8)
        })
    }
    return {path,line,at,texture,link,petal}
}
function shen(c,img,pose){
    const {path:P,line:L,at,texture,link,petal}=brush(c)
    const [x,y,a,fx,fy,bx,by,gx,gy,b,ox,oy,w,h,depth]=pose
    const neck=add([x,y],a-90,58),[nx,ny]=neck
    const hand=[gx,gy],off=[ox,oy], front=add(neck,a+45,10),back=add(neck,a+139,16)
    const tip=add(hand,b,111),t=w/70
    const insertion=b>=145?depth:0
    const socket=add(hand,b,13+(1-insertion)*98)
    // Long ponytail and two silk streamers share a tie, with different arcs.
    at(nx-19,ny-22,26*t-17,()=>{
        const l=83+t*66,k=75-t*66
        P('M7 0 Q-23 -27 -48 4 C-82 32 '+[-l,-5,-l-8,k+16]+' Q'+[-l+3,k-6,-l+25,k-7]+' Q'+[-l+4,k+4,-l+25,k+23]+' C'+[-l+10,k-16,-26,k+12,6,5]+'Z',hair)
        P('M-9 4 C-43 -6 '+[-l+23,k-6,-l,k+29]+' Q'+[-l-16,k-6,-63,7]+'Z',hair,null)
        P('M2 1 C-38 -19 '+[-l+14,k-18,-l+7,k+2]+' C'+[-l+14,k-12,-40,-16,2,1],cream,null)
        for(const [j,angle] of [[1,-8],[0,11]]){
            at(0,1,angle,()=>{
                const e=k-29+j*17
                P('M4 -2 C-44 23 '+[-l+12,e-43,-l-15,e+8]+' C'+[-l+17,e-24,-64,33,4,3]+'Z',red,ink,1.4)
            })
        }
    })
    // Wide-legged stance, with separately planted heel and leading toe.
    for(const [u,v,dir] of [[bx,by,-1],[fx,fy,1]])at(u,v,0,()=>{
        c.scale(dir,1)
        P('M-24 -32L-10 -39L4 -13L19 -5L10 -3L-1 -6Z',skin)
        P('M-3 -13Q6 -5 17 -7L23 -3Q22 1 8 0L-1 -3L-4 0H-9L-8 -13Z',ink)
        L('M5 -5L18 -4',cream,1)
    })
    const kx=Math.max(fx-x-19,29), ky=(fy-y)*.37
    const hem=fy-y-20,trail=Math.min(bx-x-17,-73-w*.84),floor= -y
    at(x,y,0,()=>{
        P('M-10 -4L'+[bx-x-7,by-y-20]+'Q'+[-15,floor-5,kx+30,hem]+'L22 3Z',dark)
        P('M-13 -6 C4 17 '+[kx-20,ky-21,kx+4,ky-5]+' L'+[kx+20,hem]+' Q'+[kx-28,hem-5,8,floor-2]+' L'+[trail+32,floor-12]+'Z',red)
        P('M12 3 Q'+[18,ky,kx+4,ky-4]+' Q'+[kx-11,hem+2,-19,floor-8]+'Z',black,null)
        P('M-2 1 Q'+[23,ky+8,kx+5,ky-4]+' Q'+[9,ky+18,2,14]+'Z',cream,null)
        P('M'+[kx+4,ky-3]+'L'+[kx+17,hem-2,kx-3,hem-1]+'Z',cream,null)
        P('M'+[kx+3,ky]+'Q'+[kx-10,hem-8,1,floor-6]+'L'+[18,floor-12]+'Z',cream,null)
        P('M-15 -10 C-28 31 '+[trail+12,24,trail+1,floor-20]+' Q'+[trail+22,floor-34,trail+37,floor-27]+' L'+[trail+12,floor-6]+' Q'+[-40,floor+6,6,2]+'Z',hair)
        P('M-10 -5 Q'+[-34,32,trail+44,42]+' L'+[trail+66,52]+'Q-21 30 -10 -5',red,ink,1.1)
        P('M0 4 Q'+[-33,floor-32,trail+1,floor-3]+' Q'+[-54,floor+14,1,6]+'Z',cream,ink,1.2)
        P('M6 4 Q'+[-23,floor-8,trail+45,floor-3]+' Q'+[-11,floor+9,6,4],red,ink,1.1)
        const tx=trail*.5,ty=floor*.61
        at(tx,ty,-23,()=>{
            for(let i=0;i<3;i++)at(-16-i*9,-6,i*8,()=>{
                P('M0 0Q-10 -12 -19 -9L-9 -2L-19 2Q-11 5 0 0',gold,ink,.8)
            })
            petal(0,0,.92,-8)
            petal(22,-12,.53,48)
        })
    })
    function sleeve(s,to,side){
        const [ax,ay]=s,[u,v]=to
        const elbow=[(ax+u)/2-4,(ay+v)/2+Math.max(0,27-Math.hypot(ax-u,ay-v)*.29)]
        const [ex,ey]=elbow
        const tail=Math.max(-124,Math.min(-18,-66-w*.57-v))
        const cuff=[u+(ex-u)*.22,v+(ey-v)*.22], [cx,cy]=cuff
        const endX=cx+tail*.34-24-w*.52,endY=Math.min(-6,cy+93-w*.62)
        const mid=[cx-13,cy+50-w*.38]
        P('M'+[ax,ay-8]+' Q'+[ex,ey-8,cx+7,cy-7]+' C'+[...mid,endX+20,endY-30,endX,endY]+' Q'+[endX-12,endY-28,ex-11,ey+10]+' L'+[ax-3,ay+9]+'Z',red)
        P('M'+[cx,cy-7]+'Q'+[cx-4,cy+40-w*.42,endX,endY]+' Q'+[endX+12,endY-22,ex-6,ey+8]+'Z',black,null)
        P('M'+[cx+4,cy-5]+'Q'+[cx-1,cy+49-w*.52,endX+1,endY-1]+' Q'+[cx-17,cy+28-w*.35,cx-5,cy-6]+'Z',cream,ink,1)
        link(s,elbow,d=>{
            P('M0 -9L'+[d+5,-8,d,11,-1,10]+'Z',red,ink,1.3)
            L('M6 -9Q12 1 7 9M'+[d-8,-8]+'l6 16',cream,2)
            P('M1 5L'+[d-4,2,d,9,1,9]+'Z',dark,null)
        })
        link(cuff,to,d=>{
            P('M-4 -6L'+[d+3,-4,d+3,4,-4,5]+'Z',skin,ink,1.3)
            if(side)at(d,0,0,()=>P('M-3 -4L7 -8L4 -3L18 -4L9 0L16 2L8 3L11 6L-4 4Z',skin,ink,1.3))
        })
    }
    if(!insertion)sleeve(front,hand,false)
    at(x,y,a,()=>{
        P('M-12 6Q-11 -15 -22 -43Q-19 -56 -7 -58L-6 -71H8L7 -60Q22 -58 21 -40L10 -3L12 3Z',skin)
        P('M-22 -46Q-6 -46 1 -35Q9 -46 22 -42L10 -5L11 5L-13 6Z',black)
        P('M-21 -44L-7 -42L1 -34L12 -41L21 -40L18 -31L11 -35L1 -27L-8 -35L-19 -36Z',red,cream,1.6)
        for(let j=0;j<3;j++)L('M-14 '+(-11+j*5)+'q13 6 27 2',gold,2)
        petal(7,-4,.45,32)
        L('M-9 -54L-1 -49L7 -52',ink,.85)
    })
    at(nx,ny,h,()=>texture(img,798,191,.675,'M746 132L768 111L796 127L840 140L837 186L810 187L806 198L791 199L789 194L755 193Z'))
    sleeve(back,insertion?socket:off,!insertion)
    // During the draw and return the steel runs inside the scabbard.
    if(insertion){

        at(...socket,b,()=>{
            P('M-1 -6H100L112 0L101 6H-1Z',black)
            L('M4 -3H98',red,2.7)
            L('M2 -6V6 M7 -6V6 M94 -5V5 M100 -4V4',gold,3)
        })
        at(...socket,b,()=>P('M-3 -5L7 -7L10 3L5 8L-4 4Z',skin))
        sleeve(front,hand,false)
    }
    at(gx,gy,b,()=>{
        const length=111-98*insertion
        if(length>14){
            P('M11 -4L'+[length-12,-2,length,0,length-12,2,11,4]+'Z',cream,ink,1.55)
            P('M11 0H'+(length-3)+'L11 3Z','#baa38a',null)
            L('M18 -2H'+(length-10),'#fffde9',1.1)
        }
        P('M-23 -3H12V3H-23Z',hair)
        L('M-19 -3l3 6M-13 -3l3 6',gold,2)
        for(const s of [-1,1])at(12,0,0,()=>{
            c.scale(1,s)
            P('M-4 0Q-11 -9 -4 -11Q1 -12 0 -7Q5 -13 9 -8Q11 -3 4 1Z',gold,ink,1.2)
            L('M-5 -7Q-2 -10 -1 -4Q5 -8 6 -5L3 -4',ink,1.4)
        })
        P('M8 0L12 -5L17 0L12 5Z',red,gold,1.6)
        P('M-8 -2Q-8 -9 0 -7L7 -5L7 2L-1 7L-7 5Z',skin,ink,1.4)
        L('M3 0L3 4 M-1 1L-1 5 M-5 0L-5 4',ink,.9)
        at(-21,0,90-b+w*.76,()=>{
            L('M0 0H9',gold,2)
            P('M7 -2Q18 -2 37 -7L40 6L7 2Z',red,ink,1.3)
            L('M11 0L37 2',dark,1.4)
        })
    })
    return {tip:insertion?add(hand,b,111-98*insertion):tip,grip:hand}
}

function lu(c,img,pose){
    const {path:P,line:L,at,texture,link}=brush(c)
    const [x,y,a,fx,fy,bx,by,gx,lift,b,w,h,sep]=pose
    const gy=Math.min(lift,-122*Math.sin(b*rad)-27*Math.abs(Math.cos(b*rad)))
    const [nx,ny]=add([x,y],a-90,78),hand=[gx,gy],tip=add(hand,b,104)
    const back=add([nx,ny],a+148,34),front=add([nx,ny],a+34,31)
    const nearGrip=add(hand,b,-sep/2),farGrip=add(hand,b,sep/2)
    at(nx-14,ny-23,w-9,()=>{
        for(let i of [-1,1])at(0,0,12*i,()=>{
            P('M3 -1C-36 23 -73 -27 -92 18C-66 -8 -35 43 3 6Z',gold)
            P('M-5 4Q-35 17 -68 3Q-30 20 -5 4','#a46229',null)
        })
    })
    for(const [u,v,s] of [[bx,by,-1],[fx,fy,1]]){
        const knee=[u-s*6+11,(v+y)/2-7]
        link([x,y],knee,d=>{
            P('M-16 -23H'+d+'v44L-6 25Z',black)
            L('M9 -18L'+[d,-17],gold,2)
        })
        link(knee,[u,v],d=>{
            P('M-10 -21L'+[d-4,-13,d-3,13,-11,22]+'Z',ink)
            P('M-9 -19L'+[d*.69,-14,d*.59,18,-14,25]+'Z',black,gold,1.6)
            L('M-9 -3L'+[d*.48,15],cream,1)
        })
        at(u,v,0,()=>{
            c.scale(s,1)
            P('M-13 -17H9L19 -9L30 -6L31 -1L-16 0Z',black)
            L('M-13 -4H27M-8 -16L8 -13',gold,2)
        })
    }
    at(x,y,0,()=>{
        const edge=bx-x-24,hem=-y-28
        P('M-20 -7Q-36 29 '+[edge,hem-12]+' L'+[edge+22,hem-13,edge+9,hem-1]+' Q'+[5,hem+11,fx-x+17,hem-20]+' Q62 24 16 -5Z',black)
        L('M-22 7Q-16 39 '+[edge+5,hem-14]+' M-11 17Q-25 51 '+[edge+19,hem-4]+'Q-32 78 -13 62',gold,1.8)
        P('M-3 0Q14 17 -6 '+hem+'Q23 '+(hem-13)+' '+[fx-x+16,hem-20]+' Q57 10 19 -1Z',gold)
        L('M5 7Q11 43 0 '+(hem-5)+'Q23 '+(hem-16)+' '+[fx-x+13,hem-22]+'Q52 17 17 2',cream,2.1)
        L('M-3 3Q30 20 37 9M-3 7Q25 26 40 14',ink,1.6)
        for(let n=0;n<3;n++)at(11+n*10,hem-18-n*4,0,()=>{
            L('M-7 0C-3 -15 9 -8 6 -3C4 1 -1 -4 2 -5',cream,2.1)
        })
        for(let j=0;j<3;j++)at(-21+7*j,5,0,()=>{
            const d=j===1?34:20
            L('M0 0v'+d+'l-3 6h6l-3 -6',gold,1.9)
        })
    })
    function arm(s,g,side){
        const [u,v]=s,[r,t]=g
        const e=[(u+r)/2+(side?-6:12),(v+t)/2+Math.max(2,35-Math.hypot(u-r,v-t)*.34)]
        link(s,e,d=>{
            P('M-10 14Q-26 -2 -12 -14Q2 -24 21 -14Q'+[d-21,-16,d,-11]+'L'+[d+8,5,d,13]+'Q'+[d*.53,23,16,14]+'Q4 19 -10 14',skin)
            P('M-10 12Q11 18 24 8Q'+[d*.63,16,d,7]+'L'+[d,12]+'Q26 20 14 13Q0 20 -10 12','#dcaa7f',null)
            L('M12 -13Q15 3 7 8M12 -1Q20 3 24 0',ink,1.4)
        })
        link(e,g,d=>{
            P('M-9 -8Q-2 -19 12 -15L'+[d+1,-10,d+3,9]+'Q-11 21 -9 -8',skin)
            P('M4 -15Q11 -20 '+[d-6,-11]+'L'+[d-4,11,4,15]+'Q9 0 4 -15Z',black)
            for(const p of [.25,.52,.77])L('M'+[d*p,-13]+'q5 12 0 25',gold,1.7)
        })
    }
    if(sep>4)arm(front,farGrip,false)
    at(x,y,a,()=>{
        P('M-19 0L-45 -57Q-26 -78 -11 -77V-89H14L17 -76L36 -66Q42 -39 20 1Z',skin)
        P('M-37 -72L-27 -75L-18 -57H17L18 -76L26 -72L25 -58L37 -56Q36 -31 22 4L-24 3Q-42 -24 -38 -46L-28 -55Z',black)
        L('M-32 -72L-22 -53L22 -53V-72M20 -53H32L33 -47',gold,2)
        P('M-22 -12Q3 -24 14 -37L29 -26L20 -5Z',gold)
        L('M-16 -13L14 -31L26 -25',cream,2)
        P('M-29 -9Q-4 -5 24 -11L24 0Q-2 6 -29 1Z',ink,gold,2)
        for(let i=0;i<5;i++)L('M'+[-23+i*10,-6]+'h6v5h-5v-3h3',gold,1.1)
    })
    at(nx,ny,h,()=>texture(img,199,52,1.14,'M174 5L226 6L222 38L213 39L211 48L207 52L199 48L188 45L187 36L177 34Z'))
    if(sep<=4)arm(front,[nx+24,ny-2],false)
    arm(back,nearGrip,true)
    at(gx,gy,b,()=>{
        P('M-46 -6L90 -5L90 5L-46 6Z','#865438')
        L('M-37 -3H81','#c99862',2)
        P('M-49 -7H-42V7H-49Z',grey)
        P('M72 -11H90V11H72Z',grey)
        P('M80 -24L91 -31H114L122 -22V25L111 30H86L80 24Z',grey)
        P('M90 -19H120V24L90 23Z','#605551')
        P('M80 -24L91 -31H113L121 -22L90 -19Z','#887666')
        L('M91 22V-17H117V3H97V-11H111V-3H104V-6',cream,2.5)
        L('M80 -19L88 -15V22L82 18','#3c3130',2)
    })
    for(const [u,v] of [nearGrip,sep>4?farGrip:[nx+24,ny-2]])at(u,v,b,()=>{
        P('M-11 -6Q-6 -16 5 -11L12 -6L10 6L4 10L-8 9L-11 1Z',skin)
        L('M-5 1L-4 8M0 0L1 9M6 -1V7M-8 -5L2 -3L5 0',ink,1.4)
    })
    return {tip,grip:hand}
}
module.exports={shen,lu}

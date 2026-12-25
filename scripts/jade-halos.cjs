// Offline exposure pass for the paper actors' aureoles. Run from the project
// root with node scripts/jade-halos.cjs. The last tile has a separate
// star in the lower right, so the orbit and the glints can run on separate clocks.
const fs=require('node:fs'),{PNG}=require('pngjs')
const N=384,R=129,TAU=2*Math.PI,{sin,cos,exp,abs,pow,min,max,PI}=Math
const target='assets/resources/inkPortrait/heroHalo.png'
const out=new PNG({width:N*5,height:N*4})
const film=new Float32Array(N*N),gold=new Float32Array(N*N)
const round=(n,phase,fn)=>{for(let i=0;i<n;i++)fn(phase+TAU*i/n,i)}
const pole=(a,r=R,t=0)=>[sin(a)*r+cos(a)*t,-cos(a)*r+sin(a)*t]
let seed=0,origin=N/2
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
// A brush stroke deposits light per unit length, independent of tessellation.
function dot([x,y],w,e,gilt=false){
    if(w<.03||e<.002)return
    const plate=gilt?gold:film
    x+=origin-.5;y+=origin-.5
    const r=2*w+1,k=-1.82/(w*w+.18)
    for(let j=max(0,Math.ceil(y-r));j<=min(N-1,y+r);j++){
        const dy=(y-j)**2
        for(let i=max(0,Math.ceil(x-r));i<=min(N-1,x+r);i++)
            plate[j*N+i]+=e*exp(k*((x-i)**2+dy))
    }
}
function stroke(path,n,w,a,gilt=false,fall=.58){
    let p=path(0)
    for(let i=1;i<=n;i++){
        const t=i/n,q=path(t),m=pow(sin(t*PI),fall),r=.28+w*m
        const len=Math.hypot(q[0]-p[0],q[1]-p[1])
        dot(q,r,a*len*m/r,gilt)
        p=q
    }
}
const line=(p,q,w,a,gilt=false,fall=.58)=>stroke(t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],
    Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])*2),w,a,gilt,fall)
const bow=(angle,r0,r1,span,bend,w,e,gilt=false)=>stroke(t=>
    pole(angle+t*span,r0+(r1-r0)*t+bend*4*t*(1-t)),Math.ceil((abs(span)*R+abs(r1-r0)+abs(bend)*3)*2),w,e,gilt)
function star([x,y],s,e=1,g=true){
    dot([x,y],s*.41,e*.27,g);dot([x,y],2.6,3*e,g)
    round(4,0,(a,i)=>{
        const r=s*(i%2?.7:1)
        stroke(t=>[x+sin(a)*r*t,y-cos(a)*r*t],90,1.8,1.25*e,g,1.6)
        line([x,y],[x+sin(a)*r*1.28,y-cos(a)*r*1.28],.18,.56*e,g,0)
    })
}
function gem(a,r,h,w,g=true){
    const c=pole(a,r)
    for(const sign of [-1,1]){
        const side=pole(a,r,w*sign)
        line(pole(a,r+h),side,.67,1.2,g,0)
        line(side,pole(a,r-h),.62,.84,g,0)
    }
    dot(c,w,.74,g);line(pole(a,r+h),pole(a,r-h),.38,.9,g)
}
function leaf(a,r,len,width,sweep=0,gilt=false){
    for(let j=-3;j<=3;j++)stroke(t=>pole(a+t*sweep,r+t*len,j*width*sin(t*PI)/3),110,
        abs(j)===3?.53:1,abs(j)===3?1.35:j===0?.92:.31,gilt)
}
function plume(a,dir){
    bow(a,119,157,.64*dir,6,1.1,1.6,true)
    for(let i=0;i<6;i++){
        const f=i/6
        bow(a+f*.45*dir,121+32*f,154+14*f,dir*(.16-.074*f),-6,1.6-f,1)
        bow(a+f*.45*dir,121+32*f,123+16*f,.24*dir,5,1.2-f,.8)
    }
}
function bloom(a,r,n,size){
    const [x,y]=pole(a,r)
    round(n,a,(b,i)=>{
        for(const side of [-1,1])stroke(t=>{
            const v=size*sin(PI*t),q=b+side*.53*cos(t*PI)
            return [x+v*sin(q),y-v*cos(q)]
        },72,.94,1.22,i%3===0)
    })
    star([x,y],size*.9)
}
const designs=[
    // Blood rain · three lotus-shaped sword guards
    [10001,0xff3219,3,a=>{
        for(let j=-2;j<=2;j++)leaf(a,121,32-abs(j)*3,4,j*.101,abs(j)===1)
        gem(a,146,25,4)
    }],
    // Eight faceted bronze bosses
    [10002,0xff9832,8,(a,i)=>{
        gem(a,132,i%2?11:22,i%2?6:12)
        for(const d of [-1,1]){
            line(pole(a,160),pole(a+d*.23,126),1,1.1)
            line(pole(a,156),pole(a+d*.23,122),.28,1,true)
        }
    }],
    // Ten long needles with gilded eyes
    [10003,0x58afff,10,(a,i)=>{
        const p=pole(a,121,-17),q=pole(a,i%2?149:165,17)
        line(p,q,1.35,1.9)
        dot(p,2,1.6,true)
        bow(a-.14,121,141,-.23,-9,.56,1.1,true)
    }],
    // Lunar tides · nested waning crescents
    [10004,0x974dff,2,a=>{
        for(let i=0;i<14;i++)bow(a-.91,122,122,1.82,i*1.8+3,1.78,i===13?.96:.17,i===13)
        for(let i=-2;i<=2;i++)dot(pole(a+PI/2+i*.17,152),4-abs(i),1.18,true)
    }],
    [10006,0xff5809,3,a=>{
        for(let j=0;j<8;j++)bow(a+j*.054,121,174-j*5,.68,-12+j*2,2.1,.73,j===0)
        gem(a,129,10,6)
    }],
    [10007,0x13edb6,5,a=>plume(a,1)],
    // Four folded seals and river eddies
    [10009,0x0bdbcf,4,a=>{
        const path=[[-27,129],[-27,153],[25,153],[25,137],[-8,137],[-8,145],[11,145]]
        for(let j=1;j<path.length;j++){
            const p=path[j-1],q=path[j]
            line(pole(a,p[1],p[0]),pole(a,q[1],q[0]),.94,1.1,j%2,0)
        }
        bow(a+.18,122,126,.79,28,.72,1.38)
    }],
    // A five-petal frost plum, buds on the outer bough
    [10010,0x70cfff,5,a=>{
        bloom(a,136,5,21)
        bow(a+.1,122,152,.36,-12,.82,1.5)
        bloom(a+.47,152,5,9)
        for(let j=0;j<4;j++)leaf(a+.16+j*.04,126,11+4*j,1.1,.08)
    }],
    [10011,0xff3423,2,a=>{
        bow(a-.55,140,115,2.54,2,10,.83)
        for(let i=0;i<32;i++)dot(pole(a+1.26+rand()*.94,99+rand()*56),rand()**3*4+.22,.45+rand())
        bow(a-.35,138,117,2.31,8,.68,1.79,true)
    }],
    [10017,0xffba46,6,a=>{
        for(const d of [-1,1]){
            bow(a,149,127,.21*d,-5,1.59,1.6,true)
            bow(a,149,134,.16*d,-3,2.4,.75)
        }
        line(pole(a,115),pole(a,164),.6,1.1)
    }],
    [10018,0x54c3ff,4,a=>{
        leaf(a,108,66,4,.16,true)
        for(let i=0;i<3;i++)bow(a-.35+i*.048,118,149,.56,4+6*i,1.48-i*.34,1.19)
    }],
    [10019,0xff870f,15,(a,i)=>{
        const r=i%5?150:171
        leaf(a,121,r-120,i%5?5:9,-.024,i%5===0)
        for(const d of [-1,1])bow(a,130,144,d*.127,-6,.91,.91,true)
    }],
    [10021,0xbf70ff,6,a=>{
        line(pole(a,153),pole(a+PI/3,153),.55,.99,true,0)
        line(pole(a,153),pole(a+PI/3,105),.36,.67)
        line(pole(a,153),pole(a-PI/3,105),.36,.67)
        gem(a,145,17,8)
    }],
    [10023,0x78dbff,2,a=>{
        bow(a-.46,134,123,2.3,7,3,.98)
        line(pole(a-.19,163),pole(a+.63,117),.8,2.5,true)
        line(pole(a-.28,166),pole(a+.66,116),.18,.99)
        gem(a,131,14,3)
    }],
    // Curls of incense
    [10024,0x72ec56,4,a=>{
        for(let j=0;j<9;j++)stroke(t=>pole(a+t*.92,134+sin(t*TAU*1.4+j*.13)*(12+9*t)+j-3),
            390,1.65,.28,j===0)
        gem(a+.94,149,7,4)
    }],
    [10025,0xff412e,7,a=>{
        for(let j=-1;j<=1;j++)leaf(a,114,43-11*abs(j),8,j*.16,j===0)
        for(const d of [-1,1]){
            bow(a,122,154,d*.26,10,.54,.99)
            dot(pole(a+d*.26,154),2,1.23,true)
        }
    }],
    [10027,0xff9840,8,a=>{
        for(const d of [-1,1])line(pole(a,154),pole(a+d*PI/2,127),.38,.78,d<0,0)
        gem(a,148,17,3)
        dot(pole(a,126),2,2)
    }],
    [10029,0xff6922,5,a=>{
        for(let i=0;i<3;i++){
            const path=[[0,114],[.19,151],[.205,136],[.46,175],[.351,145],[.76,134]]
            for(let j=1;j<path.length;j++){
                const at=([b,r])=>pole(a+b,r-i*5)
                line(at(path[j-1]),at(path[j]),1.44-i*.51,1.62-i*.5,i===0,0)
            }
        }
    }],
    [10030,0xff80aa,2,a=>{
        for(let j=0;j<5;j++){
            bow(a-.91,119,119,1.82,8+j*6,.51,.98,j===2)
            dot(pole(a+.44-j*.15,124+j*6),1.7,1,true)
        }
        bloom(a+PI/2,136,6,19)
    }]
]
function filaments(count,neutral){
    const offset=rand()*TAU
    for(let j=0;j<(neutral?10:18);j++){
        const phi=rand()*TAU,l=(neutral?.88:2.84)*(.55+rand()),rad=rand()*11-6
        const step=rand()+1
        stroke(t=>{
            const a=phi+t*l
            const r=R+rad+sin(a*count+offset)*2+sin(a*5+j)*2.8+sin(a*17+step)*1.8+
                sin(a*29-j)*sin(t*PI)*2.4+sin(a*47+step)*.78
            return pole(a,r)
        },Math.ceil(273*l),j%3?.45:2.4,j%3?.61:.33,j%4===1)
    }
    if(neutral)return
    // Long, nearly weightless arcs and stray metal dust
    for(let i=0;i<5;i++)bow(rand()*TAU,111+rand()*40,118+rand()*36,1.38+rand()*2,9,.22,.44,true)
    for(let i=0;i<161;i++)dot(pole(TAU*rand(),R+(rand()-.38)*70),.28+rand()**5*1.64,.19+rand()*1.06,rand()<.4)
    round(4,offset,(a,j)=>star(pole(a,129),j%2?13:24,.81))
}
// Approximate optical bloom with a separable tent filter at two scales.
function blur(input,r){
    const temp=new Float32Array(input.length),out=new Float32Array(input.length)
    for(let pass=0;pass<2;pass++){
        const src=pass?temp:input,dest=pass?out:temp
        for(let y=0;y<N;y++){
            const step=pass?N:1,head=pass?y:y*N
            for(let x=r;x<N-r;x++){
                let sum=0,at=head+x*step
                for(let j=1-r;j<r;j++)sum+=src[at+j*step]*(r-abs(j))
                dest[at]=sum/(r*r)
            }
        }
    }
    return out
}
function render(i,colour){
    const sharp=blur(film,7),haze=blur(sharp,19),warm=blur(gold,7)
    const paint=[colour>>16,(colour>>8)&255,colour&255].map(c=>pow(c/255,1.48))
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const p=y*N+x,src=film[p],g=gold[p]
        const light=src*.91+sharp[p]*.53+haze[p]*.69
        const metal=g*1.63+warm[p]*.83
        const glow=.089*src**2+.18*g*g
        const alpha=(1-exp(-1.25*(light+metal+glow)))*min(1,x/8,y/8,(N-1-x)/8,(N-1-y)/8)
        if(alpha<.006)continue
        const k=4*((Math.floor(i/5)*N+y)*out.width+i%5*N+x)
        for(let c=0;c<3;c++){
            const channel=light*paint[c]+metal*[1,.63,.28][c]+glow
            out.data[k+c]=min(255,Math.round(255*(1-exp(-channel))/alpha))
        }
        out.data[k+3]=Math.round(alpha*255)
    }
    film.fill(0);gold.fill(0)
}
for(const [i,[id,colour,count,draw]] of designs.entries()){
    seed=id
    filaments(count,false)
    round(count,id===10004?1.02:id===10023?-.62:0,draw)
    render(i,colour)
}
origin=150
filaments(3,true)
origin=342
star([0,0],30,1.66,false)
render(19,0xffefd3)
const bytes=PNG.sync.write(out)
if(process.argv.includes('--check')){
    if(!out.data.equals(PNG.sync.read(fs.readFileSync(target)).data))throw Error('Rebuild the hero halo atlas')
}else fs.writeFileSync(target,bytes)
console.log('Hero aureoles:',designs.length,bytes.length,'bytes')

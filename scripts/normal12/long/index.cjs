// Pose original costume cutouts on the same registered sole as the idle
// armature. Every cloth panel has its own mesh. Steel never bends with silk.
const {draw}=require('../../jade-film-render.cjs')
const {cache,prepare}=require('./costume.cjs')
const outline=require('./score.cjs')
const rad=Math.PI/180
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,t)=>a+(b-a)*t
const move=([x,y],a,d)=>[x+d*Math.cos(a*rad),y+d*Math.sin(a*rad)]
const tween=(a,b,u)=>a.map((v,i)=>mix(v,b[i],u))
const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])/rad
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
function rotate([x,y],[u,v],a,k=1,h=k){
    const c=Math.cos(a*rad),s=Math.sin(a*rad)
    return (X,Y)=>[u+c*k*(X-x)-s*h*(Y-y),v+s*k*(X-x)+c*h*(Y-y)]
}
function long({style,clip,phase,t,actor}){
    const frame=outline(clip,phase,t)
    const [at,x,y,pitch,fx,fy,bx,by,gx,gy,b,reach,wind,look]=frame
    if(at===0||at===24)return actor.frame('idle',0)
    const id=style.id,lan=id===10018,hal=id===10019,shi=id===10023
    const {texture,pieces}=cache.get(id)
    const layers=[],scale=style.filmHeight/348
    // UVs remain in the original drawing. Only hinged panels and cloth
    // need subdivisions, since the head, hands and metal use rigid frames.
    function place(key,map,step=500){
        const {x0,x1,y0,y1,tx,ty}=pieces[key]
        const nx=Math.ceil((x1-x0)/step),ny=Math.ceil((y1-y0)/step)
        const points=[],faces=[]
        for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
            const u=mix(x0,x1,i/nx),v=mix(y0,y1,j/ny)
            const [px,py]=map(u,v)
            const k=points.length
            points.push({x:px*scale,y:py*scale,u:tx+u,t:ty+v})
            if(i&&j)faces.push(k-nx-2,k-nx-1,k,k,k-1,k-nx-2)
        }
        layers.push({points,faces})
    }
    function link(key,a,b,n){
        place(key,rotate([0,0],a,angle(a,b),dist(a,b)/n,1))
    }
    const home=outline(clip,'in',0),gap=Math.min(at,24-at)
    const weight=smooth(gap/4),flow=(wind-home[12])/100
    const waist=lan?[19,-207]:hal?[22,-210]:[51,-219]
    const hip=[waist[0]+x-home[1]-(shi?25:hal?9:4)*weight,waist[1]+y-home[2]]
    const torso=rotate(waist,hip,pitch)
    const neck=lan?[7,-264]:hal?[24,-268]:[45,-273]
    const head=rotate(neck,torso(...neck),look-home[13])
    const boot=lan?-8:hal?22:36
    const lead=[mix(boot,fx,weight),mix(0,fy,weight)]
    const rear=[mix(boot,bx,weight),mix(0,by,weight)]
    function leg(to,back){
        if(lan){
            const pelvis=[hip[0]+(back?-10:6),hip[1]+8]
            const ankle=[to[0],to[1]-16]
            const knee=[mix(pelvis[0],ankle[0],.56)+(back?6:27)*weight,mix(pelvis[1],ankle[1],.49)]
            link('thigh',pelvis,knee,86)
            link('shin',knee,ankle,86)
            place('sole',rotate([0,0],to,0,(back?-1:1)*weight,1))
            // Transfer the original hanging ornament to the greave.
            place('boot',rotate([-8,-17],tween(ankle,knee,.64),angle(knee,ankle)-90,.86,.79))
            return
        }
        const from=[hip[0]+(back?-14:11),hip[1]+22]
        const bend=back?11:26
        const knee=[mix(from[0],to[0],.56)+weight*bend,mix(from[1],to[1],.48)]
        const heel=[to[0],to[1]-15]
        for(const [a,b] of [[from,knee],[knee,heel]]){
            place('lining',rotate([0,-110],a,angle(a,b)-90,1,(dist(a,b)+12)/100))
        }
        place('boot',rotate([boot,0],to,0,back?-1:1,1))
    }
    function robe(u,v){
        const q=clamp((v-waist[1])/-waist[1])
        const [xx,yy]=torso(u,v)
        // Bend the weight-bearing side over the forward knee while letting
        // the lining trail behind the back heel. The belt follows the ribs.
        const facing=smooth((u-boot+51)/78)
        const sweep=mix(rear[0]-boot,lead[0]-boot,facing)
        const hem=weight*.58*q
        const side=u+(hip[0]-waist[0])*(1-q)+sweep*hem-21*flow*q*(1-facing)
        const drop=hip[1]*(1-q)-q*(1-facing)*flow*17
        const fade=smooth(q/.44)
        return [mix(xx,side,fade),mix(yy,drop,fade)]
    }
    function portrait(){
        place('head',(u,v)=>{
            const [xx,yy]=head(u,v)
            const w=smooth((neck[0]-u-24)/75)*flow
            return [xx-w*23,yy-w*(24+9*Math.sin(at*.42))]
        },9)
    }
    function arm(shoulder,wrist){
        if(lan){
            const length=dist(shoulder,wrist)
            const along=rotate([0,0],shoulder,angle(shoulder,wrist),length/90,1)
            const bend=Math.max(5,22-length*.17)
            place('bracer',(u,v)=>{
                const [x,y]=along(u,v)
                return [x,y+bend*Math.sin(Math.PI*clamp(u/90))]
            },6)
            return
        }
        const elbow=tween(shoulder,wrist,.48)
        elbow[1]+=Math.max(6,34-dist(shoulder,wrist)*.23)
        link('inner',shoulder,elbow,64)
        link('inner',elbow,wrist,70)
    }
    function sleeve(key,shoulder,cuff,target){
        const a=torso(...shoulder),p=torso(...cuff)
        // Keep embroidery legible: let the padded cuff turn with the elbow,
        // while the long hanging panel follows its weight and inertia.
        const reach=tween(a,target,.77)
        const anchor=tween(p,reach,weight)
        if(shi&&key==='sleeve')anchor[1]+=28*flow
        const motion=rotate(cuff,anchor,pitch*.35+flow*4)
        const far=shi&&key==='right'
        const upper=Math.hypot(cuff[0]-shoulder[0],cuff[1]-shoulder[1])
        place(key,(u,v)=>{
            const d=Math.hypot(u-shoulder[0],v-shoulder[1])
            const bend=smooth(d/upper)
            const silk=smooth((v-cuff[1])/108)
            const [xx,yy]=tween(torso(u,v),motion(u,v),bend)
            const floor=Math.max(0,yy+37)
            return [xx-19*flow*silk,yy-floor*.77-22*flow*silk-(far?0:4*silk*weight)]
        },7)
    }
    const grip=[gx,gy],tip=move(grip,b+(hal?16*(1-smooth(gap/3)):0),reach)
    if(shi&&tip[1]>-4)tip[1]=-4
    const bladeAngle=lan?b+85:angle(grip,tip)+90-Math.asin(36/reach)/rad
    const shaftAngle=lan?b:bladeAngle-90
    const hold=move(grip,shaftAngle,-76)
    const engage=smooth(gap/4)
    const free=hal?[66,-161]:[-41,-153]
    const off=tween(torso(...free),hold,engage)
    const exchange=smooth((at-7)/2)*smooth((22-at)/2)
    const guard=hal?tween(grip,hold,exchange):off
    const guide=hal?tween(torso(...free),tween(hold,grip,exchange),engage):grip
    const throwing=clip==='sheathReturn'
    const drawSword=throwing&&at>=7&&at<=20
    const sheath=tween(torso(128,-277),throwing?[x+3,y-12]:[x-11-38*flow,y-26+19*flow],smooth(gap/5))
    const hand=tween(torso(21,-164),grip,smooth(gap/3))
    function pole(){
        const top=lan?[66,-347]:[-43,-347]
        const rigid=rotate(top,tip,bladeAngle)
        // The guide hand slides along the pole as it is raised. Foreshorten
        // the lower end only if it would go through the floor.
        const end=rigid(...(lan?[39,-9]:[-79,-7]))
        const poleEnd=move(grip,shaftAngle,-Math.min(dist(grip,end),
            (-gy-4)/Math.max(.01,-Math.sin(shaftAngle*rad))))
        const collar=rigid(...(lan?[59,-267]:[-79,-259]))
        const pivot=lan?[59,-267]:[-79,-259]
        place('shaft',rotate(pivot,collar,bladeAngle,1,dist(collar,poleEnd)/(lan?258:252)))
        place('blade',rigid)
        const knot=lan?[67,-264]:[-66,-284]
        const tassel=rotate(knot,rigid(...knot),14*flow+6*Math.sin(at*.55))
        place('silk',(u,v)=>{
            const [x1,y1]=tassel(u,v)
            const s=smooth((v-knot[1])/110)
            return [x1-31*flow*s,y1-23*flow*s]
        },8)
        if(hal)place('ribbon',rotate([-59,-214],guard,14*flow,1,Math.min(1,-guard[1]/173)))
        place('hand',rotate(lan?[55,-227]:[-79,-221],grip,bladeAngle))
        if(engage>.7)place('hand',rotate(lan?[55,-227]:[-79,-221],hold,bladeAngle))
    }
    function sword(){
        const threading=drawSword&&(at===7||at===20)
        if(threading)tip.splice(0,2,...sheath)
        const a=angle(grip,tip)
        if(drawSword)place('sheath',rotate([0,0],sheath,threading?a:159+12*Math.cos(26*at*rad)))
        place('hilt',rotate([-24,-291],grip,a-57))
        link(drawSword?'steel':'sheath',move(grip,a,10),tip,130)
        if(gap>=3)place('grip',rotate([0,0],grip,a))
    }
    leg(rear,true)
    leg(lead,false)
    if(shi){
        portrait()
        if(gap<3)sword()
        arm(torso(73,-262),sheath)
        sleeve('right',[73,-262],[124,-271],sheath)
        place('hand',rotate([124,-271],sheath,-20*weight+85*weight*(throwing?0:1)))
    }else if(lan){
        place('undercoat',torso)
        arm(torso(27,-245),guide)
    }else{
        arm(torso(57,-251),guide)
        sleeve('right',[58,-247],[67,-175],guide)
        if(engage<=.7)place('open',rotate(free,guide,pitch))
    }
    place('body',robe,7)
    if(shi){
        arm(torso(26,-256),hand)
        sleeve('sleeve',[25,-257],[21,-181],hand)
        place('scarf',(u,v)=>{
            const [sx,sy]=torso(u,v)
            const q=smooth((8-u)/135)
            return [sx-flow*35*q,sy-flow*52*q]
        },9)
        if(gap<3)place('open',rotate([21,-164],hand,weight*95))
        place('hat',head)
        if(gap>=3)sword()
    }else{
        const shoulder=lan?[-12,-234]:[-8,-244]
        const cuff=lan?[-39,-166]:[-60,-219]
        arm(torso(...shoulder),guard)
        sleeve('sleeve',shoulder,cuff,lan?tween(torso(...cuff),guard,engage):guard)
        if(lan&&engage<=.7)place('open',rotate(free,guard,pitch))
        pole()
        portrait()
    }
    return draw(layers,texture,[0,0,...grip,...tip].map(n=>n*scale))
}
long.prepare=prepare
module.exports=long

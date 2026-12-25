// Original transparent key animation and reusable cels. Distances are measured
// from a common pin on the untrimmed stage, never from a trimmed frame edge.
const paintDuet=(()=>{
    const tau=Math.PI*2,clamp=u=>Math.max(0,Math.min(1,u)),ease=u=>clamp(u)**2*(3-2*clamp(u))
    const noise=i=>Math.abs(Math.sin(149.742*(i+13))*4897.04)%1
    const shapes={
        vow:Array.from({length:9},(_,i)=>[i%3*418,Math.floor(i/3)*418,418,418]),
        winds:[[0,90,659,423],[654,13,600,518],[0,517,614,737],[614,663,640,591]],
        groundPetals:[[106,110,221,222],[455,63,318,305],[814,0,440,385],
            [0,402,418,381],[419,403,413,375],[837,391,417,387],
            [7,801,411,391],[424,805,394,382],[858,836,372,370]],
    }
    // Irregular fixed centres, no stalks. The three waves of petals share
    // the same ground and never affect collision or multiply a target's hit.
    const garden=Array.from({length:76},(_,i)=>{
        const r=Math.sqrt(i/76)*115,theta=i*2.39996323+.33
        const x=142+Math.cos(theta)*r+6*(noise(i+22)-.5)
        const y=145+Math.sin(theta)*r+5*(noise(i+49)-.5)
        return {i,r,x,y,band:r<59?0:r<92?1:2}
    }).sort((a,b)=>a.y-b.y)
    const cache=new Map()
    function ink(sheet,id,image){
        const name=sheet+id
        if(cache.has(name))return cache.get(name)
        const [x,y,w,h]=shapes[sheet][id]
        const piece=document.createElement('canvas')
        piece.width=w;piece.height=h
        const b=piece.getContext('2d')
        b.drawImage(image,x,y,w,h,0,0,w,h)
        // Separate stray flecks from the neighbouring cel along a frayed edge.
        const film=b.getImageData(0,0,w,h),a=film.data
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
            const d=Math.min(i/w,(w-1-i)/w,j/h,(h-1-j)/h)
            if(sheet==='vow'){
                // Let the paper show through the spirit. Strong highlights
                // stay luminous, the sleeve tips divide into loose bristles.
                const k=(j*w+i)*4
                const light=(a[k]+2*a[k+1]+a[k+2])/1020
                a[k+3]*=(.78+.22*ease((light-.46)/.39))*ease(d/.098)
            }
            if(d<.085)a[(j*w+i)*4+3]*=ease((d-.012*noise(i+j*3))/(.044+.035*noise(j-i)))
        }
        b.putImageData(film,0,0)
        cache.set(name,piece)
        return piece
    }
    return function(g,pages,key,t){
        function cel(sheet,id,x,y,w,h,alpha=1,angle=0,ax=.5,ay=.5){
            if(alpha<=.002||!w||!h)return
            g.save()
            g.globalAlpha=clamp(alpha)
            g.translate(x,y);g.rotate(angle)
            if(w<0){g.scale(-1,1);w=-w}
            g.drawImage(ink(sheet,id,pages[sheet]),-ax*w,-ay*h,w,h)
            g.restore()
        }
        const wind=(...a)=>cel('winds',...a)
        const flower=(...a)=>cel('groundPetals',...a)
        function sparks(x,y,u,n,v,red){
            if(u<=0||u>=1)return
            g.save()
            for(let i=0;i<n;i++){
                const a=.16+noise(i)*2.82,b=v*(.24+.75*noise(i+4))
                const dx=b*Math.cos(a),dy=-b*Math.sin(a)
                const px=x+dx*u,py=y+dy*u+.61*v*u*u
                const k=1-u*u,r=(1+noise(i+3))*k
                g.globalAlpha=k
                g.fillStyle=['#24140c',red?'#c32221':'#ed9520','#fff9d7'][i%3]
                g.beginPath();g.ellipse(px,py,2.6*r,r*.65,Math.atan2(dy+1.22*v*u,dx),0,tau);g.fill()
            }
            g.restore()
        }
        if(key==='dharma'){
            // Two drawings per gesture. The brightest joined palms are
            // on pose 6 and remain gated by the single real field contact.
            const pose=Math.floor(9*t),rise=ease(t/.32),end=ease((1-t)/.18)
            const body=.85+.15*rise
            const y=125-19*rise-13*ease((t-.76)/.26)
            for(const side of [-1,1]){
                const u=(t+(side<0?.5:0))%1
                cel('vow',8,110+side*29,y+79-68*u,side*143,78,.8*end*Math.sin(u*Math.PI),.4*side)
                wind(1,110+side*(63-35*t),y+32,side*92,114,
                    .63*end*Math.sin(Math.PI*t),side*(.62+1.45*t))
            }
            cel('vow',pose,110,y,211*body,205*body,end)
            if(pose===6)wind(3,110,y+9,95,56,.88,0,.46,.78)
            if(pose>=6)sparks(110,y+7,(t-.66)/.34,18,102,false)
        }else if(key==='windTip'){
            // The tip is stationary on the paint sheet. Its physical path
            // and heading come from each of the eight independently timed nodes.
            const f=ease(t/.4),rush=ease((t-.41)/.32),fade=ease((1-t)/.25)
            const span=55+28*f+22*rush
            const x=103,y=32
            wind(0,x,y,span,51-17*rush,fade,0,.949,.557)
            wind(0,x,y,span*.93,35-16*rush,.83*fade,.09-.19*rush,.949,.557)
            wind(1,x-39,y-1,57,29,.59*(1-rush),-.1-t*.64)
            for(let i=0;i<9;i++){
                const v=(t*1.8+noise(i))%1
                const z=(noise(i+26)-.5)*v
                wind(0,x-10-84*v,y+z*58,6+13*v,5,fade*Math.sin(v*Math.PI),-z)
            }
        }else if(key==='windBreak'){
            // A single deep upward break with a second, faster sideways
            // shock. Fine flecks fall under gravity after the pressure fades.
            const x=122,y=162,s=.52+.48*ease(t/.16)
            const lift=ease(t/.23),breakup=ease((1-t)/.65)
            wind(2,x,y,201*s,103+75*lift,.99*ease((.76-t)/.48),0,.495,.86)
            wind(3,x,y,240*s,108*s,breakup,0,.477,.78)
            for(const side of [-1,1]){
                wind(0,x,y,side*116*s,26*(1-t),ease((.6-t)/.36),-.12*side,0,.55)
                wind(1,x+side*62*s,y-12-22*t,side*115,58,.86*breakup,-.64*side)
                wind(0,x+side*113*s,y+2,side*103,33-26*t,breakup,0,.955,.55)
            }
            sparks(x,y,t,49,177,false)
        }else if(key==='pistil'){
            // At real contact the corolla stays on the ground. Only loose
            // petals rise briefly in front of the enemy's feet.
            const u=ease(t/.24),fade=ease((1-t)/.63)
            flower(t<.45?2:6,42,73,30+16*u,18+12*u,fade,-.08)
            flower(8,42,73,55*u,28*u,.81*fade,.8-t)
            for(let j=0;j<6;j++){
                const theta=tau*(j/6+.05*noise(j+5))+.9*t
                const v=1-(1-t)**2,d=(15+17*noise(j))*v
                const px=42+d*Math.cos(theta),py=73+.43*d*Math.sin(theta)-40*Math.sin(t*2.4)*(.5+.5*noise(j+19))
                flower(8,px,py,16,13,fade,theta+2*t)
            }
            sparks(42,72,t,10,45,true)
        }else if(key==='higan'){
            const loop=clamp((t-.2)/.6)*tau,open=ease(t/.18),fade=ease((1-t)/.19)
            for(const {i,r,x,y,band} of garden){
                const bud=clamp((t-.046*band-.016*noise(i))/.088)
                if(!bud)continue
                const end=clamp((t-.8-.02*(2-band)-.016*noise(i+3))/.14)
                const pulse=loop*2-.8*band+.52*noise(i)
                const wave=Math.sin(pulse)
                const size=(i===0?41:25+15*noise(i+21))*(.53+.47*ease(bud))*(1+.064*wave)
                const alpha=(.88+.12*noise(i+2))*ease(bud*3)*(1-end*end)
                const tilt=.15*wave+(noise(i+7)-.5)*.46
                const height=size*(.68+.12*noise(i+31))
                const id=bud<.67?Math.floor(3*bud):end>.19?Math.min(8,6+Math.floor(end*3)):2+(i%4)
                // A broken underprint of scattered petals binds neighbouring
                // flowers into a low wash. No circular plate or range outline.
                flower(7,x,y+1,size*1.53,height*1.35,.42*alpha,-tilt)
                flower(id,x,y,size,height,alpha,tilt)
                if(i%4===0)flower(8,x,y,size*1.28,height*1.1,.78*alpha,tilt+.9)
            }
            for(let i=0;i<26;i++){
                const v=(loop/tau+noise(i+28))%1
                const a=tau*noise(i+6)+.59*v,r=20+94*noise(i+49)
                const x=142+r*Math.cos(a),y=145+r*Math.sin(a)-14*Math.sin(v*Math.PI)
                flower(8,x,y,16,13,open*fade*Math.sin(v*Math.PI),a+v*4)
            }
        }
        // Loose bristles near the outer extremes fade before they reach the
        // sheet edge, so a rising arc never leaves a straight rectangular seam.
        const w=g.canvas.width,h=g.canvas.height
        const frame=g.getImageData(0,0,w,h),pixels=frame.data
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
            const d=Math.min(i,j,w-i-1,h-j-1)
            if(d<10)pixels[(j*w+i)*4+3]*=ease(d/(4+6*noise(j+i*5)))
        }
        g.putImageData(frame,0,0)
    }
})()

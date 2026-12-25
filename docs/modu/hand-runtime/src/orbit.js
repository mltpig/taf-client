// Offline blade trail for Wen Jiuzhang. The authored blade and its broken
// hairs are the same physical stroke used for the game's gold draw-cut.
// Sample the stroke in angle / normal coordinates along the moving edge,
// then split at the equator so the actor can occlude the back of the arc.
window.paintOrbit = (() => {
    const pi=Math.PI,tau=2*pi,clamp=x=>Math.max(0,Math.min(1,x))
    const smooth=x=>clamp(x)**2*(3-2*clamp(x))
    const seed=i=>{const a=Math.sin(i*46.87+9.13)*3125.51;return a-Math.floor(a)}
    const angle0=-pi*.91
    // Torque builds for the first few degrees, sweeps the front rapidly
    // and decelerates once the blade comes back behind the shoulder.
    const progress=t=>smooth(t/.76)*1.116
    const angle=t=>angle0+tau*progress(t)
    let pigment
    function bristles(sheet,grid){
        if(pigment)return pigment
        const src=document.createElement('canvas')
        src.width=src.height=314
        const g=src.getContext('2d')
        const [x,y,w,h]=grid.cells[10]
        g.drawImage(sheet,x,y,w,h,0,0,314,314)
        return pigment=g.getImageData(0,0,314,314).data
    }
    return function(g,sheet,grid,t,near){
        const W=g.canvas.width,H=g.canvas.height,C=W/2,Y=H/2-26
        const reach=.65+.35*smooth(t/.265)
        const rx=83*reach,ry=51*reach,tilt=-.085
        const head=angle(t),end=angle0+tau*1.116*smooth((t-.605)/.395)
        const power=smooth((1-t)/.34)*smooth(t/.09)
        const ink=bristles(sheet,grid),field=g.createImageData(W,H)
        const lo=near?Y:0, hi=near?H:Y
        for(let y=lo;y<hi;y++)for(let x=0;x<W;x++){
            const X=(x+.5-C)/rx,B=(y+.5-Y-(x+.5-C)*tilt)/ry
            const r=Math.sqrt(X*X+B*B)
            if(r<.55||r>1.36)continue
            let a=Math.atan2(B,X)
            a+=Math.floor((head-a)/tau)*tau
            if(a<end)continue
            const d=head-a
            const width=(.91+.21*Math.cos(a*2-.18))*(.67+.33*power)
            const spine=.99+.043*Math.sin(a*3+.6)+.048*Math.sin(2*d)
            const off=(r-spine)*rx
            const tail=smooth((a-end)/.61)*smooth((tau-d)/.64)
            const taper=width*(.32+.68*tail)*(1-.57*d/tau)
            // Preserve the bright tip, with the lengthening tail pulling
            // out individual streaks from the dry end of the original cel.
            const u=294-267*Math.pow(d/tau,.61)
            const v=146-off*1.98/taper+6*Math.sin(d*1.7)
            if(v<0||v>=313)continue
            const k=4*(314*Math.floor(v)+Math.floor(u))
            const j=4*(y*W+x)
            const a1=ink[k+3]/255,light=Math.exp(-off*off/76)*tail
            const gold=a1*(.95-.33*d/tau)*tail
            const wash=light*.47
            const opacity=gold+wash*(1-gold)
            if(!opacity)continue
            const m=gold/opacity
            field.data[j]=ink[k]*m+255*(1-m)
            field.data[j+1]=ink[k+1]*m+131*(1-m)
            field.data[j+2]=ink[k+2]*m+9*(1-m)
            field.data[j+3]=255*power*opacity
        }
        g.putImageData(field,0,0)
        g.save()
        g.beginPath();g.rect(0,lo,W,hi-lo);g.clip()
        g.translate(C,Y);g.transform(rx,rx*tilt,0,ry,0,0)
        // Fine cutting edge and two shorter, offset breaks in the pigment.
        function line(a,b,r,w,c,s){
            if(b<=a)return
            g.beginPath();g.arc(0,0,r,a,b);g.strokeStyle=c;g.globalAlpha=s*power
            g.lineWidth=w/rx;g.stroke()
        }
        line(Math.max(end,head-4.1),head,1.019,2.8,'#7f3108',.91)
        line(Math.max(end,head-3.8),head,1.03,1.5,'#fff8c0',.96)
        for(let j=0;j<15;j++){
            const a=head-.45-seed(j+35)*4.9
            const r=j%3===0?.79+.064*seed(j+19):1.105+.127*seed(j+23)
            line(Math.max(end,a-seed(31+j)*.88),a,r,1+seed(j)*1.65,j%2?'#993508':'#ffc852',.77)
        }
        line(Math.max(end,head-1.61),head,.988,4,'#fffcef',1)
        g.restore()
        g.save();g.beginPath();g.rect(0,lo,W,hi-lo);g.clip()
        // Shavings separate from the rim on the tangent. Each is tied to
        // its emission time, regardless of the actual playback frame rate.
        for(let i=0;i<72;i++){
            const spawn=.05+.66*seed(7+i),z=(t-spawn)/(.12+.19*seed(89+i))
            if(z<0||z>1)continue
            const a=angle(spawn),c=Math.cos(a),s=Math.sin(a)
            const v=(15+48*seed(119+i))*z,rad=1+.32*(seed(i)-.5)+z*(.38*seed(i+202)-.132)
            g.save()
            g.translate(C+c*rx*rad-s*v,Y+c*rx*rad*tilt+s*ry*rad+.6*c*v+7*z*z)
            g.rotate(a+pi*.5+.38*(seed(i+32)-.5))
            g.scale((1-z)*(.76+.93*seed(i+45)),(1-z)*1.53)
            g.fillStyle=['#90390f','#ef9e1c','#fff8bd','#ffd346'][i%4]
            g.globalAlpha=Math.min(1,(1-z)*2)
            g.beginPath();g.moveTo(-9,0);g.lineTo(2,-1.6);g.lineTo(6,0);g.lineTo(1,1.8);g.fill()
            g.restore()
        }
        if(t<.77){
            g.translate(C+rx*Math.cos(head),Y+ry*Math.sin(head)+rx*Math.cos(head)*tilt)
            g.rotate(Math.atan2(ry*Math.cos(head)-tilt*rx*Math.sin(head),-rx*Math.sin(head)))
            const glow=g.createRadialGradient(0,0,0,0,0,17)
            glow.addColorStop(0,'#ffffdc');glow.addColorStop(.27,'#ffc74ca0');glow.addColorStop(1,'#ff9a0000')
            g.globalAlpha=power;g.fillStyle=glow;g.fillRect(-17,-17,34,34)
            g.fillStyle='#fffee3'
            g.beginPath();g.moveTo(-17,0);g.lineTo(0,-3);g.lineTo(23,-1);g.lineTo(0,3);g.fill()
        }
        g.restore()
    }
})()

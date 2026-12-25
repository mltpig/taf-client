// Five-Stage Sword Combo. Paint and register diagonal blades, a spinning
// edge and a vertical impact separately. All animation is baked offline.
const paintFive=(()=>{
    // Irregular bleed gaps in the original transparent 1254px sheet.
    const cells=[[22,142,386,172],[434,149,392,156],[839,38,375,345],
        [21,445,388,300],[439,434,379,315],[829,482,421,215],
        [40,795,345,441],[419,796,400,435],[835,1011,415,192]]
    const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x))
    const smooth=x=>clamp(x)**2*(3-2*clamp(x))
    const noise=j=>Math.abs(Math.sin((j+1)*8971.7)*4138)%1
    return function(g,page,step,t){
        const fade=smooth((1-t)/.37)
        // The lifting brush exposes the paper through increasingly coarse gaps.
        function cel(id,x,y,w,h,angle,alpha,enter=1,leave=0,vertical=false){
            if(alpha<=0||enter<=0||leave>=1)return
            const [a,b,c,d]=cells[id]
            const u=clamp(leave),v=clamp(enter)
            if(u>=v)return
            g.save()
            g.translate(x,y);g.rotate(angle)
            g.globalAlpha=clamp(alpha)
            // Cut away irregular ribbons at the leading and trailing ends.
            // Keep the internal veins of the paint in their native order.
            const grain=vertical?w:h
            g.beginPath()
            for(let i=0;i<grain;i+=2){
                const l=u===0?0:clamp(u+.08*(noise(i)-.4))
                const r=v===1?1:clamp(v-.1*noise(i+5))
                if(r<=l)continue
                if(vertical)g.rect(i-w*.5,(l-.5)*h,2.2,(r-l)*h)
                else g.rect((l-.5)*w,i-h*.5,(r-l)*w,2.2)
            }
            g.clip()
            g.drawImage(page,a,b,c,d,-w*.5,-h*.5,w,h)
            g.restore()
        }
        function spray(x,y,age,n,speed,jet=0){
            if(age<0||age>=1)return
            for(let i=0;i<n;i++){
                const a=.18+noise(i)*2.8,v=speed*(.32+.68*noise(i+3))
                const vx=v*Math.cos(a)+jet,vy=-v*Math.sin(a)
                const px=x+age*vx,py=y+age*vy+age*age*speed*.53
                const r=(.46+noise(i+14)*1.35)*(1-age*.65)
                g.globalAlpha=smooth((1-age)/.48)
                g.fillStyle=['#052b36','#088f93','#f1ffff','#42d1c4'][i%4]
                g.beginPath()
                g.ellipse(px,py,r*(2.8-1.6*age),r,Math.atan2(vy+age*speed,vx),0,tau)
                g.fill()
            }
            g.globalAlpha=1
        }
        if(step===0){
            const p=1-(1-t)**4
            cel(1,115,106,202,60,0,.95*fade,t*2.2,t*.5)
            cel(0,100+52*p,106,221,70,-.01,smooth((.83-t)/.41),1,t*t)
            spray(205,115,t,11,65,16)
        }else if(step===1){
            cel(2,139,107,171,131,.08,smooth((.65-t)/.4),.61+t*2.8,t*.53)
            cel(3,141,120,245,169,-.04,fade,t*4.3,Math.max(0,t-.58)*1.78)
            spray(154,105,t-.1,15,108)
        }else if(step===2){
            cel(2,153,111,197,140,.1,smooth((.68-t)/.4),.52+t*2.65,t*t)
            cel(4,141,101,208,166,-.21*(t-.32),fade,.11+t*2.63,t*t*.95)
            spray(141,114,t,13,108,13)
        }else if(step===3){
            // A short bright leading edge rotates in perspective. The far
            // side narrows before the cut returns across the near side.
            const a=(1-(1-t)**2)*tau*1.1-.24
            cel(5,149,112,245,108,-.08,fade,.61+2*t,Math.max(0,t-.67))
            const x=149+109*Math.cos(a),y=112+31*Math.sin(a)-8*Math.cos(a)
            const tangent=Math.atan2(31*Math.cos(a)+8*Math.sin(a),-109*Math.sin(a))
            cel(0,x,y,45,19+6*Math.sin(a),tangent,fade)
            spray(x,y,t,6,35)
        }else{
            // Acceleration into the ground, then fragments and a low wake.
            const p=smooth(t/.21)
            cel(6,126,96,136,177,-.47*(1-p),smooth((.29-t)/.18),.38+.62*p,0,true)
            cel(7,158,111,213,207,0,smooth((t-.08)/.085)*smooth((.63-t)/.37),1,
                smooth((t-.31)/.46),true)
            const age=(t-.14)/.86
            if(age>=0){
                const w=88+193*(1-(1-age)**3)
                cel(8,145,194,w,w*.295,0,fade)
                spray(146,194,age,38,187)
                spray(144,195,age*1.45,19,125)
            }
        }
        // Remove the faintest overspray and loosen the dry edge at lift-off.
        if(t>.42){
            const {width:w,height:h}=g.canvas,img=g.getImageData(0,0,w,h),a=img.data
            const k=(t-.42)*.62
            for(let j=3;j<a.length;j+=4)if(a[j]){
                const x=(j>>2)%w,y=(j>>2)/w|0
                const fibre=noise(((x+y*2)>>2)+Math.floor(y/3)*79)
                a[j]*=smooth(1.18-k*(1+2.6*fibre))
            }
            g.putImageData(img,0,0)
        }
    }
})()

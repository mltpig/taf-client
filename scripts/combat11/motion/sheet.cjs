// Runs inside the offline comparison. Show the actually sampled cels at a
// common scale and baseline, without the other unit, camera, trails or captions.
module.exports=function sheet({id,name,lines}){
    const pad=38,w=270,h=272,head=100
    const canvas=document.createElement('canvas')
    canvas.width=w*6+2*pad;canvas.height=head+h*lines.length+pad
    const c=canvas.getContext('2d')
    c.fillStyle='#0c1b23';c.fillRect(0,0,canvas.width,canvas.height)
    c.fillStyle='#ffdea5';c.font='bold 43px "Kaiti SC",serif';c.fillText('墨渡 · '+name,pad,65)
    c.font='21px "PingFang SC",sans-serif';c.textAlign='right';c.fillStyle='#a3bec3'
    c.fillText('MR8   /   纸片原帧    ·    青点为脚点    ·    时间单位为毫秒',canvas.width-pad,61)
    for(const [row,[label,...times]] of lines.entries()){
        const top=head+row*h
        c.fillStyle='#162f39';c.fillRect(pad,top,canvas.width-pad*2,h-8)
        c.fillStyle='#ffc773';c.font='bold 22px "PingFang SC",sans-serif';c.textAlign='left'
        c.fillText(label,pad+16,top+30)
        for(const [col,ms] of times.entries()){
            const f=api.rosterFrame(battle,ms),base=position(party[id],f,ms)
            const v={c,W,H,ms,f,battle,party,...pack}
            const p={...base,...motion.pose(v,base)}
            const [,,,width,,foot]=pack.data.film.frames[p.motion.id]
            const center=pad+w*(col+.5),y=top+223
            const zoom=.64*pack.data.film.height/p.height
            const x=center-(width*.5-foot)*.64
            c.fillStyle='#638089';c.fillRect(center-w*.42,y,w*.84,1)
            c.save();c.translate(x,y);c.scale(zoom,zoom);c.translate(-p.x,-p.y)
            motion.sprite(v,p);c.restore()
            c.fillStyle='#85ebd8';c.beginPath();c.arc(x,y,3.2,0,2*Math.PI);c.fill()
            c.fillStyle='#bdcfd1';c.font='18px Menlo,monospace';c.textAlign='center';c.fillText(ms,center,top+251)
        }
    }
    return canvas.toDataURL('image/jpeg',.94).split(',')[1]
}

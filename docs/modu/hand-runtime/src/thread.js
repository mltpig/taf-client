// Offline pressure and lift cels. Both ends stay inked throughout the flash.
// rank 10 supplies the hair divisions, with two split bristles for dry brush.
function paintThread(g,page,grid,i,style){
    const [x,y]=grid.cells[10],dry=style==='brush',w=g.canvas.width
    const p=[.78,1,.84,.57,.39][i]
    g.save()
    g.translate(0,12)
    function fibre(left,right,j,k,weight,ink,opacity=1){
        g.globalAlpha=opacity
        g.lineWidth=weight*p
        g.strokeStyle=ink
        g.beginPath()
        g.moveTo(w*left,j);g.lineTo(w*right,k);g.stroke()
    }
    fibre(0,1,0,0,dry?2.3:3.5,'#261916',dry?.72:.97)
    g.globalAlpha=1
    g.drawImage(page,x+25,y+115,263,68,0,-2.6*p,w,5.2*p)
    if(dry){
        fibre(0,.38,-.25,.1,1.1,'#fffada')
        fibre(.41,.74,.1,-.1,1.2,'#ffffed')
        fibre(.755,1,-.1,0,1.4,'#ffffed')
        const spread=.28*i
        fibre(.055,.36,3.1+spread,1.6+spread,1,'#492921',.84)
        fibre(.42,.54,1.3+spread,1+spread,1,'#814632')
        fibre(.61,.96,-2.4-spread,-1.1-spread,1.3,'#5f3123',.93)
        g.globalAlpha=.8
        g.drawImage(page,x+15,y+120,225,61,19,-4-spread,143,3)
    }else{
        fibre(0,1,0,0,1.38,'#fffffe')
        fibre(.12,.52,1,2+i*.55,1,'#84583b')
        fibre(.55,.92,-2-i*.42,-1,.95,'#6a493d')
    }
    for(let j=0;j<7;j++){
        const a=(j%2?1:-1)*(1.6+(i+.4)*(.6+j*.15))
        const u=.22+(j*19%30)/40
        fibre(u,u+.009+(j%3)*.005,a,a*.91,1.7,j%3?'#4a2917':'#ffefb4',.78)
    }
    g.restore()
}

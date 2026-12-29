// Runs inside the actual viewer. Record the ink extents of the final fillText
// calls in canvas coordinates, including right alignment and narrow scaling.
module.exports=function checkLayout(){
    const hud=window.Modu11.hud, render=hud.hud
    let bounds, calls, projection, frames=0, words=0
    hud.hud=function(v){
        const {c,f,project}=v, draw=c.fillText, base=c.getTransform()
        bounds=[]
        calls=0
        projection=0
        c.fillText=function(value,x,y,max){
            const m=c.measureText(value), ratio=Math.min(1,max/m.width), t=base.inverse().multiply(c.getTransform())
            const a=t.transformPoint({x:x-m.actualBoundingBoxLeft*ratio,y:y-m.actualBoundingBoxAscent})
            const b=t.transformPoint({x:x+m.actualBoundingBoxRight*ratio,y:y+m.actualBoundingBoxDescent})
            const box={value,x:a.x,y:a.y,r:b.x,b:b.y}
            if(!value)return
            if(!(a.x>=0&&b.x<=W&&a.y>=0&&b.y<=H))throw Error('edge '+JSON.stringify({ms:v.ms,box}))
            const other=bounds.find(o=>Math.min(o.r,b.x)-Math.max(o.x,a.x)>1&&Math.min(o.b,b.y)-Math.max(o.y,a.y)>1)
            if(other)throw Error('overlap '+JSON.stringify({ms:v.ms,box,other}))
            bounds.push(box)
            calls++
            draw.call(c,value,x,y,max)
        }
        try{
            render({...v,project:(x,y)=>{projection++;return project(x,y)}})
        }finally{c.fillText=draw}
        if(!projection||!calls)throw Error('missing screen projection or text')
        if(!f.done&&!bounds.some(o=>o.value===f.e.name))throw Error('missing current skill')
        const labels=bounds.filter(o=>o.y>90&&o.value.length===3&&battle.units.some(p=>p.name===o.value))
        const live=battle.units.filter(u=>f.state[u.id].hp)
        if(labels.length!==live.length)throw Error('missing or duplicate nameplate '+v.ms)
        words+=calls
        frames++
    }
    try{
        const points=new Set([lengthMs()])
        for(const e of battle.events){
            points.add(e.at)
            points.add(e.at+100)
            if(!e.hits.length)points.add(e.at+(e.end-e.at)/2)
            for(const h of e.hits)points.add(h.at)
            points.add(e.end-1)
        }
        for(const ms of points){
            seek(ms)
            if(lastError)throw Error(lastError)
        }
        const at=battle.events.find(e=>e.kind==='awaken')?.at
        if(at){
            seek(at+910)
            const fixed=()=>JSON.stringify(bounds.filter(o=>o.y<90))
            const header=fixed()
            for(let i=0;i<3;i++){
                $('camera').click()
                if(fixed()!==header)throw Error('camera moved header')
            }
            seek(lengthMs())
            seek(at+910)
            if(fixed()!==header)throw Error('seek changed header')
        }
        return {frames,words}
    }finally{hud.hud=render}
}

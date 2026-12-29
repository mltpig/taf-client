// The director uses a separate close-up and four counterposes. Redraw the
// actor there too. Report timings, hit counts and external field FX stay put.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {PNG}=require('pngjs')
const {marks,raster}=require('./film.cjs')
const source='assets/scripts/app/module/pve/HuntSheets.ts'
function scene(id,{rest,storm},checking,bodyRatio){
    const shen=id===10001,cols=shen?2:4,w=1536/cols,h=1024/cols
    // Keep the source resolution and all margins for weapons and headwear.
    // The layout reports only the standing body's height, like the film.
    const resolution=shen?464:232
    const height=Math.round(resolution*bodyRatio*1000)/1000
    const page=new PNG({width:1536,height:1024,fill:true})
    const poses=marks[id].scene||[0,2,4,6,7,8,9,10,11,12,13,15]
    assert(poses.length===12&&new Set(poses).size===12&&poses.every(n=>storm.drawings[n]),id+' bad close-up poses')
    const cells=shen?[]:poses.map(n=>[storm,n])
    for(let i=8;i<12;i++)cells.push([rest,i])
    const feet=[],tips=[]
    for(const [i,[sheet,n]] of cells.entries()){
        const a=sheet.drawings[n],fit=a.edit.scale||1
        const f=raster(a,Math.min(resolution/sheet.base,(w-14)/(a.raw.width*fit),(h-14)/(a.raw.height*fit)))
        const [px,py,,,tx,ty]=f.marks
        const x=Math.round((w-f.width)/2),y=h-7-f.height
        feet.push([px+x,py+y]);tips.push([tx+x,ty+y])
        PNG.bitblt({width:f.width,height:f.height,data:f.pixels},page,0,0,f.width,f.height,x+i%cols*w,y+Math.floor(i/cols)*h)
    }
    const filepath='assets/resources/inkOriginals/'+id+'.png'
    const png=PNG.sync.write(page,{filterType:4,deflateLevel:7,deflateStrategy:0})
    const original=fs.readFileSync(source,'utf8')
    let code=original
    const json=JSON.stringify
    if(shen){
        code=code.replace(/const shen:Layout=\{[^\n]+\}/,'const shen:Layout={height:'+height+',feet:'+json(feet)+'}')
    }else{
        const start=code.indexOf('    '+id+':{height:')
        const stop=code.indexOf('lead:',start)
        const tag=id+':['
        const grip=code.indexOf(tag,code.indexOf('const windup:'))
        const end=code.indexOf(']]',grip)
        assert(start>0&&stop>start&&grip>stop&&end>grip,'missing cast coordinates '+id)
        const layout='    '+id+':{height:'+height+',marks:'+json(tips.slice(5,10))+',\n        feet:'+json(feet)+',\n        '
        code=code.slice(0,start)+layout+code.slice(stop,grip)+id+':'+json(tips.slice(2,5))+code.slice(end+2)
    }
    assert(code.includes('height:'+height+','),'missing guard layout')
    if(checking){
        assert.equal(code===original,true,'outdated pins '+id)
        assert(fs.readFileSync(filepath).equals(png),'outdated illustrated cast '+id)
    }else{
        fs.writeFileSync(filepath,png)
        if(code!==original)fs.writeFileSync(source,code)
    }
}
module.exports=scene

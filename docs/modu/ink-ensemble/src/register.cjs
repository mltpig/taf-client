// Read source sheets without altering them. Each move has a single bounding
// box across all its poses so the contact foot cannot wander when ink lifts.
const path=require('path'),fs=require('fs'),sharp=require('sharp'),crypto=require('crypto')
const root=path.resolve(__dirname,'..'),folder=path.join(root,'freehand')
global.window={}
require(folder+'/score.js')
const registry=window.Freehand.book
if(Object.keys(registry).length!==28)throw Error('28 drawings expected')
const pageName=name=>['fire','thunder'].includes(name)?path.resolve(root,'../ink-duet/art',name+'.png'):path.join(folder,name+'.png')
const lookup=Object.fromEntries([...new Set(Object.values(registry).map(v=>v[0]))].map(k=>[k,null]))
async function register(name){
 const image=fs.readFileSync(pageName(name)),{data,info:{width:w,height:h}}=await sharp(image).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const X=Array.from({length:5},(_,i)=>Math.round(w*i/4)),Y=Array.from({length:5},(_,i)=>Math.round(h*i/4))
 if(name==='ward')X[1]=319
 const bounds=[],cells=[],pixels=[],edge=[]
 const n=['fire','thunder'].includes(name)?16:8
 for(let base=0;base<16;base+=n){
   let left=w,top=h,right=0,bottom=0
   for(let i=base;i<base+n;i++){
     const x=i%4,y=i>>2,ox=Math.round(w*.25*x),oy=Math.round(h*.25*y)
     const rowX=name==="edge"&&y===2?[0,314,627,930,w]:X
     const l=rowX[x],t=Y[y],r=rowX[x+1],b=Y[y+1]
     let count=0,seam=0
     for(let v=t;v<b;v++)for(let u=l;u<r;u++){
        const a=data[(u+v*w)*4+3]
        if(a<30)continue
        count++
        if(u===l||v===t||u===r-1||v===b-1)seam++
        left=Math.min(left,u-ox);top=Math.min(top,v-oy)
        right=Math.max(right,u-ox);bottom=Math.max(bottom,v-oy)
     }
     cells.push([l,t,r-l,b-t,l-ox,t-oy]);pixels.push(count)
     if(seam>0)edge.push([i,seam])
   }
   bounds.push([left,top,right+1-left,bottom+1-top])
 }
 console.log(name,w,h,Math.min(...pixels),JSON.stringify(edge),JSON.stringify(bounds))
 return {cells,bounds,sha256:crypto.createHash('sha256').update(image).digest('hex')}
}
;(async()=>{
 for(let name of Object.keys(lookup)){
    if(!fs.existsSync(pageName(name))&&process.argv.includes('--partial'))continue
    lookup[name]=await register(name)
 }
 fs.writeFileSync(folder+'/grid.json',JSON.stringify(lookup,null,1)+'\n')
})()

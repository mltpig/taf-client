// Finalise the paper rigs and bake the enemy ink after slice.py.
// Hero PNGs and atlas rectangles stay at their original resolution.
const fs=require('node:fs'),path=require('node:path'),{PNG}=require('pngjs')
const input=process.argv[2]||path.resolve(__dirname,'../../../assets/resources/inkCast')
const out=process.argv[3]||input
const read=f=>JSON.parse(fs.readFileSync(path.join(input,f)))
// Validate all five inputs before replacing any in-place source file.
const compiled=new Map()
const write=(f,o)=>compiled.set(f,Buffer.isBuffer(o)?o:JSON.stringify(o))
const shade=require('./ink-wash.cjs')
const pages=['paperPlayers','paperPlayersB','paperPlayersC','paperPlayersD','inkFoes']
const rigs=[]
for(const [prefix,count] of [['riverPlayers',16],['inkFoes',11]]){
  for(let i=1;i<=count;i++){
    const file=prefix+i+'_ske.json'
    rigs.push({file,book:read(file)})
  }
}
const slots=new Map()
let needsInk=false
for(const {book} of rigs)for(const role of book.armature){
  for(const s of role.skin[0].slot)for(const m of s.display){
    if(m.type!=='mesh')throw Error(m.name)
    slots.set(m.name,{m,role})
  }
  // Red veins and brown-black paper share the same mesh. The separate eye,
  // inlay and articulated tails retain their native slot tints.
  const paper=role.slot.find(s=>s.name==='inkPaper')
  if(paper&&paper.color.rM!==100){
    needsInk=true
    paper.color={rM:100,gM:100,bM:100}
  }
}
// Preserve the calibrated pin and sleeve joints at the original seam vertices.
for(const key of ['h10003_pins','h10005_v1_Arm','h10005_v1_Body']){
  const {m,role}=slots.get(key)
  const weights=[]
  for(let i=0,k=0;k<m.weights.length;i+=2){
    const start=k
    k+=1+2*m.weights[k]
    const [x,y]=m.vertices.slice(i,i+2)
    const bone=name=>role.bone.findIndex(b=>b.name===name)
    if(x===-175.353&&y===91.114)weights.push(2,bone('v1_Hem'),.35,bone('v1_Sleeve'),.65)
    else if(x===35.86&&y===-38.28)weights.push(5,bone('supportThumb'),.33,bone('supportIndex'),.22,bone('hem0'),.16,bone('hip'),.14,bone('supportWrist'),.15)
    else weights.push(...m.weights.slice(start,k))
  }
  m.weights=weights
}
for(const page of pages){
  const name=page+'_tex',file=name+'.png',atlas=read(name+'.json'),meta=read(file+'.meta')
  const source=fs.readFileSync(path.join(input,file))
  if(atlas.name!==page||atlas.imagePath!==file||atlas.width!==2048||atlas.height!==2048||
     source.readUInt32BE(16)!==2048||source.readUInt32BE(20)!==2048)
    throw Error('Expected 2048 × 2048 source art: '+file)
  for(const box of atlas.SubTexture){
    const mesh=slots.get(box.name)?.m
    if(!mesh||mesh.width!==box.width||mesh.height!==box.height)throw Error('Mismatched mesh: '+box.name)
  }
  // A second run on a finished book must not darken the red and gold inks.
  const ink=page==='inkFoes'&&needsInk
  if(ink||input!==out)write(file,ink?shade(PNG.sync.read(source),atlas,slots):source)
  if(input!==out){
    write(name+'.json',atlas)
    write(name+'.json.meta',read(name+'.json.meta'))
  }
  write(file+'.meta',{...meta,filterMode:'bilinear',genMipmaps:true})
  console.log(name,atlas.SubTexture.length,atlas.height)
}
for(const {file,book} of rigs){
  write(file,book)
  if(input!==out)write(file+'.meta',read(file+'.meta'))
}
fs.mkdirSync(out,{recursive:true})
for(const [name,data] of compiled)fs.writeFileSync(path.join(out,name),data)

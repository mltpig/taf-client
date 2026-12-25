// Actual Web Mobile views with the game's matching portrait and ramp.
const sharp=require('sharp'),fs=require('fs'),path=require('path'),ts=require('typescript')
const root=path.resolve(__dirname,'../../..'),m=path.join(root,'assets/scripts/app/model'),cache=process.env.INK_CAPTURE
function moduleOf(name){
  const target={}
  const js=ts.transpileModule(fs.readFileSync(path.join(m,name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText
  new Function('exports','require',js)(target,key=>moduleOf(path.basename(key)))
  return target
}
const {assignments}=moduleOf('SmithRoster'),{clipColors,shades}=moduleOf('SmithFrames')
const heroes=require(root+'/assets/resources/json/static_hero.json'),skills=require(root+'/assets/resources/json/static_skill.json')
const names=Object.keys(heroes),available=Object.keys(assignments)
const shots=[56,51,60,64,85,69,48,64,57,54,55,67,64,55,75,65,78,63,58]
const svg=(w,h,body)=>Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+body+'</svg>')
const txt=(x,y,str,sz,colour='#ffeece')=>'<text x="'+x+'" y="'+y+'" font-size="'+sz+'" fill="'+colour+'" font-family="PingFang SC,Heiti SC,sans-serif">'+str+'</text>'
async function main(){
 const tiles=[]
 const put=(left,top,input)=>tiles.push({input,left,top})
 for(const [i,id] of available.entries()){
   const [skill,key]=assignments[id]
   const ramp=shades[clipColors[key]]
   const x=i%4*432+16,y=Math.floor(i/4)*269+18
   const filename=path.join(cache,'after'+names.indexOf(id)+'-'+String(shots[i]).padStart(3,'0')+'.jpg')
   const input=await sharp(filename).extract({left:304,top:150,width:548,height:282}).resize(418,215,{fit:'fill',kernel:'nearest'}).png().toBuffer()
   put(x,y+43,input)
   const p=await sharp(root+'/assets/resources/icon/hero/hero'+id+'.png').resize(42,42).png().toBuffer()
   put(x,y,p)
   const strip=ramp.map((c,j)=>'<rect x="'+(319+Math.round(j*98/ramp.length))+'" y="20" width="'+Math.ceil(98/ramp.length)+'" height="8" fill="#'+c.toString(16).padStart(6,'0')+'"/>').join('')
   put(x,y,svg(418,42,txt(53,29,heroes[id].name,20)+txt(145,29,skills[skill].name,18,'#ceb47a')+strip))
 }
 put(1324,1148,svg(389,177,txt(8,41,'墨渡   /   十九侠',35)+txt(9,88,'技能配色与实战采样',24,'#d8b476')+txt(10,131,'Cocos Creator   ·   Web Mobile',17,'#9bbdb4')))
 const canvas=sharp({create:{width:1746,height:1376,channels:3,background:'#111e22'}}).composite(tiles)
 await canvas.png().toFile(path.join(__dirname,'palette.png'))
}
main().catch(e=>{console.error(e);process.exitCode=1})

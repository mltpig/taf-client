// Resource lookups and UUID references for this group. Run from the project root.
const fs = require('fs'), assert = require('assert'), zlib = require('zlib')
const sharp=require('sharp')
const root='assets/resources/'
const read = p=>JSON.parse(fs.readFileSync(p))
const list = p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?list(p+'/'+e.name):[p+'/'+e.name])
const groups=['animation','particle','icon/rune','plist','inkFx']
const entries=list('assets')
const refs = {}, ids=new Map(), index={}
function add(name,ref) {
  if (!refs[name]) refs[name]=new Set()
  refs[name].add(ref)
}
for (const file of entries.filter(f=>f.endsWith('.meta'))){
  const item=read(file)
  for(const data of [item,...Object.values(item.subMetas||{})]) {
    if(!data.uuid)continue
    if(ids.has(data.uuid) && file.includes('inkFx'))throw Error(file+' duplicate '+data.uuid)
    ids.set(data.uuid,file.slice(0,-5))
  }
}
for (const f of entries.filter(f=>/\.(prefab|fire|anim)$/.test(f))){
  for (const [,id] of fs.readFileSync(f,'utf8').matchAll(/"__uuid__"\s*:\s*"([^"]+)"/g)){
    const path=ids.get(id)
    if(path?.startsWith(root)) add(path.slice(root.length),f.slice(7))
  }
}
for (const group of groups)for(const f of list(root+group).filter(p=>!p.endsWith('.meta'))){
  const name=f.slice(root.length)
  index[name]={uuid:read(f+'.meta').uuid}
}
for(const table of ['rune','rune2','rune_super','rune_super2','shield','skill','buff']){
  for(const row of Object.values(read(root+'json/static_'+table+'.json'))){
    const apply=(key,dir,ext='.plist')=>{
      if(!row[key] || row[key]==='0')return
      const name=dir+'/'+row[key].split(',')[0]+ext
      assert(index[name],name)
      add(name,table+'/'+row.id+' '+row.name)
    }
    if(table.startsWith('rune'))apply('img','icon/rune','.png')
    if(table==='shield')apply('res','icon/rune','.png')
    if(table==='skill'){
      apply('res','animation/bullet')
      for(const key of ['hitUpEffect','hitDownEffect','hitEffect'])apply(key,'animation/hitEffect')
    }
    if(table==='buff')apply('effect','animation/buff')
  }
}
for(const file of entries.filter(f=>f.endsWith('.ts'))){
  const text=fs.readFileSync(file,'utf8')
  for (const texture of ['current','fog','traces','riverArts']){
    if(text.includes('"inkFx/'+texture+'"')||text.includes('ink("'+texture+'", cc.Texture2D'))
      add('inkFx/'+texture+'.png',file.slice(7))
  }
  for(const effect of ['contact','edge','tide','breath','river']){
    if(text.includes('"inkFx/'+effect+'"')||text.includes('ink("'+effect+'", cc.EffectAsset'))
      add('inkFx/'+effect+'.effect',file.slice(7))
  }
  if(text.includes('ink("stroke", cc.SpriteAtlas'))add('inkFx/stroke.plist',file.slice(7))
  if(text.includes('"inkFx/foley"')) for(const path of Object.keys(index)){
    if(path.startsWith('inkFx/foley/') && path.endsWith('.wav'))add(path,file.slice(7))
  }
  for(const [token,resource] of [['PATHS.rune','icon/rune/runeAtlas.pac'],['"skillDrag"','plist/skillDrag.plist'],['"inkFx/stroke"','inkFx/stroke.plist'],['"other/", "load"','animation/other/load.plist']]){
    if(text.includes(token))add(resource,file.slice(7))
  }
}
async function main(){
  let count=0,frames=0
  const mapping=read(__dirname+'/mapping.json')
  for(const [name,item] of Object.entries(index)){
    const file=root+name
    if(name.endsWith('.png')){
      if(!name.startsWith('inkFx/')){assert(mapping.resources[name]);count++}
      const meta=read(file+'.meta'),{data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
      assert(meta.width===info.width && meta.height===info.height,name)
      const pack=file.slice(0,-4)+'.plist'
      if(fs.existsSync(pack)){
        const atlas=read(pack+'.meta')
        assert.equal(atlas.rawTextureUuid,meta.uuid)
        add(name,pack.slice(root.length))
        for(const [key,f] of Object.entries(atlas.subMetas)){
          const w=f.rotated?f.height:f.width,h=f.rotated?f.width:f.height
          assert(f.trimX+w<=info.width && f.trimY+h<=info.height, name+'/'+key)
          let nonempty=false
          for(let y=f.trimY;y<f.trimY+h&&!nonempty;y++)for(let x=f.trimX;x<f.trimX+w;x++)if(data[(y*info.width+x)*4+3]>24){nonempty=true;break}
          assert(nonempty,name+'/'+key)
          if(!name.startsWith('inkFx/'))frames++
        }
      }
    }
    item.uses=[...(refs[name]||[])]
  }
  const png=zlib.gunzipSync(Buffer.from(fs.readFileSync(root+'particle/heroGet.plist','utf8').match(/textureImageData<\/key>\s*<string>([^<]+)/)[1],'base64'))
  assert.equal((await sharp(png).metadata()).width,48)
  assert.equal(count,180);assert.equal(frames,449)
  for(const uuid of read(root+'animation/spine/ball/ball.json.meta').textures)assert.equal(ids.get(uuid),root+'animation/spine/ball/ball.png')
  const fonts=Object.fromEntries(Object.entries(refs).filter(([k])=>k.endsWith('.fnt')).map(([k,v])=>[k,[...v].filter(f=>f.includes('flyItem'))]))
  console.log(count,frames,fonts)
  console.log('No direct UUID or table reference:',Object.entries(index).filter(([k,v])=>!v.uses.length).map(([k])=>k))
  fs.writeFileSync(__dirname+'/references.json',JSON.stringify({fonts,index},null,2))
}
main().catch(e=>{console.error(e);process.exitCode=1})

// Apply this two-move study only to a disposable Creator copy.
const path=require('path'),fs=require('fs'),{randomUUID}=require('crypto')
const root=fs.realpathSync(process.argv[2]),source=fs.realpathSync(path.resolve(__dirname,'../../../..'))
if(root===source || root.startsWith(source+'/'))throw Error('Choose an isolated copy outside the project')
const model=path.join(root,'assets/scripts/app/model/'),art=path.join(root,'assets/resources/inkFx/')
function copy(origin,dest,template){
    fs.copyFileSync(origin,dest)
    const meta=JSON.parse(fs.readFileSync(template+'.meta'))
    const loaded=fs.existsSync(dest+'.meta')&&JSON.parse(fs.readFileSync(dest+'.meta'))
    meta.uuid=loaded ? loaded.uuid : randomUUID()
    if(meta.importer==='texture')meta.width=meta.height=1254
    fs.writeFileSync(dest+'.meta',JSON.stringify(meta,null,2))
}
function tweak(name,changes){
    const file=model+name+'.ts'
    let code=fs.readFileSync(file,'utf8')
    for(const [a,b] of changes){
        if(code.includes(b))continue
        if(!code.includes(a))throw Error('Check integration point '+a)
        code=code.replace(a,b)
    }
    fs.writeFileSync(file,code)
}
for(const [name,dest] of [['fire','duetFire'],['thunder','duetThunder']]){
    copy(path.join(__dirname,'../art/'+name+'.png'),art+dest+'.png',art+'riverArts.png')
}
if(process.argv[3]!=='--assets'){
    copy(path.join(__dirname,'InkDuet.ts'),model+'InkDuet.ts',model+'InkTheatre.ts')
    tweak('InkTheatre',[
        ["import {UI_ZORDER}", "import InkDuet from './InkDuet'\nimport {UI_ZORDER}"],
        ['private root:cc.Node','private duet=new InkDuet()\n    private root:cc.Node'],
        ['if(rows)for(const row of rows)', 'if(theatre.duet.cue(id%900000000,beat,p,target))return\n        if(rows)for(const row of rows)'],
        ['if(!this.tex)this.tex=sheet()', 'if(!this.tex)this.tex=sheet()\n        this.duet.tick(root,dt,visible)'],
        ['if(this.root)stages.delete(this.root)','this.duet.clear()\n        if(this.root)stages.delete(this.root)']
    ])
    tweak('InkSurface',[['shades[toneOf(id)]', "shades[id===100292?'azure':toneOf(id)]"]])
    tweak('InkSurface',[
        ['const sources=new WeakMap', 'const washes=new WeakMap<cc.Vec4,cc.Vec4>()\nconst sources=new WeakMap'],
        ['colors.set(id,v)','colors.set(id,v)\n    if(id===100292||id===100062)washes.set(v,new cc.Vec4(v.x,v.y,v.z,id===100292?7:6))'],
        ['setProperty("dye",color)','setProperty("dye",washes.get(color)||color)']
    ])
    const shader=art+'contact.effect',old=fs.readFileSync(shader,'utf8')
    const line='    ink.rgb = mix(ink.rgb, dye.rgb, clamp(hot,0.,1.)) + core*.39*k;'
    if(!old.includes('Duet only.')){
        if(!old.includes(line))throw Error('Missing contact shader')
        fs.writeFileSync(shader,old.replace(line,fs.readFileSync(path.join(__dirname,'contact.glsl'),'utf8')+'    else {\n  '+line+'\n    }'))
    }
    tweak('InkWake',[['autoClips[b.skill]||b.skill===100272','autoClips[b.skill]||b.skill===100272||b.skill===100062||b.skill===100292']])
}

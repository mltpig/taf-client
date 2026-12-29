// Compile only this presentation schema. Never touch the production export.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
function tables(serverRoot,select){
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'combat11-cast-'))
    const env=process.env, local=path.join(os.homedir(),'.local/share/taf-luban')
    const home=env.LUBAN_HOME||(fs.existsSync(local)?local:path.join(os.homedir(),'Documents/Codex/2026-12-21/new-chat-2/work/luban'))
    try{
        const conf=path.join(serverRoot,'configs/combat11/cast/luban.conf')
        execFileSync(env.DOTNET||path.join(home,'runtime/dotnet'),[
            env.LUBAN_DLL||path.join(home,'Luban/Luban.dll'),'--conf',conf,'-t','client','--strict','-d','json',
            '-x','outputDataDir='+path.join(tmp,'json')],{cwd:tmp})
        const read=k=>JSON.parse(fs.readFileSync(path.join(tmp,'json/tb'+k+'.json')))
        if(select)return select(read)
        const [p]=read('cast'),cues=Object.fromEntries(read('cue').map(row=>[row.key,row]))
        assert(p.voices>=1&&p.masterPct>0&&p.masterPct*p.voices<=138,'Unsafe mixer headroom')
        assert(p.waterTail>0&&p.boltTail>0&&p.procTail>0&&p.procTail<=600&&p.staleMs>0)
        return {...p,cues}
    }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
// Both tips traced on the two original Chu draw sequences at native scale.
// Frame 38/70 has a cape edge beyond the sword, so the generic tip is unreliable.
function blades(root){
    const film=JSON.parse(fs.readFileSync(path.join(root,'assets/resources/inkFilms/10038.json')))
    const pins=[
        [[8,231],[3,196],[2,173],[3,157],[2,89],[4,101],[10,2,250,2],[4,149],
            [296,32],[320,39],[351,12],[341,6]],
        [[2,228],[8,199],[4,173],[5,146],[4,86],[4,121],[4,2,259,2],[175,2],
            [5,128],[2,106],[2,112],[3,118]]
    ]
    const map={}
    for(const [j,rows] of pins.entries())for(const [i,[x,y,a,b]] of rows.entries()){
        const k=32+j*32+i,[,,,w,h,px,py,,,tx,ty]=film.frames[k]
        assert(x>=0&&x<w&&y>=0&&y<h,'new atlas needs re-tracing '+k)
        map[k]=[[x,y],[a??tx,b??ty]].map(([u,v])=>[(u-px)/film.height,(v-py)/film.height])
    }
    return {map,clips:film.clips}
}
module.exports=async({root,serverRoot})=>{
    const data={...tables(serverRoot),blades:blades(root)}, assets=require('./mix.cjs')(root)
    assert.deepEqual(Object.keys(assets).sort(),Object.keys(data.cues).sort())
    for(const row of Object.values(data.cues))assert(row.gain>0&&row.gain<=100)
    return {data,assets}
}
// The game client shares only the drawing schema. Its audio lifecycle belongs
// to the game's mixer, so exporting the art should not run the demo mixer.
module.exports.art=({root,serverRoot})=>{
    const {waterTail,boltTail,procTail,dragonPct,splashPct,echoPct}=tables(serverRoot)
    const {map}=blades(root)
    return {waterTail,boltTail,procTail,dragonPct,splashPct,echoPct,map}
}
module.exports.skills=serverRoot=>tables(serverRoot,read=>read('skillfx'))

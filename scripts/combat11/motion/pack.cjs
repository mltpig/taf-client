// Fresh strict export into a private directory. No generated MR8 files are touched.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process')
module.exports=async({serverRoot,dir})=>{
    let home=process.env.LUBAN_HOME||path.join(os.homedir(),'.local/share/taf-luban')
    if(!process.env.LUBAN_HOME&&!fs.existsSync(home))
        home=path.join(os.homedir(),'Documents/Codex/2026-12-21/new-chat-2/work/luban')
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'combat11-motion-'))
    const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
    try{
        const conf=path.join(serverRoot,'configs/combat11/motion/luban.conf')
        execFileSync(process.env.DOTNET||path.join(home,'runtime/dotnet'),[
            process.env.LUBAN_DLL||path.join(home,'Luban/Luban.dll'),'--conf',conf,
            '-t','client','--strict','-d','json','-x','outputDataDir='+path.join(tmp,'json')
        ],{cwd:tmp})
        const blades=read(path.join(tmp,'json/tbblade.json')).sort((a,b)=>a.order-b.order)
        const [reaction]=read(path.join(tmp,'json/tbreaction.json'))
        const film=read(path.join(dir,'paper/film.json')),assets={}
        assert.equal(blades.length,4)
        for(const [i,row] of blades.entries()){
            assert(i===row.order&&film.clips[row.id+'In']&&film.clips[row.id+'Out']&&
                ((row.id==='rain')===(i===0))&&row.wind>=0&&row.wind<1&&row.returnAt>=0&&
                row.returnAt<1&&row.glintMs>0&&row.holdMs>=0&&row.edgePad>=0&&row.trail>0&&film.clips[row.id+'InAim'],'invalid blade '+row.id)
        }
        assert(Object.values(reaction).every(v=>v>0)&&reaction.guardReach<1,'invalid reaction')
        for(let i=0;i<film.pages;i++)
            assets[i]='data:image/webp;base64,'+fs.readFileSync(path.join(dir,'paper',i+'.webp')).toString('base64')
        return {data:{film,blades,reaction},assets}
    }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}

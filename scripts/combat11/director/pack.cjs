// Strict client-only export. Never write into the MR8 source or output tree.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process')
module.exports=async({serverRoot})=>{
    let home=process.env.LUBAN_HOME||path.join(os.homedir(),'.local/share/taf-luban')
    if(!process.env.LUBAN_HOME&&!fs.existsSync(home))
        home=path.join(os.homedir(),'Documents/Codex/2026-12-21/new-chat-2/work/luban')
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'combat11-director-'))
    try{
        const conf=path.join(serverRoot,'configs/combat11/director/luban.conf')
        execFileSync(process.env.DOTNET||path.join(home,'runtime/dotnet'),[
            process.env.LUBAN_DLL||path.join(home,'Luban/Luban.dll'),'--conf',conf,
            '-t','client','--strict','-d','json','-x','outputDataDir='+path.join(tmp,'json')
        ],{cwd:tmp})
        const read=name=>JSON.parse(fs.readFileSync(path.join(tmp,'json',name+'.json'),'utf8'))
        const [frame]=read('tbframing')
        const cuts=Object.fromEntries(read('tbcut').map(row=>[row.id,row]))
        for(const key of ['melee','ultimate','group','crit','awaken','finish']){
            const c=cuts[key]
            assert(c&&c.holdMs>=0&&c.holdMs<250&&c.push>=0&&c.push<=.08&&c.dim>=0&&c.dim<1,key)
        }
        assert(frame.reduced>0&&frame.reduced<1&&frame.focus>=0&&frame.focus<=1&&
            frame.lead>=0&&frame.lead<=1&&frame.riseMs>0&&frame.releaseMs>0,'invalid camera settings')
        const maxPush=Math.max(...Object.values(cuts).map(c=>c.push))
        assert(frame.safeX>0&&frame.sideInset-(640-frame.sideInset)*maxPush>=frame.safeX,'unsafe zoom')
        return {data:{cuts,frame},assets:{}}
    }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}

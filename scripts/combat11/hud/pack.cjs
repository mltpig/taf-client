// No shared generated data or log files. Use the same tool lookup as the MR8 lab.
const fs=require('node:fs'), path=require('node:path'), os=require('node:os')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')

module.exports=async function pack({root,serverRoot}){
    let home=process.env.LUBAN_HOME || path.join(os.homedir(),'.local/share/taf-luban')
    if(!process.env.LUBAN_HOME&&!fs.existsSync(home))
        home=path.join(os.homedir(),'Documents/Codex/2026-12-21/new-chat-2/work/luban')
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'combat11-hud-'))
    try{
        const conf=path.join(serverRoot,'configs/combat11/hud/luban.conf')
        execFileSync(process.env.DOTNET || path.join(home,'runtime/dotnet'),[
            process.env.LUBAN_DLL || path.join(home,'Luban/Luban.dll'),'--conf',conf,
            '-t','client','--strict','-d','json','-x','outputDataDir='+path.join(tmp,'json')
        ],{cwd:tmp})
        const read=name=>JSON.parse(fs.readFileSync(path.join(tmp,'json',name+'.json'),'utf8'))
        const [cue]=read('tbhudcue'), layouts=read('tbhudlayout').sort((a,b)=>b.minWidth-a.minWidth)
        assert(layouts.at(-1).minWidth===0 && layouts.every(row=>row.minWidth>=0 &&
            Object.entries(row).every(([k,v])=>k==='minWidth'||v>0)), 'invalid HUD layouts')
        assert(cue.rise>0&&cue.impactMs>0&&cue.fadeMs>0&&cue.hitMs>cue.impactMs&&cue.hitMs>cue.fadeMs&&
            cue.feedbackMs>cue.fadeMs&&cue.feedbackMs<=600, 'HUD cues must fit rosterFrame feedback')
        for(const key of ['home','away','rage','ink','gold','paper']){
            assert.match(cue[key],/^[0-9a-f]{6}$/i)
            cue[key]='#'+cue[key]
        }
        // Only project icons, never the gallery or standing art.
        const assets={}
        for(const id of [10034,10035,10036,10037,10038,10039]){
            const src=path.join(root,'assets/resources/icon/hero','hero'+id+'.png')
            assets[id]='data:image/png;base64,'+fs.readFileSync(src).toString('base64')
        }
        return {data:{cue,layouts},assets}
    }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}

// Export the actual server's Load + Public results, with the timing and
// multi-hit fields that are normally private. No code runs on the server.
// Set DUE_SERVER to use another checkout. --check never writes the client.
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
const root=path.resolve(process.env.DUE_SERVER||path.join(__dirname,'../../due-server'))
const file=path.resolve(__dirname,'../test/fixtures/shanhai/ShanhaiPvpConfig.ts')
const expansion=path.join(path.dirname(file),'ShanhaiExpansion.json')
// The frozen v1 migration simulator stops at Yinglong. Export just the new
// presentation fields alongside it, without introducing a second combat engine.
function roster(){
    const source=path.join(root,'internal/pvp/luban/tbstorybeast.json')
    const rows=JSON.parse(fs.readFileSync(source,'utf8')).filter(b=>b.id>=30).sort((a,b)=>a.id-b.id)
    return '[\n'+rows.map(({id,name,ultimate,beats,ranged,fx})=>
        '    '+JSON.stringify({id,name,ultimate,beats,ranged,fx})).join(',\n')+'\n]\n'
}
const program=`package main
import (
    "encoding/json"
    "os"
    "local/internal/pvp"
)
type match struct {
    Teams [2]pvp.Formation
    Orders [][2]pvp.Order
}
func must(err error){ if err!=nil{panic(err)} }
func main(){
    r,err:=pvp.Load(); must(err)
    art:=map[int]any{}
    for id,h:=range r.Heroes{ art[id]=map[string]any{"beats":h.Beats,"fx":h.FX} }
    clocks:=map[string]int{
        "normalMs":r.NormalMs,"normalHitMs":r.NormalHitMs,"recoverMs":r.RecoverMs,
        "ultimateMs":r.UltimateMs,"ultimateHitMs":r.UltimateHitMs,
    }
    var cases []match
    must(json.NewDecoder(os.Stdin).Decode(&cases))
    var games []pvp.Battle
    // Only the frozen command-era simulator supplies these match cases.
    legacy:=*r
    legacy.CarryRage=false
    for _,m:=range cases{
        b,err:=legacy.Start(m.Teams,0); must(err)
        for _,orders:=range m.Orders {
            must(legacy.Resolve(&b,orders,[2]bool{},[32]byte{}))
        }
        games=append(games,b)
    }
    must(json.NewEncoder(os.Stdout).Encode(map[string]any{
        "rules":r.Public(),"formation":r.Default,"art":art,"clocks":clocks,"games":games,
    }))
}
`
function server(cases=[]){
    // Build an isolated module from the embed sources. Neither go.mod nor
    // generated Luban data in the sibling repository may be changed here.
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'shanhai-pvp-'))
    try{
        fs.cpSync(path.join(root,'internal/pvp'),path.join(tmp,'internal/pvp'),{recursive:true})
        fs.writeFileSync(path.join(tmp,'go.mod'),'module local\n\ngo 1.23\n')
        fs.writeFileSync(path.join(tmp,'main.go'),program)
        return JSON.parse(execFileSync('go',['run','.'],{cwd:tmp,encoding:'utf8',env:{...process.env,GOWORK:'off'},
            input:JSON.stringify(cases),maxBuffer:32*1024*1024}))
    }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
function generate({rules,formation,art,clocks}){
    const fields=Object.entries(rules).map(([k,v])=>'    '+k+':'+(Array.isArray(v)&&typeof v[0]==='object'
        ? '[\n        '+v.map(row=>JSON.stringify(row)).join(',\n        ')+'\n    ]':JSON.stringify(v)))
    return [
        '// Generated from internal/pvp by node scripts/shanhai-pvp.cjs. Do not edit by hand.',
        'import type {Rules,Skill} from "../../../assets/scripts/app/module/pve/DuelService"',
        'export const formation='+JSON.stringify(formation),
        'export const clocks='+JSON.stringify(clocks),
        'export const art:Record<number,{beats:number,fx:string}>={',
        Object.entries(art).map(([id,row])=>'    '+id+':'+JSON.stringify(row)).join(',\n'),
        '}',
        'export const config:Omit<Rules,"skills">&{skills:(Skill&{value:number})[],roomSeconds:number}={',
        fields.join(',\n'),
        '}',''
    ].join('\n')
}
if(require.main===module){
    for(const [target,code] of [[file,generate(server())],[expansion,roster()]]){
        if(process.argv.includes('--check'))require('node:assert/strict').equal(fs.readFileSync(target,'utf8'),code,'Re-export PvP rules with node scripts/shanhai-pvp.cjs')
        else fs.writeFileSync(target,code)
    }
}else module.exports={server,roster}

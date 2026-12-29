// Bundle the exact 7 x 7 x 5 x 2 x 3 requests the controls can send. The export
// remains usable when the ephemeral local Go server has stopped.
const fs=require('node:fs'),path=require('node:path'),{gzipSync}=require('node:zlib')
const [origin,web,dest]=process.argv.slice(2)
const {formations}=require('./pair.js')
async function main(){
    const config=await (await fetch(origin+'/api/config')).json()
    const version=config.channel[0].version, battles={}
    const ids=[0,...config.medium.map(h=>h.id)]
    for(const slot of config.default.team.keys())for(const left of ids)for(const right of ids){
        for(const move of [0,1,2]){
            const teams=formations(config,[left,right],slot,move)
            for(const priority of [0,1]){
                const res=await fetch(origin+'/api/fight',{method:'POST',headers:{'Content-Type':'application/json'},
                    body:JSON.stringify({teams,version,priority})})
                if(!res.ok)throw Error(await res.text())
                const raw=Buffer.from(await res.arrayBuffer())
                if(JSON.parse(raw).version!==version)throw Error('rules changed')
                battles[[left,right,slot,priority,move].join('-')]=gzipSync(raw).toString('base64')
            }
        }
    }
    const html=fs.readFileSync(path.join(web,'index.html'),'utf8')
        .replace('/*ARCHIVE*/',()=>'window.sixArchive='+JSON.stringify({config,battles}).replace(/</g,'\\u003c')+';')
        .replace(/"([a-z0-9_]+\.webp)"/g,(_,name)=>'"data:image/webp;base64,'+fs.readFileSync(path.join(web,name)).toString('base64')+'"')
    fs.mkdirSync(path.dirname(dest),{recursive:true})
    fs.writeFileSync(dest,html)
    console.log('Offline',version,Object.keys(battles).length,'games',(fs.statSync(dest).size/1048576).toFixed(2),'MiB')
}
main().catch(e=>{console.error(e);process.exitCode=1})

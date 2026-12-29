// Optional modules live next to this directory. A missing entry is a fallback,
// a broken entry must fail the build or report its name in the player.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const groups=['motion','field','cast','hud']
const inline=obj=>JSON.stringify(obj).replace(/</g,'\\u003c')
async function assemble({root,serverRoot,select=process.env.COMBAT11_GROUPS}){
    const scripts=[fs.readFileSync(path.join(__dirname,'timing.js'),'utf8')],packages={},missing=[]
    const use=select==null?groups:select.split(',').filter(Boolean)
    for(const name of use)assert(groups.includes(name),'Unknown combat11 group '+name)
    for(const name of ['director',...groups.filter(g=>use.includes(g))]){
        const dir=path.join(root,'scripts/combat11',name)
        const entry=path.join(dir,'index.js'),pack=path.join(dir,'pack.cjs')
        if(!fs.existsSync(entry)&&name!=='director'){
            if(select!=null)throw Error('Missing requested combat11 group '+name)
            missing.push(name)
            continue
        }
        try{
            const source=fs.readFileSync(entry,'utf8')
            new Function(source) // syntax check before publishing an HTML file
            const script=source.replace(/<\/script/gi,'<\\/script')
            if(name==='director')scripts.push(';\n'+script+'\n;')
            else scripts.push(';try {\n'+script+'\n} catch(e){window.Modu11.loadError="combat11/'+name+': "+e.message}\n')
            const pkg=fs.existsSync(pack)?await require(pack)({root,serverRoot,dir}):{}
            const {data={},assets={}}=pkg
            for(const [key,url] of Object.entries(assets))
                assert(typeof url==='string'&&/^data:(audio|image)\//.test(url),'Expected image/audio data URL: '+key)
            inline(data)
            packages[name]={data,assets}
        }catch(e){throw new Error('combat11/'+name+': '+e.message,{cause:e})}
    }
    console.log('Cinema modules:',Object.keys(packages).join(', '),'| fallback:',missing.join(', ')||'-')
    return scripts.join('\n')+'\nconst cinema=window.Modu11.director.create('+inline(packages)+');\n'
}
module.exports=assemble

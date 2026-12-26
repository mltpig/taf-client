// Run from ta after exporting Luban tables. Hero/foe meshes are offline
// art sources. The turn player only needs packed RGBA films and their marks.
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const ts=require('typescript'),{PNG}=require('pngjs'),runtime=require('./load-modu.cjs'),data=runtime.tables
const manifest=require('../docs/modu/cast/motion.json'),source=require('./jade-film-render.cjs')
const dir='assets/resources/inkFilms',checking=process.argv.includes('--check')
function read(path){
    const api={},src=fs.readFileSync('assets/scripts/app/'+path+'.ts','utf8')
    const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText
    new Function('exports','require',js)(api,k=>k==='./ModuTables'?runtime:{})
    return api
}
const {inkEdges}=read('model/hero/InkEdges'),{inkBeats}=read('model/hero/InkBeats'),{poseAt}=read('module/pve/HuntMotion')
const {score}=read('module/pve/HuntCastScore')
function meta(path,template,extra={}){
    const file=path+'.meta',exists=fs.existsSync(file)
    const row=JSON.parse(fs.readFileSync(exists?file:template+'.meta','utf8'))
    if(checking){assert(exists,file);for(const k in extra)assert.equal(row[k],extra[k]);return}
    if(!exists)row.uuid=crypto.randomUUID()
    fs.writeFileSync(file,JSON.stringify({...row,...extra},null,2))
}
function save(path,buf){
    if(checking)assert(fs.readFileSync(path).equals(Buffer.from(buf)),path+' needs regenerating')
    else fs.writeFileSync(path,buf)
}
if(!checking)fs.mkdirSync(dir,{recursive:true})
meta(dir,'assets/resources/inkFoes')
function paper(kind,height){
    const file='inkFoes/'+kind
    return source(file,file,'abyss_'+kind,height)
}

function classic(style,stage,animate){
    const id=style.id,hero=id>0,height=style.filmHeight
    const costume=hero&&(data.roster[id].costume||id),idx=costume-(costume>10014?10002:10001)
    const book=hero?'inkCast/paperPlayers'+['','B','C','D'][Math.floor(idx/8)]:''
    const actor=hero?source('inkCast/riverPlayers'+(manifest[costume].group+1),book,'h'+costume,height,inkEdges['h'+costume]):
        paper(data.enemies.find(e=>-e.id===id).skin,height)
    const featured=style.folio&&paper(style.folio,height)
    animate('breath',stage.restFrames[0],t=>actor.frame(hero?'idle':'breath',t))
    if(hero){
        animate('flinch',stage.restFrames[1],t=>actor.frame('hurt',t))
        animate('fall',stage.restFrames[2],t=>actor.frame('depart',t))
    }else require('./jade-reactions.cjs')(style,stage,animate)
    const recover=data.stage[0].recoverPose
    for(const clip of [...style.routine,style.finisher]){
        const big=clip===style.finisher,back=clip.endsWith('Return')||clip==='lordTurn'
        const names=['in','hit','out']
        for(const [k,phase] of names.entries()){
            const n=(big?stage.ultimateFrames:stage.normalFrames)[k]
            animate(clip+k,n,t=>{
                const f=poseAt(clip,phase,t*100)
                if(f.cel>=6)return featured.frame('pose'+(f.cel-6),f.joint)
                if(hero){
                    if(f.pose>=recover)return actor.frame('recover',(f.pose-recover)/(99-recover))
                    const cut=back?'returnCut':'strike',name=big||!actor.clips[cut]?'cast':cut
                    const beat=inkBeats[costume][name]/actor.clips[name].frameCount
                    const u=f.pose<f.impactPose?beat*f.pose/f.impactPose:beat+(1-beat)*(f.pose-f.impactPose)/(recover-f.impactPose)
                    return actor.frame(name,u)
                }
                if(f.cel===4)return actor.frame(back?'reverse':'cut',k===2?1:f.ratio)
                if(f.cel===2||f.cel===3)return actor.frame(f.cel===2?'coil':'drive',k===2?1-f.ratio:f.ratio)
                if(f.cel===1)return actor.frame(k===2?'recover':'ready',f.ratio)
                return actor.frame(k===2?'settle':'breath',k===2?f.ratio:0)
            })
        }
    }

    if(hero){
        const pins=id===10001?[43,125,71,39]:score[id].pins
        const n=stage.restFrames[0]-1
        animate('ritual',24,actor.ritual(style.art,pins,Math.round(n*.1)/n))
    }

    if(id===-1){
        // Dig in, present the shield, draw up the axe, chop, stand down.
        // The three contacts in the report drive this separate solo track.
        const cuts=[[0,0],[5,2],[10,1],[15,4],[21,0],[26,0]]
        animate('quell',26,t=>{
            const frame=Math.round(t*25)
            const k=cuts.findIndex(([n])=>n>frame)
            const [start,pose]=cuts[k-1],length=cuts[k][0]-start
            return featured.frame('pose'+pose,(frame-start)/(length-1)*(k===5?.15:1))
        })
    }
}

function build(style){
    const id=style.id,hero=id>0,height=style.filmHeight,stage=data.stage[0]
    const frames=[],clips={},unique=new Map()
    function animate(key,n,sample){
        const list=clips[key]=[]
        for(let i=0;i<n;i++){
            const cel=sample(i/(n-1))
            const hash=crypto.createHash('sha256').update(cel.pixels).update(JSON.stringify([cel.width,...cel.marks])).digest('hex')
            if(!unique.has(hash)){
                cel.index=frames.length
                unique.set(hash,cel.index)
                frames.push(cel)
            }
            list.push(unique.get(hash))
        }
    }
    if(id<=-4)require('./jade-deities.cjs')(style,stage,animate,source.draw)
    else classic(style,stage,animate)
    for(const clip of [...style.routine,style.finisher]){
        const strike=frames[clips[clip+1][0]]
        assert(strike.marks.every(Number.isFinite),'missing contact pin '+clip)
    }

    // Sort into shelves, keep two clear pixels around every frame.
    const pages=[],rows=[],limit=2048,pad=2
    for(const f of frames.slice().sort((a,b)=>b.height-a.height)){
        const w=f.width+2*pad,h=f.height+2*pad
        assert(w<=limit&&h<=limit)
        let shelf=rows.find(r=>r.x+w<=limit)
        if(!shelf){
            let p=pages.find(p=>p.height+h<=limit)
            if(!p){p={index:pages.length,width:0,height:0};pages.push(p)}
            rows.push(shelf={x:0,y:p.height,p})
            p.height+=h
        }
        f.x=shelf.x+pad;f.y=shelf.y+pad;f.page=shelf.p.index
        shelf.x+=w;shelf.p.width=Math.max(shelf.p.width,shelf.x)
    }
    const prefix=dir+'/'+id
    for(const {width,height,index} of pages){
        const png=new PNG({width,height})
        png.data.fill(0)
        for(const f of frames)if(f.page===index){
            for(let j=0;j<f.height;j++)f.pixels.copy(png.data,((f.y+j)*width+f.x)*4,4*j*f.width,4*(j+1)*f.width)
        }
        const path=prefix+'_'+index+'.png'
        save(path,PNG.sync.write(png,{filterType:4,deflateLevel:7,deflateStrategy:0}))
        meta(path,'assets/resources/inkFoes/shen.png',{width,height})
    }
    const film={height,pages:pages.length,clips,frames:frames.map(f=>[f.page,f.x,f.y,f.width,f.height,...f.marks])}
    const path=prefix+'.json'
    save(path,JSON.stringify(film))
    meta(path,'assets/resources/json/modu_styles.json')
    console.log(id,frames.length+' frames',pages.map(p=>p.width+'x'+p.height).join(' '))
}
const ids=process.argv.slice(2).map(Number).filter(Number.isInteger)
for(const style of data.styles)if(!ids.length||ids.includes(style.id))build(style)

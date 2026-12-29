// See README.md. All generated frames and server capture logs stay under build/.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {chromium}=require('../../test/jade-roster.cjs')
const render=require('./render.cjs')
const root=path.resolve(__dirname,'../..')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18532/'
const local=u=>['localhost','127.0.0.1','[::1]'].includes(new URL(u).hostname)
const fps=60,ff=process.env.FFMPEG||'ffmpeg'
const ids=process.env.CAST_IDS?.split(',').map(Number)
const dir=path.join(root,'build/shanhai-replay')
const file=name=>path.join(dir,name)
const run=(args,opts)=>execFileSync(ff,['-v','error','-y',...args],opts)

const key=s=>s.id+(s.hurt?'-hurt':'')
async function record({team,rageMax,take,probe=false}){
    assert(local(url))
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{
        const p=await browser.newPage({viewport:{width:1280,height:720},isMobile:true,hasTouch:true,serviceWorkers:'block'})
        const errors=[],frames=[]
        p.setDefaultTimeout(60000)
        if(process.env.TRACE_ASSETS){
            p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,250))})
            p.on('requestfailed',r=>console.log(r.failure()?.errorText,r.url()))
            p.on('response',r=>{if(!r.ok())console.log('status',r.status(),r.url())})
        }
        p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
        await p.route('**/*',r=>local(r.request().url())?r.continue():r.abort())
        await p.exposeFunction('saveFrame',(n,data)=>{frames[n]=Buffer.from(data,'base64')})
        await p.exposeFunction('saveTake',shot=>{
            const {state,selected,drawings,responses}=shot,id=key(shot)
            assert.equal(frames.length,state.length)
            const shen=shot.hurt&&shot.hero===10001
            for(const [i,frame] of frames.entries()){
                // Shen's full-screen ink cut includes a near-black wipe.
                if(frame.length<20000)fs.writeFileSync(file(id+'-wipe-'+i+'.jpg'),frame)
                assert(frame.length>20000||(shen&&frame.length>4000&&i>=shot.begin&&i<selected[0]),id+' empty rendered frame '+i)
            }
            fs.writeFileSync(file(id+'-idle.jpg'),frames[8])
            fs.writeFileSync(file(id+'-wind.jpg'),frames[shot.begin+18])
            fs.writeFileSync(file(id+'-end.jpg'),frames.at(-1))
            selected.forEach((n,i)=>fs.writeFileSync(file(id+'-hit'+(i+1)+'.jpg'),frames[n]))
            fs.writeFileSync(file(id+'.mjpg'),Buffer.concat(frames))
            fs.writeFileSync(file(id+'.json'),JSON.stringify(shot))
            console.log(id,shot.name,shot.skill,drawings+' poses',responses.length+' reactions',state.length+' frames',selected.join(','))
            frames.length=0
        })
        await p.goto(url)
        await p.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&
            __require('AssetManager').default.getPrefab('awardPanel')&&__require('ModuTables').tables?.units?.length)
        const results=await p.evaluate(render,{shots:take,team,rageMax,fps,probe})
        assert.deepEqual(errors,[])
        return results
    }finally{await browser.close()}
}

function tiles(name,images,columns=3){
    if(!images.length)return
    const layout=Math.min(columns,images.length)+'x'+Math.ceil(images.length/columns)
    const bytes=Buffer.concat(images.map(label=>fs.readFileSync(file(label+'.jpg'))))
    run(['-f','mjpeg','-i','pipe:0','-vf','scale=528:297:flags=lanczos,tile='+layout+':padding=3:color=0x271f1b',
        '-frames:v','1','-q:v','2',file(name+'.jpg')],{input:bytes})
}

function pack(shots,hurt=false){
    if(!shots.length)return
    let start=0,chapters=';FFMETADATA1\ntitle=墨渡 · 山海破阵\n'
    const catalog=[],mjpg=file('montage.mjpg')
    const name=(ids?'sample':'kings')+(hurt?'-hurt':'')
    const fd=fs.openSync(mjpg,'w')
    try{
        for(const expected of shots){
            const {id,hero,name,stage,mechanic,skill,beats,target,sourceMs,round,actor}=expected
            const take=JSON.parse(fs.readFileSync(file(key(expected)+'.json'),'utf8'))
            for(const k of Object.keys(expected))assert.deepEqual(take[k],expected[k],'stale '+id+' '+k+' — re-record this shot')
            const {state,selected}=take,length=state.length
            assert.equal(selected.length,beats)
            assert.equal(take.fps,fps)
            fs.writeFileSync(fd,fs.readFileSync(file(key(expected)+'.mjpg')))
            chapters+='[CHAPTER]\nTIMEBASE=1/'+fps+'\nSTART='+start+'\nEND='+(start+length)+'\ntitle='+id+' · '+name+' · '+skill+'\n'
            const event=round.events[0]
            const hits=event.hits.map(({at,damage,hp},i)=>({frame:selected[i],at:sourceMs+at,damage,hp}))
            const {guard,crit,block}=event
            catalog.push({id,hero,name,stage,mechanic,skill,actor,target,start,length,hits,round:round.round,hurt,guard,crit,block})
            start+=length
        }
    }catch(error){fs.rmSync(mjpg,{force:true});throw error}
    finally{fs.closeSync(fd)}
    fs.writeFileSync(file(name+'.json'),JSON.stringify(catalog,null,2)+'\n')
    fs.writeFileSync(file('chapters.ffmeta'),chapters)
    const dest=file(name+'.mp4')
    try{
        run(['-threads','3','-f','mjpeg','-framerate',String(fps),'-i',mjpg,
            '-i',file('chapters.ffmeta'),'-map','0:v','-map_metadata','1','-map_chapters','1',
            '-vf','scale=1280:720:out_range=tv','-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','17',
            '-threads','4','-preset','veryfast','-g','30','-movflags','+faststart',dest],{stdio:'inherit'})
        run(['-i',dest,'-f','null','-'])
    }finally{fs.rmSync(mjpg,{force:true})}
    for(let i=0;i<catalog.length;){
        const group=catalog.slice(i,i+4).filter(r=>(r.id>30)===(catalog[i].id>30))
        i+=group.length
        tiles((hurt?'hurt':'hits')+'-'+group[0].id+'-'+group.at(-1).id,group.flatMap(r=>r.hits.map((_,j)=>key(r)+'-hit'+(j+1))))
    }
    if(hurt)tiles('hurt',catalog.map(r=>key(r)+'-hit1'),4)
    console.log(catalog.length+' casts · '+catalog.reduce((n,s)=>n+s.hits.length,0)+' contacts · '+start+' frames · '+(start/fps).toFixed(2)+' s · '+dest)
}

async function main(){
    fs.mkdirSync(dir,{recursive:true})
    const {team,rageMax,take,defense,shots}=require('./reports.cjs').prepare()
    const chosen=take.filter(s=>!ids||ids.includes(s.id))
    assert(chosen.length&&(!ids||chosen.length===ids.length))
    const received=process.env.CAST_ONLY?[]:defense.filter(s=>!ids||ids.includes(s.id))
    if(process.env.VARIANTS){
        const cases=chosen.filter(s=>!s.legacy&&(ids||s.id>30)).concat(received)
        assert(cases.length,'choose an illustrated boss')
        const rows=await record({team,rageMax,take:cases,probe:true})
        fs.writeFileSync(file('variants.json'),JSON.stringify(rows,null,2)+'\n')
        const sum=k=>rows.reduce((n,s)=>n+s[k],0)
        console.log(rows.length,'directions,',sum('cases'),'cases,',sum('interrupted'),'early KOs,',sum('contacts'),'hits')
        return
    }
    fs.writeFileSync(file('reports.json'),JSON.stringify(shots))
    if(!process.env.REPACK){
        const todo=chosen.concat(received).filter(s=>!process.env.RESUME||!fs.existsSync(file(key(s)+'.json'))||!fs.existsSync(file(key(s)+'.mjpg')))
        if(todo.length)await record({take:todo,team,rageMax})
    }
    if(!process.env.RECORD_ONLY){pack(chosen);pack(received,true)}
}
main().catch(e=>{console.error(e);process.exitCode=1})

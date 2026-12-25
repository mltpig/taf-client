// Encode actual Creator frames. Only a crop, labels and playback speed are
// applied here. The single paired video guarantees synchronised seeking.
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path')
const ff=process.env.FFMPEG||'ffmpeg', root=path.resolve(__dirname,'..')
const cache=path.resolve(process.env.INK_CAPTURE)
const run=(...argv)=>execFileSync(ff,['-hide_banner','-loglevel','error','-y',...argv],{stdio:'inherit'})
const tea='101E21',gold='D6BB88',paper='FAECCD',gray='AAC1B9'
const font='/System/Library/Fonts/STHeiti Light.ttc'
const song='/System/Library/Fonts/Supplemental/Songti.ttc'
const txt=(s,x,y,z,c=paper,serif=false)=>"drawtext=fontfile='"+(serif?song:font)+"':text='"+s+"':fontsize="+z+":fontcolor=0x"+c+":x="+x+":y="+y
const bar=(x,y,w,h,color)=>'drawbox=x='+x+':y='+y+':w='+w+':h='+h+':color=0x'+color+':t=fill'
const encode=['-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','15','-movflags','+faststart','-an']
const read=name=>JSON.parse(fs.readFileSync(path.join(cache,name+'.json'))), eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const cases=[
    {name:'三轮流火',who:'祝飞焰',tag:'朱  砂',accent:'FF9774',skill:100062,frames:150,key:'fire',short:'卷焰   /   迸火   /   飞灰',detail:'三次卷焰，受击处溅起火星。',freeze:82},
    {name:'惊蛰',who:'棠惊蛰',tag:'靛  青',accent:'88D5F2',skill:100292,frames:93,key:'thunder',short:'聚云   /   落雷   /   分岔',detail:'主雷落地，电光分向六名敌人。',freeze:47}
]
const book=[],files=[],gifs=[]
for(let i=0;i<2;i++){
    const {name,who,accent,skill,frames,key,short,detail,freeze,tag}=cases[i]
    const old=read('before'+i), now=read('after'+i)
    const checks=['casts','beats','hits','bullets','hp','supplement','path','contact','pulses']
    for(let k of checks)if(!eq(old[k],now[k]))throw Error(name+' changed '+k)
    const poses=Array.from(new Set(now.pose.flat().filter(x=>x[2]&&x[3]).map(x=>x[1])))
    if(poses.length!==16)throw Error(name+' incomplete poses')
    const beats=now.beats.filter(b=>b[1]===skill)
    const hitTimes=beats.filter(b=>b[2]==='strike').map(b=>b[0])
    const fields=beats.filter(b=>b[2]==='field')
    const first=fields.map(f=>beats.find(b=>b[2]==='pulse'&&b[0]>=f[0]&&b[3]===f[3]&&b[4]===f[4])[0])
    if(!eq(first,now.turns))throw Error(name+' field alignment '+JSON.stringify([first,now.turns]))
    const count=hitTimes.reduce((all,f)=>{all[f]=(all[f]||0)+1;return all},{})
    const signature=require('crypto').createHash('sha256').update(JSON.stringify(checks.map(k=>now[k]))).digest('hex')
    const study={name,who,skill,framesChecked:now.path.length,framesShown:frames,drawnPoses:poses,
        cast:beats.filter(b=>b[2]==='release'),fields:beats.filter(b=>b[2]==='field'),pulses:beats.filter(b=>b[2]==='pulse').map(b=>b[0]),
        strokesOnFirstPulse:now.turns,contacts:hitTimes.length,contactsPerFrame:count,identical:checks,equalDataSHA256:signature,drawCallsMedianP95:[old.draws,now.draws]}
    book.push(study)
    const movie=path.join(root,key+'.mp4')
    const inputs=['before','after'].flatMap(tag=>['-framerate','60','-i',path.join(cache,tag+i+'-%03d.jpg')])
    // Both panels have 864 x 520 native pixels, cropped from a 1920 x 1200 viewport.
    run(...inputs,'-filter_complex','[0:v]crop=864:520:106:94[a];[1:v]crop=864:520:106:94[b];[a][b]hstack=2','-frames:v',frames,'-g','12',...encode,movie)
    const full=path.join(cache,key+'-new.mp4'),ab=path.join(cache,key+'-ab.mp4')
    const head=[txt('墨 渡',60,54,37,gold,true),txt('招式试映    /    0'+(i+1),179,67,21,gray)]
    const progress=(width,x,y)=>[bar(x,y,width,3,'364549'),
        ...Array.from({length:100},(_,j)=>bar(x+Math.floor(j*width/100),y,Math.ceil(width/100)+1,3,accent)+":enable='gte(n,"+Math.floor(j*frames/100)+")'")]
    const fullFX=['crop=864:520:864:0','scale=1104:664:flags=lanczos','setsar=1','pad=1600:768:448:52:0x'+tea,
        ...head,bar(60,153,55,4,accent), txt(who,60,208,33,accent,true),txt(name,56,273,79,paper,true),
        txt(short,61,414,24,paper),txt(tag,61,488,22,accent),bar(61,602,320,1,'4C5B59'),txt('重绘实战     1.0 ×',61,648,26,gray),
        ...progress(1104,448,728)]
    run('-i',movie,'-vf',fullFX.join(','),...encode,full)
    const abFX=['crop=864:520:0:0[a];[0:v]crop=864:520:864:0[b];[a]scale=748:450:flags=lanczos[left];[b]scale=748:450:flags=lanczos[right];[left][right]hstack=2,setsar=1,pad=1600:768:52:168:0x'+tea,
        bar(796,168,8,450,tea),txt(name,52,35,50,paper,true),txt(who,300,59,24,accent),txt('同场慢放     0.5 ×',1327,51,25,gray),
        txt('原版   /   像素',54,121,25,gray),txt('重绘   /   彩墨',813,121,25,accent),
        ...progress(1496,52,635),txt(detail,54,683,29,paper),txt('墨 渡',1442,682,35,gold,true),'setpts=2*PTS','fps=60']
    run('-i',movie,'-filter_complex','[0:v]'+abFX.join(','),'-frames:v',frames*2,...encode,ab)
    files.push(full,ab)
    gifs.push('['+i+':v]crop=864:520:864:0,fps=20,scale=720:434:flags=lanczos,setsar=1,pad=720:486:0:52:0x'+tea+','+
        txt(name,18,10,29,paper,true)+','+txt(who,180,16,20,accent)+','+txt('墨渡   /   彩墨试映',539,17,18,gray)+'[clip'+i+']')
    run('-ss',(freeze/60).toFixed(4),'-i',movie,'-vf','crop=864:520:864:0','-frames:v',1,path.join(cache,key+'-poster.png'))
}
fs.writeFileSync(path.join(root,'checks.json'),JSON.stringify(book,null,2)+'\n')
const list=path.join(cache,'parts.txt')
fs.writeFileSync(list,files.map(p=>"file '"+p+"'").join('\n')+'\n')
run('-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',path.join(root,'duet.mp4'))
run('-i',path.join(root,'fire.mp4'),'-i',path.join(root,'thunder.mp4'),'-filter_complex',gifs.join(';')+';[clip0][clip1]concat=n=2:v=1:a=0,split[fg][bg];[bg]palettegen=stats_mode=diff[pal];[fg][pal]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle','-loop','0',path.join(root,'duet.gif'))

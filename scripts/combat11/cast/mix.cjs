// Offline edits of the project's own CC0 impact recordings. Each layer is a
// slice of a local take, including the reversed swells and resonant tails.
// See docs/modu/sound-design/ink-hit/{soft,foley}/CREDITS.md.
const fs=require('node:fs'), path=require('node:path')
const assert=require('node:assert/strict')
const rate=24000
function wav(samples){
    const b=Buffer.alloc(44+samples.length*2)
    b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8)
    b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22)
    b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32)
    b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40)
    const peak=Math.max(...samples.map(Math.abs))
    assert(peak>0)
    samples.forEach((v,i)=>b.writeInt16LE(Math.round(22500*v/peak),44+2*i))
    return 'data:audio/wav;base64,'+b.toString('base64')
}
module.exports=root=>{
    const clips={},assets={}
    function take(key){
        if(clips[key])return clips[key]
        const [kind,id,...suffix]=key
        const file=path.join(root,'docs/modu/sound-design/ink-hit',kind==='f'?'foley':'soft','clips',id+'-'+suffix.join('')+'.wav')
        const b=fs.readFileSync(file)
        assert(b.readUInt16LE(20)===1&&b.readUInt16LE(22)===1&&b.readUInt32LE(24)===48000&&b.readUInt16LE(34)===16)
        const offset=b.indexOf('data')+8
        return clips[key]=Float32Array.from({length:b.readUInt32LE(offset-4)/2},(_,i)=>b.readInt16LE(offset+2*i)/32768)
    }
    function edit(name,duration,build){
        const bus=new Float32Array(duration*24)
        // Milliseconds in the original and output takes. A negative rate
        // plays a slice backwards. Pole pairs add short inharmonic reflections.
        function layer(key,src,at,speed,level,len=duration,hp=75,rings=[]){
            const clip=take(key),end=Math.min(bus.length,(at+len)*24)
            const slice=new Float32Array(bus.length)
            const k=1-Math.exp(-2*Math.PI*hp/rate)
            let low=0
            for(let i=at*24;i<end;i++){
                const j=i-at*24,t=src*48+2*j*speed,n=Math.floor(t)
                const raw=((clip[n-1]||0)+2*(clip[n]||0)+(clip[n+1]||0))/4
                low+=(raw-low)*k
                slice[i]=(raw-low)*Math.min(1,j/54,(end-i)/360)
                bus[i]+=level*slice[i]
            }
            for(const [hz,decay,gain] of rings){
                const r=Math.exp(-1/(24*decay)),a=2*r*Math.cos(Math.PI*hz/12000)
                const reflected=new Float32Array(bus.length)
                let z=0,y=0,peak=0
                for(let i=at*24;i<bus.length;i++){
                    const x=slice[i]+a*y-r*r*z
                    z=y;y=x
                    reflected[i]=x
                    peak=Math.max(peak,Math.abs(x))
                }
                // Cap individual resonances. Otherwise the lowest, longest
                // mode turns a metallic reflection into an audible whistle.
                const scale=Math.min(gain,.082*level/(peak||1))
                for(let i=at*24;i<bus.length;i++)bus[i]+=reflected[i]*scale
            }
        }
        build(layer)
        for(let i=0;i<bus.length;i++)bus[i]=Math.tanh(bus[i]*2.6)*Math.min(1,(bus.length-i)/500)
        assets[name]=wav(bus)
    }
    const steel=[[1258,49,.012],[1640,62,.026],[2130,38,.017],[2700,45,.031],[4013,26,.044]]
    const glass=[[2380,88,.04],[2912,41,.036],[3321,71,.03],[3923,55,.06],[5730,37,.095]]
    // Scatter the short wet part of the melon cut over the trailing wash.
    function drops(l,n,span,gain){
        for(let i=1;i<=n;i++){
            const t=i/n
            l(['f3b','f3c','f3a'][i%3],106+i*13%44,Math.round(span*t),.6+i*19%23*.062,
                gain*(1-t*.91),34+i%6*9,910+i*714%1800)
        }
    }
    edit('swing',194,l=>l('f3heavy',0,0,.68,1,153,360))
    edit('blade',212,l=>{l('f3a',101,0,1.18,.93,150,240,steel);l('s2heavy',0,0,1.37,.28)})
    edit('hammer',309,l=>{l('f4heavy',102,0,.7,1,300,38);l('f1c',101,6,.93,.64,120,330,steel)})
    edit('arrow',155,l=>{l('f2a',110,0,1.36,1);l('s2b',0,0,1.65,.54)})
    edit('clang',341,l=>{l('s2heavy',0,0,1.3,.62,65,740,[[956,89,.042],...steel]);l('f2heavy',109,0,.98,.55,88,220)})
    edit('crack',348,l=>{
        l('s2a',0,0,1.27,.75,103,300,glass)
        for(let i=0;i<8;i++)l('f1b',104+i*5,9+i*19,1.53+i*.13,.78-i*.067,57,950+i*250,glass)
    })
    edit('awaken',1580,l=>{
        l('f3c',75,0,.31,.46,420,160)
        l('f4heavy',388,64,-.34,1,823,60)
        l('f3b',238,320,-.22,1,560,450)
        l('s4light',118,533,-.36,.7,326,340)
        l('f1heavy',106,855,.47,1,710,22,[[470,119,.012],[1275,137,.048],...glass])
        l('f3heavy',15,841,.42,.88,580,480)
        l('f4c',99,868,.36,.85,666,34)
        l('s3a',0,947,.8,.21,347,520,steel)
        l('f3light',38,967,.37,.63,520,740)
    })
    edit('surge',554,l=>{l('f3heavy',239,0,-.48,1,418,128);l('f3b',16,39,.33,.74,410,380);drops(l,39,503,.66)})
    edit('foam',163,l=>{l('f3a',102,0,1.59,.91,136,370);l('f3heavy',7,0,1.14,.98,90,720);drops(l,12,119,.76)})
    edit('crash',650,l=>{
        l('f4finish',102,0,.64,.92,430,44)
        for(let i=0;i<6;i++)l('f3heavy',98-i*4,i*16,.48+i*.18,1.15-i*.105,348,670)
        drops(l,86,583,1.05)
    })
    edit('charge',434,l=>{
        l('f1c',311,0,-.58,1,395,680,steel)
        l('s3a',95,120,-.43,.37,211,740,glass)
        for(let i=0;i<14;i++)l('f1b',116,Math.round(361*Math.sqrt(i/14)),1.5+i*.063,.2+i*.061,27,1240)
    })
    edit('spark',116,l=>{l('s2b',0,0,1.87,.79,92,650,glass);l('f2b',107,0,1.39,.93,95,290)})
    edit('thunder',602,l=>{
        l('f2heavy',108,0,1.52,1,94,560,steel)
        l('f4heavy',106,0,.51,1,462,31)
        l('f1heavy',102,39,.66,.62,410,125)
        for(let i=0;i<7;i++)l('f4c',107,13+i*43,.48-i*.029,.73-i*.094,302,32)
    })
    edit('ward',439,l=>{l('s4heavy',0,0,.8,.56,352,250,[[725,134,.019],[1321,120,.025],...glass]);l('f3a',10,0,.55,.44,217,460)})
    edit('echo',337,l=>{l('f2heavy',107,0,.79,.9,312,92);l('s2a',0,0,1.22,.88,127,440,steel);l('s2a',0,47,1.58,.47,76,820,glass)})
    edit('kill',463,l=>{l('f4finish',105,0,.58,.97,450,22);l('f1finish',112,21,.78,.67,316,210);l('s1heavy',0,0,.61,.82,302,46)})
    return assets
}

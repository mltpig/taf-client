// Drawings in docs/modu/brush/jade/deities are production cels, never
// shipped to the player. Register each at the foot or the centre of the coil.
// Each row: crop bounds, planted X, neck/chain joint and distal contact point.
// During a hold only the foreground joint and the trailing joint articulate.
const fs=require('node:fs'),{PNG}=require('pngjs')
const art={
    4:[
        [51,7,323,344,184,115,148,98,108],
        [381,58,677,338,554,460,222,410,303],
        [782,7,1019,343,897,835,141,853,179],
        [1098,18,1419,342,1266,1267,177,1137,185],
        [33,370,344,697,168,165,512,63,551],
        [375,385,710,701,550,554,501,409,484],
        [748,427,1066,696,906,818,570,776,611],
        [1133,374,1414,707,1265,1210,476,1169,412],
        [30,742,346,1071,163,112,863,54,854],
        [372,764,706,1061,554,453,940,399,997],
        [753,754,1070,1065,890,848,864,804,890],
        [1111,774,1427,1056,1266,1197,920,1203,980]],
    5:[
        [73,16,338,334,168,136,121,88,99],
        [346,86,712,334,545,481,161,370,161],
        [725,75,1077,336,860,842,139,747,124],
        [1126,13,1427,334,1247,1191,122,1145,103],
        [10,445,366,607,209,133,531,33,533],
        [380,388,705,672,578,514,522,435,519],
        [807,457,1071,669,898,849,546,821,574],
        [1108,364,1434,687,1249,1252,453,1195,418],
        [10,722,359,1063,181,121,874,85,911],
        [393,729,709,1054,558,490,965,412,1032],
        [730,737,1070,1052,843,904,812,842,751],
        [1094,871,1436,1041,1273,1182,952,1116,1010]],
    6:[
        [19,61,358,313,186,146,172,80,207],
        [405,63,696,313,538,514,157,505,253],
        [718,75,1080,313,946,829,188,756,222],
        [1119,19,1422,313,1244,1210,138,1148,133],
        [28,383,331,651,147,130,514,83,538],
        [388,371,732,650,501,498,461,420,474],
        [760,424,1077,655,936,851,534,820,614],
        [1109,358,1430,604,1230,1223,504,1214,563],
        [36,702,342,1016,145,137,889,139,976],
        [374,747,711,1033,516,527,946,523,1014],
        [745,733,1065,1026,912,852,826,799,820],
        [1051,824,1443,1039,1230,1170,942,1120,992]],
    7:[
        [47,24,345,328,162,126,139,92,151],
        [374,39,695,331,520,450,245,405,263],
        [720,74,1068,321,874,812,251,749,289],
        [1089,22,1437,272,1230,1191,149,1118,183],
        [18,378,347,660,137,86,483,131,490],
        [375,411,706,664,550,487,521,403,605],
        [744,419,1050,667,897,819,599,868,618],
        [1095,378,1429,663,1233,1201,581,1132,616],
        [12,738,349,1033,144,106,848,85,782],
        [390,732,699,1040,550,472,848,420,845],
        [731,755,1063,1032,881,869,831,815,820],
        [1062,830,1438,1029,1247,1173,948,1099,1015]]
}

// Distinct exposure sheets. Each pair is an exposure count and a source
// drawing. The normal attack sections are wind-up, contact, follow-through.
const tracks={
    4:{
        floodCoil:[[4,0,5,2,3,1],[5,3],[4,3,3,2,3,0]],
        floodRush:[[3,0,6,4,3,2],[5,5],[3,5,4,1,3,0]],
        big:[[4,0,4,1,6,6,3,7],[4,7,3,8,3,3,3,9],[3,9,4,1,5,0]],
        summon:[4,0,4,1,5,6,4,7,3,8,3,3,4,9,3,0]},
    5:{
        cinderPeck:[[4,0,5,6,3,1],[5,2],[3,2,4,1,3,0]],
        cinderDive:[[4,3,4,7,4,8],[2,4,3,5],[4,4,3,3,3,0]],
        big:[[4,0,4,6,4,3,5,7],[3,8,2,4,4,9,4,5],[4,8,4,3,4,0]],
        summon:[3,0,4,6,3,3,4,7,3,8,3,4,3,9,3,5,2,3,2,0]},
    6:{
        thunderStamp:[[4,0,4,6,4,7],[5,9],[4,9,3,1,3,0]],
        thunderRam:[[3,0,5,1,4,6],[5,2],[3,2,3,3,4,0]],
        big:[[4,0,4,4,4,5,5,6],[3,9,3,7,4,8,3,9],[4,9,4,3,4,0]],
        summon:[3,0,4,4,3,5,4,6,3,9,3,7,4,8,3,9,3,0]},
    7:{
        phantomClaw:[[4,0,4,1,4,2],[5,3],[4,2,3,1,3,0]],
        phantomWisp:[[3,0,5,4,4,7],[5,5],[4,5,3,4,3,0]],
        big:[[4,0,5,6,5,7,3,2],[4,3,4,8,5,9],[4,5,4,7,4,0]],
        summon:[4,0,5,6,4,7,3,2,3,3,3,8,3,9,3,5,2,0]}
}

const clamp=u=>Math.max(0,Math.min(1,u))
function pivot(x,y,r){
    const c=Math.cos(r),s=Math.sin(r)
    return (u,v)=>[x+c*(u-x)-s*(v-y),y+s*(u-x)+c*(v-y)]
}
function onInk(image,x,y){
    for(let r=0;r<=60;r++){
        const u=Math.round(x),v=Math.round(y)
        for(let k=0;k<Math.max(1,8*r);k++){
            const a=k*Math.PI/(4*r||1),i=u+Math.round(r*Math.cos(a)),j=v+Math.round(r*Math.sin(a))
            if(i>=0&&j>=0&&i<image.width&&j<image.height&&image.pixels[4*(j*image.width+i)+3]>145)return [i,j]
        }
    }
    throw Error('Lost deity contact anchor')
}

function bake(style,stage,animate,draw){
    const id=-style.id,sheet=art[id],track=tracks[id]
    const texture=PNG.sync.read(fs.readFileSync('docs/modu/brush/jade/deities/'+id+'.png'))
    const unit=style.filmHeight/(sheet[0][3]-sheet[0][1]-4)
    function pose(cell,t,phase){
        const [x0,y0,x1,y1,foot,nx,ny,tx,ty]=sheet[cell],w=x1-x0,h=y1-y0
        const idle=phase==='breath'
        const stroke=idle?Math.sin(t*Math.PI*2):Math.sin(t*2.7-1.1)
        const body=idle?.021*stroke:.05*stroke
        // Rotation hierarchies are solved at the hips, neck/raised wrist
        // and wing root, coil or tails. Keep the planted foot outside them.
        const spine=pivot(foot,y1-.25*h,body)
        const reach=pivot(nx,ny,(idle?.04:.12)*stroke)
        // Idle plumes follow the spine by one radian. One complete turn
        // keeps both the angle and its velocity continuous at the seam.
        const plume=pivot(x0+.59*w,y0+.54*h,idle?.052*Math.sin(t*2*Math.PI-1):.134*Math.sin(t*5+cell))
        const lift=id===5?({4:.24,7:.18,8:.29,9:.14,3:0}[cell]||0):
            id===6?(cell===8?.20:cell===7?.10:0):id===7&&cell===3?.16:0
        const dy=h*(idle?.012*stroke:0)-lift*style.filmHeight/unit
        function solve(u,v){
            const core=clamp((y1-v)/(.32*h)),lead=clamp(1-Math.hypot(u-tx,v-ty)/(.42*w))
            const chain=clamp((u-x0-.49*w)/(.38*w))*core
            const [a,b]=reach(u,v),[c,d]=plume(u,v)
            const [x,y]=spine(u+lead*(a-u)+chain*(c-u),v+lead*(b-v)+chain*(d-v))
            return [(u+core*(x-u)-foot)*unit,(v+core*(y-v)-(y1-3)+dy*(idle?core:1))*unit]
        }
        const points=[],faces=[],n=16
        for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
            const u=x0+w*i/n,v=y0+h*j/n,[x,y]=solve(u,v)
            points.push({x,y,u,t:v})
            if(j<n&&i<n){const a=j*(n+1)+i,b=a+n+1;faces.push(a,a+1,b,b,a+1,b+1)}
        }
        const f=draw([{points,faces}],texture,[0,0,...solve(nx,ny),...solve(tx,ty)])
        for(const n of [2,4])f.marks.splice(n,2,...onInk(f,f.marks[n],f.marks[n+1]))
        return f
    }
    const [idle]=stage.restFrames
    animate('breath',idle,t=>pose(0,t,'breath'))
    require('./jade-reactions.cjs')(style,stage,animate,onInk)
    function sequence(name,count,rows){
        let start=0
        const cells=[]
        for(let k=0;k<rows.length;k+=2)for(let i=0;i<rows[k];i++){
            cells.push({index:rows[k+1],u:(i+.5)/rows[k]})
            start++
        }
        if(start!==count)throw Error(name+' exposure mismatch')
        animate(name,count,t=>{const c=cells[Math.round(t*(count-1))];return pose(c.index,c.u,name)})
    }
    for(const name of [...style.routine,style.finisher]){
        const major=name===style.finisher
        const frames=major?stage.ultimateFrames:stage.normalFrames
        const cuts=major?track.big:track[name]
        frames.forEach((n,i)=>sequence(name+i,n,cuts[i]))
    }
    sequence('summon',30,track.summon)
}
module.exports=bake

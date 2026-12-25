// Render the actual packed art, including untrimmed offsets. No recolouring.
'use strict'
const fs=require('fs'),path=require('path'),ts=require('typescript'),sharp=require('sharp')
const {chromium}=require('playwright-core'),assert=require('assert/strict')
const out=path.resolve(__dirname,'..'),base=path.resolve(out,'../../..'),res=base+'/assets/resources/'
const moduleText=fs.readFileSync(base+'/assets/scripts/app/model/SmithFrames.ts','utf8')
const model={}
new Function('exports',ts.transpileModule(moduleText,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(model)
const {autoClips,clipColors,clips,shades}=model
const heroes=require(res+'json/static_hero.json')
const pigment={rouge:'胭脂红',honey:'琥珀金',cobalt:'钴蓝',iris:'藤紫',vermilion:'朱橙',kingfisher:'翠绿',
    lagoon:'湖蓝',glacier:'冰蓝',wine:'绛红',marigold:'明黄',lapisBlue:'宝蓝',bronze:'赤金',plum:'梅紫',steel:'钢青',
    malachite:'竹青',persimmon:'柿红',inkBlue:'藏青',redGold:'绯金',sakura:'桃粉'}
const img=b=>'data:image/png;base64,'+b.toString('base64')
async function run(){
    const pages=await Promise.all(['riverArts','current'].map(k=>sharp(res+'inkFx/'+k+'.png').raw().toBuffer({resolveWithObject:true})))
    async function frame(key,i){
        const f=clips[key],[p,x,y,w,h,l,t]=f.frames[i]
        return {src:img(await sharp(pages[p].data,{raw:pages[p].info}).extract({left:x,top:y,width:w,height:h}).png().toBuffer()),w:f.w,h:f.h,l,t}
    }
    const rows=await Promise.all(Object.entries(autoClips).map(async ([id,{style,jet,hit}])=>{
        const slot=Math.floor(id/10),hero=heroes[slot===10002?10015:slot],tone=clipColors[hit]
        assert(tone===clipColors[jet]&&pigment[tone])
        return {portrait:img(fs.readFileSync(res+'icon/hero/'+hero.res+'.png')),name:hero.name,style,
            color:'#'+shades[tone][3].toString(16).padStart(6,'0'),label:pigment[tone],
            thread:await frame(jet,1),mark:await frame(hit,Math.floor(clips[hit].frames.length*model.apex[style]))}
    }))
    assert.equal(new Set(rows.map(r=>r.color)).size,19)
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const p=await browser.newPage()
        const bytes=await p.evaluate(async rows=>{
            const canvas=document.createElement('canvas');canvas.width=1112;canvas.height=1158
            const g=canvas.getContext('2d')
            function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
            function text(s,x,y,size,ink,f='PingFang SC'){g.font='600 '+size+'px "'+f+'"';g.fillStyle=ink;g.fillText(s,x,y)}
            async function render(src,x,y,w,h){
                const a=new Image();a.src=src;await a.decode();g.drawImage(a,x,y,w,h)
            }
            async function paint(f,x,y,w,h){
                const a=new Image();a.src=f.src;await a.decode()
                g.drawImage(a,x+w*f.l/f.w,y+h*f.t/f.h,w*a.width/f.w,h*a.height/f.h)
            }
            const dark='#142c31',gold='#efc17a',paper='#f3e9d8'
            box(0,0,1112,1158,dark)
            text('墨 渡',38,59,36,gold,'Songti SC');text('侠客普攻配色',202,59,35,paper,'Songti SC')
            text('19 位侠客    /    19 套色阶',807,56,22,paper)
            for(const [i,style] of ['voidCut','brush'].entries()){
                const list=rows.filter(r=>r.style===style)
                const x=24+i*542
                text((i?'飞白干刷斩':'次元斩')+'   ·   '+list.length+' 人',x+16,116,25,gold)
                for(const [j,r] of list.entries()){
                    const y=137+100*j
                    box(x,y,522,97,paper);box(x,y,6,97,r.color)
                    await render(r.portrait,x+12,y+7,82,82)
                    text(r.name,x+104,y+42,26,dark,'Songti SC')
                    box(x+106,y+58,15,15,r.color);text(r.label,x+131,y+73,18,'#5a5045')
                    await paint(r.thread,x+215,y+41,220,14)
                    const h=98,w=h*r.mark.w/r.mark.h
                    await paint(r.mark,x+430-w/2,y-1,w,h)
                }
            }
            text('抬手即连线，命中时斩痕跟随受击者。',44,1095,22,paper)
            return canvas.toDataURL('image/png').split(',')[1]
        },rows)
        fs.writeFileSync(out+'/strikes.png',Buffer.from(bytes,'base64'))
    }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})

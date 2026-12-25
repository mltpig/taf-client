// Run against a Web Mobile debug build using a temporary Chromium profile.
const { chromium } = require('playwright-core')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const input = name => require('../../../assets/resources/json/static_' + name + '.json')
const url = process.env.SCROLL_URL || 'http://127.0.0.1:18475/'
const out = process.env.SCROLL_OUT || '/tmp/modu-scroll-check'
fs.mkdirSync(out,{recursive:true})
const maps = [ ...Object.values(input('map_data')), ...Object.values(input('special_map_data')) ]
const routes = input('map')
async function check(browser, map, n) {
    const page = await browser.newPage({viewport:{width:1280,height:720},isMobile:true,hasTouch:true})
    const errors = []
    page.on('pageerror', e=>errors.push(e.message))
    page.on('console', m=>{if(m.type()==='error' && !m.text().includes('ERR_FAILED')) errors.push(m.text().slice(0,180))})
    await page.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort())
    const wave = (n<6 ? input('wave_data') : input('special_wave_data'))[map.waveNormal]
    await page.goto(url)
    await page.waitForFunction(()=>window.__require && __require('HeroManager').default.heroData.length===32)
    await page.evaluate(args=>{
        window.mod = name => __require(name).default
        mod('PlayerManager').initOutLine()
        mod('GameUtils').loadScene(args)
    }, {type:wave.pveType,mapId:map.id,waveId:map.waveNormal,name:'pve'})
    await page.waitForFunction(()=>mod('GameManager').getFM()?.pveScene?.towers?.length>0, null, {timeout:16000})
    const stats=await page.evaluate(()=>{
        const s=window.s=mod('GameManager').getFM().pveScene
        const scroll = s.scroll
        if (scroll.paper !== cc.find('Canvas/gameBg')) throw Error('unexpected paper layer')
        for (const name of ['Painting','Inscription','Drift','ScrollShadow','MountedEdges','Roller']) {
            if (scroll.node.getChildByName(name)) throw Error('decorative layer '+name)
        }
        const paths = JSON.parse(s.stageData.route)
        const exits = Array.from(scroll.entrances, ([id, e]) => [id,e.node.x,e.node.y])
        for(const path of paths){
            const point=JSON.parse(s.fm.getCacheMap(String(path)).data)[0]
            const gate=scroll.entrances.get(point)
            const pos=s.fm.getCachPos(point)
            if(!gate || gate.node.x!==pos.x || gate.node.y!==pos.y) throw Error('origin '+path)
        }
        const hidden = s.tiledMap.getLayers().every(l=> !l.enabled)
        return {paths, exits, art:scroll.paper.getComponent(cc.Sprite).spriteFrame.name,hidden,seats:scroll.positions.childrenCount/2,towers:s.mapView.towers.length}
    })
    assert(stats.hidden && stats.seats>0 && stats.seats===stats.towers)
    assert.equal(stats.exits.length,new Set(stats.paths.map(id=>JSON.parse(routes[id].data)[0])).size)
    assert.equal(stats.art,'plainXuan')
    for (const [key,x,y] of stats.exits) assert(x>=-711 && x<=275 && y>=-229 && y<=277, 'off paper '+key)
    await page.waitForTimeout(300)
    await page.screenshot({path:out+'/'+map.id+'-ready.png'})
    await page.evaluate(()=>{
        const player=mod('PlayerManager')
        const roster=[10001,10002,10010,10017]
        if(s.waveData.pveType===4) roster.splice(1)
        roster.forEach((id,i)=>{
            if(!player.getHeroData(id))player._heroData.push({...player.getHeroData('10001'),id:String(id)})
            const t=s.towers[i]
            s.createHero(mod('HeroManager').getHeroDataById(id),t.pos,t.index)
        })
        window.wakes=[]
        const orig=s.scroll.emerge.bind(s.scroll)
        s.scroll.emerge=id=>{wakes.push(id);return orig(id)}
        s.startFight()
    })
    await page.waitForTimeout(1700)
    const actual=await page.evaluate(()=>{
        const grid=s.scroll.node.getChildByName('ScrollGrid')
        const cells=new Set([...s.mapView.roads,...s.mapView.towers]).size
        if(!grid?.activeInHierarchy || !grid.opacity || !cells || grid.childrenCount!==cells)
            throw Error('battle grid hidden or incomplete')
        return {wakes:[...new Set(wakes)],units:s.monsters.length,placed:s.heros.length,hide:!s.scroll.positions.active,cells}
    })
    await page.screenshot({path:out+'/'+map.id+'-battle.png'})
    assert(actual.hide && actual.placed)
    for(const id of actual.wakes) assert(stats.exits.some(e=>e[0]===id),'unexpected entrance '+id)
    assert.deepEqual(errors,[])
    console.log(map.name,stats.art,stats.exits.length,actual)
    await page.close()
    return { id:map.id,name:map.name,...stats,...actual }
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    const rows=[]
    try {
        for(let i=0;i<maps.length;i++){
            if(process.env.ONLY && !process.env.ONLY.split(',').includes(String(maps[i].id))) continue
            try{rows.push(await check(browser,maps[i],i))}
            catch(error){console.error(maps[i].name,error);process.exitCode=1}
        }
        fs.writeFileSync(out+'/stages.json',JSON.stringify(rows,null,2))
    } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})

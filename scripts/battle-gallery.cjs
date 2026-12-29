// Publish only the five local battle screenshots produced by battle-views-web.
// No game bundle, account/session data, or API calls are needed in this page.
const fs = require("node:fs")
const path = require("node:path")
const assert = require("node:assert/strict")
const {BattleView:names} = require("../assets/resources/json/modu_text.json")
const [input,output] = process.argv.slice(2)
assert(input && output,"node scripts/battle-gallery.cjs <screenshots> <gallery>")
const keys = ["mist","snow","bamboo","ochre","moon"]
const frames = require(path.resolve(input,"timeline.json"))
fs.mkdirSync(output,{recursive:true})
const items = keys.map((id,i)=>{
    const file=(i+1)+"-"+id
    assert.deepEqual(frames[file],frames.first,"Use a single action for all five views")
    fs.copyFileSync(path.join(input,file+".png"),path.join(output,id+".png"))
    return {id,title:names[id],style:i<3?"伪 3D":"写意重构"}
})
const html = `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>墨渡 · 五境对照</title>
<style>
:root{color-scheme:dark;--gold:#f7d59b;--ink:#f6f1e6;--jade:#9cdbc8}
*{box-sizing:border-box}
body{margin:0;padding:0 2vw;min-height:100vh;display:grid;place-items:center;background:#0b171c;color:var(--ink);font:16px "PingFang SC",system-ui,sans-serif}
main{width:min(100%,1280px,132vh);padding:10px 0 16px}
header,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:10px}
header{margin:0 0 12px}h1{font:normal clamp(17px,2.8vh,28px) "Songti SC",serif;margin:0;letter-spacing:.14em}b{color:var(--gold)}
header span,footer{font-size:13px;color:#aabbb9}
a{color:var(--jade);text-decoration:none}a:hover{text-decoration:underline}
figure{position:relative;margin:0;background:#14282f;box-shadow:0 8px 35px #0004;aspect-ratio:16/9}
img{display:block;width:100%;height:100%;object-fit:cover}
nav{margin:16px 0 9px;display:grid;grid-template-columns:repeat(5,1fr)}
button{display:flex;position:relative;align-items:center;justify-content:center;gap:.85em;border:0;border-top:2px solid #35484b;background:none;color:#9fb1b2;cursor:pointer;margin:0;padding:10px 0;font:inherit}
button[aria-pressed=true]{color:var(--gold);border-color:var(--gold);background:linear-gradient(#be985e1e,transparent)}
button:hover{color:var(--ink)}button strong{font-weight:500}button small{font-size:11px;color:#a7b7b9;letter-spacing:.05em}
footer{font-size:12px}button span{font:15px Georgia,serif}
@media(max-width:860px){button{gap:.3em;flex-wrap:wrap;font-size:14px}button small{width:100%}header span,footer span:last-child{display:none}nav{gap:4px}}
@media(max-height:550px) and (orientation:landscape){body{padding:0 8px}main{width:100%;display:flex;gap:8px;padding:0}header,footer{display:none}nav{display:flex;flex:1;flex-direction:column;justify-content:space-evenly;margin:0}figure{width:min(168vh,79vw);align-self:center}button{flex:1;width:100%;flex-direction:column;font-size:13px;padding:4px}button span{display:none}}
</style>
<main>
<header><h1><b>墨渡</b>　五境对照</h1><span>青丘迷阵　·　第 1 回合　·　实战截图</span><a href="../">进入主游戏 ↗</a></header>
<figure><img alt="" id="shot"></figure>
<nav aria-label="选择场景">${items.map(({id,title,style},i)=>'<button type="button" data-id="'+id+'"><span>0'+(i+1)+'</span><strong>'+title+'</strong><small>'+style+'</small></button>').join("")}</nav>
<footer><span>点按场景名切换，或使用 ← → 键</span><span>进入战斗后，点左下角地图图标可直接换景</span></footer>
</main>
<script>
const tabs=Array.from(document.querySelectorAll("button")),shot=document.querySelector("#shot")
let index=0
function show(i){
    index=(i+tabs.length)%tabs.length
    const tab=tabs[index]
    shot.src=tab.dataset.id+".png"
    shot.alt=tab.querySelector("strong").textContent+" 战斗实景"
    tabs.forEach(t=>t.setAttribute("aria-pressed",String(t===tab)))
}
tabs.forEach((t,i)=>t.onclick=()=>show(i))
addEventListener("keydown",e=>{
    if(e.key==="ArrowRight"||e.key==="ArrowLeft"){
        e.preventDefault()
        show(index+(e.key==="ArrowRight"?1:-1))
        tabs[index].focus()
    }
})
show(Math.max(0,tabs.findIndex(t=>t.dataset.id===location.hash.slice(1))))
</script>
</html>`
fs.writeFileSync(path.join(output,"index.html"),html)

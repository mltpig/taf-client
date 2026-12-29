// Minimal registration example for an isolated test. The loader scans only
// siblings' index.js, so this file never replaces the actual HUD.
;(function(){
    window.Modu11=window.Modu11||{}
    window.Modu11.hud={
        hud(v){
            const {c,f,party}=v
            const p=party[f.e.hero],point=v.project(p.x,p.y)
            c.fillStyle='#fff4bf'
            c.fillText(p.name,point.x,point.y)
        }
    }
})()

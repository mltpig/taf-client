import { UI_ZORDER } from "../../framework/utils/Enumer"

// One ground pass for the whole battle. No per-particle nodes or combat RNG.
type Mark = {x:number, y:number, dx:number, dy:number, age:number, size:number, turn:number}
export default class InkResidue {
    private wash: cc.Graphics
    private tracks: Mark[] = []
    private scraps: Mark[] = []
    private free: Mark[] = []
    // Cache pigment ramps. The drawing loop reuses colours as the wash fades.
    private ink = Array.from({length:32},(_,i)=>cc.color(34,28,31,i*3))
    private paper = Array.from({length:32},(_,i)=>[
        cc.color(166,39,24,i*7),cc.color(245,200,121,i*7),cc.color(31,24,29,i*7)
    ])
    private turn = 0
    get pending() { return !!(this.tracks.length || this.scraps.length) }

    private add(list:Mark[], limit:number, x:number, y:number, dx:number, dy:number, size:number) {
        const m = list.length >= limit ? list.shift() : this.free.pop() || {} as Mark
        m.x=x; m.y=y; m.dx=dx; m.dy=dy; m.size=size
        m.age=0
        m.turn=++this.turn * 2.4
        list.push(m)
    }

    trail(x:number, y:number, dx:number, dy:number, air:boolean) {
        this.add(this.tracks,56,x,y,dx,dy,air ? .52 : 1)
    }

    burst(body:cc.Node, boss:boolean) {
        this.add(this.scraps,10,body.x,body.y,0,0,boss ? 1.6 : 1)
    }

    tick(canvas:cc.Node, dt:number, visible:boolean) {
        if (!this.pending) return
        if (!visible) { this.clear(); return }
        if (!dt) return
        if (!this.wash) {
            const layer = new cc.Node("inkResidue")
            canvas.addChild(layer, UI_ZORDER.hitDownZoder-2)
            this.wash = layer.addComponent(cc.Graphics)
        }
        const g = this.wash
        g.clear()
        for (let i=this.tracks.length-1; i>=0; --i) {
            const m=this.tracks[i], t=(m.age+=dt)/.44
            if (t>=1) { this.free.push(m); this.tracks.splice(i,1); continue }
            const {x,y,dx,dy}=m, k=m.size*(1-t), side=Math.sin(m.turn)*.28
            // Two broken hairs of the brush follow the path tangent at the foot.
            g.fillColor=this.ink[Math.round(30*k)]
            g.moveTo(x+dy*side,y-dx*side)
            g.lineTo(x+dx-dy*.17*k,y+dy+dx*.17*k)
            g.lineTo(x+dx+dy*.22*k,y+dy-dx*.22*k)
            g.close()
            g.fill()
            g.ellipse(x+dx*.4-dy*side,y+dy*.4+dx*side,2.8*k,1.6*k)
            g.fill()
        }
        for (let i=this.scraps.length-1; i>=0; --i) {
            const m=this.scraps[i], t=(m.age+=dt)/(.4*m.size)
            if (t>=1) { this.free.push(m); this.scraps.splice(i,1); continue }
            const {x,y,size}=m, k=size*(1-t), spread=size*t*(2-t)
            g.fillColor=this.ink[Math.round(31*(1-t))]
            g.ellipse(x,y-14*size,24*spread,6*k)
            g.fill()
            const pigments=this.paper[Math.round(31*(1-t*t))]
            for (let j=0; j<(size>1 ? 14 : 8); j++) {
                const a=m.turn+j*2.4, u=Math.cos(a), v=Math.sin(a)
                const px=x+u*spread*(24+4*j), py=y+size*t*(61+v*46-97*t)
                const w=k*(3+j%3), h=w*Math.cos(a+t*10)
                g.fillColor=pigments[j%3]
                g.moveTo(px-w,py-h)
                g.lineTo(px+w,py+h*.3)
                g.lineTo(px+w*.3,py+h)
                g.lineTo(px-w*.6,py+h*.6)
                g.close()
                g.fill()
            }
        }
    }

    clear() {
        this.tracks.length=this.scraps.length=0
        if (this.wash && cc.isValid(this.wash)) this.wash.clear()
    }
}

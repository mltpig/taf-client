import {tables} from "./ModuTables"
import {picture} from "./BrushUi"
import FightManager from "../../model/FightManager"
import PlayerManager from "../../manager/PlayerManager"
import InkTerrace from "./InkTerrace"
import { PVESTATE } from "../../other/FightEnum"
import MapView from "./MapView"

// The battlefield remains in the same coordinates in both deployment modes.
const width = 986, height = 506
export function scrollChapter(map:string){
    return tables.chapters.find(row=>row.maps.indexOf(map)>=0)?.id??tables.balance.defaultChapter
}

type Landing = {
    node: cc.Node, ripple: cc.Node, spray: cc.Node, dx: number, dy: number, age: number
}

function sprite(parent: cc.Node, name: string, frame: cc.SpriteFrame, x: number, y: number, w: number, h: number) {
    const node = new cc.Node(name)
    const s = node.addComponent(cc.Sprite)
    s.sizeMode = cc.Sprite.SizeMode.CUSTOM
    s.spriteFrame = frame
    node.setContentSize(w, h)
    node.setPosition(x, y)
    parent.addChild(node)
    return node
}

@cc._decorator.ccclass
export default class InkScroll extends cc.Component {
    private fm: FightManager
    private paper: cc.Node
    private positions: cc.Node
    private grid: cc.Node
    private terrace: InkTerrace
    private edge: cc.Mask
    private seats = new Map<number, {mark: cc.Node, seal: cc.Node}>()
    private frames: cc.SpriteFrame[] = []
    private assets: cc.Texture2D[] = []
    private wake: cc.SpriteFrame
    private splash: cc.SpriteFrame
    private entrances = new Map<number, Landing>()
    private opening: {clip: cc.Mask, finish: () => void, elapsed: number}

    open(fm: FightManager, paper: cc.Node, map: string, view: MapView, done: () => void) {
        this.fm = fm
        cc.resources.load<cc.Texture2D>("inkScroll/marks",cc.Texture2D,(err,asset)=>{
            if (!cc.isValid(this,true)) return
            if (err || !asset) {
                cc.warn("InkScroll",map,err)
                done()
                return
            }
            asset.addRef()
            this.assets.push(asset)
            this.paper = paper
            this.resize()
            paper.parent.on(cc.Node.EventType.SIZE_CHANGED, this.resize, this)
            this.compose(view,scrollChapter(map))
            view.hideTiles()
            if(PlayerManager.isForbidEffect)done()
            else this.unroll(done)
        })
    }

    // A late atlas load must respect a background switch or scene exit.
    showGrid(visible:boolean){
        if(this.grid){
            this.grid.active=visible
            this.terrace?.show(visible,this.fm.brush?.painted!==false)
            return
        }
        if(!visible)return
        const grid=this.grid=new cc.Node("ScrollGrid")
        this.node.addChild(grid,-3)
        cc.resources.load<cc.Texture2D>("inkStage/terrace",cc.Texture2D,(err,asset)=>{
            if(!cc.isValid(this,true))return
            if(err||!asset){grid.destroy();this.grid=null;cc.warn("ScrollGrid",err);return}
            asset.addRef()
            this.assets.push(asset)
            const s=this.fm.pveScene
            this.terrace=new InkTerrace(this.fm,grid,s.mapView,scrollChapter(s.waveData.map),asset)
            this.terrace.show(grid.active,this.fm.brush?.painted!==false)
        })
    }

    // The horizontal battle is full bleed. The smaller planning window needs
    // to crop the outer shadows at the exact boundary of the painting.
    framePaper(inset:boolean){
        if(inset&&!this.edge){
            this.node.setContentSize(width,height)
            this.node.setAnchorPoint(.5+218/width,.5-24/height)
            this.edge=this.node.addComponent(cc.Mask)
        }
        if(this.edge)this.edge.enabled=inset
    }
    lateUpdate(){this.terrace?.update()}

    private frame(sheet: cc.Texture2D, rect: cc.Rect) {
        const frame = new cc.SpriteFrame(sheet, rect)
        this.frames.push(frame)
        return frame
    }

    private compose(view: MapView, chapter: number) {
        // BrushScene handles its own responsive, switchable plate.
        if (!this.fm.brush)
            picture(this.node,tables.chapters[chapter-1].passage,-218,24,width,height).zIndex=-9
        const markAt = (index: number) => this.frame(this.assets[0],
            cc.rect(index % 4 * 192 + 2, Math.floor(index / 4) * 192 + 2, 188, 188))
        const brush = markAt(12), stamp = markAt(13)
        this.wake = markAt(17)
        this.splash = markAt(27)
        if (!this.fm.brush) {
            this.framePaper(true)
            this.showGrid(true)
        }
        this.positions = new cc.Node("Placement")
        this.node.addChild(this.positions)
        // Keep the mark tied to the same tower ID, even when the paper changes.
        if(!this.fm.brush?.rivers)for (const index of view.towers) {
            const p = this.fm.getCachPos(index)
            const mark = sprite(this.positions, "BrushSeat", brush, p.x,p.y,66,66)
            mark.color = cc.color(62, 61, 52)
            mark.opacity = 180
            mark.angle = (index*47)%360
            const seal = sprite(this.positions, "SeatSeal", stamp, p.x,p.y,36,36)
            seal.opacity = 210
            this.seats.set(index, {mark,seal})
        }
        // Shields remain placeable on the road during the defense variant.
        if (!this.fm.brush && this.fm.pveScene.waveData.map === "specialMap006") {
            new Set(view.roads).forEach(index => {
                const p = this.fm.getCachPos(index)
                const guide = sprite(this.node, "ShieldSeat", brush,p.x,p.y,52,52)
                guide.opacity = 95
            })
        }
        if(!this.fm.brush?.plan.hunt)this.routes(JSON.parse(this.fm.pveScene.stageData.route))
    }

    // Keep the placement reveal and its timing independent of the background.
    private unroll(finish: () => void) {
        const clip = this.node.parent.addComponent(cc.Mask)
        clip.node.setAnchorPoint(.5, 1)
        clip.node.setContentSize(width + 60, 46)
        this.opening = {clip, finish, elapsed: 0}
    }

    // One pool per monster source. Keep the chapter-seven cargo marker distinct.
    routes(paths: number[]) {
        if (!this.paper) return
        for (const path of paths) {
            const points = JSON.parse(this.fm.getCacheMap(String(path)).data)
            const id = points[0]
            if (this.entrances.has(id)) continue
            const p = this.fm.getCachPos(id), next = this.fm.getCachPos(points[1])
            const dx = Math.sign(next.x-p.x), dy = Math.sign(next.y-p.y)
            const altar = new cc.Node("Source-" + id)
            this.node.addChild(altar)
            altar.setPosition(p.x, p.y)
            const cargo = tables.chapters[this.fm.brush?.plan.chapter-1]?.paths?.indexOf(path)===-1
            const side = Math.sign(p.x+218)
            if(cargo) sprite(altar,"Origin",this.wake,0,0,58,35).color=cc.color(249,177,67)
            else {
                const pool=picture(altar,"inkScroll/pixelPool",0,0,79,27)
                pool.scaleX=-side
                pool.opacity=202
            }
            const ripple = sprite(altar, "Wake", this.wake, 0, 0, 98, 72)
            const spray = sprite(altar, "Splash", this.splash, 0, -14, 65, 37)
            spray.angle = Math.atan2(dy, dx)*180/Math.PI - 25
            ripple.active = spray.active = false
            this.entrances.set(id, {node:altar, ripple, spray, dx, dy, age:1})
        }
    }

    occupy(index: number, taken: boolean) {
        const seat = this.seats.get(index)
        if (!seat) return
        seat.seal.active = !taken
        seat.mark.opacity = taken ? 48 : 180
    }

    emerge(id: number) {
        const entry = this.entrances.get(id)
        if (!entry || PlayerManager.isForbidEffect) return false
        entry.age = 0
        return true
    }

    battle() {
        if (!this.paper) return
        this.positions.active = false
    }

    private resize() {
        this.paper.setContentSize(cc.winSize.width, cc.winSize.height)
    }

    update(dt: number) {
        if (!this.paper || this.fm.isPause || this.fm.pveState === PVESTATE.ended) return
        const off = PlayerManager.isForbidEffect
        if (this.opening) {
            const {clip, finish} = this.opening
            this.opening.elapsed += Math.min(dt, .05)
            const progress = off ? 1 : Math.min(1, this.opening.elapsed / .46)
            const u = 1 - Math.pow(1-progress, 3)
            clip.node.height = 46+(height-11)*u
            if (progress === 1) {
                clip.enabled = false
                clip.destroy()
                this.opening = null
                finish()
            }
        }
        this.entrances.forEach(entry=>{
            if (entry.age>=.56) return
            entry.age = off ? 1 : entry.age + dt
            const u = Math.min(1,entry.age/.56)
            entry.spray.active = u<.48
            entry.ripple.active = u<1
            entry.spray.setPosition(entry.dx*u*65,-14+entry.dy*u*65)
            entry.spray.scale = .55 + u
            entry.spray.opacity = Math.max(0,1-u*2.1)*202
            entry.ripple.scale = .38 + .78*Math.sqrt(u)
            entry.ripple.opacity = (1-u)*204
        })
    }

    onDestroy() {
        const parent = this.paper && this.paper.parent
        if (parent && cc.isValid(parent)) parent.targetOff(this)
        this.terrace?.dispose()
        this.entrances.clear()
        this.seats.clear()
        for (const f of this.frames) f.destroy()
        for (const a of this.assets) if (a) a.decRef()
    }
}

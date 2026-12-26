import type HuntFighter from "./HuntFighter"
import {PaperActor} from "./HuntPaper"
import {box} from "./BrushUi"

// The four beats describe the light leaving the edge of the moving sword.
export default class HuntBlade {
    readonly pose={x:0,y:0,tipX:0,tipY:0,cx:0,cy:0,cel:0,age:0,index:0,release:0}
    readonly reflected:cc.Sprite
    private readonly seated:PaperActor
    private disposed=false

    constructor(private root:cc.Node,light:cc.SpriteFrame){
        this.reflected=box(root,"reflected",0,0,1,1).addComponent(cc.Sprite)
        this.reflected.sizeMode=cc.Sprite.SizeMode.CUSTOM
        this.reflected.spriteFrame=light
        this.reflected.node.color=cc.color(255,203,131)
        this.seated=new PaperActor(root,10001,100)
        this.seated.sample("breath",.1)
        root.active=false
    }

    get ready(){return !this.disposed}

    sample(actor:Pick<HuntFighter,"action"|"beats">,target:Pick<HuntFighter,"foot">,now:number,h:number,w:number){
        const beats=actor.beats,first=beats[0].at
        const span=Math.max(1,Math.min(400/3,(first-actor.action.at)*.68))
        const release=Math.min(1,Math.max(0,1+(now-first)/span))
        const unit=Math.min(h,w*.54)
        const p=this.pose,paper=this.seated.node
        p.cx=target.foot.x-.525*w
        p.cy=target.foot.y+.378*h
        this.root.active=this.ready
        paper.setPosition(p.cx,p.cy-unit*.293)
        paper.scale=this.seated.zoom*unit*.0025
        const rim=this.reflected.node
        rim.setPosition(p.cx,p.cy-unit*.177)
        rim.setContentSize(unit*.414,unit*.412)
        rim.active=false

        // The scrape hands off at -215 ms. Lift the sword once, then let
        // the wave leave the tip before the first contact.
        p.release=release
        p.cel=Math.min(3,Math.floor(release*4))
        const row=this.seated.ritual(now,Math.max(first-215,actor.action.at),first-span*.41,
            first,beats[beats.length-1].at,actor.action.end)
        const edgeX=paper.x+(row?(row[9]-row[5])*paper.scale:unit*.086)
        const edgeY=paper.y+(row?(row[6]-row[10])*paper.scale:unit*.038)
        const lift=Math.min(1,Math.max(0,2*release-.5))
        p.x=p.cel===0?paper.x+(row?(row[7]-row[5])*paper.scale:unit*.055):edgeX
        p.y=p.cel===0?paper.y+(row?(row[6]-row[8])*paper.scale:unit*.119):edgeY
        p.tipX=edgeX+unit*.32*lift
        p.tipY=edgeY+unit*lift*(.83*lift-.35)
        p.index=0
        while(p.index+1<beats.length&&beats[p.index+1].at<=now)p.index++
        p.age=now-beats[p.index].at
        return p
    }

    dispose(){
        if(this.disposed)return
        this.disposed=true
        this.seated.dispose()
        if(cc.isValid(this.root,true))this.reflected.spriteFrame=null
    }
}

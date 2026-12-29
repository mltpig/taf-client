// Read-only presentation of a completed recruitment. The scene owns its
// clock and its portrait frames, never an operation or a currency balance.
import PlayerManager from "../../manager/PlayerManager"
import {portrait,tone} from "./AtlasUi"
import {box,button,picture,surface,text,theme} from "./BrushUi"
import {glyph} from "./BrushGlyph"
import {fieldFor} from "./MediumGuide"
import {formatCopy as fmt,tables,uiCopy} from "./ModuTables"
import {towerArtId} from "../../other/Paths"
import {standLines} from "./StandHeight"
import type {RosterResult} from "./RosterService"

const {gold,deep,white,jade,red}=theme
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const smooth=(t:number)=>{t=clamp(t);return t*t*(3-2*t)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
type Unit=(id:number)=>{name:string,ultimate:string}
type Slip={node:cc.Node,seal:cc.Node,face:cc.Node,rare:boolean,x:number,y:number}
type Feature={root:cc.Node,painting:cc.Node,words:cc.Node,ring:cc.Node,shine:cc.Graphics,full:boolean}
const flip=.34,delay=.135
const standPath=(id:number)=>"inkOriginals/"+id+"-stand"
const riverWidth=()=>Math.max(1440,cc.winSize.width,2*cc.winSize.height)

export function rewardText(e:RosterResult){
    const c=uiCopy.Roster
    if(e.kind==="card")return fieldFor(e.id)?c.newMedium:c.card
    if(e.kind==="choice")return c.chooseTitle
    return fmt(e.kind==="duplicate"?c.duplicateReward:c.shard,e.amount)
}
export function wishCount(results:RosterResult[]){
    return results.reduce((sum,e)=>e.kind==="wish"?sum+e.amount:sum,0)
}

function slip(parent:cc.Node,e:RosterResult,i:number,count:number,unit:Unit):Slip{
    const c=uiCopy.Roster,rare=e.kind==="card"||e.kind==="choice"
    const node=box(parent,"rosterDrawCard"+i,0,0,158,232)
    surface(node,0,-3,161,234,deep,8,undefined,145)
    surface(node,0,0,156,230,"#FFE8B7",7,"#BC873B")
    picture(node,"moonCard",0,0,158,232)
    const seal=box(node,"sealed",0,0,158,232)
    picture(seal,"dragonDisc",0,6,113,110)
    text(seal,c.drawSeal,0,7,78,50,gold,true)
    glyph(seal,"wave",0,-68,26,"#9D6731")
    const face=box(node,"revealed",0,0,158,232)
    if(e.id){
        portrait(face,e.id,0,41,86)
        if(fieldFor(e.id))picture(face,"moonRing",0,41,97,106)
    }else{
        picture(face,"dragonDisc",0,41,88,86)
        glyph(face,"ticket",0,41,49,gold)
    }
    text(face,e.id?unit(e.id).name:c.choiceReward,0,-23,139,28,"#321E17",true)
    if(rare)surface(face,0,-62,138,34,red,6)
    else if(e.kind==="duplicate")surface(face,0,-62,138,34,"#FFE8B7",6,undefined,220)
    text(face,rewardText(e),0,-62,130,23,rare?white:"#134F4A",true)
    if(rare){
        const rim=node.addComponent(cc.Graphics)
        rim.strokeColor=tone(gold)
        rim.lineWidth=3
        rim.roundRect(-80,-117,160,234,7);rim.stroke()
    }
    const columns=Math.min(count,5),rows=Math.ceil(count/columns)
    return {node,seal,face,rare,x:206*(i%columns-(columns-1)/2),y:247*((rows-1)/2-Math.floor(i/columns))-7}
}

// A hand-cut, four-point glint. The tips brighten during a turn of the paper.
function glint(g:cc.Graphics,x:number,y:number,r:number,alpha:number){
    g.fillColor=cc.color(255,202,91,Math.round(alpha*.21))
    g.circle(x,y,r);g.fill()
    g.fillColor=cc.color(255,239,172,Math.round(alpha))
    g.moveTo(x,y+1.7*r);g.lineTo(x+.2*r,y+.2*r);g.lineTo(x+r,y)
    g.lineTo(x+.2*r,y-.2*r);g.lineTo(x,y-1.7*r);g.lineTo(x-.2*r,y-.2*r)
    g.lineTo(x-r,y);g.lineTo(x-.2*r,y+.2*r);g.close();g.fill()
}

@cc._decorator.ccclass
export default class RosterDraw extends cc.Component {
    static hasStand(id:number){
        return !!cc.resources.getInfoWithPath?.(standPath(id),cc.Texture2D)
    }

    // Preview the last tapped hero, even when the formation cursor advances.
    // Use the tower's own identity and move caption on the shared artwork.
    static towerViewer(parent:cc.Node,x:number,y:number){
        let hero:HEROINFO
        const view=button(parent,"towerViewPainting",x,y,184,76,()=>{
            const id=towerArtId(hero)
            if(id)RosterDraw.inspect(parent,id,()=>({name:hero.name,ultimate:tables.roster[id].captions[0]}))
        })
        surface(view,0,0,184,76,theme.tint,9,theme.line)
        glyph(view,"folio",-67,0,32,jade)
        const name=text(view,"",19,0,137,25,jade,true)
        return (selected:HEROINFO)=>{
            hero=selected
            const id=towerArtId(hero)
            view.active=!!id&&RosterDraw.hasStand(id)
            name.string=uiCopy.ClassicManuals.view+hero.name
        }
    }

    // Share the recruitment painting and its lifetime with an on-demand
    // gallery view. No full-size textures are loaded by the roster grid.
    static inspect(parent:cc.Node,id:number,unit:Unit){
        if(parent.getChildByName("rosterPainting"))return
        const page=box(parent,"rosterPainting",0,0,5400,3600)
        page.addComponent(cc.BlockInputEvents)
        const scene=page.addComponent(RosterDraw)
        scene.feature(id,unit,riverWidth())
        const close=button(page,"rosterPaintingBack",596,274,100,100,()=>{
            page.active=false
            page.destroy()
        })
        glyph(close,"close",0,0,42,gold)
    }

    static prefetch(){
        if(!PlayerManager.isForbidEffect)cc.resources.preload(
            ["moonFerry","boat","moonCard","moonRing","dragonDisc"].map(id=>"inkStage/"+id),cc.SpriteFrame)
    }
    static play(parent:cc.Node,results:RosterResult[],unit:Unit,done:()=>void){
        if(PlayerManager.isForbidEffect)return false
        const stage=box(parent,"rosterDrawShow",0,0,5400,3600)
        stage.addComponent(cc.BlockInputEvents)
        stage.addComponent(RosterDraw).startShow(results,unit,done)
        return true
    }

    private done:()=>void
    private elapsed=0
    private reveal:number
    private allOpen:number
    private hold:number
    private boat:cc.Node
    private light:cc.Graphics
    private count:cc.Label
    private wish:cc.Node
    private cards:Slip[]=[]
    private scenes:Feature[]=[]
    private frames:cc.SpriteFrame[]=[]

    private startShow(results:RosterResult[],unit:Unit,done:()=>void){
        this.done=done
        const p=this.node,c=uiCopy.Roster,list=results.filter(e=>e.kind!=="wish")
        surface(p,0,0,p.width,p.height,deep,0)
        // Fit-width phones have extra headroom. Keep the paper in the same
        // safe area while letting the river bleed to all four screen edges.
        const width=riverWidth()
        picture(p,"moonFerry",0,0,width,width/2)
        this.boat=picture(p,"boat",-260,-133,270,113)
        const wash=box(p,"ink",0,0,1,1).addComponent(cc.Graphics)
        for(let i=0;i<48;i++){
            const v=Math.abs((i+.5)/24-1)
            wash.fillColor=cc.color(4,15,31,Math.round(81+138*v*v))
            wash.rect(-2700,(i-24)*width/96,5400,width/96);wash.fill()
        }
        for(const side of [-1,1]){
            wash.strokeColor=tone(gold,162)
            wash.lineWidth=1.5
            wash.moveTo(side*143,294);wash.lineTo(side*323,294);wash.stroke()
            glint(wash,side*143,294,7,255)
            glint(wash,side*323,294,4,180)
        }
        text(p,c.drawStage,0,294,270,48,gold,true)
        this.cards=list.map((e,i)=>slip(p,e,i,list.length,unit))
        this.light=box(p,"goldDust",0,0,1,1).addComponent(cc.Graphics)
        this.count=text(p,"",0,-297,326,27,white,true)
        const wishes=wishCount(results)
        if(wishes){
            this.wish=box(p,"rosterDrawWish",144,-297,252,56)
            glyph(this.wish,"plum",-103,0,30,gold)
            text(this.wish,c.wishReward+" +"+wishes,12,0,202,28,gold,true)
        }
        this.scenes=list.filter(e=>e.kind==="card").map(e=>this.feature(e.id,unit,width,rewardText(e)))
        this.reveal=list.length===1?.56:1.07
        this.allOpen=this.reveal+(list.length-1)*delay+flip
        this.hold=Math.min(1.45,4/Math.max(1,this.scenes.length))
        const skip=button(p,"rosterDrawSkip",570,294,182,96,()=>this.finish())
        surface(skip,0,0,164,74,deep,10,theme.line,204)
        text(skip,c.drawSkip,-17,0,90,28,white,true)
        glyph(skip,"speed",42,0,31,gold)
        this.sample(0)
    }

    private feature(id:number,unit:Unit,width:number,reward?:string):Feature{
        const hero=unit(id),field=fieldFor(id),c=uiCopy.Roster
        const full=!!field||RosterDraw.hasStand(id)
        const root=box(this.node,"rosterDrawSpotlight",0,0,1440,720)
        picture(root,"moonFerry",0,0,width,width/2)
        surface(root,0,0,5400,3600,deep,0,undefined,184)
        const shine=box(root,"lanternLight",0,0,1,1).addComponent(cc.Graphics)
        const painting=box(root,"painting",full?-188:-180,0,1,1)
        const ring=field?picture(painting,"moonRing",0,0,428,466):null
        if(!full)surface(painting,0,0,784,396,deep,10,gold)
        const fallback=portrait(painting,id,0,0,202)
        const art=box(painting,"drawHero"+id,0,0,776,388).addComponent(cc.Sprite)
        art.sizeMode=cc.Sprite.SizeMode.CUSTOM
        // Older heroes still use the top two fifths of their cinematic sheet.
        const path=full?standPath(id):"inkPortrait/"+id
        cc.resources.load<cc.Texture2D>(path,cc.Texture2D,(err,tex)=>{
            if(err||!tex)return
            tex.addRef()
            if((reward&&!this.done)||!cc.isValid(art,true)||!cc.isValid(this,true)){
                tex.decRef()
                return
            }
            if(full){
                // Match Jiang Tinglan's skull and sole lines. The gallery
                // has extra space above the head for crowns and wide hats.
                const [head,ground]=standLines[id]
                const [top,base]=standLines[10034]
                const reference=(reward?516:620)/tex.height
                const scale=reference*(base-top)/(ground-head)
                art.node.setContentSize(tex.width*scale,tex.height*scale)
                art.node.y=(ground-tex.height/2)*scale-(base-tex.height/2)*reference
            }
            const frame=new cc.SpriteFrame(tex,cc.rect(0,0,tex.width,full?tex.height:tex.height*2/5-1))
            this.frames.push(frame)
            art.spriteFrame=frame
            fallback.active=false
        })
        const words=box(root,"heroName",full?231:423,0,366,330)
        surface(words,0,93,182,57,red,8,gold)
        text(words,reward||c.heroes,0,93,172,30,white,true)
        text(words,hero.name,0,8,366,74,gold,true)
        surface(words,0,-49,254,2,theme.line,0)
        text(words,fmt(c.drawMove,hero.ultimate),0,-86,377,29,white,true)
        if(field)text(words,fmt(c.drawField,field.name),0,-134,377,29,jade,true)
        return {root,painting,words,ring,shine,full}
    }

    // One clock for the fan, all card turns, and any new arrivals. Skipping
    // never queues more tweens or advances an individual card callback.
    private sample(t:number){
        const n=this.cards.length,solo=n===1,fx=this.light
        fx.clear()
        this.boat.setPosition(-290+62*t,-132+3*Math.sin(t*3))
        for(let i=0;i<36;i++){
            const u=(i*.618+t*(.11+.022*(i%3)))%1
            glint(fx,621*Math.sin(i*3.53)+24*Math.cos(6*u+i),-340+630*u,1.8+(i%5),192*Math.sin(u*Math.PI))
        }
        let opened=0
        this.cards.forEach(({node,seal,face,rare,x,y},i)=>{
            const offset=i-(n-1)/2
            const spread=smooth((t-i*.016)/.47),settle=solo?spread:smooth((t-.62-i*.014)/.37)
            const arc=offset*.18,turn=clamp((t-this.reveal-i*delay)/flip)
            const angle=Math.PI*turn,edge=Math.sin(angle),scale=(solo?1.76:1)*(.4+.6*spread)*(1+.095*edge)
            node.setPosition(mix(716*Math.sin(arc)*spread,x,settle),
                mix(-125+spread*(213-566*(1-Math.cos(arc))),y,settle)+12*edge)
            node.angle=-offset*(3+7*spread)*(1-settle)
            node.opacity=Math.round(255*clamp(spread*3))
            node.setScale(scale*Math.max(.012,Math.abs(Math.cos(angle))),scale)
            seal.active=turn<.5
            face.active=!seal.active
            if(face.active)opened++
            if(turn>0&&turn<1){
                const radius=(rare?101:80)*scale
                for(const side of [-1,1])glint(fx,node.x+side*radius*turn,
                    node.y+side*79*scale,edge*(rare?24:15),255*edge)
            }
        })
        this.count.string=fmt(uiCopy.Roster.drawProgress,opened,n)
        if(this.wish){
            this.wish.active=opened===n
            this.count.node.x=this.wish.active?-130:0
        }
        this.scenes.forEach(({root,words,painting,ring,shine,full},i)=>{
            const u=(t-this.allOpen-.22)/this.hold-i
            root.active=u>=0&&u<1
            if(!root.active)return
            const show=smooth(u/.16)*(1-smooth((u-.87)/.13))
            root.opacity=Math.round(255*show)
            painting.scale=.88+.1*smooth(u/.2)+.055*u
            if(ring)ring.angle=(1-u)*-30
            words.y=26*(smooth(u/.22)-1)
            shine.clear()
            for(let j=0;j<27;j++){
                const angle=j*2.4+.34*u
                const radius=182+104*((j*.618+u)%1)
                const x=painting.x+Math.sin(angle)*radius*(full?1:1.63)
                glint(shine,x,Math.cos(angle)*radius,3+j%6,190*show)
            }
        })
    }

    update(dt:number){
        if(!this.done)return
        this.elapsed+=dt
        if(PlayerManager.isForbidEffect||this.elapsed>=this.allOpen+this.hold*this.scenes.length+.72){
            this.finish()
            return
        }
        this.sample(this.elapsed)
    }
    private finish(){
        const done=this.done
        this.done=undefined
        done?.()
    }
    protected onDestroy(){
        this.done=undefined
        for(const frame of this.frames){
            frame.getTexture().decRef()
            frame.destroy()
        }
    }
}

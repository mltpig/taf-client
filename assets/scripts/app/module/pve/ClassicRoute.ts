import PlayerManager from "../../manager/PlayerManager"
import StaticManager from "../../manager/StaticManager"
import {PVETYPE,SCENETYPE} from "../../other/FightEnum"
import GameUtils from "../../other/GameUtils"
import {DS} from "../../other/Global"
import {rewardIcons} from "../main/PaperMenu"
import {glyph} from "./BrushGlyph"
import {openManuals} from "./ClassicManuals"
import {route,routeDialog,routeKey} from "./BrushRoute"
import {box,button,picture,plaque,surface,text,theme} from "./BrushUi"
import {formatCopy,tables,uiCopy} from "./ModuTables"

const {ink,coral,jade:teal,white:ivory,muted,tint}=theme

function progress(map:MAPDATA){
    return PlayerManager.mapData.find(row=>+row.id===+map.id)
}

function locked(map:MAPDATA,wave:WAVEDATA){
    const current=+progress(map).waveId
    return wave.type===PVETYPE.endless?current<=+map.waveNormal:+wave.id>current
}

function offline(wave:WAVEDATA){
    return PlayerManager.isOutLine&&(wave.pveType===SCENETYPE.clone||wave.pveType===SCENETYPE.super)
}

function record(map:MAPDATA,wave:WAVEDATA){
    const saved=progress(map),c=uiCopy.MapSelectLayer
    if(wave.type===PVETYPE.endless)return formatCopy(c.showWaveData,DS(saved.endlessScore))
    if(+wave.id<+saved.waveId)return c.showWaveData3
    return DS(saved.wave)?formatCopy(c.showWaveData2,DS(saved.wave)):uiCopy.BrushBook.caption2
}

// Classic has its own save per map. Browsing a different difficulty or
// manual must not change either the save or the rules of a tower run.
export default class ClassicRoute {
    private special:boolean
    private normalId:number
    private specialId:number
    private difficulties=new Map<number,WAVEDATA>()
    private map:MAPDATA
    runeType=1

    constructor(chapter:number,trial?:number){
        this.special=!!trial
        this.normalId=tables.chapters[chapter-1].mapId
        this.specialId=trial
    }

    private get wave(){return this.difficulties.get(+this.map.id)}

    manuals(page:cc.Node,refresh:()=>void,back?:()=>void){
        openManuals(page,this.runeType,{
            back,
            choose:volume=>{
                this.runeType=volume
                refresh()
            }
        })
    }

    deployment():SCENEDATA{
        const wave=this.wave
        if(offline(wave)||locked(this.map,wave)){
            GameUtils.messageHint(offline(wave)?uiCopy.MapSelectLayer.onTouchEnd:wave.unlock_des)
            return
        }
        return {name:"pve",type:wave.pveType,mapId:String(this.map.id),waveId:String(wave.id)}
    }

    draw(page:cc.Node,bar:cc.Node,dock:cc.Node,refresh:()=>void,showOffline:(offline:boolean)=>void){
        const c=uiCopy.ClassicRoute
        const choice=(parent:cc.Node,key:string,label:string,x:number,active:boolean,choose:()=>void)=>{
            const n=button(parent,key,x,0,167,84,()=>{if(!active)choose()})
            if(active)plaque(n,0,0,155,64,"jade")
            text(n,label,0,0,140,27,active?ivory:muted,active)
        }
        choice(bar,"classicNormal",c.normal,144,!this.special,()=>{this.special=false;refresh()})
        choice(bar,"classicSpecial",c.special,316,this.special,()=>{this.special=true;refresh()})
        const view=button(dock,"classicManuals",-606,0,142,86,()=>this.manuals(page,refresh))
        glyph(view,"fan",-39,0,34,teal)
        text(view,uiCopy.ClassicManuals.view,20,0,78,27,teal,true)
        choice(dock,"classicRune1",c.first,-446,this.runeType===1,()=>{this.runeType=1;refresh()})
        choice(dock,"classicRune2",c.second,-276,this.runeType===2,()=>{this.runeType=2;refresh()})
        text(dock,c.rewards,-79,0,140,26,muted)
        let awards:cc.Node

        const maps:MAPDATA[]=StaticManager.getStaticValues(this.special?"static_special_map_data":"static_map_data")
        const cards=maps.map(map=>{
            const cleared=+progress(map).waveId>+map.waveNormal
            // Special map indices are ranking IDs, not indices into the river atlas.
            const chapter=this.special?tables.trials.find(t=>t.id===+map.id).chapter:map.index
            const hint=map.small_des?.split("。")[0]||(cleared?c.replay:c.unlock)
            return {id:+map.id,name:map.name,chapter,hint,cleared,offline:offline(StaticManager.getWaveData(map.waveNormal))}
        })
        const id=this.special?this.specialId:this.normalId
        const selected=Math.max(0,cards.findIndex(t=>t.id===id))
        route(page,bar,"classicMap",cards,selected,()=>this.guide(page),(index,paper)=>{
            const map=this.map=maps[index]
            if(this.special)this.specialId=+map.id
            else this.normalId=+map.id
            if(!this.wave)this.difficulties.set(+map.id,StaticManager.getWaveData(progress(map).waveId))
            if(awards){awards.removeFromParent();awards.destroy()}
            awards=box(dock,"classicRewards",150,0,300,88)
            GameUtils.addAward(JSON.parse(map.drop),awards)
            rewardIcons(awards)
            const status=text(paper,"",128,-44,246,26,teal,true)
            const result=text(paper,"",-100,-182,293,26,ink,false,true)
            const update=()=>{
                status.string=this.wave.name
                result.string=record(map,this.wave)
                showOffline(offline(this.wave))
            }
            glyph(paper,"trophy",-282,-182,32,teal)
            routeKey(paper,"classicDifficulty","tune",c.difficulty,177,-182,245,74,()=>this.levels(page,update))
            update()
        })
    }

    private levels(parent:cc.Node,update:()=>void){
        if(parent.getChildByName("classicLevels"))return
        const map=this.map
        const rows=Math.ceil((map.waveNormalNum+1)/4)
        const height=222+rows*87
        const {page,close}=routeDialog(parent,"classicLevels","classicLevelsBack",map.name+" · "+uiCopy.ClassicRoute.difficulty,height)
        const hint=text(page,record(map,this.wave),0,68-height/2,900,27,teal,true)
        let next=map.waveNormal
        for(let i=0;i<=map.waveNormalNum;i++){
            const wave=StaticManager.getWaveData(next)
            next=wave.nextId
            const disabled=locked(map,wave),active=+wave.id===+this.wave.id
            const x=(i%4-1.5)*244,y=((rows-1)/2-Math.floor(i/4))*87-20
            const n=button(page,"wave_"+wave.id,x,y,232,83,()=>{
                if(disabled){
                    hint.string=wave.unlock_des||uiCopy.MapSelectLayer.onTouchEnd2
                    hint.node.color=new cc.Color().fromHEX(coral)
                    return
                }
                this.difficulties.set(+map.id,wave)
                close()
                update()
            })
            surface(n,0,0,228,74,active?theme.strong:disabled?theme.paper:tint,12,active?teal:theme.line)
            const color=active?ivory:disabled?muted:teal
            if(disabled||active)glyph(n,disabled?"lock":"check",-80,0,29,color)
            text(n,wave.name,disabled||active?17:0,0,155,28,color,!disabled)
        }
    }

    private guide(parent:cc.Node){
        if(parent.getChildByName("chapterGuide"))return
        const map=this.map
        const {page}=routeDialog(parent,"chapterGuide","brushInfoBack",map.name+" · "+this.wave.name)
        const image=this.special?"icon/monster/"+map.img:"inkStage/crossing"+map.index
        picture(page,image,-302,-24,300,this.special?300:249)
        const desc=text(page,map.des,171,26,575,29,ink,false,true)
        desc.enableWrapText=true
        desc.node.setContentSize(575,210)
        text(page,offline(this.wave)?uiCopy.MapSelectLayer.onTouchEnd:record(map,this.wave),171,-153,575,29,teal,true,true)
    }
}

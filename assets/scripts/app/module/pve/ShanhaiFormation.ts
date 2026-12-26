import {veil,clear,formation,key,ink,teal,paper,wine} from "./DuelPages"
import {surface,text} from "./BrushUi"
import {glyph} from "./BrushGlyph"
import type {Formation,Rules} from "./DuelService"
import {uiCopy,formatCopy as fmt} from "./ModuTables"

// Use the very same nine cells, guardian picker and drag controls as a duel.
// Only the save destination differs from a room on the server.
export function arrange(parent:cc.Node,rules:Rules,party:Formation,onSave:(party:Formation)=>void,
    danger?:number[],compact=false,launch=false){
    if(parent.getChildByName("shanhaiFormation"))return
    const layer=veil(parent,"shanhaiFormation")
    layer.zIndex=100
    const close=()=>clear(layer)
    formation(layer,{rules,formation:party,mode:"story"},draft=>{
        close()
        onSave(draft)
    },close,uiCopy.Shanhai.formation,{
        save:launch?uiCopy.StoryGuide.saveFight:undefined,
        draw:(body,team,cells,hint,draw)=>{
            const c=uiCopy.StoryGuide
            if(compact){
                glyph(body,"shield",310,145,72,teal)
                text(body,fmt(c.compact,rules.guardSeat),310,61,645,37,ink,true)
                text(body,c.compactTip,310,-4,680,25,teal)
                key(body,"storyRoster",c.seeRoster,310,-104,354,()=>{compact=false;draw()})
                return true
            }
            if(danger){
                const before=party.cells.filter(cell=>danger.includes(cell)).length
                const exposed=team.filter((_,i)=>danger.includes(cells[i])).map(id=>rules.heroes.find(u=>u.id===id).name)
                const now=exposed.length,who=exposed.join("、")||c.safe
                hint.node.name="storyCoverage"
                hint.string=before===now?fmt(c.cover,now,who):fmt(c.moved,before,now,who)
                for(const cell of danger){
                    const tile=body.getChildByName("duelCell"+cell)
                    if(!tile)continue
                    const mark=surface(tile,-76,36,36,36,wine,18)
                    mark.name="storyDanger"+cell
                    text(mark,c.risk,0,0,32,22,paper,true)
                }
            }
            return false
        }
    })
}

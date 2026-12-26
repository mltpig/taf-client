import {bossForRegion,tables,uiCopy,formatCopy as fmt} from "./ModuTables"
import type {Strategy} from "./JadeService"
import {box,button,plaque,text} from "./BrushUi"
import {glyph} from "./BrushGlyph"

const spell=(id:number)=>tables.spells.find(s=>s.id===id)
const condition=(key:string)=>tables.conditions.find(c=>c.key===key)
const intentFor=(region:number)=>tables.intents.find(i=>i.id===region+1)
const defaults=(skills:number[],mode:Strategy["mode"]):Strategy=>({
    mode,skills:skills.slice(),rules:skills.map(id=>spell(id).rule)
})

export function strategySummary(s?:Strategy){
    const c=uiCopy.Strategy
    return s?fmt(c.summary,c[s.mode],s.skills.map(id=>spell(id).name).join(c.join)):c.empty
}

export function forecast(region:number){
    const intent=intentFor(region)
    return fmt(uiCopy.Strategy.forecast,bossForRegion(region).name,intent.name,intent.desc)
}

// Historic four-hero reports supply their own immutable strategy.
const ink="#19253B",teal="#225B5B",ivory="#FFF2D6",red="#923D2B",gold="#E9CB98"
const icons:Record<string,string>={
    armor:"crack",resist:"wave",weaken:"slow",rend:"swords",pierce:"sword",drum:"music",gift:"bolt",
    silence:"lock",delay:"clock",shield:"shield",heal:"heart",swap:"swap",cleanse:"wind",gamble:"fire",revive:"burst"
}
type Shade="ink"|"paper"|"red"|"jade"
function tile(parent:cc.Node,name:string,x:number,y:number,w:number,h:number,shade:Shade,click:()=>void){
    const n=button(parent,name,x,y,w,h,()=>{if(n.activeInHierarchy)click()})
    plaque(n,0,0,w,h,shade)
    return n
}
function tab(p:cc.Node,key:string,label:string,x:number,y:number,w:number,h:number,shade:Shade,click:()=>void){
    const n=tile(p,key,x,y,w,h,shade,click)
    text(n,label,0,0,w-25,29,shade==="ink"?gold:ivory,true)
    return n
}
function price(id:number){
    const c=uiCopy.Strategy,s=spell(id)
    return fmt(s.cooldown?c.cost:c.once,s.cost,s.cooldown)
}
function description(p:cc.Node,copy:string,x:number,y:number,w:number,height:number,size:number,color:string){
    const label=text(p,copy,x,y,w,size,color,true)
    label.enableWrapText=true
    label.node.setContentSize(w,height)
}

function snapshot(p:cc.Node,s:Strategy,close:()=>void){
    const c=uiCopy.Strategy
    text(p,strategySummary(s),475,294,370,25,ivory,true)
    if(s){
        const step=1320/s.skills.length
        s.skills.forEach((id,i)=>{
            const x=(i-(s.skills.length-1)/2)*step,a=spell(id),rule=condition(s.rules[i])
            const card=plaque(p,x,4,step-24,368,"paper")
            const title=plaque(card,0,135,step-62,69,"jade")
            glyph(title,icons[a.effect],-144,0,41,gold)
            text(title,fmt(c.slot,i+1,a.name),14,0,step-155,33,ivory,true)
            text(card,price(id),0,66,step-75,25,red,true)
            description(card,a.desc,0,-8,step-77,90,25,ink)
            text(card,fmt(c.slot,c.trigger,rule.name),0,-95,step-77,26,teal,true)
            text(card,rule.desc,0,-139,step-77,23,ink,true)
        })
    }else text(p,c.empty,0,0,950,36,gold,true)
    text(p,c.locked,-129,-270,650,29,ivory,true)
    tab(p,"tacticsReturn",c.close,380,-270,284,79,"ink",close)
}

export function showStrategy(page:cc.Node,region:number,locked:boolean,current:Strategy|undefined,
        close:()=>void,save?:(value:Strategy)=>Promise<boolean>){
    const c=uiCopy.Strategy,intent=intentFor(region),channel=tables.channels[0]
    text(page,forecast(region),-3,314,601,25,gold,true)
    text(page,fmt(c.counter,intent.counter),-3,272,601,25,ivory,true)
    if(locked||!save){
        snapshot(page,current,close)
        return
    }

    let draft=current?{...current,skills:current.skills.slice(),rules:current.rules.slice()}:defaults(tables.presets[0].skills,"auto")
    let slot=0,conditions=false,body:cc.Node,saving=false
    function apply(skills:number[]){
        draft=defaults(skills,draft.mode)
        choose(0,false)
    }
    function choose(index:number,rule:boolean){
        slot=index
        conditions=rule
        refresh()
    }
    function swap(a:number,b:number){
        // Moving an active spell also moves its custom trigger.
        const id=draft.skills[a],rule=draft.rules[a]
        draft.skills[a]=draft.skills[b];draft.rules[a]=draft.rules[b]
        draft.skills[b]=id;draft.rules[b]=rule
    }
    function setSpell(id:number){
        const other=draft.skills.indexOf(id)
        if(other===slot)return
        if(other>=0)swap(slot,other)
        else{
            draft.skills[slot]=id
            draft.rules[slot]=spell(id).rule
        }
        refresh()
    }
    function move(index:number,next:number){
        swap(index,next)
        choose(next,conditions)
    }
    function priority(){
        text(body,c.priority,-539,199,260,27,gold,true)
        text(body,c.trigger,-307,199,180,27,gold,true)
        text(body,c.order,-124,199,145,27,gold,true)
        const step=340/channel.slots
        draft.skills.forEach((id,i)=>{
            const active=i===slot,a=spell(id),rule=condition(draft.rules[i])
            const y=157-step*(i+.5),h=step-10
            const n=tile(body,"tacticsSlot"+i,-539,y,267,h,active&&!conditions?"jade":"paper",()=>choose(i,false))
            const badge=plaque(n,-94,0,50,56,active?"red":"ink")
            text(badge,String(i+1),0,0,38,32,ivory,true)
            text(n,a.name,28,20,176,31,active&&!conditions?ivory:ink,true)
            text(n,price(id),29,-21,178,22,active&&!conditions?gold:teal,true)
            const t=tile(body,"tacticsRule"+i,-307,y,177,h,active&&conditions?"jade":"ink",()=>choose(i,true))
            text(t,rule.name,-16,0,120,27,ivory,true)
            glyph(t,"tune",55,0,30,gold)
            const up=i>0,down=i<draft.skills.length-1
            if(up)glyph(tile(body,"tacticsUp"+i,down?-162:-124,y,down?67:143,h,"ink",()=>move(i,i-1)),"up",0,0,36,gold)
            if(down)glyph(tile(body,"tacticsDown"+i,up?-86:-124,y,up?67:143,h,"ink",()=>move(i,i+1)),"down",0,0,36,gold)
        })
    }
    function picker(){
        const board=plaque(body,324,-3,696,459,"paper")
        text(board,fmt(conditions?c.pickRule:c.pick,slot+1),-219,193,226,27,red,true)
        text(board,conditions?c.ruleHint:fmt(c.mana,channel.initial,channel.gain,channel.cap),108,193,416,23,teal,true)
        const cols=conditions?3:5,w=660/cols
        const x=(i:number)=>(i%cols-(cols-1)/2)*w
        const y=(i:number)=>115-94*Math.floor(i/cols)
        if(conditions){
            tables.conditions.forEach((r,i)=>{
                const active=r.key===draft.rules[slot]
                const n=tile(board,"tacticsCondition"+r.id,x(i),y(i),w-8,86,active?"red":"ink",()=>{
                    draft.rules[slot]=r.key
                    refresh()
                })
                text(n,r.name,0,17,w-29,27,ivory,true)
                text(n,r.desc,0,-19,w-23,20,gold,true)
            })
        }else{
            tables.spells.forEach((s,i)=>{
                const equipped=draft.skills.indexOf(s.id)
                const n=tile(board,"tacticsSkill"+s.id,x(i),y(i),w-8,86,
                    equipped===slot?"red":equipped>=0?"jade":"ink",()=>setSpell(s.id))
                glyph(n,icons[s.effect],0,16,34,gold)
                text(n,s.name,0,-19,w-19,24,ivory,true)
                if(equipped>=0)text(n,String(equipped+1),-41,17,26,23,ivory,true)
                if(intent.skills.includes(s.id))glyph(n,"star",41,18,21,gold)
            })
        }
        const a=spell(draft.skills[slot])
        description(board,a.desc,0,-172,630,87,25,ink)
    }
    function refresh(){
        if(body){
            body.active=false
            body.removeFromParent()
            body.destroy()
        }
        body=box(page,"tacticsEditor",0,0,1440,720)
        tab(body,"tacticsAuto",c.auto,407,293,157,71,draft.mode==="auto"?"red":"ink",()=>{draft.mode="auto";refresh()})
        tab(body,"tacticsManual",c.manual,590,293,157,71,draft.mode==="manual"?"red":"ink",()=>{draft.mode="manual";refresh()})
        priority()
        picker()
        const hint=text(body,draft.mode==="auto"?c.autoHint:c.manualHint,-364,-214,620,25,gold,true)
        const step=637/tables.presets.length
        const matches=(skills:number[])=>skills.every((id,i)=>draft.skills[i]===id&&draft.rules[i]===spell(id).rule)
        tables.presets.forEach((v,i)=>{
            tab(body,"tacticsPreset"+v.id,fmt(c.preset,v.name),-682+(i+.5)*step,-289,step-15,79,
                matches(v.skills)?"jade":"ink",()=>apply(v.skills))
        })
        const recommendation=tab(body,"tacticsRecommend",c.recommend,129,-289,282,79,
            matches(intent.skills)?"jade":"ink",()=>apply(intent.skills))
        glyph(recommendation,"star",-100,0,29,gold)
        tab(body,"tacticsSave",c.apply,514,-289,308,80,"red",async()=>{
            if(saving)return
            saving=true
            const ok=await save({...draft,skills:draft.skills.slice(),rules:draft.rules.slice()}).catch(()=>false)
            saving=false
            if(!cc.isValid(page,true))return
            if(ok)close()
            else if(cc.isValid(hint,true))hint.string=c.failed
        })
    }
    refresh()
}

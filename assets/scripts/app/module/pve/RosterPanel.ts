import {box,button,picture,surface,text,theme} from "./BrushUi"
import {portrait} from "./AtlasUi"
import {glyph} from "./BrushGlyph"
import {uiCopy,formatCopy as fmt} from "./ModuTables"
import {benefit,deployable,fieldFor,openFields,triggerHint} from "./MediumGuide"
import {huntRules,refreshJade} from "./JadeService"
import {ledger} from "./InkEvolution"
import RosterDraw,{rewardText,wishCount} from "./RosterDraw"
import {
    ownedCount,refreshRoster,rosterAction,RosterAction,RosterHero,rosterProfile,rosterReady,
    RosterResult,rosterRules,rosterWeek,rosterWeekRule,ownsHero,talentRage
} from "./RosterService"

type Page="heroes"|"draw"|"tasks"|"shop"
type Pick="choose"|"wish"|"exchange"|"assign"
const {deep,pale,white,jade,ink,red,muted,tint,paper,line,panel,strong,gold,coral}=theme

function remove(n:cc.Node){
    if(!cc.isValid(n))return
    n.active=false
    n.removeFromParent()
    n.destroy()
}

// Same one-time rounding as pvp.GrowthValue, before equipment is applied.
function growthValue(n:number,bp:number){return Math.floor((n*(10000+bp)+5000)/10000)}

// Only project the cost. Levels, stats and rewards always come from the server.
function preview(h:RosterHero){
    const r=rosterRules()
    let cost=0,count=0,step=h.step,star=h.stars
    while(star&&star<=r.costs.length&&cost+r.costs[star-1]<=h.shards){
        cost+=r.costs[star-1]
        count++
        if(++step===r.steps){star++;step=0}
    }
    return {cost,count}
}

export function openRoster(parent:cc.Node,page:Page="heroes",changed?:()=>void){
    if(parent.getChildByName("rosterPanel"))return
    const root=surface(parent,0,0,5400,3600,paper,0)
    root.name="rosterPanel"
    root.zIndex=230
    root.addComponent(cc.BlockInputEvents)
    const c=uiCopy.Roster
    let body:cc.Node,busy=false,failure=false,notice="",selection=0,filter=0,trigger=""
    let warm=false,shopHero=0
    let pick:Pick,source=0,rewards:RosterResult[]=[],spent=0
    const unit=(id:number)=>huntRules().heroes.find(h=>h.id===id)
    const name=(id:number)=>unit(id)?.name||""
    const openingRage=(h:RosterHero)=>unit(h.id).rage+talentRage(h)
    const partySize=()=>deployable(rosterRules().pool.filter(ownsHero)).length
    const valid=()=>cc.isValid(root)&&root.active
    const close=()=>{if(!busy)remove(root)}
    function key(id:string,title:string,x:number,y:number,w:number,h:number,click:()=>void,color=strong,size=26){
        const n=button(body,"roster"+id,x,y,w,h,()=>{if(n.activeInHierarchy&&!busy)click()})
        surface(n,0,0,w,h,color,12,color===panel?line:undefined)
        text(n,title,0,0,w-16,size,color===deep?muted:color===panel?ink:white,true)
        return n
    }
    function navigate(next:Page,mode?:Pick,returnTo=0){
        page=next
        shopHero=returnTo
        pick=mode
        filter=0
        trigger=""
        selection=0
        notice=""
        if(next!=="heroes"||!rosterReady()||failure)sync()
        else render()
    }
    function backToTalent(){
        page="heroes"
        selection=shopHero
        shopHero=0
        render()
        if(!failure)talents(rosterProfile().heroes[selection])
    }
    function cancelPick(){
        navigate(pick==="exchange"?"heroes":pick==="assign"?"tasks":"draw")
    }
    async function sync(){
        busy=true
        failure=false
        render()
        try{
            await refreshRoster()
            if(page==="shop")await refreshJade()
        }
        catch{failure=true}
        busy=false
        render()
    }
    async function apply(action:RosterAction){
        if(busy)return
        const before=partySize(),h=rosterProfile().heroes[action.id]
        if(action.op==="draw"){rewards=[];spent=0}
        busy=true
        notice=""
        render()
        try{
            const results=await rosterAction(action)
            if(before<huntRules().team.length&&partySize()>=huntRules().team.length)await refreshJade().catch(()=>{})
            if(!valid())return
            const p=rosterProfile()
            if(action.op==="buy"){
                await refreshJade()
                const receipt=results.find(e=>e.kind==="pills"&&e.id===action.id)
                notice=receipt?fmt(c.shopDone,receipt.amount):c.changed
            }else if(action.op==="draw"){
                if(results.filter(e=>e.kind!=="wish").length===action.count){
                    rewards=results
                    spent=action.count
                }else notice=c.drawIncomplete
            }else{
                const id=selection=action.id||p.signin
                const hero=p.heroes[id]
                const reward=results.find(e=>e.id===id)
                page="heroes"
                pick=undefined
                if(action.op!=="talent"){filter=0;trigger=""}
                notice=action.op==="train"?hero.stars>h.stars?fmt(c.starUp,name(id),hero.stars):fmt(c.trained,name(id))
                    :action.op==="talent"?""
                    :action.op==="exchange"?fmt(c.swapDone,name(id))
                    :reward?.kind==="duplicate"||reward?.kind==="shard"?fmt(c.receivedWish,name(id),reward.amount)
                    :fmt(c.obtained,name(id))
            }
            changed?.()
        }catch(e){
            if(e.status===409||e.message==="roster refreshed"){
                notice=c.changed
                if(action.op==="buy")await refreshJade().catch(()=>{failure=true})
            }
            else failure=true
        }
        const complete=()=>{
            if(!busy||!valid())return
            busy=false
            render()
            if(action.op==="talent"&&!failure&&!notice)talents(rosterProfile().heroes[action.id])
        }
        // Keep the request lock through the performance. A skipped animation
        // and a natural finish reveal the same already-settled receipt.
        if(action.op==="draw"&&spent&&!failure&&valid()){
            try{if(RosterDraw.play(body,rewards,unit,complete))return}
            catch(error){cc.warn("Showing recruitment receipt",error)}
        }
        complete()
    }
    function tasks(){
        const p=rosterProfile(),r=rosterRules()
        surface(body,-404,84,522,245,panel,16,line)
        text(body,c.first,-405,156,460,36,gold,true)
        if(p.signin===0){
            text(body,c.signNote,-405,92,465,25,muted)
            key("Signin",c.sign,-405,24,392,75,()=>apply({op:"signin"}),red)
        }else{
            if(p.signin>0)portrait(body,p.signin,-405,76,93)
            text(body,p.signin>0?fmt(c.signed,name(p.signin)):c.signedMax,-405,2,466,27,jade,true)
        }
        surface(body,-404,-185,522,245,panel,16,line)
        text(body,fmt(c.stage,r.firstStage),-405,-114,470,35,gold,true)
        text(body,fmt(c.firstGift,r.firstTickets),-405,-177,430,28,jade,true)
        if(p.first)key("ToDraw",c.received+" · "+c.drawNext,-405,-246,392,74,()=>navigate("draw"))
        else text(body,c.todo,-405,-246,418,27,muted)
        surface(body,274,-50,784,514,panel,16,line)
        const rule=rosterWeekRule()
        glyph(body,"flag",-53,154,34,gold)
        text(body,c.weekly,61,154,174,35,gold,true)
        if(p.trainingShards)key("Assign",fmt(c.assignShards,p.trainingShards),442,154,374,75,()=>navigate("heroes","assign"),red)
        else text(body,c.noShards,442,154,379,24,muted)
        rosterWeek().forEach((task,i)=>{
            const y=81-68*i,paid=p.paid?.[i]
            surface(body,274,y,728,60,paid?tint:paper,10)
            text(body,task.name,91,y,342,24,ink,false,true)
            text(body,fmt(c.taskProgress,Math.min(task.goal,p.weekly?.[i]||0),task.goal),324,y,108,24,jade,true)
            text(body,paid?c.received:p.weekDone?"—":fmt(c.reward,task.tickets,rule.trainingShards),509,y,226,24,paid?jade:gold,true)
        })
        text(body,p.weekDone?c.weekDone:rule?fmt(c.weekNote,rule.required,rule.bonus):"",274,-255,730,25,jade,true)
    }
    function draw(){
        const p=rosterProfile(),r=rosterRules()
        if(!warm){RosterDraw.prefetch();warm=true}
        const until=r.batch-p.draws%r.batch
        text(body,fmt(c.drawCount,p.draws),-514,178,305,28,gold,true,true)
        surface(body,-112,178,407,14,deep,6,line)
        const w=Math.round(407*(1-until/r.batch))
        if(w)surface(body,-316+w/2,178,w,14,jade,6)
        text(body,fmt(c.until,until),382,178,535,27,jade,true)
        if(spent){
            const list=rewards.filter(e=>e.kind!=="wish")
            list.forEach((e,i)=>{
                const half=Math.min(5,list.length),x=264*(i%5-(half-1)/2),y=list.length>5?61-147*Math.floor(i/5):-9
                const rare=e.kind==="card"||e.kind==="choice"
                const n=surface(body,x,y,251,137,rare?tint:panel,14,rare?gold:line)
                n.name="rosterDrawResult"+i
                if(e.id)portrait(n,e.id,-69,0,95)
                else glyph(n,"ticket",-69,0,70,gold,tint)
                text(n,e.id?name(e.id):c.choiceReward,52,21,130,27,rare?gold:ink,true)
                const desc=rewardText(e)
                text(n,desc,52,-22,130,24,e.kind==="shard"?pale:coral,true)
            })
            const wish=wishCount(rewards)
            text(body,fmt(c.bag,spent)+(wish?"  ·  "+c.wishReward+" +"+wish:""),0,-200,1100,25,muted)
        }else{
            surface(body,0,-9,1318,286,panel,16,line)
            surface(body,-445,-9,408,266,tint,12)
            r.starters.forEach((id,i)=>{
                const offset=i-(r.starters.length-1)/2
                const x=-445+offset*75,y=48-18*Math.abs(offset),size=offset?80:101
                portrait(body,id,x,y,size)
                if(fieldFor(id))picture(body,"moonRing",x,y,size+10,(size+10)*1.09)
            })
            key("FieldGuide",uiCopy.Medium.guide,-445,-86,304,68,()=>openFields(body),strong,28)
            const lines=[fmt(c.odds,r.cardPct,r.largeShards,r.largePct,r.smallShards,100-r.cardPct-r.largePct),
                fmt(c.guarantee,r.batch,r.choiceEvery),fmt(c.wishRule,r.batch,r.wishShards),fmt(c.duplicate,r.duplicate,r.compose)]
            lines.forEach((v,i)=>text(body,v,219,82-i*61,796,26,i===1?gold:ink,i===1,true))
            const starter=r.starters.find(id=>!!fieldFor(id))
            text(body,fmt(c.drawGift,r.initialTickets,name(starter),r.firstStage,r.firstTickets),0,-196,1190,26,muted)
        }
        const attempt=(count:number)=>p.tickets>=count?apply({op:"draw",count}):navigate("tasks")
        const one=p.tickets?spent?fmt(c.drawAgain,1):c.single:c.need
        const batch=p.tickets>=r.batch?fmt(spent?c.drawAgain:c.ten,r.batch):fmt(c.ten,r.batch)+" · "+p.tickets+"/"+r.batch
        key("Single",one,-501,-277,313,94,()=>attempt(1),p.tickets?strong:panel)
        key("Ten",batch,-167,-277,313,94,()=>attempt(r.batch),p.tickets>=r.batch?red:panel)
        key("Choice",fmt(c.choose,p.choices),167,-277,313,94,()=>p.choices&&navigate("heroes","choose"),p.choices?red:deep)
        key("Wish",fmt(c.wish,p.wishes),501,-277,313,94,()=>p.wishes&&navigate("heroes","wish"),p.wishes?strong:deep)
    }
    function inspect(h:RosterHero){
        if(!h||body.getChildByName("rosterGrowth"))return
        const r=rosterRules(),hero=unit(h.id),a=hero.passive,field=fieldFor(h.id)
        const shade=surface(body,0,0,5400,3600,deep,0,undefined,188)
        shade.name="rosterGrowth"
        shade.addComponent(cc.BlockInputEvents)
        const sheet=surface(body,0,0,1220,626,panel,18)
        const close=()=>{remove(sheet);remove(shade)}
        glyph(button(sheet,"rosterDetailBack",549,250,92,92,close),"close",0,0,34,ink)
        text(sheet,fmt(c.boostScope,hero.name),-305,249,466,38,gold,true,true)
        text(sheet,fmt(c.perStep,r.steps,r.stepBP/100),254,248,462,25,jade,true)
        surface(sheet,0,39,2,337,line)
        const next=h.stars>0&&h.stars<=r.costs.length
        const columns=[c.current,next?c.after:c.max]
        text(sheet,fmt(c.role,field?uiCopy.Medium.job:hero.guard?c.guard:hero.ranged?c.far:c.close,hero.speed),-461,178,191,23,muted,true)
        for(let i=0;i<2;i++)text(sheet,columns[i],-256+i*143,178,136,23,muted,true)
        ;[hero.maxHp,hero.normalDamage,hero.ultimateDamage].forEach((v,i)=>{
            const y=122-55*i
            surface(sheet,-305,y,525,50,paper)
            text(sheet,[c.health,c.normal,c.ultimate][i],-458,y,181,26,ink,true)
            text(sheet,String(growthValue(v,h.bonusBP)),-256,y,128,26,ink)
            const delta=next?r.stepBP:!h.stars?r.steps*r.costs.length*r.stepBP:0
            text(sheet,String(growthValue(v,h.bonusBP+delta)),-113,y,128,26,jade,true)
        })
        text(sheet,c.active,-308,-56,520,23,muted)
        if(hero.guard)text(sheet,fmt(c.seat,huntRules().guardSeat),-308,-108,517,24,jade,true)
        if(field)text(sheet,fmt(uiCopy.Medium.summary,field.name,triggerHint(field)),-308,-108,517,24,jade,true)
        ;[c.cost,c.total,c.boost].forEach((t,i)=>text(sheet,t,221+i*135,178,128,23,muted,true))
        r.costs.forEach((cost,i)=>{
            const y=122-i*55
            surface(sheet,304,y,525,50,i===h.stars-1?tint:paper)
            const row=[fmt(c.grade,i+2),String(cost),String(cost*r.steps),"+ "+(i+1)*r.steps*r.stepBP/100+"%"]
            row.forEach((v,j)=>text(sheet,v,91+j*133,y,128,24,j===3?jade:ink,j===3))
        })
        if(a)text(sheet,fmt(c.meter,a.name,uiCopy.Duel[a.effect],a.initial,huntRules().spiritMax,a.gain)
            +"    "+fmt(c.condition,a.hint),0,-171,1095,25,ink,true)
        surface(sheet,0,-247,1135,72,tint)
        text(sheet,c.effect+"    ·    "+c.support,0,-247,1096,25,jade,true)
    }
    function shop(){
        const p=rosterProfile(),offers=rosterRules().shop,dust=ledger().dust
        text(body,c.shopTitle,-473,161,343,32,gold,true,true)
        glyph(body,"gourd",76,161,39,gold,paper)
        text(body,fmt(c.shopPills,p.pills),221,161,243,27,ink,true)
        glyph(body,"jade",385,161,39,jade)
        text(body,fmt(c.shopDust,dust),528,161,245,27,jade,true)
        text(body,c.shopInfo,0,91,1272,26,pale)
        const width=1290/offers.length
        offers.forEach(({id,pills,dust:price},i)=>{
            const x=(i+.5)*width-645
            const card=surface(body,x,-88,width-24,286,panel,15,line)
            glyph(card,"gourd",0,77,88,gold,panel)
            text(card,fmt(c.shopPills,pills),0,1,width-53,31,white,true)
            if(dust>=price)key("Buy"+id,fmt(c.shopBuy,price),x,-168,width-84,79,()=>apply({op:"buy",id}),strong,28)
            else{
                text(card,fmt(c.shopBuy,price),0,-61,width-64,26,muted)
                text(card,fmt(c.shopShort,price-dust),0,-102,width-64,23,coral,true)
            }
        })
        text(body,c.shopSource,shopHero?-192:0,-284,878,25,muted)
        if(shopHero)key("ShopBack",fmt(c.toTalent,name(shopHero)),457,-285,361,76,backToTalent)
    }
    function talents(h:RosterHero){
        if(!h||body.getChildByName("rosterTalentSheet"))return
        const rows=rosterRules().talents,next=rows[h.talent],hero=unit(h.id),cost=huntRules().rageMax
        const shade=surface(body,0,0,5400,3600,deep,0,undefined,204)
        shade.addComponent(cc.BlockInputEvents)
        const sheet=surface(body,0,0,1120,576,panel,18)
        sheet.name="rosterTalentSheet"
        glyph(button(sheet,"rosterTalentBack",496,223,94,94,render),"close",0,0,34,ink)
        portrait(sheet,h.id,-452,206,102)
        text(sheet,fmt(c.talentTitle,hero.name),-151,228,452,32,gold,true,true)
        text(sheet,fmt(c.talentBase,h.stars,hero.rage,talentRage(h)),-151,183,452,25,muted,false,true)
        surface(sheet,272,205,313,77,tint,10)
        text(sheet,fmt(c.talentCurrent,openingRage(h)),272,205,288,32,jade,true)
        const width=1020/rows.length
        rows.forEach(({level,cost,rage,stars},i)=>{
            const x=(i+.5)*width-510,learned=level<=h.talent,up=h.stars>0&&level===h.talent+1
            const card=surface(sheet,x,48,width-12,163,learned?strong:paper,12,up?gold:undefined)
            text(card,fmt(c.talentRank,level),0,56,width-26,23,up?gold:pale,true)
            text(card,fmt(c.talentCurrent,hero.rage+rage),0,17,width-26,26,learned?white:up?gold:ink,true)
            text(card,fmt(c.talentStars,stars),0,-21,width-26,22,h.stars>=stars?jade:muted)
            text(card,learned?c.talentKnown:fmt(c.talentPrice,cost),0,-55,width-26,22,learned?jade:muted)
        })
        text(sheet,fmt(c.talentRule,cost,2*cost),0,-79,1034,25,ink,true)
        text(sheet,c.talentScope,0,-122,1034,23,muted)
        surface(sheet,0,-164,1010,2,line,0)
        const pills=rosterProfile().pills
        text(sheet,next?fmt(c.talentSpend,pills,next.cost):fmt(c.shopPills,pills),-375,-218,289,26,pale,true)
        key("ToShop",c.toShop,-101,-218,201,78,()=>navigate("shop",undefined,h.id))
        if(next&&h.stars>=next.stars&&pills>=next.cost){
            key("TalentUp",fmt(c.talentNext,next.level,next.cost),296,-218,415,78,()=>apply({op:"talent",id:h.id}),red,28)
        }else{
            const hint=!h.stars?c.talentLocked:!next?c.talentMax:
                h.stars<next.stars?fmt(c.talentTrain,next.stars):fmt(c.talentNeed,next.cost-pills)
            text(sheet,hint,296,-218,415,27,next?muted:gold,true)
        }
    }
    function conditions(all:number[]){
        const hints=Array.from(new Set(all.map(id=>unit(id).passive.hint)))
        const shade=surface(body,0,0,5400,3600,deep,0,undefined,188)
        shade.addComponent(cc.BlockInputEvents)
        const sheet=surface(body,0,0,1332,644,panel,18)
        glyph(button(sheet,"rosterFilterBack",596,257,91,91,()=>render()),"close",0,0,34,ink)
        text(sheet,c.byTrigger,0,252,964,35,gold,true)
        const dy=Math.min(85,510/Math.ceil(hints.length/3))
        hints.forEach((hint,i)=>{
            const n=button(sheet,"rosterCondition"+i,(i%3-1)*431,202-dy*(Math.floor(i/3)+.5),419,dy-8,
                ()=>{trigger=hint;filter=-1;render()})
            surface(n,0,0,n.width,n.height,hint===trigger?strong:paper)
            text(n,hint,0,0,n.width-18,25,hint===trigger?white:ink,true)
        })
    }
    function heroes(){
        const r=rosterRules(),p=rosterProfile(),max=r.costs.length+1
        const all=r.pool.filter(id=>!!unit(id)&&(pick!=="assign"||!!p.heroes[id].stars))
        const allowed=(h:RosterHero)=>pick==="choose"&&p.firstChoice?!h.stars&&h.shards<r.compose:
            pick==="exchange"?h.stars<max&&h.id!==source:true
        const group=(id:number)=>fieldFor(id)?7:unit(id).guard?3:unit(id).ranged?5:4
        const labels=[c.all,c.owned,c.missing,c.guard,c.close,c.far,c.trigger,uiCopy.Medium.job]
        const list=all.filter(id=>trigger?unit(id).passive.hint===trigger:
            !filter||(filter<3?!!p.heroes[id].stars===(filter===1):group(id)===filter))
        if(!list.includes(selection)||!allowed(p.heroes[selection]))selection=list.find(id=>allowed(p.heroes[id]))
        if(pick){
            key("Cancel",c.cancel,-616,188,119,63,cancelPick,panel)
            text(body,pick==="choose"?p.firstChoice?c.chooseFirst:fmt(c.chooseAny,r.duplicate):
                pick==="wish"?fmt(c.wishNote,r.wishShards):pick==="assign"?fmt(c.assignNote,p.trainingShards):c.swapNote,-231,188,617,25,jade,true)
        }else labels.forEach((v,i)=>key("Filter"+i,v,-631+i*94,188,90,62,
            ()=>{if(i===6)return conditions(all);trigger="";filter=i;render()},
            filter===i||i===6&&trigger?strong:panel,23))
        list.forEach((id,i)=>{
            const h=p.heroes[id],selected=selection===id
            const large=filter===7,field=fieldFor(id)
            const n=button(body,"rosterHero"+id,large?-553+i%3*251:-603+i%5*151,
                large?34-Math.floor(i/3)*239:102-Math.floor(i/5)*96,large?240:142,large?225:91,
                ()=>{if(!busy&&allowed(h)){selection=id;render()}})
            surface(n,0,0,n.width,n.height,selected?strong:h.stars||large?panel:deep,10,selected?gold:field?jade:h.stars?line:undefined)
            if(large){
                portrait(n,id,0,52,100)
                text(n,name(id),0,-25,207,32,selected?gold:ink,true)
                text(n,field.name,0,-60,207,25,jade,true)
                text(n,h.stars?fmt(c.level,h.stars,h.step,r.steps):fmt(c.unknown,h.shards,r.compose),
                    0,-91,209,21,selected?white:muted)
                return
            }
            const icon=portrait(n,id,-32,14,50)
            if(!h.stars&&!selected)icon.opacity=142
            if(h.stars){
                glyph(n,"star",17,18,24,gold)
                text(n,String(h.stars),45,17,30,24,gold,true)
            }else text(n,h.shards>=r.compose?c.ready:h.shards+"/"+r.compose,31,16,68,22,
                h.shards>=r.compose?gold:h.shards?jade:pale,true)
            text(n,name(id),0,-25,132,23,selected?gold:h.stars?white:pale,selected||!!h.stars)
            if(!allowed(h))n.opacity=95
        })
        const x=392
        surface(body,x,-54,557,542,panel,18,line)
        if(selection===undefined){
            text(body,c.noMatch,x,3,455,28,muted)
            return
        }
        const h=p.heroes[selection],hero=unit(selection),field=fieldFor(selection)
        key("Detail",uiCopy.Medium.growth,590,107,115,61,()=>inspect(h),strong,24)
        if(!field&&RosterDraw.hasStand(selection)){
            const face=button(body,"rosterViewPainting",199,138,114,114,()=>RosterDraw.inspect(body,selection,unit))
            portrait(face,selection,0,0,114)
            surface(face,40,-39,34,34,strong,17,gold)
            glyph(face,"plus",40,-39,20,gold)
        }else portrait(body,selection,199,138,114)
        text(body,hero.name,375,163,201,40,gold,true,true)
        text(body,fmt(c.role,labels[group(selection)],hero.speed),394,110,238,24,muted,false,true)
        text(body,fmt(c.shards,h.shards),566,163,151,24,jade,true)
        const rankX=pick?x:252,rankW=pick?496:216
        surface(body,rankX,41,rankW,52,tint,8)
        text(body,h.stars?h.stars===max?c.max:fmt(c.level,h.stars,h.step,r.steps):fmt(c.unknown,h.shards,r.compose),rankX,41,rankW-12,25,jade,true)
        const progress=h.stars?h.stars===max?1:h.step/r.steps:Math.min(1,h.shards/r.compose)
        surface(body,rankX,14,rankW-14,5,deep,0)
        if(progress>0)surface(body,rankX-(rankW-14)*(1-progress)/2,14,(rankW-14)*progress,5,progress===1?gold:jade,0)
        if(!pick)key("Talent",fmt(c.talent,openingRage(h)),509,41,262,62,()=>talents(h),strong,24)
        const scaled=(n:number)=>growthValue(n,h.bonusBP)
        text(body,fmt(c.base,scaled(hero.maxHp),scaled(hero.normalDamage),scaled(hero.ultimateDamage)),x,-14,503,23,ink)
        if(field){
            const more=button(body,"rosterField",x,-77,510,80,()=>openFields(body,[selection]))
            text(more,fmt(uiCopy.Medium.summary,field.name,triggerHint(field)),-10,20,453,24,gold,true)
            glyph(more,"arrow",231,20,22,gold)
            text(more,benefit(field),0,-20,501,22,ink)
        }else{
            text(body,fmt(c.prefix,hero.ultimate,hero.passive?.name||""),x,-57,494,24,ink,true)
            text(body,fmt(c.condition,hero.passive?.hint||""),x,-97,502,22,muted)
        }
        text(body,fmt(c.bonus,h.bonusBP/100),x,-138,508,25,jade,true)
        if(pick==="assign"){
            const count=p.trainingShards
            text(body,fmt(h.stars===max?c.assignMax:c.assignFor,name(selection)),x,-193,506,25,ink,true)
            if(count>1)key("AssignOne",fmt(c.receiveShards,1),264,-268,238,73,()=>apply({op:"assign",id:selection,count:1}))
            key("AssignAll",fmt(c.receiveShards,count),count>1?521:x,-268,count>1?238:480,73,
                ()=>apply({op:"assign",id:selection,count}),red)
        }else if(pick){
            const title=pick==="choose"?h.stars?fmt(c.confirmDup,name(selection),r.duplicate):fmt(c.confirmCard,name(selection)):
                pick==="wish"?fmt(c.confirmWish,name(selection),r.wishShards):fmt(c.swapFor,name(source),r.exchange,name(selection))
            text(body,title,x,-193,506,25,ink,true)
            key("Confirm",c.confirm,x,-268,480,73,()=>apply(pick==="exchange"?
                {op:pick,id:selection,from:source,count:1}:{op:pick,id:selection}),red)
        }else if(!h.stars){
            text(body,h.shards>=r.compose?fmt(c.combine,r.compose,hero.name):fmt(c.needed,r.compose-h.shards),x,-193,489,25,ink)
            if(h.shards>=r.compose)key("Compose",c.compose,x,-268,481,73,()=>apply({op:"compose",id:selection}),red)
            else key("ToDraw",c.drawNext,x,-268,481,73,()=>navigate("draw"))
        }else if(h.stars===max){
            const ok=h.shards>=r.exchange&&all.some(id=>p.heroes[id].stars<max)
            text(body,c.effect,x,-193,505,24,muted)
            key("Exchange",c.swap+" · "+r.exchange+" → 1",x,-268,480,73,
                ()=>{if(ok){source=selection;navigate("heroes","exchange")}},ok?strong:deep)
        }else{
            const plan=preview(h),amount=r.costs[h.stars-1]
            text(body,plan.count?fmt(c.training,plan.cost,plan.count,(h.bonusBP+r.stepBP*plan.count)/100):
                fmt(c.next,r.steps-h.step,h.stars+1),x,-193,505,24,muted)
            if(plan.count){
                key("Train",fmt(c.train,amount),264,-268,238,73,()=>apply({op:"train",id:selection,count:1}))
                key("TrainAll",c.full,521,-268,238,73,()=>apply({op:"train",id:selection,count:0}),red)
            }else{
                text(body,fmt(c.needed,amount-h.shards),263,-265,226,25,muted)
                key("ToDraw",c.drawNext,516,-268,241,73,()=>navigate("draw"))
            }
        }
    }
    function render(){
        if(!valid())return
        remove(body)
        body=box(root,"rosterBody",0,0,1440,720)
        surface(body,0,634,5400,800,deep,0)
        surface(body,0,234,5400,2,line,0)
        glyph(button(body,"rosterBack",-630,295,92,86,()=>{if(!busy)pick?cancelPick():shopHero?backToTalent():close()}),"back",0,0,40,gold)
        ;(["heroes","draw","tasks","shop"] as Page[]).forEach((v,i)=>{
            const current=page===v
            const tab=button(body,"rosterTab"+i,-490+154*i,295,148,76,()=>{if(tab.activeInHierarchy&&!busy)navigate(v)})
            if(current)surface(tab,0,0,148,76,tint,10,gold)
            glyph(tab,["team","ticket","flag","coin"][i],-39,0,34,current?gold:pale,current?tint:deep)
            text(tab,c[v],23,0,89,32,current?gold:ink,true)
        })
        const p=rosterProfile(),r=rosterRules()
        if(p){
            text(body,fmt(c.collected,ownedCount(),r.pool.length),187,294,237,25,pale)
            surface(body,321,294,2,39,line,0)
            glyph(body,"ticket",378,294,36,gold,deep)
            text(body,fmt(c.tickets,p.tickets),527,294,245,27,gold,true)
        }
        if(pick==="assign"&&p&&!p.trainingShards){pick=undefined;page="tasks"}
        if(busy)text(body,c.loading,0,-23,866,31,jade,true)
        else if(failure||!p)key("Retry",c.failure,0,0,610,90,sync)
        else if(page==="tasks")tasks()
        else if(page==="shop")shop()
        else if(page==="draw")draw()
        else heroes()
        if(notice&&!busy&&!failure){
            const toast=surface(body,304,295,751,81,tint,12,gold)
            text(toast,notice,0,0,704,26,gold,true)
            setTimeout(()=>{if(cc.isValid(toast))remove(toast)},2400)
            notice=""
        }
    }
    navigate(page)
}

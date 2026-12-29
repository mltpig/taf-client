// Runs in a local Cocos Web Mobile build. Freeze the game scheduler only for
// this DuelStage so every 60 Hz sample is followed by an actual draw.
module.exports=async({shots,team,rageMax,fps,probe})=>{
  const Stage=__require('DuelStage').default,art=__require('HuntPaper'),{tables}=__require('ModuTables')
  const Beast=__require('ShanhaiArt').default
  const {box,picture}=__require('BrushUi')
  const board=box(cc.find('Canvas'),'mountainsAndSeasTake',0,0,1280,720)
  board.zIndex=30000
  board.scale=Math.min(cc.winSize.width/1280,cc.winSize.height/720)
  const back=picture(board,'abyssTerrace',0,78,1800,900)
  const paint=()=>new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,resolve))
  const check=(x,t)=>{if(!x)throw Error(t)}
  const canvas=cc.game.canvas
  check(canvas.width===1280&&canvas.height===720,'capture size '+canvas.width+'x'+canvas.height)
  const frameOf=n=>n?.getComponent(cc.Sprite)?.spriteFrame
  const rectOf=frame=>{const {x,y,width,height}=frame.getRect();return [x,y,width,height]}
  // Playback probes only. Never send or record these edited copies of the
  // real events. Exercise both directions on the same stage instance.
  function variants(stage,shot){
    const {round,hurt,name}=shot
    const stats={cases:0,interrupted:0,contacts:0,holds:0}
    function probe(flag,cut=0){
      const roundCopy=structuredClone(round),e=roundCopy.events[0]
      const actor=stage.fighters[e.hero],victim=stage.fighters[e.target]
      const target=roundCopy.start.find(u=>u.id===e.target)
      const avoided=flag==='dodge'||flag==='immune'
      const label=name+' '+(hurt?'receive ':'cast ')+flag+' '+cut+' '
      const expect=(ok,text)=>check(ok,label+text)
      e.crit=false
      e.block=flag==='block'
      e.dodge=flag==='dodge'
      e.immune=flag==='immune'
      if(avoided)for(const h of e.hits)Object.assign(h,{damage:0,hp:target.hp,rage:target.rage,absorbed:0})
      if(cut){
        // Keep the delivered hit times and damage. Set the pre-hit HP to
        // the sum of that prefix so it reaches zero exactly at the cut.
        e.hits=e.hits.slice(0,cut)
        target.hp=e.hits.reduce((n,h)=>n+h.damage,0)
        let hp=target.hp
        for(const h of e.hits)h.hp=hp-=h.damage
        stats.interrupted++
      }
      let done=0,seen=0,ticks=0,previous=-1,lastPose,lastSpell,shift=0,holds=0
      stage.play(roundCopy,()=>done++)
      while(!done){
        stage.tick(1/120)
        expect(++ticks<300,'stalled clock')
        if(stage.now===previous&&seen){
          expect(stage.now===e.hits[seen-1].at,'hold outside impact')
          holds++
        }
        previous=stage.now
        const hit=e.hits[seen]
        if(hit&&stage.now>=hit.at){
          expect(victim.lastContact===hit.at&&victim.unit.hp===hit.hp,'wrong hit '+(seen+1))
          expect(victim.tally.node.active,'missing impact label')
          if(!seen)shift=Math.hypot(victim.body.x-victim.foot.x,victim.body.y-victim.foot.y)
          if(hurt)expect(!!victim.beast.reaction===!avoided,'incorrect beast reaction')
          else expect(stage.pigment.receiver.active===!avoided,'incorrect hero reaction')
          lastPose=stage.beasts.frame
          lastSpell=stage.beasts.spell
          seen++
        }
        if(hurt&&avoided)expect(!victim.beast.reaction,'reaction on avoided hit')
        if(hurt&&e.block)expect(victim.beast.reaction!==2,'full recoil while blocking')
        if(!hurt&&cut&&seen===cut&&stage.beasts.node.active){
          expect([lastPose,7].includes(stage.beasts.frame),'phantom strike after KO')
          expect([lastSpell,-1].includes(stage.beasts.spell),'phantom spell after KO')
        }
      }
      stage.tick(.5)
      expect(done===1&&seen===e.hits.length,'incomplete playback')
      if(e.kind==='ultimate')expect(holds>0,'no impact holds')
      expect(!stage.pigment.receiver.active&&!stage.beasts.node.active&&!stage.beasts.effect.node.active,'lingering art')
      for(const u of [actor,victim]){
        if(!u.unit.hp)continue
        expect(u.body.x===u.foot.x&&u.body.y===u.foot.y&&u.body.opacity===255,'failed to settle')
        if(u.beast)expect(!u.beast.reaction,'stuck hurt pose')
      }
      stats.cases++
      stats.contacts+=seen
      stats.holds+=holds
      return shift
    }
    const normal=probe('normal'),block=probe('block')
    const dodge=probe('dodge'),immune=probe('immune')
    // Shen moves the whole fight into a cutaway, so world-space distances
    // in that shot cannot be compared to the original seat.
    if(!hurt||shot.hero!==10001){
      check(normal>0&&block>0&&block<normal,name+' block failed to soften recoil')
      check(dodge>0&&immune===0,name+' avoided attack should sidestep only on dodge')
    }
    if(!hurt)for(let n=1;n<shot.beats;n++)probe('KO',n)
    return stats
  }
  async function take(stage,shot){
    const {round,hero,legacy,name,skill,hurt}=shot,e=round.events[0]
    const actor=stage.fighters[hero],victim=stage.fighters[e.target],ink=stage.pigment
    const source=actor.body.getComponentInChildren(Beast)
    const cast=legacy||hurt?ink:stage.beasts
    const guardFrame=()=>victim.beast.node.getComponentInChildren(cc.Sprite).spriteFrame
    check(cast?.node,name+' illustration player unavailable')
    let done=0,count=0,hit=0
    const state=[],writes=[],begin=18,out=18
    const capture=async()=>{
      await paint()
      const frame=state.length,before=hit,body=cast.node.activeInHierarchy,guard=ink.receiver.activeInHierarchy
      while(stage.playing&&hit<e.hits.length&&stage.now>=e.hits[hit].at)hit++
      const changed=hit!==before
      const cel=hurt?guardFrame():body?frameOf(cast.node):null,rx=guard?frameOf(ink.receiver):null
      if(changed){
        check(hit===before+1,name+' skipped a contact')
        check(victim.unit.rage===e.hits[hit-1].rage&&victim.lastContact===e.hits[hit-1].at,name+' hit/rage mismatch')
        if(hurt){
          const pose=victim.beast.reaction
          check(pose>0&&pose<=3&&cel?.textureLoaded()&&victim.body.opacity>0,name+' missing hurt pose at hit '+hit)
          check(!e.block||pose!==2,name+' blocked hit showed full recoil')
        }else{
          check(body&&cel?.textureLoaded()&&cast.node.opacity>0,name+' no illustrated caster at hit '+hit)
          check(guard&&rx?.textureLoaded()&&ink.receiver.opacity>0,name+' no hero reaction at hit '+hit)
          check(rx.getTexture()===art.guardSheet(e.target),name+' wrong hero reaction page')
          const expected=legacy?art.originalSheet(legacy):cast.frame>=8?source.beats:source.sheet
          check(cel.getTexture()===expected,name+' wrong boss page')
          if(!legacy)check(cast.effect?.node.activeInHierarchy&&cast.effect.node.opacity>0&&
            cast.effect.spriteFrame.getTexture()===(cast.spell>=8?source.beats:source.sheet),name+' missing spell at hit '+hit)
        }
        check(victim.unit.hp===e.hits[hit-1].hp&&victim.tally.node.activeInHierarchy,name+' delayed impact')
        if(e.kind==='ultimate')check(stage.title.string===skill,name+' wrong title')
      }
      const row={frame,ms:Math.round(stage.now),hit,attack:body?cast.frame??0:-1,reaction:hurt?victim.beast.reaction:guard?ink.reaction:-1,
        field:body?(legacy?ink.field.frame:cast.spell):-1,
        hp:victim.unit.hp,tally:victim.tally.node.active?victim.tally.string:''}
      if(changed)row.contact=true
      if(cel){
        row.rect=rectOf(cel)
        row.at=[Math.round(cast.node.x),Math.round(cast.node.y)]
      }
      state.push(row)
      const jpeg=canvas.toDataURL('image/jpeg',.966).split(',')[1]
      writes.push(saveFrame(frame,jpeg))
      if(writes.length>=10)await Promise.all(writes.splice(0))
    }
    for(let n=0;n<begin;n++){stage.tick(1/fps);await capture()}
    stage.play(round,()=>done++)
    while(!done){
      stage.tick(1/fps);await capture()
      check(++count<=220,name+' clock stuck')
    }
    for(let n=0;n<out;n++){stage.tick(1/fps);await capture()}
    await Promise.all(writes)
    const selected=state.filter(s=>s.contact).map(s=>s.frame)
    check(done===1&&hit===e.hits.length&&selected.length===hit,name+' missing contacts '+selected)
    check([state[0],state.at(-1)].every(s=>s.attack<0&&s.reaction===(hurt?0:-1)),name+' did not return to idle')
    const keys=new Set(state.filter(s=>s.rect).map(s=>s.rect.join(',')))
    check(keys.size>1,name+' static drawings')
    if(!hurt&&shot.id>30&&shot.beats>4){
      const contacts=selected.map(n=>state[n])
      check(contacts.some(c=>c.attack>=8)&&contacts.some(c=>c.field>=8),name+' missing interleaved action')
      check(new Set(contacts.map(c=>c.attack+':'+c.field)).size===shot.beats,name+' repeated hit poses')
    }
    if(hurt&&victim.unit.hp)check(victim.body.x===victim.foot.x&&victim.body.y===victim.foot.y,name+' lingering recoil')
    check(actor.body.opacity===255&&actor.body.x===actor.foot.x&&actor.body.y===actor.foot.y,name+' failed to return to seat')
    check(!stage.beasts.effect.node.activeInHierarchy,name+' lingering spell')
    const responses=[...new Set(state.filter(s=>s.reaction>=0).map(s=>s.reaction))]
    await saveTake({...shot,fps,begin,count,out,selected,drawings:keys.size,responses,state})
  }
  // Hold one reference across the full review, otherwise the fast synthetic
  // probe requests the same two large effect textures on every stage switch.
  const results=[],common=[]
  try{
    for(const shot of shots){
      const units=shot.round.start,bodies={},holder=box(board,'take'+shot.id,0,0,1,1)
      await Promise.all(units.filter(u=>u.id<0).map(u=>{
        const n=bodies[u.id]=box(holder,'body'+u.id,0,-1800,1,1)
        return Beast.draw(n,u.id,tables.stage[0].heroHeight*.86,false,true)
      }))
      await art.preparePaper(team,[],holder)
      const stage=new Stage(holder,units,0,rageMax,()=>{},{},undefined,bodies)
      stage.fx.unschedule(stage.tick)
      try{
        const t=performance.now()
        while(!back.getComponent(cc.Sprite).spriteFrame?.textureLoaded()||stage.atlases.length<2){
          await paint();check(performance.now()-t<90000,'missing stage atlases for '+shot.id+' ('+stage.atlases.length+')')
        }
        if(!common.length)for(const atlas of stage.atlases){atlas.addRef();common.push(atlas)}
        await paint();await paint()
        if(probe)results.push({id:shot.id,hurt:!!shot.hurt,...variants(stage,shot)})
        else await take(stage,shot)
      }finally{
        art.keepPartyForRetry?.(team)
        stage.destroy();holder.destroy();await paint()
      }
    }
  }finally{board.destroy();for(const atlas of common)atlas.decRef()}
  return results
}

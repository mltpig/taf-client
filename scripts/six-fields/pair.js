// Trial controls only. Keep the other four heroes and every stat fixed when
// exchanging seats. Pair two occupied squares in the same column first.
function partner(cfg,slot){
    const cells=cfg.default.cells, seat=i=>cfg.numbers[cells[i]]
    const choices=cells.map((_,i)=>i).filter(i=>i!==slot&&cells[i]%3===cells[slot]%3)
    return choices.sort((a,b)=>Number(seat(a)===cfg.guardSeat)-Number(seat(b)===cfg.guardSeat)||a-b)[0]
}
function formations(cfg,pair,slot,move){
    return pair.map((id,side)=>{
        const team=cfg.default.team.map((u,i)=>i===slot&&id?id:u)
        const cells=cfg.default.cells.slice()
        if(move===side+1){
            const to=partner(cfg,slot)
            ;[cells[slot],cells[to]]=[cells[to],cells[slot]]
        }
        return {...cfg.default,team,cells}
    })
}
if(typeof module!=='undefined')module.exports={formations,partner}

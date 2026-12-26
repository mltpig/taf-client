import {box} from "./BrushUi"
import {tone} from "./AtlasUi"

// Each position has its own silhouette. The thread, gold ferrule and paper
// cuts stay in the same proportions in the bag, sockets and enlarged view.
const glazes=[
    ["#15574F","#258477","#93D5BA"],
    ["#553369","#895695","#DFB6DE"],
    ["#89401C","#C56A29","#FFD691"]
]
export function jadeCharm(parent:cc.Node,x:number,y:number,size:number,slot:number,grade:number,paper:string){
    const node=box(parent,"charm"+slot,x,y,112,112)
    node.scale=size/112
    const g=node.addComponent(cc.Graphics)
    const [edge,body,light]=glazes[grade]||glazes[0]
    const cord="#A53227",gold="#E5B253"
    function disc(color:string,x:number,y:number,r:number){
        g.fillColor=tone(color)
        g.circle(x,y,r);g.fill()
    }
    function cut(color:string,...path:number[][]){
        g.fillColor=tone(color)
        g.moveTo(path[0][0],path[0][1])
        for(let i=1;i<path.length;i++){
            const p=path[i]
            if(p.length===2)g.lineTo(p[0],p[1])
            else g.bezierCurveTo(p[0],p[1],p[2],p[3],p[4],p[5])
        }
        g.close();g.fill()
    }
    // Folded red cord and silk fringe.
    cut(cord,[0,28],[-14,48,-4,55,0,55],[7,55,13,46,0,28])
    cut(paper,[0,36],[-6,44,-4,51,0,51],[4,51,6,44,0,36])
    cut(cord,[-2,-21],[2,-21],[3,-40],[10,-53],[3,-52],[0,-45],[0,-55],[-10,-53],[-3,-39])
    disc(gold,0,-37,5)
    switch(slot){
        case 0: // 天 · sun and clouds in a round bi
            disc(edge,0,4,36)
            disc(body,0,6,33)
            disc(paper,0,7,22)
            disc(gold,0,10,13)
            cut(edge,[-36,10],[-25,16,-16,14,-9,5],[-3,9,3,9,6,2],[14,2],[-2,-4],[-15,2],[-28,-3])
            cut(body,[35,6],[26,6,22,4,18,-3],[5,3,6,-9,-10,-8],[2,-19],[27,-13])
            cut(light,[-29,10],[-27,27,-9,39,5,34],[-15,33,-21,18,-29,10])
            cut(light,[26,-9],[19,-22,6,-26,-8,-23],[10,-22,19,-13,26,-9])
            break
        case 1: // 地 · mountain pass
            cut(edge,[0,42],[38,15],[38,-9],[0,-34],[-38,-9],[-38,15])
            cut(body,[0,40],[34,15],[34,-5],[0,-27],[-34,-5],[-34,15])
            cut(paper,[0,31],[28,11],[28,-4],[15,11],[6,3],[-5,20],[-28,-5],[-28,11])
            cut(edge,[-36,-6],[-5,20],[8,-2],[15,11],[36,-6],[16,1],[7,-16],[-7,7])
            cut(light,[-26,-7],[-6,5],[2,-8],[-6,-2])
            cut(gold,[-13,-14],[0,-18],[15,-13],[0,-24])
            break
        case 2: // 人 · a dancing figure with long sleeves
            for(const s of [-1,1]){
                cut(edge,[0,9],[s*26,11,s*41,23,s*46,34],[s*48,7,s*28,-10,s*13,-7],[s*21,-20],[s*2,-32])
                cut(body,[0,6],[s*18,6,s*35,15,s*43,24],[s*29,-5,s*20,1,s*9,-5],[s*17,-18],[0,-26])
                cut(paper,[s*10,-3],[s*22,9,s*25,2,s*39,18],[s*31,3,s*17,6,s*10,-3])
                cut(light,[s*4,-4],[s*10,-16],[s*2,-22])
            }
            disc(edge,0,22,12)
            disc(gold,0,23,8)
            cut(light,[0,9],[6,3],[0,-6],[-6,3])
            break
        case 3: // 心 · lotus
            for(const s of [-1,1]){
                cut(edge,[0,-30],[s*18,-32,s*47,-15,s*47,12],[s*39,11],[s*32,29],[s*3,19])
                cut(body,[0,-23],[s*20,-26,s*39,-6,s*42,7],[s*33,3],[s*30,23],[s*9,16])
                cut(paper,[s*6,-20],[s*26,-5,s*23,9,s*29,18],[s*29,5,s*22,-13,s*6,-20])
                cut(light,[s*12,-20],[s*29,-9],[s*33,-3],[s*30,-15,s*19,-20,s*12,-20])
            }
            cut(edge,[0,40],[-24,13,-17,-3,0,-18],[17,-3,24,13,0,40])
            cut(light,[0,31],[-16,11,-8,1,0,-9],[9,1,14,13,0,31])
            cut(body,[0,21],[4,5],[0,-4],[-4,5])
            disc(gold,0,-23,4)
            break
        case 4: // 魂 · curling spirit flame
            cut(edge,[0,41],[-7,24,-35,23,-35,-3],[-35,-23,-17,-33,1,-33],
                [32,-31,42,-8,29,20],[23,13],[19,26,13,36,0,41])
            cut(body,[0,37],[-4,21,-30,18,-29,-4],[-28,-21,-12,-28,5,-26],
                [20,-24,35,-10,27,11],[20,3],[19,21,11,32,0,37])
            cut(paper,[0,-20],[-24,-19,-21,8,2,20],[-6,3,15,14,15,-3],[15,-12,9,-20,0,-20])
            cut(edge,[1,5],[-4,-4,-13,-1,-11,-12],[-9,-23,9,-21,9,-10],[9,-4,4,-3,1,5])
            disc(gold,-1,-12,5)
            cut(light,[-25,-6],[-29,8,-17,15,-9,20],[-15,12,-21,5,-25,-6])
            break
        default: // 神 · fox mask
            for(const s of [-1,1]){
                cut(edge,[0,31],[s*14,26],[s*40,41],[s*35,9],[s*42,-4],[s*21,-14],[s*6,-31],[0,-33])
                cut(body,[0,28],[s*15,21],[s*34,34],[s*30,8],[s*36,-2],[s*18,-9],[s*4,-27],[0,-28])
                cut(paper,[s*19,19],[s*31,28],[s*27,12])
                cut(paper,[s*5,-4],[s*9,6,s*19,5,s*25,11],[s*23,2,s*16,-4,s*5,-4])
                cut(light,[s*5,-10],[s*22,-5],[s*8,-17])
            }
            cut(gold,[0,24],[6,15],[0,6],[-6,15])
            cut(edge,[-6,-19],[6,-19],[0,-25])
    }
    disc(cord,0,38,5)
    disc(gold,0,38,2.5)
    return node
}

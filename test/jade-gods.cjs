// Fixed acceptance data. The report slot is always -1, while every negative
// art id belongs to exactly one abyss. Keep this independent of the game data.
const gods=[
    {id:-4,name:'共工',skin:'gonggong',art:'flood',ultimate:'怒决天河',beats:4,fx:'river',motif:31,order:[0,1,6,2,3,4,5]},
    {id:-5,name:'毕方',skin:'bifang',art:'cinder',ultimate:'焚羽燎原',beats:5,fx:'wildfire',motif:35,order:[0,1,2,3,4,6,5]},
    {id:-6,name:'夔牛',skin:'kui',art:'thunder',ultimate:'震鼓崩霄',beats:2,fx:'storm',motif:39,order:[0,6,1,2,3,4,5]},
    {id:-1,name:'刑天',skin:'lord',art:'tide',ultimate:'干戚裂岳',beats:3,fx:'venom',motif:0,order:[0,1,2,3,6,4,5]},
    {id:-7,name:'九尾狐',skin:'jiuwei',art:'phantom',ultimate:'九尾夺魄',beats:3,fx:'chord',motif:43,order:[0,1,2,6,3,4,5]}
].map((g,region)=>({...g,region}))
const god=id=>gods.find(g=>g.id===id)
const clipFor=id=>id>0?'ritual':id===-1?'quell':'summon'
const posesFor=id=>id>0?24:id===-1?26:30
const propsFor=id=>id===-1?'inkPortrait/xingtian':'inkPortrait/abyss'+(-id)
module.exports={gods,god,clipFor,posesFor,propsFor}

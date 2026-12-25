// Full performances use the same program and unmodified cels as panel 03.
// Entry = [number of samples, pixel scale for the 840x528 stage, x, y].
// Optional (x, y) is the contact position on the untrimmed stage, top-left origin.
const shows={
    lance:[19,.43],dash:[20,.44],cut:[17,.43],brush:[16,.38],arc:[25,.47,192,255],
    roar:[28,.49,103,261],altar:[44,.61,420,438],sickle:[15,.51],taiji:[27,.56,420,374],
    snow:[19,.45,420,438],grasp:[26,.48,420,411],fan:[19,.4,203,260],cyclone:[20,.43,420,363],
    rain:[38,.54,420,441],laser:[24,.39,335,265],voidCut:[18,.38],barrage:[23,.42],
    rift:[43,.6,420,261],scroll:[21,.42],delayCut:[30,.47],storm:[31,.67,420,434],
    cross:[20,.39],moon:[20,.37],razor:[25,.34],water:[17,.31,420,428],
    bloom:[20,.32],rank:[27,.37,420,441]
}
const arrows=[0,1,2,3],swords=[4,5,6,7],sparks=[8,9,10,11],ice=[12,13,14,15]
const details={
    fletch:['details',arrows,177],star:['details',arrows,112],edge:['details',swords,123],
    smite:['details',swords,150],hail:['details',ice,108],shine:['details',sparks,107],
    sparkle:['details',sparks,78],spark:['details',sparks,88],flare:['details',sparks,92],
    strike_blue:['details',sparks,92],strike_amber:['details',sparks,92],
    laserCore:['rank',[9,10,11,12],196],laserMist:['rank',[10,11,12],155],
    silverLine:['rank',[9,10,11],193],thin:['rank',[9,10,11],172],
    needleJet:['details',arrows,92],
    spearJet:['duel',[2,3,4,5],216]
}
// Deliberately reuse the matching ink performance for combo fields.
const reprises={spin:'scroll',bless:'water',glyph:'scroll',tide:'roar',venom:'rift',
    fire:'altar',riftCore:'rift',claw:'grasp',curse:'taiji',volt:'storm'}
// The legacy pool still owns small flecks, status indicators and launch tails.
// Replace their content in-place, keeping every plist cell and UUID.
const pool={
    sword:'lance',sabre:'dash',frost:'snow',arrow:'fletch',trail:'thin',silk:'scroll',mist:'rift',
    dry:'brush',ink:'shine',flash:'spark',split:'voidCut',shards:'delayCut',fan:'fan',ice:'hail',
    quake:'grasp',flare:'flare',guard:'razor',halberd:'smite',pillar:'rank',sun:'taiji',circle:'razor',
    ring:'razor',box:'taiji',point:'spark',stun:'cyclone',freeze:'hail',aura:'water',boost:'rank',
    wave:'moon',poison:'venom',bolt:'storm',fire:'altar',shred:'voidCut',gold:'rank',chip:'hail',
    petal:'bloom',white:'shine',needle:'needleJet',bloodInk:'grasp',fork:'storm',wash:'water',
    halo:'rank',snow:'snow',ribbon:'scroll',star:'spark',cleave:'brush',splash:'water',
    embers:'fire',bloom:'sparkle',glint:'shine',filament:'silverLine',motes:'sparkle',cloud:'riftCore',
    wisp:'sparkle',drops:'hail',pool:'water',haze:'curse',gilt:'rank',echo:'silverLine',rouge:'sparkle',
    cool:'water',rime:'hail',flurry:'hail',down:'sparkle'
}
module.exports={shows,details,reprises,pool}

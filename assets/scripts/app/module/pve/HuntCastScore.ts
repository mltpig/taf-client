// Pins are measured on the fixed breath pose at 10%, relative to the
// registered foot in atlas pixels. X points right, Y up, on both teams.
// The film baker binds hero pins to the painted triangles at rest.
type Pins=[number,number,number,number] // grip x/y, emitting point x/y
function line(dark:number,light:number,windup:number,flight:number,pins:Pins){
    return {dark,light,windup,flight,pins}
}

export const score:Record<number,ReturnType<typeof line>>={
    // Chest-eyed giant, measured at the resting axe.
    [-1]:line(0xb61612,0xffbe62,265,122,[-91.42,102.91,-164.34,19.79]),
    // The four river gods.
    [-4]:line(0x0b6578,0x99fff4,326,168,[-52,148,-64,180]),
    [-5]:line(0xdf3010,0xffda71,268,154,[-25,171,-64,190]),
    [-6]:line(0x273fba,0x9bdcff,350,94,[-41,142,-111,108]),
    [-7]:line(0x8d32b3,0xffbdfc,308,132,[-30,158,-62,152]),
    // Hammer head, spear tip, halberd blade
    10002:line(0xce5b16,0xffd257,280,61,[-24,99,-31,17]),
    10007:line(0x087b71,0x93ffbf,206,66,[-33,115,-35,171]),
    10019:line(0xc34d0c,0xffcc53,235,51,[-38,112,-24,173]),
    // Needle, charm, plum blossom
    10003:line(0x254abc,0xb1eaff,242,140,[26,141,25,156]),
    10009:line(0x008a90,0x78fbdb,249,67,[21,140,17,153]),
    10010:line(0x386fbb,0xc6f8ff,235,71,[14,135,9,142]),
    // Crescent, solar wheel, mirror
    10004:line(0x7130b8,0xd6bbff,227,76,[47,119,49,153]),
    10006:line(0xf03b0b,0xffc249,188,79,[37,140,40,162]),
    10021:line(0x9147bf,0xf7bcff,219,71,[31,140,37,154]),
    // Arrowhead, lance, sword fingers
    10017:line(0xca7418,0xffe181,288,151,[44,144,37,166]),
    10018:line(0x455ac3,0xb9e6ff,200,64,[28,113,33,166]),
    10023:line(0x547fb1,0xf4faff,156,36,[66,138,68,149]),
    // Brush, puppet, pipa
    10011:line(0xce1215,0xff9855,259,48,[1,105,52,40]),
    10027:line(0x963024,0xffcb75,220,65,[-51,130,-53,97]),
    10030:line(0xbe3b67,0xffb9ba,236,82,[-7,103,9,122]),
    // Censer, lotus, knuckles
    10024:line(0x28825b,0xc0fa84,231,89,[45,138,46,101]),
    10025:line(0xc60a22,0xff9c6f,246,84,[62,135,67,153]),
    10029:line(0xc33719,0xffdb65,161,49,[22,137,25,144])
}

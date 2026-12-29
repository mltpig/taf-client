// A paper costume is packed by bone, not by visible silhouette. Reassemble
// its two idle slots before cutting: the shaft slot also contains pieces of
// the adjacent robe. Coordinates here are in the original 348-unit artwork.
const {createCanvas,loadImage,Path2D}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const path=require('node:path')
const root=path.resolve(__dirname,'../../../assets/resources/inkCast/paperPlayersC_tex')
const atlas=require(root+'.json').SubTexture
const cache=new Map()
const ink='#211d25',cream='#ffebcd',gold='#e2b164',blue='#21344d',brown='#352428'
const offsets={
    10018:[['body',-113,-323],['lance',21,-348]],
    10019:[['body',-78,-348],['halberd',-123,-347]],
    10023:[['body',-140,-348],['cuff',65,-302]]
}
function tailor(sheet,id){
    const w=304,h=384,ox=152,oy=354
    const src=createCanvas(w,h),s=src.getContext('2d')
    for(const [part,x,y] of offsets[id]){
        const box=atlas.find(t=>t.name==='h'+id+'_'+part)
        s.drawImage(sheet,box.x,box.y,box.width,box.height,ox+x,oy+y,box.width,box.height)
    }
    const book=createCanvas(4*w,4*h),c=book.getContext('2d')
    const pieces={}
    function piece(key,mask,paint){
        const n=Object.keys(pieces).length,tx=n%4*w,ty=Math.floor(n/4)*h
        c.save()
        c.translate(tx+ox,ty+oy)
        c.lineJoin='round'
        if(mask){
            c.save()
            c.clip(new Path2D(mask))
            c.drawImage(src,-ox,-oy)
            c.restore()
        }
        const patch=(d,f,line=ink,width=2)=>{
            const p=new Path2D(d)
            if(f){c.fillStyle=f;c.fill(p)}
            if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(p)}
        }
        if(paint)paint(patch)
        c.restore()
        const rgba=c.getImageData(tx,ty,w,h).data
        let x0=w,x1=0,y0=h,y1=0
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
            if(!rgba[4*(j*w+i)+3])continue
            x0=Math.min(x0,i);x1=Math.max(x1,i)
            y0=Math.min(y0,j);y1=Math.max(y1,j)
        }
        if(x0<1||x1>=w-1||y0<1||y1>=h-1||x0>x1)throw Error(id+" invalid cutout "+key)
        pieces[key]={x0:x0-ox-1,x1:x1-ox+2,y0:y0-oy-1,y1:y1-oy+2,tx:tx+ox,ty:ty+oy}
    }
    // Keep the actual plumage, sleeve embroidery, breastplate, belt, boot
    // and blade. Fill the small surfaces that were hidden under a grip.
    if(id===10018){
        piece('head','M-108 -329H29V-266L13 -260L-4 -264L-20 -253L-36 -244L-55 -218L-85 -215Z')
        piece('body','M-34 -248L-13 -263L12 -266L48 -256L37 -240L30 -237L31 -214L34 -192L39 -150L34 -60L26 -27L-2 -23L-9 -34L-17 -16L-62 0H-111L-90 -58L-25 -109L-39 -106L-23 -153L0 -189L2 -218L-6 -231L-22 -229Z',p=>{
            // The blade's lower shaft bisects this hanging fold at rest.
            p('M36 -148Q82 -99 36 -69Q48 -109 36 -148Z',blue)
            p('M48 -132Q69 -101 47 -78Q58 -103 48 -132Z',cream,null)
        })
        piece('boot','M-15 -20L-7 -34L0 -17V0H-16Z')
        piece('sleeve','M-32 -228L-6 -239L-23 -149L-44 -133L-85 -54L-126 -105V-171L-81 -184Z M-49 -151L-42 -166L-35 -166L-32 -145L-46 -138Z')
        piece('open','M-47 -149L-40 -165L-35 -166L-32 -156L-34 -143L-46 -140Z')
        piece('hand','M49 -235L61 -235L61 -221L50 -220Z')
        piece('blade','M42 -350H79V-276L66 -267H51Z')
        piece('shaft','M58 -269L64 -269L44 -42L49 -5H29V-45L35 -44Z',p=>{
            p('M58 -265L63 -265L43 -45L38 -45Z',cream,ink,1.8)
        })
        // The standing portrait hides the leg behind the robe and shows a
        // hanging ankle jewel. The lunge reveals a bent knee and a flat sole.
        piece('sole',null,p=>{
            p('M-10 -22L8 -19L10 -11Q18 -6 26 -7L29 -2L24 -1H3L-2 -4L-4 -1H-13L-10 -11Z',blue)
            p('M-8 -17L7 -13Q11 -6 23 -5Q11 -5 5 -10L-8 -14Z',cream,null)
            p('M-12 -2H-6L-3 -5L4 -2H25',null,gold,1.8)
        })
        piece('shin',null,p=>{
            p('M-6 -14Q16 -20 36 -14L88 -9L88 10L9 14L-9 10Z',blue)
            p('M3 -15L14 -18L28 -10L17 -4L15 13L2 15Z',cream)
            p('M25 -9Q54 -11 78 -5L29 -6Z',cream,null)
            p('M35 -10L77 -7M27 10L75 6',null,gold,1.4)
        })
        piece('thigh',null,p=>{
            p('M-16 -22Q36 -27 85 -18Q106 -3 88 13L32 21L-16 20Z',blue)
            p('M-9 -20Q23 -25 79 -14L91 -4Q47 -16 22 -13Z',cream)
            p('M48 -10L87 -3L75 1Z',gold,null)
        })
        piece('undercoat',null,p=>{
            p('M-6 -250Q9 -262 30 -249L37 -238L33 -212L39 -182L32 -154L-8 -150L-3 -189L0 -213Z',blue)
            p('M28 -230Q30 -209 35 -193L27 -198Z',cream,null)
        })
        piece('bracer',null,p=>{
            p('M-7 -15C3 -24 21 -15 43 -14L83 -10L90 -8V9L67 10Q41 19 10 18L-8 8Z',blue)
            p('M-5 -13Q28 -8 53 -10L35 -5Q12 -6 -5 -13Z',cream,null)
            p('M3 15Q32 14 53 8L39 14Z',cream,null)
            p('M64 -11L71 -3L66 12L59 13L65 -3L58 -12Z',cream)
            p('M78 -10L83 0L78 10H74L78 0L73 -10Z',gold,null)
        })
        piece('silk','M64 -270L122 -236L122 -145H65L59 -201L64 -225Z')
    }else if(id===10019){
        piece('head','M-55 -272L-38 -298L-7 -304L-5 -348H49V-277L32 -270L22 -261L13 -270L-21 -267L-56 -230Z')
        piece('body','M-29 -247L-12 -269L18 -275L27 -274L49 -276L89 -282L84 -261L67 -246L49 -250L45 -217L47 -193L55 -176L67 -148L48 -152L76 -64L113 -3L33 -8L24 -32L10 -14L-73 0L-40 -92L-16 -149L-11 -172L4 -203L-4 -245Z')
        piece('boot','M13 -34L22 -37L28 -28L33 0H11Z')
        piece('sleeve','M-59 -231L-21 -247L-4 -248L-9 -211L-22 -143L-59 -40L-74 -75L-58 -180Z')
        piece('right','M51 -248L83 -248L114 -205L131 -50L90 -50L67 -99L58 -153L55 -183Z',p=>{
            p('M59 -151L65 -175L73 -179L77 -160L70 -148L58 -145Z',brown,null)
            p('M61 -154L65 -172Q77 -174 68 -149',null,gold,1.7)
        })
        piece('open','M59 -149L63 -173L71 -179L75 -160L66 -146Z')
        piece('hand','M-89 -228L-76 -231L-65 -226L-66 -213L-87 -212Z')
        piece('blade','M-112 -349H-35V-296L-67 -289L-72 -260H-110Z')
        piece('shaft','M-84 -260H-75V-56L-68 -3H-92L-83 -56Z',p=>{
            p('M-82 -248H-76V-54H-82Z','#82292a')
        })
        piece('silk','M-71 -289L-63 -288L-55 -260L-68 -232L-74 -242Z')
        piece('ribbon','M-85 -152L-85 -109L-107 -50H-131V-131Z',p=>{
            p('M-65 -221C-66 -151 -73 -174 -99 -144L-94 -126Q-56 -142 -65 -221Z','#832529',null)
        })
    }else{
        piece('head','M-125 -265L-91 -297L-42 -291L-24 -282L-15 -279L-4 -269L-13 -287L0 -288L-26 -317L-9 -353H110V-281L71 -268L53 -275L14 -266L-25 -241L-69 -221L-105 -187L-135 -197Z',p=>{
            p('M-29 -279L-12 -281L-2 -276L7 -263L3 -252L-15 -246L-22 -263Z','#2a2929',null)
        })
        piece('hat','M-31 -332L31 -354L95 -344L112 -293L76 -294L65 -278L47 -273L35 -285L11 -301L-22 -312Z')
        piece('open','M12 -149L16 -181L25 -185L30 -162L26 -145Z')
        piece('body','M25 -268L43 -282L60 -279L76 -271L73 -221L112 -126L100 -40L51 -67L20 -52L-41 -14L-60 -75L-16 -135L22 -181L33 -214L34 -256Z',p=>{
            p('M31 -208Q21 -183 29 -148L8 -128L19 -193Z',blue,null)
        })
        piece('scarf','M-141 -164Q-92 -201 -34 -218L33 -269L18 -244L-18 -205L-57 -194L-105 -165L-90 -119L-146 -72Z')
        piece('boot','M24 -69L47 -72L45 -35L46 -1H27L22 -38Z')
        piece('sleeve','M-107 -49L-78 -170L-31 -187L-13 -206L5 -222L31 -268L37 -241L33 -183L16 -182L11 -154L-5 -120Z')
        piece('right','M74 -270L99 -259L121 -277L126 -265L94 -178L74 -214Z')
        piece('hand','M123 -271L131 -304L142 -297L138 -274L124 -264Z')
        piece('hilt','M-43 -310L-30 -319L-10 -289L-4 -284L-4 -278L-19 -269L-24 -275L-22 -278Z',p=>{
            p('M-22 -282L-8 -291L-4 -285L-18 -276Z',gold)
        })
    }
    // Hidden inner sleeve and boot lining are visible when the arm unfolds
    // or the feet separate. They sit below the painted outer garments.
    const dark=id===10019?brown:blue,trim=id===10019?gold:cream
    piece('lining',null,p=>{
        p('M-4 -110Q-19 -76 -9 -12L7 -10L16 -102Z',dark)
        p('M-3 -97L-6 -21L1 -29Z',trim,null)
        p('M-9 -18L7 -25L7 -12L-9 -9Z',dark,gold,1.6)
    })
    piece('inner',null,p=>{
        p('M-9 -13Q6 -23 31 -13L70 -9V9L32 16Q4 21 -10 10Z',dark)
        p('M3 -11L50 -5L30 -5Z',trim,null)
        p('M50 -12L64 -11L63 12L51 13Z',dark,trim,2.3)
    })
    if(id===10023){
        piece('grip',null,p=>{
            p('M-7 -6L-4 -9L5 -7L8 -1L6 6L-4 9L-9 4Z',cream)
            p('M-5 -4L5 -2M-7 0L5 2M-6 4L2 5',null,brown,1.35)
        })
        piece('sheath',null,p=>{
            p('M0 -8L130 -6L130 6L0 8Z',blue,gold,2)
            p('M1 0H128',null,gold,1.8)
            p('M0 -10H9V10H0ZM117 -6H130V6H117Z',gold)
        })
        piece('steel',null,p=>{
            p('M0 -7L111 -5L132 0L121 5L0 6Z',cream)
            p('M0 1L117 0',null,'#3a5676',2)
        })
    }
    return {pieces,texture:book.getContext('2d').getImageData(0,0,book.width,book.height)}
}
async function prepare(rows){
    const sheet=await loadImage(root+'.png')
    for(const {id} of rows)if(!cache.has(id))cache.set(id,tailor(sheet,id))
}
module.exports={cache,prepare}

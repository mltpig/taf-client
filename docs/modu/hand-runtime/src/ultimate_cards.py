"""python -B src/ultimate_cards.py "$INK_CAPTURE" [--assets BUILD/assets]

Typeset the 19 shots in ultimates.mp4 order. The action panels are native
1200x750 record.py frame crops. No filtering, overlays or recolouring.
The caption swatches come from the same game data as the film.
"""
import argparse
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

from ultimate_reel import ASSETS, ROOT, plan, read


# Cast at frame 43. Editor's picks: frame, left, top. Avoid the HUD, sidebar
# and any next basic attack. Sickle 2 is the crossing pair, not the wind-up.
PICKS = {
    'bloodRain': (70, 345, 145),
    'dharma': (82, 307, 144),
    'brush': (62, 343, 196),
    'roar': (73, 322, 195),
    'altar': (114, 326, 170),
    'sickle': (58, 335, 196),
    'taiji': (61, 332, 196),
    'snow': (85, 329, 194),
    'grasp': (89, 323, 192),
    'fan': (53, 325, 206),
    'cyclone': (58, 329, 193),
    'rain': (114, 310, 172),
    'laser': (70, 324, 193),
    'voidCut': (54, 325, 196),
    'rift': (108, 320, 194),
    'higan': (86, 348, 185),
    'delayCut': (111, 323, 194),
    'storm': (72, 334, 162),
    'cross': (73, 307, 181),
}


def uri(file, mime):
    return f'data:{mime};base64,' + base64.b64encode(file.read_bytes()).decode()


def frames(source, assets):
    # Share the film's roster, ordering and runtime palette verification.
    rows = plan(source, assets)
    if {s['clip'] for s in rows} != set(PICKS):
        raise ValueError('Each released ultimate needs a reviewed frame')
    for s in rows:
        frame, left, top = PICKS[s['clip']]
        stem = f"after{s['case']}"
        log = read(source / f'{stem}.json')
        clip = 'sickle2' if s['clip'] == 'sickle' else s['clip']
        pose = log['rendered'][clip]
        if log['size'] != [1200, 750]:
            raise ValueError(f'{stem} does not match the reviewed camera')
        if not (pose['first'] <= frame <= pose['last'] and
                s['first'] <= frame < s['first']+s['frames']):
            raise ValueError(f'{stem} frame {frame} outside {clip}')
        s.update(left=left, top=top, still=uri(source/f'{stem}-{frame:03d}.jpg','image/jpeg'))
    return rows


LAYOUT = r"""async ({rows, boat, stamp, brush}) => {
    const c = document.createElement('canvas'), g = c.getContext('2d')
    const w=414, h=264, band=100, gap=14, rim=31
    c.width=2*rim+4*w+3*gap
    c.height=2*rim+5*(h+band)+4*gap
    const ink='#111e21', gold='#edc588', paper='#fff1d9'
    const face=new FontFace('MoDuBrush','url('+brush+')')
    document.fonts.add(await face.load())
    g.imageSmoothingQuality='high'
    async function load(src) {
        const image=new Image()
        image.src=src
        await image.decode()
        return image
    }
    function rect(x,y,width,height,tint) {
        g.fillStyle=tint
        g.fillRect(x,y,width,height)
    }
    function label(s,x,y,px,tint,font='Songti SC',weight=600,align='left') {
        g.font=weight+' '+px+'px "'+font+'", serif'
        g.fillStyle=tint
        g.textAlign=align
        g.fillText(s,x,y)
    }
    function frame(x,y,width,height,tint) {
        g.strokeStyle=tint
        g.strokeRect(x+.5,y+.5,width-1,height-1)
    }
    rect(0,0,c.width,c.height,'#0b171a')
    frame(14,14,c.width-28,c.height-28,'#967b52')
    g.translate(rim,rim)
    // An illustrated frontispiece uses the ferry and brush lettering from
    // the game. Keep all nineteen gameplay windows exactly the same size.
    rect(0,0,w,h+band,'#142c31')
    frame(8,8,w-16,h+band-16,'#a88351')
    frame(12,12,w-24,h+band-24,'#675a44')
    label('墨渡',w/2-12,119,114,gold,'MoDuBrush',400,'center')
    g.drawImage(await load(stamp),312,61,56,55)
    label('实',340,86,18,paper,'Songti SC',700,'center')
    label('战',340,104,18,paper,'Songti SC',700,'center')
    label('十九侠客 · 绝技谱',w/2,169,34,paper,'Songti SC',600,'center')
    g.drawImage(await load(boat),38,189,338,141)
    const full=document.createElement('canvas')
    full.width=1200
    full.height=750
    const capture=full.getContext('2d',{willReadFrequently:true})
    for (const [i,r] of rows.entries()) {
        const x=((i+1)%4)*(w+gap), y=Math.floor((i+1)/4)*(h+band+gap)
        const [shot,portrait]=await Promise.all([load(r.still),load(r.face)])
        if (shot.width!==1200 || shot.height!==750 || r.left+w>828 || r.top<144 ||
            r.top+h>566 || r.shades.length!==7) throw Error('Check crop and ramp '+r.name)
        // Decode the whole JPEG first. A filtered drawImage source rectangle
        // can shift samples by one level even with matching dimensions.
        capture.drawImage(shot,0,0)
        g.putImageData(capture.getImageData(r.left,r.top,w,h),rim+x,rim+y)
        g.save()
        g.translate(x,y+h)
        const wash=g.createLinearGradient(0,0,w,0)
        wash.addColorStop(0,r.shades[0])
        wash.addColorStop(.94,ink)
        rect(0,0,w,band,wash)
        rect(0,0,w,3,r.shades[3])
        g.drawImage(portrait,9,9,84,84)
        label(r.name,106,47,27,r.shades[5])
        rect(205,24,1,25,'#837967')
        label(r.title,221,48,32,paper)
        label(String(i+1).padStart(2,'0'),w-13,45,18,'#c5bba6','PingFang SC',500,'right')
        g.translate(109,66)
        g.transform(1,0,-.26,1,0,0)
        for (const [k,colour] of r.shades.entries()) rect(k*27,0,25,16,colour)
        g.restore()
        label(r.colour,x+311,y+h+82,20,r.shades[5],'PingFang SC',500)
    }
    return c.toDataURL('image/png').split(',')[1]
}"""


def poster(source, assets=ASSETS):
    stage = assets / 'resources/inkStage'
    payload = dict(rows=frames(source,assets), boat=uri(stage/'boat.png', 'image/png'),
                   stamp=uri(stage/'sealRed.png', 'image/png'),
                   brush=uri(stage/'MoDuBrush.ttf', 'font/ttf'))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        image = browser.new_page().evaluate(LAYOUT, payload)
        browser.close()
    return base64.b64decode(image)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('capture', type=Path)
    parser.add_argument('--assets', type=Path, default=ASSETS)
    args = parser.parse_args()
    (ROOT/'ultimates.png').write_bytes(poster(args.capture,args.assets))

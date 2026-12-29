'use strict'
const $ = selector => document.querySelector(selector)
const {heroes, moves, ready} = library
const query = new URLSearchParams(location.search)
const clamp = (i, n) => Math.min(n - 1, Math.max(0,i))
const digits = n => String(n).padStart(2,'0')
const clocks = ms => (ms / 1000).toFixed(3) + ' 秒'
let hero = heroes.find(h => h.id === +query.get('id')) || heroes.find(h => h.current.film) || heroes[0]
let action, panes, frames, stops, duration, strip, index, elapsed, epoch, focus
let speed = 1, includeAll = true, request = 0, loading = true
const compare = $('#compare')
for (const m of library.mediums) compare.querySelector('optgroup').append(new Option(m.name,String(m.id)))
compare.value = query.get('compare') || ''
if (compare.selectedIndex < 0) compare.value = ''
let playing = !query.has('frame') && !matchMedia('(prefers-reduced-motion: reduce)').matches
const pressed = (button, yes) => button.setAttribute('aria-pressed',String(yes))
function addButton(parent, text, click) {
    const b = document.createElement('button')
    b.textContent = text
    b.onclick = click
    parent.append(b)
    return b
}

$('#summary').textContent = heroes.length + ' 位侠客　' + moves + ' 式普攻'
$('#count').textContent = '已接入 ' + ready + ' / ' + heroes.length
$('.meter').style.setProperty('--done', 100 * ready / heroes.length + '%')
$('#only').hidden = ready === heroes.length
$('#only').disabled = !ready
$('#only').onclick = () => {
    includeAll = !includeAll
    pressed($('#only'), !includeAll)
    if (!includeAll && !hero.current.film) choose(heroes.find(h => h.current.film))
    else updateCast()
}
for (const h of heroes) {
    const b = addButton($('#cast'), h.name, () => choose(h))
    const image = new Image()
    image.src = h.current.icon || h.old.icon
    image.alt = ''
    b.prepend(image)
    b.append(document.createElement('i'))
    b.classList.toggle('ready',!!h.current.film)
    b.title = h.name + ' · ' + (h.current.film ? '已接入' : '未接入')
}
function updateCast() {
    heroes.forEach((h,i) => {
        const b = $('#cast').children[i]
        b.hidden = !includeAll && !h.current.film
        pressed(b,h === hero)
    })
    $('#cast [aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'})
}

function choose(h, key) {
    // Keep the same attack number, even when the internal clip name changes.
    const n = hero.actions.indexOf(action)
    const prev = action?.[0]
    hero = h
    updateCast()
    $('#name').textContent = h.name
    $('#skill').textContent = (h.role === 'melee' ? '近战' : '远程') + '　·　' + h.ultimate
    document.title = h.name + ' · 墨渡侠客审片'
    $('#actions').replaceChildren()
    for (const a of h.actions) {
        const b = addButton($('#actions'),a[1],() => select(a))
        b.title = a[1] === '绝招' ? '绝招人物 · ' + h.ultimate : a[1] + ' · ' + a[0]
    }
    const next = h.actions.find(a => a[0] === (key || prev)) ||
        h.actions.find(a => a[1] === action?.[1]) ||
        h.actions[clamp(n, h.actions.findIndex(a => a[1] === '绝招'))]
    select(next, key ? Math.max(0,Math.floor(+query.get('frame') || 1)-1) : 0)
}

function pane(art, side, idle = false) {
    const box = document.createElement('section')
    box.className = 'pane'
    box.innerHTML = '<div class="label"><b></b><span></span></div><canvas></canvas><div class="message"></div><button><svg><use href="#expand"/></svg></button>'
    const tag = art.name ? '通灵师 · '+art.name : idle ? '新版待机' : side ? '新版' :
        art === hero.previousIdle ? '简化前待机' : art === hero.seated ? compare.querySelector('[value=seated]').textContent : '原版'
    box.querySelector('b').textContent = tag
    const button = box.querySelector('button')
    const note = box.querySelector('.message')
    button.onclick = () => zoom(focus === side ? null : side)
    $('#views').append(box)
    const info = box.querySelector('.label span'), canvas = box.querySelector('canvas')
    const p = {box, info, canvas, tag, side, art, idle, images:{}, button}
    p.message = text => {
        note.textContent = text
        note.hidden = !text
        canvas.hidden = !!text
        p.visible = !text
        button.hidden = !!text
    }
    p.message('正在载入')
    return p
}

function zoom(side) {
    focus = side
    $('#views').classList.toggle('solo', focus != null)
    for (const p of panes) {
        p.box.hidden = focus != null && p.side !== focus
        const small = focus === p.side
        p.button.title = small ? '并排对照' : '放大' + p.tag
        p.button.setAttribute('aria-label',p.button.title)
        p.button.querySelector('use').setAttribute('href', small ? '#collapse' : '#expand')
    }
    paint()
}

// Both versions are sampled on one clock. Fold an identical phase boundary
// only when both films do so. A changed cel on either side remains reachable.
function buildFrames(parts) {
    frames = []
    stops = []
    duration = 0
    for (let phase = 0; phase < parts.length; phase++) {
        // Toggling the idle reference must keep the frame numbers and the
        // selected contact identical, even when only the old release jumps.
        const name = parts.length === 1 ? action[0] : action[0]+phase
        const clips = panes.map(p => p.idle ? hero.old.film?.clips[name] : p.clips?.[phase])
        const n = Math.max(1,...clips.map(c => c?.length || 0))
        const loop = action[0] === 'breath'
        const sample = (c,i) => c && c[loop ? Math.floor(i*c.length/n)
            : Math.round(i*(c.length-1)/Math.max(1,n-1))]
        const first = clips.map(c => sample(c,0))
        if (phase && frames.at(-1).ids.every((id,i) => id === first[i])) frames.pop()
        stops.push(frames.length)
        for (let i=0;i<n;i++) {
            const t = i / Math.max(1,loop ? n : n-1)
            const ids = clips.map(c => sample(c,i))
            const at = duration + t * parts[phase]
            const show = loop ? at : Math.max(duration,at - parts[phase] / Math.max(1,n-1) / 2)
            frames.push({ids,phase,at,show})
        }
        duration += parts[phase]
    }
}

async function load(p) {
    const {film, pages} = p.art
    const [key,,parts] = action
    let wanted
    if (parts) {
        if (!film) return p.message(p.side ? '新版未接入' : '本机未保存原版图集')
        const clips = parts.map((_,i) => p.idle ? [film.clips.breath[0]]
            : film.clips[parts.length === 1 ? key : key+i])
        if (clips.some(c => !c?.length || c.some(id => !film.frames[id]))) return p.message('动作未接入')
        p.clips = clips
        const ids = new Set(clips.flat().map(id => film.frames[id][0]))
        wanted = Array.from(ids, i => [i,pages[i]])
    } else wanted = [[0,p.art[key]]]
    if (wanted.some(([,src]) => !src)) return p.message(parts ? '图集页缺失' : action[1] + '未接入')
    try {
        await Promise.all(wanted.map(async ([i,src]) => {
            const image = new Image()
            p.images[i] = image
            image.src = src
            await image.decode()
        }))
        p.message('')
    } catch {
        p.message('图片载入失败')
    }
}

async function select(next, start = 0) {
    const ticket = ++request
    const [key,label,parts] = action = next
    loading = true
    for (const p of panes || []) {
        for (const img of Object.values(p.images)) if (!img.complete) img.removeAttribute('src')
    }
    $('#views').replaceChildren()
    $('#views').classList.toggle('art',!parts)
    compare.hidden = !parts && !hero.seated
    const previous = compare.querySelector('[value=previousIdle]')
    previous.hidden = key !== 'breath' || !hero.previousIdle
    if (previous.selected && previous.hidden) compare.value = ''
    compare.querySelector('[value=seated]').hidden = !hero.seated
    compare.querySelector('[value=seated]').textContent = hero.id === 10004 ? '悬坐初稿' : '上版悬坐'
    compare.querySelector('[value=idle]').hidden = !parts
    compare.querySelector('optgroup').hidden = !parts
    if ((!hero.seated && compare.value === 'seated') || (!parts && compare.value !== 'seated')) compare.value = ''
    compare.options[0].disabled = !hero.old.film
    if (parts && !hero.old.film && !compare.value) compare.value = String(library.mediums[0].id)
    const master = parts && library.mediums.find(m => m.id === +compare.value)
    const idle = !!parts && compare.value === 'idle' && !!hero.current.film
    const prior = previous.selected ? hero.previousIdle : compare.value === 'seated' && hero.seated
    const left = master ? pane(master,0,key !== 'breath') : idle ? pane(hero.current,0,true) : pane(prior || hero.old,0)
    panes = [left,pane(hero.current,1)]
    zoom(null)
    $('#player').hidden = !parts
    $('#pins').hidden = !parts
    $('#legend').hidden = !parts || $('#pins').getAttribute('aria-pressed') !== 'true'
    $('#keys').hidden = !parts
    $('#caption').textContent = ''
    strip = []
    $('#strip').replaceChildren()
    $('#phases').replaceChildren()
    $('#time').textContent = ''
    $('#frame').textContent = ''
    $('#seek').value = 0
    $('#seek').style.setProperty('--played','0%')
    setPlaying(playing)
    for (const [i,b] of Array.from($('#actions').children).entries()) pressed(b,hero.actions[i] === action)
    const jobs = panes.map(load)
    if (parts) {
        buildFrames(parts)
        $('#seek').max = frames.length-1
        $('#phases').textContent = label
        if (parts.length === 3) {
            const title = hero.role === 'ranged' ? '出手' : '命中'
            $('#phases').replaceChildren()
            ;['起势',title,'收势'].forEach((phase,i) => addButton($('#phases'),phase,() => seek(stops[i])))
        }
    } else frames = []
    await Promise.all(jobs)
    if (request !== ticket) return
    loading = false
    const source = panes[1].visible ? panes[1] : panes[0]
    if (parts) {
        if (source.visible) {
            fit()
            buildStrip(source)
        }
        $('#caption').textContent = master ? '共用脚底基线和战斗比例 · 左侧为'+master.name+'的待机'+(key === 'breath' ? '' : '首帧')
            : label + ' · ' + (source.visible ? '缩略图取自' + source.tag : '动作不可用')
        show(clamp(start,frames.length))
        paint()
        elapsed = frames[index].at
    } else {
        $('#caption').textContent = key !== 'stand' ? '头像按原始比例展示。' :
            prior ? left.tag + '与重绘立绘 · 两侧均按原始宽高比显示' : '原版取自招募画面，新版展示全身立绘。'
        paint()
    }
    setPlaying(playing)
    link()
}

let bounds
function fit() {
    // Stable framing for the whole clip. All coordinates are fractions of
    // the registered actor height, independent of crop and atlas resolution.
    // Share a fixed viewing window across the entire idle roster. Leave
    // headroom for the crescent and plumes when switching comparisons.
    const idle = action[0] === 'breath'
    let left = idle ? -.88 : 0, right = idle ? .85 : 0, top = idle ? -1.18 : 0, bottom = idle ? .04 : 0
    for (const p of panes) if (p.visible) {
        const {film} = p.art, h = film.height
        for (const id of p.clips.flat()) {
            const [,,,w,a,x,y] = film.frames[id]
            left = Math.min(left,-x/h)
            right = Math.max(right,(w-x)/h)
            top = Math.min(top,-y/h)
            bottom = Math.max(bottom,(a-y)/h)
        }
    }
    bounds = {left, right, top, bottom}
}
function draw(canvas,p,i,small=false) {
    const ratio = Math.min(3,window.devicePixelRatio || 1)
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio)
    if (!w || !h) return
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0,0,w,h)
    ctx.imageSmoothingQuality = 'high'
    if (!action[2]) {
        const img = p.images[0]
        const a = img.naturalWidth
        const b = p.art === hero.old && action[0] === 'stand' ? img.naturalHeight*.4-1 : img.naturalHeight
        const lines = action[0] === 'stand' && p.art.lines
        const k = lines ? Math.min(w/1150,h/1680)*1441/(lines[1]-lines[0]) :
            Math.min(w/a,h/b) * (action[0] === 'icon' ? .68 : .93)
        const y = lines ? h/2 + Math.min(w/1150,h/1680)*759 - lines[1]*k : (h-b*k)/2
        ctx.drawImage(img,0,0,a,b,(w-a*k)/2,y,a*k,b*k)
        p.info.textContent = a + ' × ' + Math.round(b)
        return
    }
    const film = p.art.film
    const id = p.idle ? film.clips.breath[0] : frames[i].ids[p.side]
    const [page,u,v,a,b,fx,fy,gx,gy,tx,ty] = film.frames[id]
    const {left,right,top,bottom} = bounds
    const k = Math.min(w/(right-left),h/(bottom-top)) * (small ? .94 : .92)
    const scale = k/film.height
    const x = w/2-(left+right)*k/2, y = h/2-(top+bottom)*k/2
    ctx.drawImage(p.images[page],u,v,a,b,x-fx*scale,y-fy*scale,a*scale,b*scale)
    if (small) return
    p.info.textContent = a + ' × ' + b
    if ($('#pins').getAttribute('aria-pressed') !== 'true') return
    ctx.lineWidth = ratio
    ctx.setLineDash([5*ratio,5*ratio])
    ctx.strokeStyle = '#c78944'
    ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()
    if (action[0] === 'breath') {
        ctx.beginPath();ctx.moveTo(0,y-k);ctx.lineTo(w,y-k);ctx.stroke()
    }
    ctx.setLineDash([])
    for (const [px,py,color] of [[fx,fy,'#cd9047'],[gx,gy,'#007f79'],[tx,ty,'#c02d22']]) {
        if (!Number.isFinite(px) || !Number.isFinite(py)) continue
        ctx.beginPath()
        ctx.arc(x+(px-fx)*scale,y+(py-fy)*scale,3.6*ratio,0,Math.PI*2)
        ctx.fillStyle = color
        ctx.strokeStyle = '#fffcf3'
        ctx.fill();ctx.stroke()
    }
}

function buildStrip(p) {
    strip = []
    const n = Math.min(frames.length,10)
    const points = new Set(stops)
    for (let j=0;j<n;j++) points.add(Math.round(j*(frames.length-1)/Math.max(1,n-1)))
    for (const i of Array.from(points).sort((a,b)=>a-b)) {
        const b = addButton($('#strip'),'',() => seek(i))
        b.title = '第 ' + (i+1) + ' 帧'
        b.innerHTML = '<canvas></canvas><span>' + digits(i+1) + '</span>'
        strip.push({b,i,p})
    }
}
function paint() {
    if (loading) return
    for (const p of panes) if (p.visible && !p.box.hidden) draw(p.canvas,p,index)
    for (const item of strip || []) if (action[2]) draw(item.b.firstChild,item.p,item.i,true)
}
function show(i) {
    index = i
    const f = frames[i]
    for (const p of panes) if (p.visible && !p.box.hidden) draw(p.canvas,p,index)
    $('#seek').value = i
    $('#seek').style.setProperty('--played', 100*i/Math.max(1,frames.length-1) + '%')
    $('#frame').textContent = digits(i+1) + ' / ' + digits(frames.length) + ' 帧'
    $('#time').textContent = clocks(f.at) + ' / ' + clocks(duration)
    for (const [j,b] of Array.from($('#phases').children).entries()) pressed(b,j === f.phase)
    for (const item of strip || []) item.b.setAttribute('aria-current',String(item.i === i))
}
function link() {
    const params = new URLSearchParams({id:hero.id,clip:action[0]})
    if (compare.value) params.set('compare',compare.value)
    if ($('#pins').getAttribute('aria-pressed') === 'true') params.set('pins','1')
    if (!playing && action[2]) params.set('frame', index+1)
    if (location.protocol !== 'file:') history.replaceState(null,'','?' + params)
}
function setPlaying(value) {
    playing = value
    epoch = performance.now()
    const toggle = $('#toggle')
    toggle.setAttribute('aria-label', playing ? '暂停' : '播放')
    toggle.querySelector('use').setAttribute('href',playing ? '#pause' : '#play')
    for (const el of [$('#prev'),$('#next'),toggle,$('#seek')]) el.disabled = loading || !frames?.length
}
function seek(i) {
    if (loading || !frames.length) return
    setPlaying(false)
    show((i + frames.length) % frames.length)
    elapsed = frames[index].at
    link()
}
function tick(t) {
    if (playing && !loading && frames.length && !document.hidden) {
        elapsed = (elapsed + Math.max(0,t - epoch)*speed) % duration
        let i = 0
        while (i+1 < frames.length && frames[i+1].show <= elapsed) i++
        if (i !== index) show(i)
    }
    epoch = t
    requestAnimationFrame(tick)
}
$('#toggle').onclick = () => {setPlaying(!playing);link()}
$('#prev').onclick = () => seek(index-1)
$('#next').onclick = () => seek(index+1)
$('#seek').oninput = e => seek(+e.target.value)
compare.onchange = () => {
    select(action,loading ? 0 : index)
}
for (const button of $('#rates').children) button.onclick = () => {
    speed = +button.dataset.speed
    for (const b of $('#rates').children) pressed(b,b === button)
}
$('#pins').onclick = e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'
    pressed(e.currentTarget,on)
    $('#legend').hidden = !on
    link()
    paint()
}
for (const button of $('.paper').children) button.onclick = () => {
    document.body.classList.toggle('dark',button === $('.paper').lastElementChild)
    for (const b of $('.paper').children) pressed(b,b === button)
}

document.addEventListener('keydown',e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target === compare) return
    if (e.key === 'Escape' && focus != null) zoom(null)
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const list = heroes.filter(h => includeAll || h.current.film)
        choose(list[(list.indexOf(hero)+list.length+(e.key === 'ArrowDown' ? 1 : -1)) % list.length])
    } else if (!loading && frames.length && e.key === ' ') $('#toggle').click()
    else if (!loading && frames.length && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) seek(index+(e.key === 'ArrowLeft' ? -1 : 1))
    else return
    e.preventDefault()
})
document.addEventListener('visibilitychange',()=>{epoch = performance.now()})
new ResizeObserver(paint).observe($('#views'))
if (query.get('pins') === '1') {
    pressed($('#pins'),true)
    $('#legend').hidden = false
}
choose(hero,query.get('clip') || 'breath')
requestAnimationFrame(tick)

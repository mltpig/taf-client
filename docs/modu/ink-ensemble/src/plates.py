"""Exercise the local native-cel inspector and range-based replay seeking."""
from playwright.sync_api import sync_playwright
import os,sys
from pathlib import Path
base='http://127.0.0.1:19928/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport={'width':1220,'height':802})
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)[:240]))
    p.goto(base+'plates.html#altar')
    p.wait_for_function('window.draw&&document.querySelector("#title").textContent.includes("三轮")')
    p.evaluate("step(29)")
    if len(sys.argv)>1:p.screenshot(path=str(Path(sys.argv[1])/'plates.png'))
    report=p.evaluate("""async()=>{
        let samples=0,errors=0
        for(let i=0;i<entries.length;i++){
           await choose(i);play(false)
           for(let k=0;k<clip.ms.length;k++){
              step(k)
              if(!q('#check').textContent.endsWith('　0 像素'))errors++
              samples++
           }
        }
        return [entries.length,samples,errors]
    }""")
    print('sets, frames, mismatches',report,flush=True)
    assert report==[28,1355,0]
    p.click('#mask');p.click('#prev');p.click('#dark')
    p.goto(base+'#10029')
    p.wait_for_function("document.querySelector('video').readyState>2")
    state=p.evaluate("""async()=>{
        const video=document.querySelector('video');video.pause()
        await new Promise(r=>{video.addEventListener('seeked',r,{once:true});video.currentTime=1.25})
        return [video.currentTime,document.querySelector('#hero').textContent]
    }""")
    assert abs(state[0]-1.25)<.01 and '棠惊蛰' in state[1],state
    assert not errors,errors[:2]
    print('localhost seek',state)
    if len(sys.argv)>1:p.screenshot(path=str(Path(sys.argv[1])/'duo.png'))
    browser.close()

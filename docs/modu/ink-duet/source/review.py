"""Smoke test the local review player and decode all deliverables."""
from pathlib import Path
import os,tempfile,subprocess,re
from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
cache=Path(os.getenv('INK_CAPTURE',tempfile.mkdtemp()))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--autoplay-policy=no-user-gesture-required'])
    page=b.new_page(viewport={'width':1250,'height':790})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:200]))
    page.goto(os.getenv('REVIEW_URL',(root/'index.html').as_uri()))
    page.wait_for_function("video.currentTime>.05 && !video.paused")
    page.click('button[data-rate=".25"]')
    page.click('button[data-id="1"]')
    page.wait_for_function("video.currentTime>.05 && video.playbackRate===.25")
    page.get_by_text('同时命中',exact=True).click()
    page.wait_for_function("!video.seeking && video.paused && Math.abs(video.currentTime-.75)<.01")
    page.screenshot(path=str(cache/'pair.png'))
    page.keyboard.press('ArrowRight')
    page.wait_for_function("!video.seeking && range.value==='46'")
    page.click('button[data-mode="paint"]')
    page.set_viewport_size({'width':390,'height':844})
    page.click('button[data-id="0"]')
    page.wait_for_function("video.currentTime>.05 && video.playbackRate===.25")
    page.get_by_text('第三轮',exact=True).click()
    page.wait_for_function("!video.seeking && range.value==='87' && Math.abs(video.currentTime-1.45)<.01")
    assert page.evaluate("document.body.scrollWidth<=390")
    page.screenshot(path=str(cache/'mobile.png'))
    page.click('button[data-mode="old"]')
    page.keyboard.press('Space')
    page.wait_for_function("video.currentTime>1.46 && !video.paused")
    assert not errors,errors[:2]
    b.close()
    print('file playback, both skills, views, keyframes, mobile, keyboard OK',flush=True)
for name,expected in [('fire.mp4',150),('thunder.mp4',93),('duet.mp4',729),('duet.gif',81)]:
    x=subprocess.run([get_ffmpeg_exe(),'-v','error','-progress','pipe:1','-i',str(root/name),'-f','null','-'],check=True,capture_output=True,text=True)
    actual=int(re.findall(r'^frame=(\d+)',x.stdout,re.M)[-1])
    print(name,actual,flush=True)
    assert not x.stderr and actual==expected,(name,actual,expected,x.stderr[:120])

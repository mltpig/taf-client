"""Full-canvas capture from the latest integration build, at battle speed."""
from compare import *
def main():
    global run
    import compare
    compare.run=run.replace('scratch.width=820;scratch.height=450','scratch.width=c.width;scratch.height=c.height').replace('ctx.drawImage(c,0,c.height*.19,c.width*820/1200,c.height*.6,0,0,820,450)','ctx.drawImage(c,0,0)')
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        for scene in range(4):
            dest=cache/f'after{scene}.json'
            if dest.exists():continue
            result=capture(browser,'after',scene,True)
            dest.write_text(json.dumps(result))
        browser.close()
    ff=get_ffmpeg_exe()
    cuts=[]
    for scene in range(4):
        model=json.loads((cache/f'after{scene}.json').read_text())
        mix=np.zeros(frames*400)
        for idx,key,gain in model['clips']:
            with wave.open(str(out.parents[2]/'assets/resources/inkFx/foley'/(key+'.wav')),'rb') as f:
                samples=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2')
                part=mix[idx*400:idx*400+len(samples)]
                part+=samples[:len(part)]*gain
        mix[-750:]*=np.linspace(1,0,750)
        with wave.open(str(cache/'live.wav'),'wb') as f:
            f.setparams((1,2,24000,0,'NONE',''))
            f.writeframes(np.int16(np.tanh(mix/24000)*28500).tobytes())
        clip=cache/f'live{scene}.mp4'
        subprocess.run([ff,'-hide_banner','-loglevel','error','-y','-framerate','60','-i',str(cache/f'after{scene}-%03d.jpg'),
            '-i',str(cache/'live.wav'),'-c:v','libx264','-crf','18','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k',str(clip)],check=True)
        cuts.append("file '"+str(clip)+"'")
    (cache/'live.txt').write_text('\n'.join(cuts))
    subprocess.run([ff,'-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(cache/'live.txt'),
        '-c','copy','-movflags','+faststart',str(out/'realtime.mp4')],check=True)
if __name__=='__main__':main()

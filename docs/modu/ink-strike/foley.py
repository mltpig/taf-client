"""Original short Foley, no sampled audio. Run from repository root with numpy."""
from pathlib import Path
from uuid import uuid4
import json,wave
import numpy as np

rate=24000
out=Path('assets/resources/inkFx/foley')
out.mkdir(exist_ok=True)
def meta(path,template,**props):
    dest=Path(str(path)+'.meta')
    values=json.loads((dest if dest.exists() else Path(template)).read_text())
    if not dest.exists(): values['uuid']=str(uuid4())
    values.update(props)
    dest.write_text(json.dumps(values,indent=2))
meta(out,'assets/resources/inkFx.meta')
rng=np.random.default_rng(1287)
def clip(name,length,*layers):
    n=round(length*rate)
    t=np.arange(n)/rate
    signal=np.zeros(n)
    for delay,attack,decay,hz,end,amp,noise in layers:
        u=np.maximum(0,t-delay)
        env=(1-np.exp(-u/attack))*np.exp(-u/decay)
        freq=end+(hz-end)*np.exp(-u/(decay*.39))
        if noise:
            # Exponentially swept band of filtered air.
            phase=np.cumsum(freq)*2*np.pi/rate
            raw=rng.normal(0,1,n)
            smooth=np.convolve(raw,np.hanning(noise),'same')/np.sqrt(noise)
            source=smooth*np.cos(phase)
        else:
            source=np.sin(2*np.pi*np.cumsum(freq)/rate)
        signal+=source*env*amp
    signal*=np.minimum(1,(length-t)/.015)
    pcm=np.int16(np.tanh(signal)*26500)
    path=out/(name+'.wav')
    with wave.open(str(path),'wb') as f:
        f.setparams((1,2,rate,0,'NONE',''))
        f.writeframes(pcm.astype('<i2').tobytes())
    meta(path,'assets/resources/music/sound/100011ls.mp3.meta',duration=length)
def bell(freq,gain,duration,delay=0):
    return [(delay,.0015,duration,freq*m*1.004,freq*m,gain*v,0)
            for m,v in [(1,1),(2.04,.44),(3.63,.19)]]
def drum(freq,gain,delay=0):
    return [(delay,.001,.062,3*freq,freq,gain,0),(delay,.0006,.023,1600,330,gain,11)]
def air(hz,duration,gain,delay=0):
    return [(delay,.013,duration,hz,hz*.22,gain,29),(delay,.006,duration*.54,2.6*hz,hz*.68,gain*.63,9)]
clip('draw',.31,*air(1720,.08,1.13),*bell(1160,.22,.075,.011))
clip('unsheathe',.48,*air(2360,.09,1.1),*bell(784,.35,.116,.016),*air(1280,.08,1,.075))
clip('string',.28,*air(1870,.071,.92),*drum(190,.58),(.002,.001,.057,685,328,.33,0),(.023,.002,.062,978,467,.16,0))
clip('plume',.4,*air(3150,.1,.77),*bell(1175,.23,.08),*bell(1568,.22,.079,.042))
clip('crack',.24,*drum(178,.53),*bell(1760,.2,.05),*bell(2350,.17,.043,.018),*air(3630,.04,.49))
clip('chime',.29,*drum(160,.54),*bell(1568,.21,.059),*bell(2093,.13,.061,.02))
clip('slice',.23,*air(2820,.04,1.08),*drum(125,.57),*bell(1318,.14,.049,.015))
clip('wood',.15,*drum(225,.56),*bell(575,.22,.033))
clip('stroke',.17,*drum(153,.44),*air(1900,.037,.47))
clip('smash',.32,*drum(78,1.1),*air(1060,.062,.95),*bell(392,.19,.091))
clip('gong',.72,*drum(72,.91),*bell(196,.45,.18),*bell(299,.25,.168),*air(1840,.095,.8,.03))
clip('land',.26,*drum(85,.89),*bell(490,.19,.058,.008),*air(1140,.05,.71))

"""Pack imagegen RGBA sheets. Run from project root with Pillow, numpy, scipy and rectpack."""
from pathlib import Path
import loom,angles,sys,shadow_cels
from PIL import Image,ImageDraw,ImageFilter,ImageChops
import numpy as np
import scipy.ndimage as nd
import json,uuid,math
src=Path(__file__).parent
resources=Path('assets/resources')
scripts=Path('assets/scripts/app/model/hero')
def table(name):return json.loads((resources/('json/static_'+name+'.json')).read_text())
heroes=list(map(int,table('hero')))
monsters=list(map(int,table('monster')))
sheets={
 'lanterns':[50000,90000,'guardian',80001,80002,80003,50001,50002,50003],
 'shoal':monsters[4:16],'abyss':monsters[16:19]+monsters[20:29],'seals':monsters[29:],
 'rewards':[14001]+list(range(16001,16011))+['ad'+str(i) for i in range(1,6)],
 'mounts':['moon','shard','seal','plate'],
 }
images={}
origin={}
def cut(name,keys):
 im=Image.open(src/(name+'.png')).convert('RGBA')
 w,h=im.size
 c={9:3,6:3,4:2}.get(len(keys),4); r=len(keys)//c
 alpha=np.array(im.getchannel('A'))
 L,num=nd.label(alpha>65,structure=np.ones((3,3)))
 bins=np.bincount(L.ravel())
 owner=np.zeros(num+1,dtype=int)
 for i,(y,x) in enumerate(nd.find_objects(L),1):
  if bins[i]<30:continue
  if name=='seals' and y.start>345*h/540 and y.stop<365*h/540 and bins[i]<300:continue
  owner[i]=1+int((x.start+x.stop)*c/2/w)+c*int((y.start+y.stop)*r/2/h)
 owner=owner[L]
 # Restore soft edges from the same sheet around the connected shapes.
 near=nd.distance_transform_edt(owner==0,return_distances=False,return_indices=True)
 labels=owner[tuple(near)]
 for j,key in enumerate(keys):
  mask=Image.fromarray(np.where((labels==j+1)&(alpha>6),alpha,0))
  rect=mask.point(lambda x:255 if x>60 else 0).getbbox()
  a=im.crop(rect);a.putalpha(mask.crop(rect))
  images[key]=a
  origin[key]=name+'#'+str(j+1)
for n,keys in sheets.items():
 if (src/(n+'.png')).exists():cut(n,keys)
images['lord']=Image.open(src/'keeper.png').convert('RGBA')
origin['lord']='keeper#1'
def contact(keys,f):
 out=Image.new('RGB',(8*120,math.ceil(len(keys)/8)*120),'#edcf9d')
 d=ImageDraw.Draw(out)
 for i,k in enumerate(keys):
  a=images[k].copy();a.thumbnail((100,100))
  x=i%8*120;y=i//8*120
  out.paste(a,(x+(100-a.width)//2,y+(100-a.height)//2),a)
  d.text((x,y+100),str(k),'black')
 out.save(src/f)
loom.prepare(cut,heroes,images,origin)
bosses=[k for k in monsters if table('monster')[str(k)]['type']==3]
assert list(loom.procession)==monsters
# The low, chain-backed crocodile has a separate panoramic source.
cut('ivory1',bosses[:8])
cut('ivory2',['unusedCrocodile',*bosses[9:],'umbrella','rat','guard'])
crocodile=Image.open(src/'shade-river.png').convert('RGBA')
images[90042]=crocodile.crop(crocodile.getchannel('A').point(lambda v:255 if v>60 else 0).getbbox())
origin[90042]='shade-river#1'
for i in heroes:
 images[100000+i]=images[i]
 origin[100000+i]=origin[i]
small_only='--small-only' in sys.argv or '--night-icons' in sys.argv
portrait_ids={int(arg) for arg in sys.argv[1:] if arg.isdigit()} if '--night-icons' in sys.argv else set()
assert portrait_ids.issubset(shadow_cels.cues)

def uid(key):return str(uuid.uuid5(uuid.NAMESPACE_URL,'modu/inkCast/'+key))
def save(p,data):p.write_text(json.dumps(data,ensure_ascii=False,indent=2))
def place(dest,sub,w,h,x=.5,y=.5):
 scale=min(w*dest.width/sub.width,h*dest.height/sub.height)
 a=sub.resize((round(scale*sub.width),round(scale*sub.height)),Image.Resampling.LANCZOS)
 dest.alpha_composite(a,(round(dest.width*x-a.width/2),round(dest.height*y-a.height/2)))
def portrait(key,back):
 a=images[key]; m=Image.new('RGBA',(400,400))
 if back:
  place(m,images[back],1,1)
 if back=='shard' or back=='moon':
  # Clip to the actual AI paper edge to keep the broken chip and the moon intact.
  portrait=Image.new('RGBA',m.size)
  if key in heroes:a=loom.portrait(key,a)
  mask=Image.new('RGBA',m.size)
  if back=='moon':
   place(mask,images[back],.92,.92,.50,.498)
   place(portrait,a,1.08,1.08,.50,.465)
  else:
   place(mask,images[back],.89,.89,.50,.49)
   place(portrait,a,.86,.86,.5,.415)
  portrait.putalpha(ImageChops.multiply(portrait.getchannel('A'),mask.getchannel('A')))
  m.alpha_composite(portrait)
 elif back=='plate':place(m,a,.87,.74,.5,.44)
 elif back=='seal':place(m,a,.84,.85)
 else:place(m,a,.99,.99)
 return m
def texture(p,im,atlas=False):
 p.parent.mkdir(exist_ok=True)
 meta=Path(str(p)+'.meta')
 template=resources/'icon/prop/14001.png.meta'
 if meta.exists():m=json.loads(meta.read_text())
 else:
  m=json.loads(template.read_text())
  m['uuid']=uid(str(p));sub=next(iter(m['subMetas'].values()))
  sub.update(uuid=uid(str(p)+'frame'),rawTextureUuid=m['uuid'])
  m['subMetas']={p.stem:sub}
 w,h=im.size
 m.update(width=w,height=h)
 if atlas:m.update(packable=False,platformSettings={},genMipmaps=p.name.endswith('_tex.png'))
 m['subMetas'][p.stem].update(width=w,height=h,rawWidth=w,rawHeight=h,trimX=0,trimY=0,offsetX=0,offsetY=0,trimType='none')
 im.save(p); save(meta,m)
if not small_only:angles.bake(loom,resources,images,origin,uid,texture,heroes)
if "--heroes-only" in sys.argv:sys.exit(0)
drawings=shadow_cels.prepare(images,origin)
if '--night-icons' not in sys.argv:
 foes=loom.bake_monsters(resources,images,origin,uid,texture,monsters,bosses,drawings)
if '--small-only' not in sys.argv and '--cast-only' not in sys.argv:
 for key in drawings:
  file=src/f'night/frames/{key}.png'
  if not file.exists():continue
  plate=Image.open(file).convert('RGBA')
  n=plate.width//4
  profile=plate.crop((n,0,2*n,n))
  images[key]=profile.crop(profile.getchannel('A').getbbox())
 contact(heroes+monsters+['lord'],'layout.png')
if '--cast-only' not in sys.argv and '--small-only' not in sys.argv:
 manifest=json.loads((src/'icons.json').read_text()) if small_only else {}
 refs=json.loads((src/'original.json').read_text())
 def icon(group,name,key,back=None,size=100):
  if small_only and key not in drawings:return
  if portrait_ids and key not in portrait_ids:return
  p=resources/'icon'/group/(str(name)+'.png')
  texture(p,portrait(key,back).resize((size,size),Image.Resampling.LANCZOS))
  manifest[str(p)]=[origin[key],origin.get(back,''),key]
 for k in heroes:icon('hero','hero'+str(k),k,'moon')
 for n,k in zip([100030,100031,100032,10040,10060],[10001,10002,10010,10017,10019]):icon('hero','hero'+str(n),k)
 for i,x in table('item').items():
  if x['type']==5 and x['id']!=15015:icon('prop',i,int(json.loads(x['value'])[0]),'shard',120)
 if not small_only:texture(resources/'inkCast/15015.png',portrait('shard',None).resize((120,120),Image.Resampling.LANCZOS))
 for k in sheets['rewards']:icon('prop',k,k,size=88 if isinstance(k,str) else 120)
 icon('prop','prop',16002,'plate',192)
 icon('lord','lord','lord',size=120)
 for k,d in table('monster').items():
  if int(k) not in [90061,90062,90081,90082]:
   icon('monster',d['res'],int(k),None if int(k) in [50000,90000] else 'seal',96)
 for i,k in enumerate([90061,90062,90081,90082,90052,90072,50053]):
  icon('monster','monster'+str(10004+i),k)
 for i,k in enumerate([50003,50013,50023,50033,50043,50053],1):icon('monster','s'+str(i),k,'seal',212)
 # Map seals keep the hand-painted ink portraits. Live echoes use the hero armature.
 cut('echo1',['seal'+str(k) for k in heroes[:16]])
 for i,k in enumerate([90002,'seal10001',90013,90032,90042,'seal10010',90062,90072,90082],2):icon('monster','ss'+str(i),k,'seal',212)
 icon('monster','s10',90052,'seal',212)
 assert not set(refs)-set(manifest),set(refs)-set(manifest)
 save(src/'icons.json',manifest)
 preview=Image.new('RGB',(960,1040),'#385652')
 for i,k in enumerate(manifest):
  b=Image.open(k);b.thumbnail((76,76));preview.paste(b,(80*(i%12),80*(i//12)),b)
 preview.save(src/'avatars.png')

if '--night-icons' in sys.argv:sys.exit(0)

def joints(i):
 if i=='lord':return [('lamp',76,37,[(74,0),(101,0),(101,101),(74,101)])]
 return []

# Bone table and one shared texture. Extra 2 px at edges isolate bilinear samples.
pieces=[]; data={k:[v['width'],v['height']] for k,v in foes.items()}
def pack(i):
 a=images[i]
 high=i=='lord'
 dim=208 if high else 136
 ratio=dim/max(a.size);w,h=round(a.width*ratio),round(a.height*ratio)
 a=a.resize((w,h),Image.Resampling.LANCZOS)
 base=a.copy()
 parts=[]
 for name,x,y,polygon in joints(i):
  mask=Image.new('L',(w,h));ImageDraw.Draw(mask).polygon([(u*w/100,v*h/100) for u,v in polygon],fill=255)
  part=a.copy()
  part.putalpha(ImageChops.multiply(a.getchannel('A'),mask))
  base.putalpha(ImageChops.subtract(base.getchannel('A'),mask.filter(ImageFilter.MinFilter(5))))
  parts.append((name,x,y,part))
 data[i]=[w,h]
 for name,x,y,p in [('body',50,50,base)]+parts:
  rect=p.getbbox()
  if rect is None:continue
  crop=p.crop(rect)
  spec=[name,0,0,*crop.size,rect[0],rect[1],round(x*w/100),round(y*h/100)]
  data[i].append(spec);pieces.append((spec,crop))
for key in [80001,80002,80003,'lord']:pack(key)
out=Image.new('RGBA',(512,512))
from rectpack import newPacker
packer=newPacker(rotation=False)
packer.add_bin(512,512)
for j,(spec,p) in enumerate(pieces):packer.add_rect(p.width+4,p.height+4,rid=j)
packer.pack()
assert len(packer.rect_list())==len(pieces)
for _,x,y,w,h,j in packer.rect_list():
 spec,p=pieces[j]
 spec[1:3]=[x+2,y+2];out.paste(p,(x+2,y+2))
if not small_only:texture(resources/'inkCast/troupe.png',out,True)
folder=json.loads((resources/'icon/hero.meta').read_text());folder['uuid']=uid('folder')
if not small_only:save(resources/'inkCast.meta',folder)
for n in ['InkCast','InkBones','InkGesture']:
 m=json.loads((scripts/'HeroActor.ts.meta').read_text());m['uuid']=uid(n)
 if not small_only:save(scripts/(n+'.ts.meta'),m)
(scripts/'InkBones.ts').write_text('// Generated by docs/modu/cast/slice.py. Width, height, then (non-DragonBones props only) [part, u, v, w, h, x, y, pivotX, pivotY].\nexport const inkBones: {[id: string]: any[]} = {\n'+''.join('    "'+str(k)+'": '+json.dumps(v)+',\n' for k,v in data.items())+'}\n\nexport const inkFoes: {[id: string]: number} = '+json.dumps({k:v['group'] for k,v in foes.items()},indent=4)+'\n' )
save(src/'cast.json',{k:origin[k] for k in [*data,*heroes,*[100000+i for i in heroes]]})

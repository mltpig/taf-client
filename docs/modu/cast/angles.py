"""Three-angle cut sheets for the DragonBones puppet assembly. Positions in crop coordinates."""
from pathlib import Path
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFilter
home=Path(__file__).parent
def extract(key):
 pic=Image.open(home/f'views/turn{key}.png').convert('RGBA')
 w,h=pic.size
 a=np.asarray(pic.getchannel('A'))
 labels,_=ndimage.label(a>92,np.ones((3,3)))
 count=np.bincount(labels.ravel())
 clusters=[]
 for j,(ys,xs) in enumerate(ndimage.find_objects(labels),1):
  if count[j]>=28:clusters.append((j,xs.start,xs.stop,ys.start,ys.stop))
 primary=sorted(sorted(clusters,key=lambda r:count[r[0]],reverse=True)[:3],key=lambda r:r[1])
 centers=np.array([(x0+x1)/2 for _,x0,x1,_,_ in primary])
 which=np.zeros(len(count),np.uint8)
 for j,x0,x1,_,_ in clusters:
  which[j]=1+np.argmin(abs(centers-(x0+x1)*.5))
 group=which[labels]
 gap,index=ndimage.distance_transform_edt(group==0,return_indices=True)
 near=group[tuple(index)]
 for k in range(3):
  mask=Image.fromarray(np.where((near==k+1)&(gap<4)&(a>16),a,0))
  area=mask.point(lambda p:255 if p>90 else 0).getbbox()
  cell=pic.crop(area);cell.putalpha(mask.crop(area))
  yield cell

if __name__=='__main__':
 import sys
 out=Path(sys.argv[1])
 out.mkdir(parents=True,exist_ok=True)
 ids=[i for i in range(10001,10034) if i!=10014]
 for n in range(8):
  grid=Image.new('RGB',(3*220,4*232),'#efdaac')
  d=ImageDraw.Draw(grid)
  for j,key in enumerate(ids[4*n:4*(n+1)]):
   if not (home/f'views/turn{key}.png').exists():continue
   for k,sub in enumerate(extract(key)):
    x=k*220;y=j*232
    sub.save(out/f'{key}-{k}.png')
    sprite=sub.resize((210,210));grid.paste(sprite,(x,y),sprite)
    for i in range(1,10):
     for m in range(1,10):d.ellipse((x+i*21-1,y+m*21-1,x+i*21+1,y+m*21+1),'#d77074')
    d.text((x,y+211),str(key)+' '+str(k)+'   '+str(sub.size),'#39271e')
  grid.save(out/f'grid{n}.png')

import json, math
import handwork
from rectpack import newPacker
from scipy.spatial import Delaunay

def registration():
 rows={}
 for line in (home/'turns.txt').read_text().splitlines():
  if not line or line.startswith('#'):continue
  if line.isdigit():
   key=int(line);rows[key]=[]
  else:
   row=np.array([[int(t[:2]),int(t[2:])] for t in line.split()])*.01
   assert len(row) in [10,11]
   rows[key].append(row)
 assert len(rows)==32 and all(len(row)==3 for row in rows.values())
 return rows

# Separate skin slots. Prop follows the grip; empty-handed performers use that
# bone for their leading fingertips. Edges are shared between all six surfaces.
PAPER=('Body','Head','Spare','Arm','Panel','Hand')
def outlines():
 rows={}
 for line in (home/'cuts.txt').read_text().splitlines():
  if not line or line.startswith('#'):continue
  if line.isdigit():
   key=int(line);rows[key]=[]
  else:
   rows[key].append([np.array([[int(t[:2]),int(t[2:])] for t in points.split()])*.01
                     for points in line.split('|')])
 assert len(rows)==32 and all(len(row)==3 for row in rows.values())
 return rows
patterns=outlines()

def bind_view(key,v,marks,image,bones,dim,pixels,rest):
 prefix=f'v{v}_'
 size=np.array(image.size,dtype=float)
 size=np.rint(size*pixels/max(size)).astype(int)
 pic=image.resize(tuple(size),Image.Resampling.LANCZOS)
 alpha=np.asarray(pic.getchannel('A'))
 hip,face,shoulder,elbow,wrist,tip,spare,hair,cuff,item,*tail=marks*size
 chest=.6*face+.4*hip
 neck=.75*face+.25*hip
 grip=.53*wrist+.47*tip
 direction=tip-wrist
 perp=np.array([-direction[1],direction[0]])/max(1,np.linalg.norm(direction))
 if (elbow-wrist)@perp<0:perp=-perp
 thumb=grip+.027*pixels*perp
 hem=np.array([hip[0],size[1]*.98])
 scale=min(rest[1]/size[1],1.09*dim/size[0])
 center=size*.5
 origin=np.array([np.clip((rest[0]-hip[0]*scale)*.56,-.08*dim,.08*dim),.5*(rest[1]-size[1]*scale)])
 world=lambda p:(p-center)*scale+origin
 refs={'root':np.zeros(2)}
 segments=[]
 def link(name,parent,a,b,slot,bias=1):
  index=len(bones)
  tag=prefix+name
  p=world(a);q=world(b)
  parent=prefix+parent if parent else 'root'
  delta=p-refs[parent]
  refs[tag]=p
  bones.append(dict(name=tag,parent=parent,length=round(float(np.linalg.norm(q-p)),3),
    transform=dict(x=round(float(delta[0]),3),y=round(float(delta[1]),3))))
  segments.append((index,a,b,slot,bias))
 link('Hip',None,hip,chest,0)
 link('Chest','Hip',chest,neck,0)
 link('Hem','Hip',hip,hem,0,.83)
 link('Head','Chest',neck,face,1,.60)
 link('Hair','Head',face,hair,1,1.62)
 link('Spare','Chest',.43*chest+.57*spare,spare,2,1.35)
 link('Shoulder','Chest',shoulder,elbow,3,.88)
 link('Elbow','Shoulder',elbow,wrist,3,.81)
 link('Sleeve','Elbow',elbow,cuff,4,1.17)
 link('Wrist','Elbow',wrist,grip,5,.51)
 link('Index','Wrist',grip,tip,5,.62)
 link('Thumb','Wrist',wrist+.33*direction,thumb,5,.60)
 link('Prop','Wrist',grip,item,5,1.3)
 if tail:segments.append((len(bones)-1,grip,tail[0],5,1.3))

 def distances(points):
  columns=[]
  for idx,a,b,slot,bias in segments:
   vec=b-a;d=points-a
   t=np.clip((d@vec)/max(1,vec@vec),0,1)
   columns.append(np.sum((d-t[:,None]*vec)**2,axis=1)*bias)
  if tail:columns[-2:]=[np.minimum(*columns[-2:])]
  return np.array(columns).T

 # Local refinement is tied to the foreshortening of the painted hand. Shared
 # triangles are cropped into separate textures with a small seam allowance.
 xs,ys=[np.linspace(0,n,1+max(4,round(n/pixels*9))) for n in size]
 lattice=np.stack(np.meshgrid(xs,ys),axis=-1).reshape(-1,2)
 extras=[hip,face,shoulder,elbow,wrist,tip,grip,thumb,spare,hair,cuff,item,
         wrist+.33*direction,grip+.3*direction,grip-.3*direction]
 for joint in (wrist,grip,tip):
  extras.extend([joint+.038*pixels*perp,joint-.038*pixels*perp])
 sites=np.unique(np.round(np.vstack([lattice,np.clip(extras,0,size)]),3),axis=0)
 triangulation=Delaunay(sites)
 y,x=np.nonzero(alpha>4)
 samples=np.c_[x+.5,y+.5]
 closest=distances(samples)
 def polygon(points):
  points=np.asarray(points)
  cut=Image.new('L',tuple(size))
  vertices=np.where(points>=.99,size,points*size).astype(int)
  ImageDraw.Draw(cut).polygon([tuple(p) for p in vertices],fill=255)
  return np.asarray(cut)[y,x]>0
 # Leading hands and implements are cut independently. The second hand can
 # be hidden behind a sleeve, so retain that side's visible cuff in its slot.
 panel,*hand=patterns[key][v]
 region=np.array([0,0,0,1,1,2,3,3,3])[np.argmin(closest[:,:9],axis=1)]
 region[(samples[:,1]<neck[1])&(np.abs(samples[:,0]-face[0])<pixels*.17)]=1
 if key in (10002,10010,10023):region[samples[:,1]<.188*size[1]]=1
 if key==10010:
  # The hat is wider than the shoulders. The knotted tip of the near
  # sleeve sits across a raised knee, so cut above the knee in every view.
  region[(region==3)&(samples[:,1]>.45*size[1])]=0
  region[polygon([np.array([int(x[:2]),int(x[2:])])*.01 for x in
   ['6522 7729 7842 6844','5728 8321 8335 6339','5927 8526 8636 6737'][v].split()])]=3
 region[(region==2)&(np.linalg.norm(samples-spare,axis=1)>.095*pixels)]=0
 region[polygon(panel)]=4
 if key==10017 and v==1:
  region[(samples[:,0]>.81*size[0]) & (samples[:,1]<.51*size[1])]=4
 region[np.linalg.norm(samples-spare,axis=1)<.032*pixels]=2
 if hand:palm=polygon(hand[0])
 else:
  delta=samples-wrist
  u=np.clip((delta@direction)/max(1,direction@direction),0,1)
  radius=max(.028*pixels,min(.043*pixels,np.linalg.norm(direction)*.39))
  palm=np.linalg.norm(delta-u[:,None]*direction,axis=1)<radius
 region[palm]=5
 # Reassign disconnected specks near another cut, without erasing small
 # separated ornaments, needles or the two ends of a long implement.
 for layer in (1,2,3,5):
  field=np.zeros_like(alpha)
  field[y[region==layer],x[region==layer]]=1
  groups,_=ndimage.label(ndimage.maximum_filter(field,size=5),np.ones((3,3)))
  n=np.bincount(groups.flatten())
  if len(n)>2:
   tiny=n[groups[y,x]]<max(n[1:])*(.055 if layer!=5 else .12)
   region[(region==layer)&tiny]=0
 # If an arm is covered, its cut follows the nearest painted cuff.
 for index in range(6):
  if np.sum(region==index)<8:
   fit=np.min(closest[:,[n for n,s in enumerate(segments[:closest.shape[1]]) if s[3]==index]],axis=1)
   region[np.argsort(fit)[:18]]=index
 d=distances(sites)
 near=np.argsort(d,axis=1)[:,:3]
 values=np.take_along_axis(d,near,axis=1)
 palmDistance=np.minimum.reduce([np.linalg.norm(sites-p,axis=1) for p in (wrist,tip,grip)])
 radius=np.clip(.022*pixels+.32*palmDistance,.019*pixels,.114*pixels)
 weights=np.exp(-(values-values[:,:1])/(radius[:,None]**2+.13*values[:,:1]))
 weights[weights<.068]=0
 weights/=weights.sum(axis=1,keepdims=True)
 keys=np.array([s[0] for s in segments])[near]
 # Locate every painted pixel, including slivers of the prop crossing thin cells.
 faces=triangulation.simplices
 faceAt=triangulation.find_simplex(samples)
 assert min(faceAt)>=0
 result=[]
 for index,name in enumerate(PAPER):
  submask=np.zeros_like(alpha)
  submask[y[region==index],x[region==index]]=255
  submask=ndimage.maximum_filter(submask,size=5)
  cover=submask[y,x]>0
  assert np.sum(cover)>32,(key,v,name)
  kept=faces[np.unique(faceAt[cover])]
  # Include unpainted subpixel triangles between occupied cells near the fingers.
  ctr=sites[faces].mean(axis=1).astype(int)
  tiny=faces[(submask[ctr[:,1],ctr[:,0]]>0)&(alpha[ctr[:,1],ctr[:,0]]>0)]
  used,remap=np.unique(np.unique(np.vstack([kept,tiny]),axis=0).flatten(),return_inverse=True)
  points=sites[used]
  a=np.floor(points.min(axis=0)).astype(int)
  b=np.ceil(points.max(axis=0)).astype(int)
  crop=tuple([*a,*b])
  texture=pic.crop(crop)
  texture.putalpha(Image.fromarray(np.minimum(submask,alpha)).crop(crop))
  # Keep RGB just past the antialias edge, clear distant invisible texels.
  keep=texture.getchannel('A').filter(ImageFilter.MaxFilter(5)).point(lambda a:255 if a else 0)
  texture=Image.composite(texture,Image.new('RGBA',texture.size),keep)
  influences=[];bonePose=[]
  for ns,ws in zip(keys[used],weights[used]):
   influences.append(int(np.sum(ws>0)))
   for n,w in zip(ns,ws):
    if w:influences.extend([int(n),round(float(w),5)])
  for n in sorted(set(keys[used][weights[used]>0])):
   bonePose.extend([int(n),1,0,0,1,*np.round(refs[bones[n]['name']],3)])
  mesh=dict(name=f'h{key}_{prefix}{name}',type='mesh',width=texture.width,height=texture.height,
      vertices=np.round(world(points),3).flatten().tolist(),
      uvs=np.round((points-a)/(b-a),6).flatten().tolist(),triangles=remap.flatten().tolist(),
      weights=influences,slotPose=[1,0,0,1,0,0],bonePose=bonePose)
  result.append((mesh,texture))
 return result

direction={'F':0,'S':1,'B':2}
staging={}
for line in (home/'phrasing.txt').read_text().splitlines():
 if not line or line.startswith('#'):continue
 key,normal,returnCut,a,b,fabric,*beats=line.split()
 staging[int(key)]=(direction[normal],direction[returnCut],int(a),int(b),int(fabric),
                    [(int(f[:-1]),direction[f[-1]]) for f in beats])

def cues(key,move):
 mode=move['name'];total=move['duration']
 normal,second,*_,steps=staging[key]
 if mode=='cast':return [(0,-1),*steps,(total-2,-1)]
 if mode in ('strike','returnCut'):
  return [(0,-1),(2,normal if mode=='strike' else second),(total-2,-1)]
 return [(0,-1)]

def score_turns(key,move,score,slots,ctrl):
 total=move['duration']
 times=cues(key,move)
 assert all(a[0]<b[0] for a,b in zip(times,times[1:])),(key,times)
 move['slot']=[]
 for slot in slots:
  new=slot['name'].startswith('turn')
  frames=[]
  for j,(t,v) in enumerate(times):
   length=(times[j+1][0] if j+1<len(times) else total)-t
   value=v if new else (0 if v==-1 else -1)
   if frames and frames[-1]['value']==value:frames[-1]['duration']+=length
   else:frames.append(dict(duration=length,value=value))
  move['slot'].append(dict(name=slot['name'],displayFrame=frames))
 if len(times)==1:return
 # Bake only the active interval of each set of joints. Concurrent controls
 # hold the matching hand, torso and hem together at each display change.
 lines=handwork.cast(key,ctrl,score['mark'])
 frames=handwork.scripts[key][1]
 rigid=key in (10001,10002,10005,10007,10011,10013,10015,10017,10018,10019,10020,10030,10031)
 gain=1 if move['name']=='cast' else .73
 _,_,lift,bend,fabric,_=staging[key]
 for v in {v for _,v in times if v>=0}:
  spans=[(t,times[i+1][0]) for i,(t,n) in enumerate(times) if n==v]
  data={}
  for start,end in spans:
   for frame in range(start,end+1):
    t=frame/total
    phase=(frame-start)/(end-start)
    # The silhouette settles after the cut. The sleeve and ends of the hair
    # overtake the shoulder a little later than the grip.
    sweep=math.cos(math.pi*phase)
    lag=math.sin(math.pi*phase-.47)
    def point(joint,side='lead'):
     return gain*float(np.interp(t*frames,np.arange(frames+1),lines[side+joint]))
    reach=point('Shoulder')
    flex=point('Elbow')
    turn=point('Wrist')
    index=point('Index')
    wind=(1,-1,.8)[v]
    q=dict(Hip=.14*reach+.72*sweep,Chest=.21*flex+.55*sweep,
        Hem=-.17*reach+1.7*lag,Head=-.23*flex+.82*wind*sweep,Hair=.09*turn+1.5*lag,
        Spare=.27*point('Elbow','support')+.13*point('Index','support')+.9*sweep,
        Shoulder=.30*reach+.80*wind*sweep,Elbow=.24*flex-.70*wind*sweep,
        Sleeve=-.16*flex+2*wind*lag,Wrist=turn*(.24 if rigid else .48)+1.44*sweep,
        Index=.72*index-3*sweep,Thumb=.73*point('Thumb')+2.5*sweep,
        Prop=.09*turn-.78*lag)
    # Work from each view's signed attack arc, with a slower cloth response.
    force=(.62,1,-.75)[v]*gain
    q['Shoulder']+=lift*sweep*force
    q['Elbow']+=bend*math.cos(math.pi*(phase-.14))*force
    q['Sleeve']+=fabric*lag*force
    if key==10031:
     # A flute stays on the lips, fingering moves around that stationary bar.
     for joint in ('Shoulder','Elbow','Wrist','Prop','Spare'):q[joint]*=.12
    if key in (10017,10020,10030) and v==1:
     for joint in ('Wrist','Prop'):q[joint]*=.33
    for name,rotation in q.items():data.setdefault(name,{0:0,total:0})[frame]=rotation
  for name,rows in data.items():
   keys=sorted(rows)
   move['bone'].append(dict(name=f'v{v}_'+name,rotateFrame=[
     dict(duration=keys[j+1]-f if j+1<len(keys) else 0,tweenEasing=0,rotate=round(rows[f],3))
     for j,f in enumerate(keys)]))

def bake(loom,resources,images,origin,uid,texture,heroes):
 folder=resources/'inkCast'
 rows=registration()
 assert list(rows)==heroes
 def write(name,data,importer):
  path=folder/(name+'.json')
  path.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
  # Paper atlas UUIDs were originally allocated by Creator. Retain their
  # existing references when rebuilding from the source illustrations.
  meta=Path(str(path)+'.meta')
  uuid=json.loads(meta.read_text())['uuid'] if meta.exists() else uid('bones/'+name)
  if not meta.exists():meta.write_text(json.dumps(dict(ver='1.0.3',uuid=uuid,importer=importer,subMetas={}),indent=2))
  return {'__uuid__':uuid}
 manifest={};ids=[];atlases=[]
 for page,letter in enumerate(('','B','C','D')):
  art={};rigs=[]
  for k in range(8):
   index=8*page+k
   key=heroes[index];score=loom.scores[key]
   d=448 if key==10010 else 348
   bones,pos,ctrl,pieces,distances,size=loom.layers(key,images[key],d)
   slots=[];skin=[]
   for name,sub,offset in pieces:
    tag=f'h{key}_{name}';art[tag]=sub
    slots.append(dict(name=name,parent='root'))
    skin.append(dict(name=name,display=[loom.mesh(sub,offset,ctrl,bones,pos,tag,d,distances,size,21)]))
   for name in PAPER:
    slots.append(dict(name='turn'+name,parent='root',displayIndex=-1))
    skin.append(dict(name='turn'+name,display=[]))
   rest=[pos['hip'][0],size[1]]
   for v,pic in enumerate(extract(key)):
    drawings=bind_view(key,v,rows[key][v],pic,bones,d,320 if key==10010 else 262,rest)
    for slot,(m,t) in zip(skin[-len(PAPER):],drawings):
     slot['display'].append(m);art[m['name']]=t
   moves=loom.animate(key,ctrl,d)
   for move in moves:score_turns(key,move,score,slots,ctrl)
   rig=dict(name='h'+str(key),type='Armature',frameRate=30,
     aabb=dict(x=-d/2,y=-d/2,width=d,height=d),bone=bones,slot=slots,
     skin=[dict(name='default',slot=skin)],animation=moves,defaultActions=[dict(gotoAndPlay='idle')])
   rigs.append(rig)
   manifest[key]=dict(source=origin[key],views=f'views/turn{key}.png',name=score['name'],profile=score['style'],
    size=d,group=index//2,page=page,width=d,height=d,bones=len(bones),slots=len(slots),
    vertices=sum(len(m['vertices'])//2 for s in skin for m in s['display']),
    actions={a['name']:a['duration'] for a in moves},handwork=handwork.scripts[key][0],
    accent=score['mark'],cuts=cues(key,next(m for m in moves if m['name']=='cast')))
  for pad in (9,8,7,6,5):
   packer=newPacker(rotation=False)
   packer.add_bin(2048,2048)
   for tag,t in art.items():packer.add_rect(t.width+pad*2,t.height+pad*2,rid=tag)
   packer.pack()
   if len(packer.rect_list())==len(art):break
  else:raise ValueError(('atlas overflow',page,len(packer.rect_list()),len(art)))
  atlas=Image.new('RGBA',(2048,2048));parts=[]
  for _,x,y,w,h,tag in packer.rect_list():
   atlas.paste(art[tag],(x+pad,y+pad))
   parts.append(dict(name=tag,x=x+pad,y=y+pad,width=w-2*pad,height=h-2*pad))
  name='paperPlayers'+letter
  texture(folder/(name+'_tex.png'),atlas,True)
  atlases.append(write(name+'_tex',dict(name=name,width=2048,height=2048,imagePath=name+'_tex.png',SubTexture=parts),'dragonbones-atlas'))
  print(name,len(parts),'slices, padding',pad,flush=True)
  for i in range(0,len(rigs),2):
   group=rigs[i:i+2]
   # Each weight consumes three floats in the native 5.5 parser.
   floats=sum(2*len(m['vertices'])+3*(len(m['weights'])-len(m['vertices'])//2)//2
        for r in group for slot in r['skin'][0]['slot'] for m in slot['display'])
   print([r['name'] for r in group],floats,flush=True)
   assert floats<32768
   groupName='riverPlayers'+str(len(ids)+1)
   ids.append(write(groupName+'_ske',dict(name=groupName,frameRate=30,version='5.5',compatibleVersion='5.5',armature=group),'dragonbones'))
 for unit in ('hero','monster'):
  p=resources/f'prefab/fight/{unit}Item.prefab'
  prefab=json.loads(p.read_text())
  component=next(c for c in prefab if 'sheet' in c)
  component.update(players=ids,costumes=atlases)
  p.write_text(json.dumps(prefab,ensure_ascii=False,indent=2))
 (home/'motion.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))

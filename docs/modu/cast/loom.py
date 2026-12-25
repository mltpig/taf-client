"""Author DragonBones 5.5 weighted character rigs. Run via slice.py from the repo root."""
from pathlib import Path
import math,json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from rectpack import newPacker
from scipy import ndimage
from scipy.spatial import Delaunay
import handwork
home=Path(__file__).parent
def xy(s):
 assert len(s)==4,s
 return np.array([int(s[:2]),int(s[2:])],float)
def number(x):return round(float(x),3)
def vector(v):return [number(n) for n in v]
def parse(file):
 rows={}
 for line in (home/file).read_text().splitlines():
  if not line or line.startswith('#'):continue
  desc,_,cut=line.partition('|')
  fields=desc.split()
  if fields[0].isnumeric():
   i,name,period,air,angle,mark,style,*axis=fields
   rows[int(i)]=dict(name=name,period=float(period),air=int(air),angle=int(angle),mark=float(mark),
      style=style,axis=[xy(s) for s in axis[:4]],face=xy(axis[4]),paths=[])
  else:
   label,parent,amount,*points=fields
   rows[int(i)]['paths'].append((label,parent,float(amount),[xy(s) for s in points],[xy(s) for s in cut.split()]))
 return rows
scores=parse('joints.txt')
procession=parse('procession.txt')
scores.update(procession)

def prepare(cut,heroes,images,origin):
 assert list(handwork.scripts)==heroes
 for n in range(8):
  cut('paper'+str(n+1),heroes[n*4:n*4+4])
 images[10010]=Image.open(home/'mist-selected.png').convert('RGBA')
 origin[10010]='mist-selected#1'
 # Suppress isolated specks outside the body without removing loose needles.
 for key in heroes:
  pic=images[key]
  a=np.array(pic.getchannel('A'))
  labels,_=ndimage.label(a>18,np.ones((3,3)))
  count=np.bincount(labels.ravel())
  a[(labels!=0)&(count[labels]<35)]=0
  pic.putalpha(Image.fromarray(a))

def portrait(k,pic):
 x,y=scores[k]['face']*pic.size/100
 span=max(pic.size)*(.46 if k in [10010,10002,10023,10028] else .415)
 return pic.crop((int(x-span*.51),int(y-span*.40),int(x+span*.49),int(y+span*.60)))

# Each mesh is cropped independently. A narrow overlap hides the turn at the wrist, knee or pin.
def layers(i,source,dim):
 score=scores[i]
 w,h=source.size
 size=np.rint(np.array([w,h])*dim/max(w,h)).astype(int)
 pic=source.resize(tuple(size),Image.Resampling.LANCZOS)
 slots={}
 bones=[dict(name='root')]
 positions={'root':np.zeros(2)}
 controls={}
 xypos=lambda p:(p/100-.5)*size
 def bone(name,parent,pt,end,amount,kind,n,group):
  p=xypos(pt);q=xypos(end); local=p-positions[parent]
  positions[name]=p
  bones.append(dict(name=name,parent=parent,length=number(np.linalg.norm(q-p)),transform=dict(x=number(local[0]),y=number(local[1]))))
  controls[name]=(p,q,amount,kind,n,group)
 axis=score['axis']
 for j,name in enumerate(['hip','ribs','head']):
  bone(name,['root','hip','ribs'][j],axis[j],axis[j+1],1,name,0,'body')
 masks=[]
 for label,parent,amp,path,poly in score['paths']:
  group=label if poly else ('body' if parent not in controls else controls[parent][5])
  if label in handwork.hands:
   assert len(path)==6
   for idx,suffix in enumerate(handwork.joints[:4]):
    key=label+suffix
    bone(key,parent,path[idx],path[idx+1],amp,label,idx,group)
    parent=key
   bone(label+'Thumb',label+'Wrist',path[2]*.65+path[3]*.35,path[5],amp,label,4,group)
   continue
  for idx,(start,end) in enumerate(zip(path,path[1:])):
   key=label+str(idx)
   bone(key,parent,start,end,amp,label,idx,group)
   parent=key
  if poly:
   mask=Image.new('L',tuple(size))
   p=[tuple(np.where(v==99,size,np.rint(v*size/100)).astype(int)) for v in poly]
   ImageDraw.Draw(mask).polygon(p,fill=255)
   masks.append((label,mask))
 for name,mask in masks:
  part=pic.copy()
  part.putalpha(ImageChops.multiply(pic.getchannel('A'),mask))
  interior=mask.filter(ImageFilter.MinFilter(9 if i==10010 else 7))
  if i==10001 and name=='sword':
   top=int(size[1]*.476)
   interior.paste(mask.crop((0,top,size[0],size[1])),(0,top))
  pic.putalpha(ImageChops.subtract(pic.getchannel('A'),interior))
  slots[name]=part
 slots['body']=pic
 result=[]
 for label,part in reversed(list(slots.items())):
  area=part.getchannel('A').point(lambda p:255 if p>14 else 0).getbbox()
  assert area,(i,label)
  sub=part.crop(area)
  result.append((label,sub,np.array(area[:2])-size*.5))
 # Use a common skinning field across all cut edges. Both sides of the cuff
 # must follow the same wrist, even where two transparent meshes overlap.
 distances={k:ndimage.distance_transform_edt(np.asarray(p.getchannel('A'))<48) for k,p in slots.items()}
 return bones,positions,controls,result,distances,size

def mesh(sub,offset,controls,bones,positions,art,d,distances,size,resolution):
 # A regular fine grid, clipped to occupied cells. Keep UV padding around antialiased outlines.
 w,h=sub.size; step=d/resolution
 def grid(origin,extent):
  points=np.arange(math.ceil(origin/step),math.ceil((origin+extent)/step))*step-origin
  return np.r_[0,points[(points>1)&(points<extent-1)],extent]
 xs=grid(offset[0],w);ys=grid(offset[1],h)
 nx,ny=len(xs)-1,len(ys)-1
 alpha=np.asarray(sub.getchannel('A'))
 points={};tri=[]
 def index(x,y):return points.setdefault((x,y),len(points))
 for y in range(ny):
  for x in range(nx):
   if not np.any(alpha[max(0,int(ys[y])-1):math.ceil(ys[y+1])+1,max(0,int(xs[x])-1):math.ceil(xs[x+1])+1]>6):continue
   a,b,c,e=index(x,y),index(x+1,y),index(x+1,y+1),index(x,y+1)
   tri.extend([a,b,c,a,c,e])
 local=np.array([(xs[x],ys[y]) for x,y in points])
 human='leadWrist' in controls
 if human:
  # Retriangulate the occupied lattice after adding hand-specific samples.
  # Discard triangles whose center lies outside the original silhouette cells.
  occupied=set()
  for k in range(0,len(tri),6):
   anchor=local[tri[k]]
   occupied.add((np.searchsorted(xs,anchor[0]),np.searchsorted(ys,anchor[1])))
  extra=handwork.extra_points(controls,offset,w,h,step)
  if extra:
   allpoints=np.unique(np.round(np.vstack([local,extra]),4),axis=0)
   faces=Delaunay(allpoints).simplices
   centers=allpoints[faces].mean(axis=1)
   cells=zip(np.searchsorted(xs,centers[:,0])-1,np.searchsorted(ys,centers[:,1])-1)
   faces=faces[[cell in occupied for cell in cells]]
   used,remap=np.unique(faces.flatten(),return_inverse=True)
   local=allpoints[used]
   tri=remap.tolist()
 uv=local/[w,h];pos=local+offset
 keys=list(controls)
 coords=(pos+size*.5-.5).T[::-1]
 edge={k:ndimage.map_coordinates(field,coords,order=1,mode='nearest') for k,field in distances.items()}
 # Influence is distance to an anatomical segment, not the center of a sprite.
 cols=[]
 for name in keys:
  a,b,_,kind,_,layer=controls[name]
  delta=b-a
  t=np.clip(((pos-a)@delta)/max(1,delta@delta),0,1)
  r=np.sum((pos-a-t[:,None]*delta)**2,axis=1)
  if kind=='head':r*=.52
  if human and kind in handwork.hands:
   if name.endswith(('Index','Thumb','Wrist')):
    # Strong fingertips in the center of the hand. Outside it avoid dragging a face or garment.
    r*=.55+np.minimum(2.2,r/((step*.73)**2))
   else:r*=.82
  if human and layer!='body' and controls[name][2]==0:
   r*=.56
  # A wrist can run across a separate prop slot. Its weight must cross
  # that boundary rather than being penalised as background.
  if human:
   if art.startswith('h10001_') and layer in ('sword','body') and layer!=art.split('_')[1]:
    # The sword and its knot hang clear of the skirt below the grip.
    r+=np.clip((pos[:,1]/size[1]-.005)*15,0,1)*(step*6)**2
   if kind in handwork.hands:
    if name.endswith(('Shoulder','Elbow')):r*=1.32
   else:
    r+=2.6*edge[layer]**2
  else:r+=1.55*edge[layer]**2
  cols.append(r)
 dist=np.stack(cols,axis=1)
 near=np.argsort(dist,axis=1)[:,:(5 if human else 3)]
 primary=np.take_along_axis(dist,near,axis=1)
 temp=(step*.99)**2+.17*primary[:,:1]
 if human:
  nearPalm=np.minimum.reduce([np.linalg.norm(pos-controls[side+joint][0],axis=1) for side in handwork.hands for joint in ('Index','Wrist','Thumb')])
  # A wider field over cloth spreads a bend across the fabric. Tighten the
  # radius only at the fingertips so neighbouring fingers can articulate.
  temp*=np.clip(.14+.42*(nearPalm/step)**2,.11,5.6)[:,None]
 blends=np.exp(-(primary-primary[:,:1])/temp)
 blends[blends<(.023 if human else .055)]=0
 blends/=blends.sum(axis=1,keepdims=True)
 lookup={b['name']:j for j,b in enumerate(bones)}
 weight=[];used=set()
 for ns,ws in zip(near,blends):
  weight.append(int((ws>0).sum()))
  for j,value in zip(ns,ws):
   if value==0:continue
   ix=lookup[keys[j]];used.add(ix)
   weight.extend([ix,round(float(value),5)])
 bind=[]
 for ix in sorted(used):bind.extend([ix,1,0,0,1,*vector(positions[bones[ix]['name']])])
 return dict(name=art,type='mesh',width=w,height=h,vertices=vector(pos.flat),uvs=np.round(uv,6).flatten().tolist(),
             triangles=tri,weights=weight,slotPose=[1,0,0,1,0,0],bonePose=bind)

# The frame budget, accents and follow-through are tied to the particular performer's prop.
phrases={
 'thrust':(10,-4,8,.15), 'slash':(8,6,12,.27), 'toss':(5,-8,-6,.13),
 'orbit':(1,-5,-2,.56), 'smash':(6,7,10,.34),'kick':(4,-7,-9,.2),
 'thunder':(-3,-10,-6,.42),'brush':(9,6,10,.44),'glow':(1,-6,-4,.48),
 'frost':(1,-4,-3,.45),'sweep':(6,-3,8,.29),'freeze':(3,4,7,.31),
 'bow':(-4,-3,-4,.09),'mirror':(3,-6,4,.34),'drink':(-5,3,-9,.55),
 'salute':(5,-6,-3,.24),'censer':(1,-5,-6,.33),'puppet':(2,-4,-2,.15),
 'tree':(-1,-4,-3,.50),'punch':(12,-2,8,.11),'pluck':(2,-2,4,.12),
 'flute':(-3,-4,-5,.33),'fire':(1,-5,-3,.34)}
soft=set('hair silk sleeve plume train veil skirt cloak cape scarf beard tail sash ponytail ribbon robe coat hem fur'.split())
jewels=set('pendant chain knot tassel smoke doll fire'.split())
feet=set('knee toe leg foot heel boot rear ankle flame'.split())
def animate(i,controls,dim):
 score=scores[i];style=score['style'];air=score['air'];beat=score['mark']
 period=score['period'];tilt=np.clip(score['angle']*.47,-6,6)
 dx,dy,lean,hold=phrases[style]
 dx*=.29;dy*=.36;lean*=.48
 result=[]
 channels=handwork.cast(i,controls,beat)
 modes=[('arrive',.45+period*.035),('idle',period),('poise',period*1.19),('walk',.42+period*.08),
        ('cast',handwork.scripts[i][1]/30),('recover',.18+period*.025),('hurt',.22),('depart',.24)]
 if i not in [10008,10021,10022,10025,10028]:
  modes += [('strike',.24+period*.026),('returnCut',.255+period*.032)]
 for mode,duration in modes:
  loop=mode in ['idle','poise','walk']
  total=round(duration*30)
  if mode in ['strike','returnCut','cast']:
   mark=beat if mode=='cast' else max(.25,beat-.09)
   times=sorted(set(round(v*total) for v in (0,mark*.52,mark,mark+.12,mark+(1-mark)*(.35+hold*.68),.86,1)))
  else:times=sorted(set(round(v*total/8) for v in range(9)))
  motion=[]
  for name in ['root',*controls]:
   if name=='root':amp,kind,n=1,'root',0
   else:_,_,amp,kind,n,_=controls[name]
   amp*=.5 if kind in soft|jewels else .55
   if mode=='cast' and name in channels:
    rows=[dict(duration=1 if f<total else 0,tweenEasing=0,rotate=number(ang)) for f,ang in enumerate(channels[name])]
    motion.append(dict(name=name,rotateFrame=rows))
    continue
   rot=[];translations=[]
   lag=(.24+n*.25) if kind in soft else (.5+n*.4 if kind in jewels else .09*n)
   phase=(i%7)*.18+lag
   for j,frame in enumerate(times):
    t=frame/total;r=t*math.tau;v=math.sin(r-phase)
    x=y=angle=0
    if loop:
     active=mode=='poise'
     approach=mode=='walk'
     gain=1.26 if active else 1
     sway=math.sin(r+phase)*.79+.21*math.sin(2*r+phase)
     x=math.cos(r)*(.12+air*.065)*gain
     y=v*(.15+air*.235) if not approach else -abs(math.sin(r))*2.4
     if kind=='hip':angle=.86*gain*sway
     elif kind=='ribs':angle=math.cos(r-.4)*(.9+lean*.075)*gain
     elif kind=='head':angle=(math.sin(r+.62)*1.2-math.cos(r)*.6)*gain
     elif kind in soft:angle=amp*(math.sin(r-lag)*.26+math.sin(2*r-lag)*.13)*gain
     elif kind in jewels:angle=amp*math.sin(2*r-lag)*.48*gain
     elif kind in feet:
      sign=-1 if kind in ['heel','rear','ankle','toe'] else 1
      angle=amp*sign*(math.sin(r+n*.47) if approach else sway*(.25 if air else .08)*gain)
     elif kind!='root':angle=amp*(.15*math.sin(r-lag)+.06*math.sin(2*r))*(1.8 if active else 1)
    elif mode in ('strike','returnCut','cast'):
     power=1 if mode=='cast' else .70 if mode=='strike' else .83
     reverse=mode=='returnCut' and style in ('slash','brush','sweep','pluck','toss','kick','thrust')
     peak=mark
     u=max(0,t-min(.115,lag*.09))
     def curve(q):
      return float(np.interp(q,[0,peak*.52,peak,peak+(1-peak)*hold,.86,1],[0,-.43,1,.88,-.13,0]))
     drive=curve(t)*power
     twist=curve(u)*power*(1-t**12)
     if style in ('pluck','puppet','thunder') and mode=='cast':twist+=.24*math.sin(6*r)*math.sin(math.pi*t)
     x=dx*drive;y=dy*drive
     if kind=='hip':angle=lean*.35*drive
     elif kind=='ribs':angle=lean*.54*drive
     elif kind=='head':angle=lean*(-.36)*twist
     elif kind in soft:angle=amp*(twist-drive*.42)*.66
     elif kind in jewels:angle=amp*(twist-.66*drive)
     elif kind in feet:angle=amp*twist*(.68 if air else .22)
     elif kind!='root':angle=amp*twist*(-.8 if reverse else 1)*(.31,.44,.63,.56)[min(n,3)]
    else:
     fade=(1-t)**2
     turn=math.sin(math.pi*t)
     if mode=='arrive':
      x=-3*fade;y=-4*fade+turn*1.4;angle=tilt*fade if kind=='root' else 0
     elif mode=='recover':
      x=-turn*1.1;y=turn*1.75;angle=lean*turn*.23 if kind=='ribs' else 0
     elif mode=='hurt':
      x=-2.6*turn;y=turn;angle=-4*turn if kind=='ribs' else (-2*turn if kind=='head' else 0)
     else:
      x=-2*t*t;y=4*t*t;angle=-5*t*t if kind=='root' else 0
     if kind in soft|jewels|feet:angle=amp*turn*(.48 if mode=='arrive' else .25)
    delay=(times[j+1]-frame) if j+1<len(times) else 0
    rot.append(dict(duration=delay,tweenEasing=0,rotate=number(angle)))
    if kind=='root':translations.append(dict(duration=delay,tweenEasing=0,x=number(x*dim/100),y=number(y*dim/100)))
   timeline={'name':name}
   if translations:timeline['translateFrame']=translations
   if any(f['rotate'] for f in rot):timeline['rotateFrame']=rot
   if len(timeline)>1:motion.append(timeline)
  result.append(dict(name=mode,duration=total,playTimes=0 if loop else 1,bone=motion))
 return result


def monster_actions(i,ctrl,d):
 # The two feet swing in opposition. Reins, chains and paper tips trail the first joint.
 score=procession[i]
 style=score['style']; period=score['period']; air=score['air']
 airborne=style in ('lamp','drift','flap','soar','swim','orbit')
 beat=dict(prowl=.47,march=.95,gallop=.54,stride=.55,swim=.88,flap=.52,soar=1.13,drift=1.25,
           bow=.89,orbit=1.42,lamp=2.1)[style]
 anim=[]
 for mode,duration in [('arrive',.21),('idle',period),('walk',beat+score['mark']*.15),
                      ('hurt',.24 if period>3 else .18),('depart',.16 if period<=3 else .25)]:
  loop=mode in ('idle','walk')
  total=round(30*duration)
  times=sorted(set(round(v*total/8) for v in range(9)))
  tracks=[]
  for tag in ['root',*ctrl]:
   if tag=='root':amp,kind,n=1,'root',0
   else:_,_,amp,kind,n,_=ctrl[tag]
   cloth=kind in soft|jewels or kind in ('fin','fringe','paper','end','bridle')
   step=kind in feet or kind in ('paw','claw')
   lag=(n*.44+.36) if cloth else n*.19
   frames=[];moves=[]
   for j,frame in enumerate(times):
    t=frame/total;theta=t*math.tau
    wave=math.sin(theta-lag)
    x=y=0
    if loop:
     walking=mode=='walk'
     if airborne:
      y=math.sin(theta)*(.63*air if walking else .41*air)
     elif walking:
      y=(math.cos(2*theta)-1)*(.59 if style=='march' else .89)
     else:y=.36*wave
     if kind=='root':angle=wave*(1.6 if airborne else .75)
     elif kind=='hip':angle=-wave*(1.7 if walking else .5)
     elif kind=='ribs':angle=math.cos(theta)*(2.1 if walking else 1.7)
     elif kind=='head':angle=math.sin(theta-.62)*(3 if walking else 1.68)
     elif kind=='wing':angle=wave*amp*(1.08 if walking else .45)
     elif step:angle=amp*wave*(.86 if walking else .035)*(-.64 if n==1 else 1)
     elif cloth:angle=amp*(wave+.23*math.sin(2*theta-lag))*(.61 if walking else .44)
     else:angle=amp*math.sin(theta-lag+score['mark'])*( .61 if walking else .29)
    else:
     turn=math.sin(t*math.pi)
     if mode=='arrive':y=5*(1-t)**2;angle=(score['angle'] if kind=='root' else amp*.24)*turn
     elif mode=='hurt':
      recoil=float(np.interp(t,[0,.26,.51,.8,1],[0,1,.7,-.13,0]))
      x=3.5*recoil;y=.5*turn
      angle=dict(hip=1.4,ribs=3.6,head=4.7,root=1.6).get(kind,amp*(-.56 if cloth else .34))*recoil
     else:
      y=5*t*t
      angle=8*t*t if kind=='root' else (.64*amp if cloth else -amp*.37)*turn
    delay=times[j+1]-frame if j+1<len(times) else 0
    frames.append(dict(duration=delay,tweenEasing=0,rotate=number(angle)))
    if tag=='root':moves.append(dict(duration=delay,tweenEasing=0,x=number(x*d/100),y=number(y*d/100)))
   timeline=dict(name=tag,rotateFrame=frames)
   if moves:timeline['translateFrame']=moves
   tracks.append(timeline)
  anim.append(dict(name=mode,duration=total,playTimes=0 if loop else 1,bone=tracks))
 return anim

def bake_monsters(resources,images,origin,uid,texture,keys,bosses,drawings):
 import shadow_cels,sys
 base=resources/'inkCast'
 atlasName='inkFoes'
 prefix='m'
 chunk=4
 def write(name,data,importer):
  path=base/(name+'.json')
  path.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
  uuid=uid('bones/'+name)
  Path(str(path)+'.meta').write_text(json.dumps(dict(ver='1.0.3',uuid=uuid,importer=importer,subMetas={}),indent=2))
  return uuid
 fixed={};inks={}
 skeletons=[];manifest={}
 for i in keys:
  d=274 if i in bosses else 168
  if i in drawings:
   rig=shadow_cels.puppet(sys.modules[__name__],i,drawings[i],inks)
  else:
   bones,pos,ctrl,layers_,distances,size=layers(i,images[i],d)
   slots=[];skin=[]
   for name,sub,offset in layers_:
    tag=f'{prefix}{i}_{name}'
    fixed[tag]=sub
    slots.append(dict(name=name,parent='root'))
    drawing=mesh(sub,offset,ctrl,bones,pos,tag,d,distances,size,16 if i in bosses else 11)
    skin.append(dict(name=name,display=[drawing]))
   actions=monster_actions(i,ctrl,d)
   w,h=map(int,size)
   rig=dict(name=prefix+str(i),type='Armature',frameRate=30,
       aabb=dict(x=-w/2,y=-h/2,width=w,height=h),bone=bones,slot=slots,
       skin=[dict(name='default',slot=skin)],animation=actions,defaultActions=[dict(gotoAndPlay='idle')])
  skeletons.append(rig)
  manifest[i]=dict(source=origin[i],name=scores[i]['name'],profile=scores[i]['style'],size=d,group=(len(skeletons)-1)//chunk,
    width=rig['aabb']['width'],height=rig['aabb']['height'],bones=len(rig['bone']),slots=len(rig['slot']),
    vertices=sum(len(m['vertices'])//2 for s in rig['skin'][0]['slot'] for m in s['display']),
    actions={a['name']:a['duration'] for a in rig['animation']})
  if i in drawings:
   manifest[i].update(cels=12,walk=shadow_cels.cues[i][2],sheet=f'night/frames/{i}.png')
 atlas,pages=shadow_cels.atlas(fixed,inks,skeletons)
 texture(base/(atlasName+'_tex.png'),atlas,True)
 atlasId=write(atlasName+'_tex',dict(name=atlasName,width=2048,height=2048,imagePath=atlasName+'_tex.png',SubTexture=pages),'dragonbones-atlas')
 ids=[]
 for j in range(math.ceil(len(skeletons)/chunk)):
  group=skeletons[chunk*j:chunk*(j+1)]
  floats=sum(2*len(m['vertices'])+3*(len(m['weights'])-len(m['vertices'])//2)//2
     for rig in group for slot in rig['skin'][0]['slot'] for m in slot['display'])
  assert floats<32768,(j,floats)
  name=atlasName+str(j+1)
  ids.append(write(name+'_ske',dict(name=name,frameRate=30,version='5.5',compatibleVersion='5.5',armature=group),'dragonbones'))
  print(name,sum(manifest[int(h['name'][1:])]['vertices'] for h in group),'vertices',sum(len(h['bone']) for h in group),'bones')
 p=resources/'prefab/fight/monsterItem.prefab'
 prefab=json.loads(p.read_text())
 component=next(c for c in prefab if 'sheet' in c)
 component['foes']=[{'__uuid__':s} for s in ids]
 component['shadows']={'__uuid__':atlasId}
 p.write_text(json.dumps(prefab,ensure_ascii=False,indent=2))
 (home/'monsters.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
 return manifest

"""DragonBones 5.5 multi-view paper enemies. Build via slice.py --small-only."""
from pathlib import Path
import json, math
from PIL import Image
import numpy as np
from scipy import ndimage
from scipy.spatial import Delaunay

home=Path(__file__).parent/'night'
cues={}
for line in (home/'cues.txt').read_text().splitlines():
 if not line or line.startswith('#'):continue
 key,kind,ticks,steps,*rest=line.split()
 assert sorted(steps)==list('12345678')
 cues[int(key)]=(kind,int(ticks),[int(n)+3 for n in steps],
     np.array([[int(t[:2]),int(t[2:])] for t in rest[:-1]])*.01,rest[-1])
assert len(cues)==26

def split(key):
 # Assign connected parts by their bounding box centres. A tail may extend
 # into its neighbour's nominal cell. Retain antialiasing at each contour.
 pic=Image.open(home/f'shadow{key}.png').convert('RGBA')
 w,h=pic.size
 a=np.asarray(pic.getchannel('A'))
 labels,n=ndimage.label(a>73,np.ones((3,3)))
 counts=np.bincount(labels.ravel())
 group=np.zeros(n+1,int)
 for j,(ys,xs) in enumerate(ndimage.find_objects(labels),1):
  if counts[j]<18:continue
  row=int(1.5*(ys.start+ys.stop)/h)
  col=int(2*(xs.start+xs.stop)/w)
  group[j]=1+row*4+col
 nearest=ndimage.distance_transform_edt(labels==0,return_distances=False,return_indices=True)
 owner=group[labels[tuple(nearest)]]
 cells=[]
 for j in range(1,13):
  mask=Image.fromarray(np.where((a>6)&(owner==j),a,0))
  area=mask.point(lambda x:255 if x>70 else 0).getbbox()
  assert area,(key,j)
  frame=pic.crop(area)
  frame.putalpha(mask.crop(area))
  assert min(frame.size)>30,(key,j)
  cells.append(frame)
 return cells

# Alpha stencils come entirely from the three-by-four AI drawings. Body,
# cinnabar eyes and incisions are separate materials in the DragonBones skin.
def marks(pic):
 r,g,b,a=np.asarray(pic,dtype=float).transpose(2,0,1)
 hot=np.where(g<.62*r,np.minimum((r-g)/80,(r-51)/79)*a,0)
 bright=np.minimum((r-60)/154,(g-60)/132)*a
 def extract(field):
  mask=np.clip(field,0,255).astype(np.uint8)
  label,n=ndimage.label(mask>36,np.ones((3,3)))
  bits=[]
  for j,(ys,xs) in enumerate(ndimage.find_objects(label),1):
   if np.sum(label[ys,xs]==j)<4:continue
   bits.append((xs.start,ys.start,xs.stop,ys.stop))
  if not bits:return None
  rect=(min(p[0] for p in bits),min(p[1] for p in bits),max(p[2] for p in bits),max(p[3] for p in bits))
  return rect,Image.fromarray(mask).crop(rect)
 return extract(hot),extract(bright)

if __name__=='__main__':
 for key in cues:
  sizes=[];eyes=[];light=[]
  for n,pic in enumerate(split(key)):
   e,g=marks(pic)
   sizes.append(pic.size)
   eyes.append('-' if not e else '%dx%d'%e[1].size)
   if g:light.append(n)
  print(key,str(sizes[1]),'eye',' '.join(eyes),'foil',light)

# One monochrome AI stencil per pigment. cc.Slot multiplies texture RGB by
# these channels. Keep ground paper and alpha separate from the painted inks.
pigments={'paper':(26,22,20),'eye':(224,14,18),'inlay':(234,210,164)}
inlaid={50002,90051}
def prepare(images,origin):
 data={}
 for key in cues:
  frames=split(key)
  data[key]=frames
  images[key]=frames[1]
  origin[key]=f'night/shadow{key}#2'
 return data

def registration(key,frames):
 kind,ticks,order,axis,title=cues[key]
 # Keep the same registration through the cycle. Measure scale against the
 # major dimension, never stretch the animal to fill each changing silhouette.
 size=np.array([s.size for s in frames],float)
 measured=size[4:]
 flying=kind in ('fish','wing','ghost')
 horizontal=kind in ('fish','wing','hound')
 if horizontal:
  norm=np.maximum(size[:,0],size[:,1])
 else:norm=size[:,1]
 norm[:4]=np.maximum(norm[:4],size[:4,0])
 median=np.median(norm[4:])
 scale=168/(.32*norm+.68*median)
 scale[:4]=168/norm[:4]
 # Endless tails, a rising wing and a lifted knee can break out of the
 # main rectangle. Only a small overshoot is allowed within a grid cell.
 scale[4:]=np.minimum(scale[4:],177/np.max(measured,axis=1))
 sizes=size*scale[:,None]
 bounds=np.rint(np.percentile(sizes[[1,*range(4,12)]],89,axis=0))
 bounds=np.minimum(bounds,168)
 if key==90041:bounds[1]=56
 eye=[];ink=[]
 for n,frame in enumerate(frames):
  red,gold=marks(frame)
  if key not in inlaid:gold=None
  if key==50051 and red:
   # The single fine marionette cord lies well below the actual eye.
   roi=frame.crop((0,0,frame.width,round(frame.height*.40)))
   red=marks(roi)[0]
  ink.append((red,gold))
  eye.append((np.mean(np.array(red[0]).reshape(2,2),axis=0)/size[n]-.5)*sizes[n] if red else [0.,0.])
 eye=np.array(eye)
 shift=np.zeros_like(sizes)
 if not flying:
  shift[:,1]=(bounds[1]-sizes[:,1])*.5
  if kind=='hound': shift[4:,1]=np.minimum(shift[4:,1],bounds[1]*.083)
 else:
  # Keep a crow's beak and a fish's nose in place while their fins or
  # wings move above and below it. Paper spirits are allowed more sway.
  shift[4:,1]=np.clip((np.median(eye[4:,1])-eye[4:,1])*(.44 if kind=='ghost' else .96),-32,32)
  if kind=='wing':shift[4:,1]-=np.mean(shift[4:,1])
 if key not in [50042,50051]:
  shift[4:,0]=np.clip((np.median(eye[4:,0])-eye[4:,0])*.83,-13,13)
 for n in range(12):
  if n!=1 and not n>=4:
   ratio=min(1,174/max(sizes[n]),(bounds[1]*1.32)/sizes[n,1])
   sizes[n]*=ratio
   shift[n,1]=0 if flying else (bounds[1]-sizes[n,1])*.5
 if kind=='fox':
  # All 12 cels share the pelvis as the socket for the nine live tails.
  # Measure the socket on the trimmed drawings, not the 4x3 source sheet.
  hip=np.array([(50,58),(82,54),(78,50),(79,60),(67,57),(66,49),
                (82,39),(86,36),(86,48),(75,48),(67,49),(67,55)])*.01
  bounds=np.array([168,142])
  sizes=size*(np.array([101,109,102,105,77,76,76,80,78,87,76,77])/size[:,1])[:,None]
  shift=(.5-hip)*sizes+[0,12.78]
 return bounds,sizes,shift,ink

def skeleton(key,bounds):
 kind,ticks,order,points,title=cues[key]
 hip,ribs,head,grip,fold,tip=(points-.5)*bounds
 pos={'root':np.zeros(2)}
 bones=[dict(name='root')]
 ctrl={}
 def link(tag,parent,start,end,amp,kind):
  d=start-pos[parent];pos[tag]=start
  bones.append(dict(name=tag,parent=parent,length=round(float(np.linalg.norm(end-start)),3),
    transform=dict(x=round(float(d[0]),3),y=round(float(d[1]),3))))
  ctrl[tag]=(start,end,amp,kind,0,'body')
 link('hip','root',hip,ribs,1,'hip')
 link('ribs','hip',ribs,head,1,'ribs')
 link('head','ribs',head,head-bounds*[.06,.11],1,'head')
 link('jaw','head',head-bounds*[.02,0],head+bounds*[-.10,.07],4,'jaw')
 if kind in ('guard','hound','fox'):
  shoulder=hip if kind=='guard' else ribs
  left=shoulder+[-.14*bounds[0],(.5*bounds[1]-shoulder[1])*.51]
  right=hip+[.12*bounds[0],(.5*bounds[1]-hip[1])*.57]
  link('leg','hip' if kind=='guard' else 'ribs',shoulder,left,3.2,'leg')
  link('paw','leg',left,[-.29*bounds[0],.47*bounds[1]],-4,'paw')
  link('rear','hip',hip,right,-3.5,'rear')
  link('heel','rear',right,[.24*bounds[0],.48*bounds[1]],3.4,'heel')
  if kind=='guard':
   link('forearm','ribs',ribs,grip,-3,'arm')
   link('weapon','ribs',fold,tip,3,'arm')
  elif kind=='hound':
   link('tail','hip',hip,fold,3,'tail')
   link('tuft','tail',fold,tip,-4,'tail')
 elif kind in ('fish','wing'):
  link('fin','ribs',ribs,grip,4,'wing' if kind=='wing' else 'fin')
  link('wing','ribs',ribs,fold,-4,'wing' if kind=='wing' else 'fin')
  link('tail','hip',hip,(hip+tip)/2,4,'tail')
  link('tuft','tail',(hip+tip)/2,tip,-4,'tail')
 elif key==50022:
  elbow=ribs+bounds*[.012,.14]
  link('arm','ribs',ribs,elbow,-5,'arm')
  link('claw','arm',elbow,grip,-9,'claw')
  link('mane','head',head,fold,6,'veil')
  link('train','hip',hip,tip,5,'veil')
  link('tip','train',tip,bounds*[-.05,.48],-8,'veil')
 else:
  link('arm','ribs',ribs,grip,-4,'arm')
  link('sleeve','ribs',ribs,fold,5,'sleeve')
  link('train','hip',hip,(hip+tip)/2,4,'veil')
  link('tip','train',(hip+tip)/2,tip,5,'veil')
 return bones,pos,ctrl

def surface(tag,area,offset,ctrl,bones,pos,piece):
 # The same weighting field covers the independent pigments and the body.
 # Each drawing has a new mesh, pivoted in armature space around the bones.
 size=np.array(area)
 xs,ys=(6,6) if piece=='paper' else ((4,3) if max(size)>48 else (2,2))
 uv=np.stack(np.meshgrid(np.linspace(0,1,xs),np.linspace(0,1,ys)),axis=-1).reshape(-1,2)
 if piece=='paper':
  extra=np.array([(q-offset)/size for q in pos.values()])
  inside=extra[np.all((extra>.04)&(extra<.96),axis=1)]
  uv=np.unique(np.round(np.vstack([uv,inside]),5),axis=0)
 points=offset+uv*size
 faces=Delaunay(uv).simplices
 cols=[]
 for a,b,amp,kind,_,_ in ctrl.values():
  vec=b-a
  t=np.clip(((points-a)@vec)/max(1,vec@vec),0,1)
  cols.append(np.sum((points-a-t[:,None]*vec)**2,axis=1))
 distances=np.stack(cols,axis=1)
 indexes=np.argsort(distances,axis=1)[:,:3]
 values=np.take_along_axis(distances,indexes,axis=1)
 weights=np.exp(-(values-values[:,:1])/(19**2+.21*values[:,:1]))
 weights[weights<.055]=0
 weights/=weights.sum(axis=1,keepdims=True)
 skin=[];bind=[]
 for ns,ws in zip(indexes,weights):
  skin.append(int(np.sum(ws>0)))
  for n,w in zip(ns,ws):
   if w:skin.extend([int(n+1),round(float(w),5)])
 for n in sorted(set(indexes[weights>0]+1)):
  bind.extend([int(n),1,0,0,1,*np.round(pos[bones[n]['name']],3)])
 return dict(name=tag,type='mesh',vertices=np.round(points,3).flatten().tolist(),
     triangles=faces.flatten().tolist(),uvs=uv.flatten().tolist(),
     weights=skin,slotPose=[1,0,0,1,0,0],bonePose=bind)

def fox_fan(hip,bones,actions,slots,skin,art):
 # The tail sheet contains three different brush profiles. Rig each use as
 # its own two-link mesh. The socket stays put through all 12 body drawings.
 sheet=Image.open(home/'fox-plumes.png').getchannel('A')
 brushes=[]
 for j in range(3):
  cell=sheet.crop((0,j*sheet.height//3,sheet.width,(j+1)*sheet.height//3))
  brushes.append(cell.crop(cell.point(lambda a:255 if a>60 else 0).getbbox()))
 color={k:math.ceil(v*1000000/255)/10000 for k,v in zip(('rM','gM','bM'),pigments['paper'])}
 for i,length in enumerate([74,83,91,94,98,94,92,84,74]):
  name='plume'+str(i+1)
  tag='m50031_'+name
  brush=(0,0,0,0,0,1,1,1,2)[i]
  rootY,endY=[(.56,.68),(.45,.40),(.61,.22)][brush]
  height=(16,15,11)[brush]
  art[tag]=(brushes[brush],np.array([length,height]))
  # Root and tip bend independently, with a soft blend across the middle.
  pivot=hip+np.array([length*.43,0])
  base=len(bones)
  bones.extend([dict(name=name,parent='hip',length=length*.43),
                dict(name=name+'Tip',parent=name,length=length*.57,transform=dict(x=length*.43,y=0))])
  uv=np.array([(u,v) for v in [0,1] for u in np.linspace(0,1,7)])
  mesh=[];weights=[]
  for u,v in uv:
   mesh.extend(hip+np.array([(u-.08)*length,(v-(rootY*(1-u)+endY*u))*height]))
   mix=round(float(np.clip((u-.29)/.43,0,1)),5)
   if 0<mix<1:weights.extend([2,base,1-mix,base+1,mix])
   else:weights.extend([1,base+int(mix),1])
  display=dict(name=tag,type='mesh',vertices=np.round(mesh,3).tolist(),uvs=uv.flatten().tolist(),
    triangles=Delaunay(uv).simplices.flatten().tolist(),weights=weights,
    slotPose=[1,0,0,1,0,0],bonePose=[base,1,0,0,1,*hip,base+1,1,0,0,1,*pivot])
  slots.append(dict(name=name,parent='root',displayIndex=0,color=color))
  skin.append(dict(name=name,display=[display]))
  for move in actions:
   mode=move['name'];total=move['duration']
   move['slot'].append(dict(name=name,displayFrame=[dict(value=0,duration=total)]))
   roots=[];tips=[]
   for frame in move['bone'][0]['rotateFrame']:
    tick=sum(f['duration'] for f in roots)
    phase=tick/total
    angle=-107+16.5*i
    bend=0
    if mode in ('idle','walk'):
     wave=math.tau*phase-i*.32
     swing=1 if mode=='walk' else .56
     angle+=swing*(4*math.sin(wave)+.8*(i-4)*math.cos(math.tau*phase))
     bend=8*swing*math.sin(wave-1.22)
    elif mode=='arrive' and tick<3:
     angle=[-200,-173,-148,-127,-90,-53,-32,-7,20][i]
     bend=(i-4)*1.2
    elif mode=='depart':
     angle=-99+18*i
     bend=(i-4)*1.8*phase
    elif mode=='hurt' and tick<total-2:
     angle=-88+15.5*i
     bend=14*math.sin(phase*math.pi)
    # Hold one angle through a discrete camera change, interpolate otherwise.
    span=dict(duration=frame['duration'],tweenEasing=0)
    if (mode=='arrive' and tick==2) or (mode=='hurt' and tick==total-3):
     span.pop('tweenEasing')
    roots.append(dict(**span,rotate=round(angle,3)))
    tips.append(dict(**span,rotate=round(bend,3)))
   move['bone'].extend([dict(name=name,rotateFrame=roots),dict(name=name+'Tip',rotateFrame=tips)])

def puppet(loom,key,frames,art):
 kind,ticks,order,_,title=cues[key]
 bounds,sizes,shift,ink=registration(key,frames)
 bones,pos,ctrl=skeleton(key,bounds)
 actions=loom.monster_actions(key,ctrl,168)
 # Match the movement clip to the authored footfalls and wing reversals.
 # Native slot keys are discrete. The joints keep interpolating within a cel.
 for move in actions:
  if move['name']=='walk':
   old=move['duration']
   for t in move['bone']:
    for field in ('rotateFrame','translateFrame'):
     if field not in t:continue
     elapsed=0
     for f in t[field]:
      previous=elapsed;elapsed+=f['duration']
      f['duration']=round(elapsed*ticks/old)-round(previous*ticks/old)
   move['duration']=ticks
  move['slot']=[]
 slots=[];skin=[]
 if kind=='fox':fox_fan(pos['hip'],bones,actions,slots,skin,art)
 for i,piece in enumerate(['paper','eye','inlay'] if key in inlaid else ['paper','eye']):
  color={channel:math.ceil(v*1000000/255)/10000 for channel,v in zip(('rM','gM','bM'),pigments[piece])}
  name='ink'+piece.capitalize()
  displays=[];mapping=[]
  for j,frame in enumerate(frames):
   size=sizes[j]
   origin=shift[j]-size/2
   if i==0:
    stencil=frame.getchannel('A')
    area=size;offset=origin
   else:
    mark=ink[j][i-1]
    if mark is None:
     mapping.append(-1)
     continue
    (x,y,x1,y1),stencil=mark
    area=np.array(stencil.size)*size/frame.size
    center=origin+np.array([x+x1,y+y1])*.5*size/frame.size
    if piece=='eye' and max(area)<22 and j!=2:
     # Keep a one-to-two pixel eye readable at combat scale. Magnification
     # is a mesh transform of the original red stencil, never a drawn spot.
     goal=12 if key in (50001,50002,90061,90051,90011) else 10
     if key==50022 and j!=0:
      goal=8
      if j!=3:center+=[1.6,-1.]
     if key==50031 and j==0:goal=14
     area*=np.clip(goal/max(area),1.14,3.9)
    offset=center-area*.5
   tag=f'm{key}_{piece}{j:02d}'
   mapping.append(len(displays))
   displays.append(surface(tag,area,offset,ctrl,bones,pos,piece))
   art[tag]=(stencil,area)
  slots.append(dict(name=name,parent='root',displayIndex=mapping[1],color=color))
  skin.append(dict(name=name,display=displays))
  for move in actions:
   total=move['duration']
   schedule={'arrive':[(0,0),(3,1)],'idle':[(0,1)],
      'walk':[(round(index*ticks/8),cel) for index,cel in enumerate(order)],
      'hurt':[(0,3),(total-2,1)],'depart':[(0,2)]}[move['name']]
   keys=[]
   for k,(start,cel) in enumerate(schedule):
    length=(schedule[k+1][0] if k+1<len(schedule) else total)-start
    keys.append(dict(duration=length,value=mapping[cel]))
   move['slot'].append(dict(name=name,displayFrame=keys))
 w,h=map(int,bounds)
 return dict(name='m'+str(key),type='Armature',frameRate=30,
      aabb=dict(x=-w/2,y=-h/2,width=w,height=h),bone=bones,slot=slots,
      skin=[dict(name='default',slot=skin)],animation=actions,defaultActions=[dict(gotoAndPlay='idle')])

def atlas(fixed,inks,armatures):
 # A single 2048 texture keeps all 41 enemies in the existing draw batch.
 from rectpack import newPacker
 reference={m['name']:m for rig in armatures for s in rig['skin'][0]['slot'] for m in s['display']}
 choices=[1,.94,.87,.81,.765,.73,.695,.66,.63,.6,.57,.54,.51,.48]
 for scale in choices:
  packer=newPacker(rotation=False)
  packer.add_bin(2048,2048)
  boxes={}
  for tag,frame in fixed.items():boxes[tag]=(frame.width,frame.height,9)
  for tag,(matte,size) in inks.items():
   eye='_eye' in tag
   larger='_paper' in tag and tag.startswith('m90041_')
   w,h=np.maximum(5,np.rint(size*(max(.84,scale) if larger else scale))).astype(int)
   if eye:w,h=np.maximum([w,h],[9,8])
   boxes[tag]=(int(w),int(h),3 if eye else 4)
  for tag,(w,h,pad) in boxes.items():packer.add_rect(w+pad*2,h+pad*2,rid=tag)
  packer.pack()
  if len(packer.rect_list())==len(boxes):break
 else:raise ValueError('monster atlas overflow')
 texture=Image.new('RGBA',(2048,2048))
 parts=[]
 for _,x,y,w,h,tag in packer.rect_list():
  width,height,pad=boxes[tag]
  if tag in inks:
   # A8 material masks stored in RGBA for Creator's stock DragonBones shader.
   matte=inks[tag][0].resize((width,height),Image.Resampling.LANCZOS)
   pic=Image.new('RGBA',(width,height),'white')
   pic.putalpha(matte)
   reference[tag].update(width=width,height=height)
   texture.paste((255,255,255,0),(x,y,x+w,y+h))
  else:pic=fixed[tag]
  texture.paste(pic,(x+pad,y+pad))
  parts.append(dict(name=tag,x=x+pad,y=y+pad,width=width,height=height))
 print('Night scale',scale,'views',len(cues)*12,'materials',len(inks),'total regions',len(parts))
 return texture,parts

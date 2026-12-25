"""Build articulated marionettes. Coordinates are percentages, measured down from the top."""
import numpy as np
from scipy import ndimage
from PIL import Image,ImageDraw,ImageFilter,ImageChops

# x hip, y hip, neck height, trailing hem depth, stance leg style (stride.png)
pivots=[
 (55,52,34,75,2),(50,53,35,70,6),(54,51,33,77,1),(54,55,36,83,5),
 (47,51,33,70,5),(54,53,35,72,2),(54,54,35,76,6),(55,54,34,79,3),
 (54,54,35,79,3),(52,54,35,76,3),(50,55,37,76,5),(51,52,33,77,5),
 (51,53,33,74,3),(51,53,34,79,6),(55,53,35,74,4),(51,53,35,70,6),
 (51,54,34,74,6),(53,54,34,78,7),(49,52,33,70,6),(56,54,34,84,1),
 (48,52,32,74,5),(58,52,36,77,6),(55,52,31,80,3),(47,52,34,73,2),
 (51,51,34,70,5),(49,48,33,78,5),(49,53,33,79,5),(55,52,35,70,2),
 (54,53,34,78,2),(52,50,31,81,3),(48,55,35,74,6),(53,54,32,80,5)]
# Elbow x/y and the free hand's cutting line. Values are from the hero and echo sheets.
elbows=[(67,43),(62,43),(65,39),(66,42),(57,44),(65,42),(63,45),(65,42),
        (63,40),(63,40),(60,42),(65,39),(64,43),(62,42),(67,40),(67,39),
        (64,40),(63,42),(62,37),(66,39),(56,40),(67,51),(67,39),(61,43),
        (63,39),(62,35),(65,37),(65,43),(65,43),(64,35),(60,43),(66,43)]
# Neck / weapon pivots in alternative drawings. Last coordinate bounds the swinging edge.
raised=[
 (72,49,61),(53,34,39),(21,21,38),(71,40,61),(54,27,31),(82,33,42),(71,40,52),(76,21,27),
 (76,31,37),(53,29,33),(78,56,95),(79,40,50),(73,37,56),(43,23,26),(81,27,41),(76,53,90),
 (71,34,51),(62,19,21),(77,39,60),(76,35,42),(58,32,35),(79,39,45),(77,33,53),(79,40,44),
 (73,27,33),(71,36,77),(76,31,58),(71,41,51),(74,38,53),(72,33,55),(75,25,34),(78,32,46)]
settled=[
 (40,53,89),(62,53,67),(76,37,48),(75,40,62),(70,58,92),(71,34,49),(71,49,98),(63,42,58),
 (71,24,32),(65,29,34),(72,61,92),(76,44,55),(67,29,42),(70,67,86),(76,59,90),(73,64,90),
 (73,49,98),(67,63,69),(68,54,64),(74,36,45),(64,29,40),(35,28,33),(72,29,40),(63,54,62),
 (74,46,55),(68,26,73),(70,42,58),(71,42,46),(68,40,51),(71,35,44),(56,60,70),(74,45,57)]

def clean(p,amount):
 alpha=np.array(p.getchannel('A'))
 tags,_=ndimage.label(alpha>12,structure=np.ones((3,3)))
 counts=np.bincount(tags.ravel())
 alpha[(tags==0)|(counts[tags]<amount)]=0
 p.putalpha(Image.fromarray(alpha))

def prepare(cut,heroes):
 cut('stride',['leg'+str(i) for i in range(1,9)])
 for prefix in ['rest','vault']:
  for i in (1,2):
   cut(prefix+str(i),[prefix+str(k) for k in heroes[(i-1)*16:i*16]])

def assemble(key,heroes,images,joints):
 echo=key>110000
 i=key-100000 if echo else key
 x,y,neck,hem,leg=pivots[heroes.index(i)]
 if echo:leg=8
 d=102 if echo else 170 if i in [10001,10002,10010,10017] else 128
 X=lambda v:round(v*d/100)
 # All anatomical pivots share a square design plane. The action cards retain aspect ratio.
 def matte(points):
  mask=Image.new('L',(d,d))
  ImageDraw.Draw(mask).polygon([(X(a),X(b)) for a,b in points],fill=255)
  return mask
 def crop(a,mask):
  b=a.copy();b.putalpha(ImageChops.multiply(a.getchannel('A'),mask));return b
 def split(a,mask):
  layer=crop(a,mask)
  a.putalpha(ImageChops.subtract(a.getchannel('A'),mask.filter(ImageFilter.MinFilter(5))))
  return layer
 a=images[key].resize((d,d),Image.Resampling.LANCZOS)
 # Replace both old planted boots. Preserve tunic, fluttering skirt, sleeves and ornaments.
 prev=joints(i)
 weapon=prev[1][3]
 if i==10023:weapon=[(57,48),(67,42),(84,30),(101,30),(101,63),(70,62),(60,55)]
 if i==10002:weapon=[(51,39),(60,35),(70,31),(82,0),(101,0),(101,55),(57,52)]
 arm=split(a,matte(weapon))
 ex,ey=elbows[heroes.index(i)]
 hand=split(arm,matte([(ex,0),(100,0),(100,100),(ex+4,100),(ex-1,ey+4),(ex-1,ey)]))
 a=crop(a,matte([(0,0),(100,0),(100,56),(x+9,56),(x+11,hem-4),(x,hem),
                 (x-9,hem-3),(x-11,67),(x-26,hem+7),(0,hem+8)]))
 head=split(a,matte([(0,0),(100,0),(100,neck-5),(x+9,neck-4),(x+3,neck+2),
                     (x-5,neck+2),(x-13,neck-4),(0,neck-6)]))
 silk=split(a,matte([(0,0),(x-14,0),(x-7,y-9),(x-9,y+1),(x-15,y+12),(x-25,90),(0,90)]))
 skirt=split(a,matte([(0,y+3),(x,y),(x+14,y+3),(100,y+7),(100,100),(0,100)]))
 # d is a common coordinate system. Knees use a separate rotating shank with joint overlap.
 for piece in [a,head,silk,skirt,arm,hand]:clean(piece,max(14,round(.0019*d*d)))
 parts=[]
 def add(name,p,px,py,ox=0,oy=0):
  rect=p.getbbox()
  if not rect:raise ValueError((key,name))
  sub=p.crop(rect)
  parts.append(([name,0,0,*sub.size,rect[0]+ox,rect[1]+oy,px,py],sub))
 add('body',a,X(x),X(y))
 add('head',head,X(x),X(neck))
 add('silk',silk,X(x-7),X(y-9))
 add('skirt',skirt,X(x),X(y))
 add('arm',arm,X(prev[1][1]),X(prev[1][2]))
 pic=images['leg'+str(leg)]
 knee=.413 if leg<=4 else .401
 ratio=.60 if leg<=4 else .51
 if echo:ratio=.53
 length=X(ratio*100)
 img=pic.resize((round(length*pic.width/pic.height),length),Image.Resampling.LANCZOS)
 def axis(p):
  r=img.crop((0,p,img.width,p+1)).getbbox()
  return (r[0]+r[2])//2
 ky=round(length*knee); hy=round(length*.04)
 hx=axis(hy);kx=axis(ky)
 for side in ['back','front']:
  add(side+'Thigh',img.crop((0,0,img.width,ky+X(2))),hx,hy)
  add(side+'Shin',img.crop((0,ky-X(2),img.width,length)),kx,X(2))
 add('hand',hand,X(ex),X(ey))
 if not echo:
  for name in ['rest','vault']:
   view=images[name+str(i)]
   if i==10010 and name=='vault':
    view=view.copy()
    view.paste((0,0,0,0),(0,0,round(.33*view.width),round(.24*view.height)))
   view=view.resize(tuple(round(u*d/max(view.size)) for u in view.size),Image.Resampling.LANCZOS)
   # A second pivot lets the trailing hair, sash or stole follow the alternate silhouette.
   ox=(d-view.width)//2;oy=(d-view.height)//2
   sheet=Image.new('RGBA',(d,d));sheet.alpha_composite(view,(ox,oy))
   pivot=32 if i not in [10004,10012,10019,10022,10028,10030,10032,10033] else 24
   tail=split(sheet,matte([(0,15),(pivot-12,16),(pivot,46),(pivot-4,61),(pivot-11,79),(0,87)]))
   ux,uy,bottom=(raised if name=='vault' else settled)[heroes.index(i)]
   # Cut from the wrist outward. Preserve the full pommel and robe when they cross.
   if i==10001 and name=='rest':
    shape=[(43,52),(32,52),(0,77),(0,100),(21,100),(43,58)]
   elif (i==10003 and name=='vault') or (i==10023 and name=='rest'):
    shape=[(0,0),(ux+4,0),(ux+4,uy),(0,bottom)]
   elif name=='vault' and i in [10002,10005,10015,10019]:
    shape=[(0,0),(100,0),(100,bottom),(ux,uy),(0,bottom)]
   else:
    shape=[(ux+2,0),(100,0),(100,bottom),(ux+3,bottom),(ux-2,uy)]
   detail=split(sheet,matte(shape))
   add(name,sheet,d//2,d//2)
   add(name+'Trail',tail,X(pivot-4),X(49))
   add(name+'Tip',detail,X(ux),X(uy))
 return [d,d]+[spec for spec,p in parts],parts

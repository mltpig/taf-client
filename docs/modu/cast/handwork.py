"""Author local arm rotations for the cast clip. All calculations are offline."""
from pathlib import Path
import math
import numpy as np
from scipy.interpolate import PchipInterpolator

hands=('lead','support')
joints=('Shoulder','Elbow','Wrist','Index','Thumb')
scripts={}
for row in (Path(__file__).parent/'handwork.txt').read_text().splitlines():
 if not row or row.startswith('#'):continue
 key,caption,frames,*vectors=row.split()
 curves=np.array([list(map(float,s.split(','))) for s in vectors])
 assert curves.shape==(4,5),key
 scripts[int(key)]=(caption,int(frames),curves)

# A pulse moves the fingers first. Wrist resonance stays small where the palm
# supports a solid object. The flute holes and pipa strings alternate hands.
ornaments={
 10003:([.44,.56],12,4),10006:([.5,.62],7,3),10008:([.61],10,4),
 10010:([.64],9,2),10017:([.51,.61],8,2),10020:([.41,.55],16,.6),
 10022:([.62],6,1),10024:([.53,.65,.77],8,3),10026:([.46,.59],13,3),
 10027:([.47,.56,.65,.74],11,3),10030:([.23,.32,.41,.5,.59,.68,.77],14,4),
 10031:([.25,.34,.45,.57,.69,.8],16,.3),10033:([.68],7,1)
}
paired={10011,10012,10020,10025,10031}
def rotate(vec,degrees):
 a=math.radians(degrees);c,s=math.cos(a),math.sin(a)
 return np.array([c*vec[0]-s*vec[1],s*vec[0]+c*vec[1]])

def close_grip(ctrl,q):
 # Solve the opposite elbow for the moving grip, in rib-local coordinates.
 # Preserve the resting elbow bend. A soft limit avoids a pop at full reach.
 p=lambda name:ctrl[name][0]
 l=p('leadShoulder');e=p('leadElbow');w=p('leadWrist')
 s=p('supportShoulder');a=p('supportElbow');b=p('supportWrist')
 r=q[:3].cumsum()
 target=l+rotate(e-l,r[0])+rotate(w-e,r[1])+rotate(b-w,r[2])-s
 upper=a-s;forearm=b-a
 bearing=lambda v:math.atan2(v[1],v[0])
 length1,length2=np.linalg.norm(upper),np.linalg.norm(forearm)
 if min(length1,length2)<.1:return
 elbow=math.remainder(bearing(forearm)-bearing(upper),math.tau)
 cosine=(target@target-length1**2-length2**2)/(2*length1*length2)
 bend=math.copysign(math.acos(float(np.clip(cosine,-1,1))),elbow)
 turn=bearing(target)-bearing(upper)-math.atan2(length2*math.sin(bend),length1+length2*math.cos(bend))
 raw=np.degrees([math.remainder(turn,math.tau),bend-elbow])
 upper,lower=12*np.tanh(raw/12)
 q[5:8]=[upper,lower,r[2]-upper-lower]

def cast(key,ctrl,beat):
 caption,frames,(prep,hit,carry,counter)=scripts[key]
 times=np.arange(frames+1,dtype=float)/frames
 score=np.zeros((frames+1,10))
 # The shoulder initiates the arc. Wrist/knuckle inflections and trailing hand
 # resolve later. PCHIP prevents rotations from overshooting keyed limits.
 for n in range(10):
  joint=n%5
  delay=(-.059,-.032,0,.022,.013)[joint]
  if n>=5:delay+= -.036 if key in (10005,10013,10017,10019,10029) else .053
  peak=beat+delay
  u,v,z=prep[joint],hit[joint],carry[joint]
  if n>=5:
   v=counter[joint];u=-.48*v;z=.35*v
  knots=[0,peak*.54,peak,peak+.07,peak+(1-peak)*.52,.915,1]
  score[:,n]=PchipInterpolator(knots,[0,u,v,.91*v,z,-.085*v,0])(times)
 if key in ornaments:
  pulses,k,w=ornaments[key]
  for i,t in enumerate(pulses):
   beatWidth=.057 if key in [10027,10030,10031] else .069
   ring=np.maximum(0,1-((times-t)/beatWidth)**2)**2
   if key in (10030,10031) and i%2:ring*=-1
   score[:,3]+=k*ring
   score[:,4]-=.62*k*ring
   score[:,2]+=w*ring
   if key in (10027,10030,10031):
    score[:,8]-=.85*k*ring
    score[:,9]+=.46*k*ring
 if key in paired:
  for q in score:close_grip(ctrl,q)
 score[0,:]=score[-1,:]=0
 return {side+joint:score[:,j+5*i] for i,side in enumerate(hands) for j,joint in enumerate(joints)}

def extra_points(ctrl,origin,w,h,step):
 # Insert additional skin vertices around the ivory hand silhouettes only.
 result=[]
 for side in hands:
  for joint in ('Wrist','Index','Thumb'):
   a,b=ctrl[side+joint][:2]
   delta=b-a
   normal=np.array([-delta[1],delta[0]])/max(1,np.linalg.norm(delta))
   for t in (0,.5,1):
    for shift in (-.22,0,.22):
     p=a+t*delta+normal*step*shift-origin
     if .2<p[0]<w-.2 and .2<p[1]<h-.2:result.append(p)
 return result

// Curves are authored in local joint space. The grip and distal edge are
// one rigid link. Follow-through belongs to hair, sleeves and silk streamers.
// Each row spans one stance. Luban pose.joint selects the sampled instant.
const shen=[
  // Sink and draw. The sword starts moving before the hip opens.
  {'belt.xy':[[0,-5],[-4,0],[-6,5],[-4,6],[2,3]],ribs:[-5,-2,2,3,5],
   head:[2,1,-1,-3,-4],arm:[-3,0,4,9,12],wrist:[-6,1,6,9,7],weapon:[-16,-7,5,13,16],
   guard:[1,0,-4],plume:[5,-1,-6],scarf:[4,-3,-7],tail:[9,2,-6,-5,1],hem:[-3,2,5]},
  // Rising cut, the tip accelerates through the centre of the stroke.
  {ribs:[5,2,-1,-3,-5],head:[-4,-2,4],arm:[9,4,0,-3,-4],wrist:[5,2,0,-3,-6],
   weapon:[32,16,3,-8,-15],guard:[3,0,-6],sleeve:[4,-3,-5],plume:[3,6,4,-1,-6],
   scarf:[5,0,-6],tail:[-2,3,7,2,-3],hem:[5,-2,-6]},
  // The leading knee folds under the pivot. Hair follows the turn late.
  {'belt.xy':[[0,4],[3,-2],[0,2]],ribs:[-5,0,6],head:[-1,2,-4],arm:[-3,1,5],
   wrist:[-6,-3,6],weapon:[-16,-10,1,12,23],guard:[-4,1,8],front:[-6,-2,6],shin:[8,0,-4],
   back:[-3,2,6],heel:[7,0,-5],scarf:[-6,-1,7],tail:[-10,-5,2,6,9],plume:[-5,-2,5],hem:[-6,2,9]},
  // Extension then a controlled wrist recoil.
  {'ribs.xy':[[-7,2],[2,-1],[4,0],[2,0],[0,0]],ribs:[-4,1,3,1,-2],head:[3,-1,1],
   arm:[-5,-1,-3,-2,-1],wrist:[3,0,-1,0,1],weapon:[-2,0,0,3,6],
   guard:[5,1,-5],sleeve:[6,-3,2],plume:[4,0,-6],scarf:[1,5,2,-3,-6],tail:[-8,-2,7],hem:[4,-4,-5]},
  // Drop into the last stroke. Keep the planted hand and sword off the floor.
  {'belt.xy':[[0,-6],[0,0],[1,3],[1,1],[0,-1]],ribs:[-6,-2,1,0,-3],head:[-1,1,4,0,-2],
   arm:[-5,0,-2,0,1],wrist:[-4,0,0,0,2],weapon:[-18,-5,0,-2,-8],guard:[2,-3,-7],
   plume:[-3,3,5,0,-4],scarf:[-6,4,8,4,0],tail:[-9,-2,7,2,-4],hem:[-4,1,6]},
  // Sword raised to the face, tassel and hair settle after the salute.
  {ribs:[4,1,-2,-1,0],head:[-2,1,0],arm:[5,-1,0],wrist:[4,0,0],weapon:[15,4,-2,0,0],
   guard:[-3,0,0],sleeve:[-4,1,0],scarf:[5,-3,0],tail:[8,3,-3,-1,0],plume:[4,-2,0],hem:[-4,2,0]}
]
// Xing Tian's round shield moves independently from the axe hand.
// The weight settles into the forward foot before the bronze edge descends.
const regent=[
  {ribs:[0,2,5],guard:[-7,0,7],arm:[-3,2,5],wrist:[2,4,7],weapon:[-6,1,7],tail:[-2,-7,5]},
  {'belt.xy':[[0,3],[5,-7],[3,-6],[0,1],[-8,6]],ribs:[3,7,4,1,-6],arm:[3,8,5,-5,-10],
   guard:[5,-4,-7],weapon:[8,6,1,-8,-14],scarf:[4,-2,-8],tail:[-8,1,5]},
  {'ribs.xy':[[6,-1],[-8,1],[-15,4]],ribs:[6,1,-5],arm:[3,-4,-5],guard:[-8,-1,3],weapon:[13,6,0],tail:[-5,1,9]},
  {'belt.xy':[[6,-6],[-8,1],[-10,2],[-4,1],[0,0]],ribs:[4,-4,-1],arm:[1,0,-1],wrist:[-3,3,6],
   weapon:[13,5,0,-5,-8],guard:[8,-2,-6],tail:[-9,3,7]},
  {'belt.xy':[[1,-4],[0,2],[0,1],[1,0],[1,-1]],ribs:[6,-1,0,1,2],arm:[4,-1,0],weapon:[10,-3,0,1,4],
   guard:[-3,1,5],scarf:[5,-8,-6,0,4],tail:[8,-5,-8,1,6]},
  {ribs:[-5,0,5],guard:[-9,0,13],arm:[-6,1,7],weapon:[-8,0,7],tail:[-3,5,12]}
]
module.exports={shen,regent}

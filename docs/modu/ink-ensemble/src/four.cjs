// Four original post-render captures, all stopped before the first ultimate.
// At 15 fps every 60 Hz frame is visible in the 1/4-speed review.
const path=require('node:path'),{execFileSync}=require('node:child_process')
const output=path.resolve(__dirname,'..','four.gif')
const clips=[[16,'空间次元斩击','骆乘风'],[0,'月波形态剑气','沈照红'],[8,'魔法球','巫青篆'],[2,'飞白干刷斩','秦听雨']]
const inputs=[],filters=[]
clips.forEach(([id,move,name],i)=>{
    inputs.push('-framerate','15','-start_number','4','-i',path.join(process.env.INK_CAPTURE,'after'+id+'-%03d.jpg'))
    const type=(text,x,y,size,color,font)=>"drawtext=fontfile='/System/Library/Fonts/"+font+".ttc':text='"+text+"':x="+x+":y="+y+":fontsize="+size+":fontcolor=0x"+color
    filters.push('['+i+':v]trim=end_frame=39,setpts=PTS-STARTPTS,crop=492:238:320:232,pad=500:290:4:44:0x102122,'+
        type(move,18,8,24,'FFE6BF','Supplemental/Songti')+','+type(name,390,13,17,'B6CAC2','STHeiti Light')+'[q'+i+']')
})
filters.push('[q0][q1][q2][q3]xstack=inputs=4:layout=0_0|500_0|0_290|500_290,pad=1000:620:0:0:0x102122,'+
"drawtext=fontfile='/System/Library/Fonts/STHeiti Light.ttc':text='墨渡   /   四类普攻                                                                                          实战录制      0.25 ×':x=18:y=588:fontsize=18:fontcolor=0xDBC397,split[g][h];[h]palettegen=stats_mode=diff[p];[g][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle")
execFileSync(process.env.FFMPEG||'ffmpeg',['-y','-loglevel','error',...inputs,'-filter_complex',filters.join(';'),'-loop','0',output],{stdio:'inherit'})

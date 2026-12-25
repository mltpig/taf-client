# 墨渡 · 夜渡小祟

[芦灯渡实战](pve.mp4) · [26 种动作序列](sequence.mp4) · [逐帧查看](../motion.html#night) · [312 张透明 PNG](night-frames.zip) · [图集帧序和锚点](frames/index.json)

## 九尾狐与恶灵

[双人动作谱](spirits.mp4) · [实战测试波次](spiritWave.mp4) · [格内原尺寸](spiritWave.png) · [布阵场景放大检查](spiritStage.png)

![九尾狐与恶灵的三面、受击和八帧行进](spirits.png)

- [九尾狐](../motion.html#fox) 使用 50031。图 1 的乌鸦换成尖耳、细腿、披颈毛的飞狐。十二幅[狐身](shadow50031.png)按臀部对位，从[三种尾片](fox-plumes.png)装配九个独立插槽。每条有尾根、尾尖两根骨骼，根部接腰胯，尾段加权过渡，沿扇面错时摆动。正面向两边展开，侧面向后扫，受击时收束。整身 27 骨，11 个插槽。实战碰撞框仍为 65 × 45。
- [恶灵](../motion.html#wraith) 使用 50022。图 2 的鱼换成弯角、长发、双爪和下摆化烟的游魂。[十二幅原画](shadow50022.png)依次表现垂手、抬肘、蓄势、扬爪、前探、下扫、回落和后掠。10 根骨骼中的臂、爪、发、衣摆和末梢随帧继续摆动。实战碰撞框仍为 41 × 55。
- 两者通过 [inkFoes3_ske.json](../../../../assets/resources/inkCast/inkFoes3_ske.json) 和 [公共图集](../../../../assets/resources/inkCast/inkFoes_tex.png) 进入原生 DragonBones。物种名保存在展示资料的 form 字段，游戏表仍用衔书鸦和骨鳍游。图鉴沿用 [monster10031](../../../../assets/resources/icon/monster/monster10031.png) 和 [monster10022](../../../../assets/resources/icon/monster/monster10022.png)。游戏表中照卷鱼 90081 与 50022 共用后一个头像，因此图鉴也会显示恶灵。照卷鱼实战仍为原本的鱼形，单独的[鱼形备用头像](../../../../assets/resources/icon/monster/monster10006.png)保留。

![持盾角兵与长尾兽](leads.png)

## 造型与动作

按用户提供的角兵、长尾兽和角兵配色三张图制作。伏苇爪保留尖口、两只竖耳、低背、细长腿和一根鞭尾。踏浪伥保留弯角、短甲裙、窄盾和月牙戟。22 种普通小兵及 4 种元素影逐个重画。13 位首领保留甲片白线，河灯、金灯和敌方镜像侠客保留原设计。

- [第一卷](roll1.png) 为芦灯渡至衔书鸦，[第二卷](roll2.png) 为空囊鬼至折纸童，[第三卷](roll3.png) 为重折童至影碑，[第四卷](roll4.png) 为照卷鱼及元素影。
- 每张 1024 × 768 的透明图集有四列三行。首行是正面、左侧、四分之三背面及后仰受击。其余两行按实装次序排八帧行进。单格 256 × 256，锚点在 (128,128)，向右时由游戏原有节点镜像。背面角度因角色不同而变化。PNG 是实际蒙皮和插槽的标准姿势采样，角色在战斗中继续随骨骼、速度和受击变化。
- 取角兵参考图的主体暗部中位数，统一为暖黑 `#1A1614`。朱红眼 `#E00E12` 独立切出。踏浪伥的盾纹、角面侍的盾月另用浅金 `#EAD2A4`。小尺寸下放大原画眼片，使红光保持可读。遮挡时关闭对应色层。参考图棋盘格没有进入纹理。
- [关节和周期](cues.txt) 逐个指定 30 Hz 下的周期、步序、腰胸头和支链位置。步序数字 1 至 8 代表源图第二行第一格到第三行末格，伏苇爪按腾空、触地、蜷身和蹬地重新排帧。角色进入时由正面切至侧身，移动循环八帧，受击后回到侧身，退场时转背。飞行和游泳角色以眼位稳定头部，贴地角色以足底和重心对齐。
- [裁切和蒙皮](../shadow_cels.py) 根据图层连通区域切分 AI 原画，制作纸身、红眼、刻纹透明度版。白色遮罩是供原生龙骨插槽着色使用的纹理，预览最终颜色请看下表「实装帧」。九尾狐有 27 根骨骼，其他小怪有 9 至 11 根骨骼，采用共享骨骼和分帧网格。每个顶点最多三根骨骼加权。运行时统一读取原有 inkFoes_tex 图集，未增加怪物纹理页。骨架分为 11 组，复用原 6 组 UUID 并新增 5 组。生成器同时更新 [InkBones.ts](../../../../assets/scripts/app/model/hero/InkBones.ts)、[预制体](../../../../assets/resources/prefab/fight/monsterItem.prefab) 和 [按 ID 映射](../monsters.json)。
- 同步更新 27 个小怪相关头像及关卡印章，沿用 [原路径及 UUID](../original.json)。90061 和 90081 仍按游戏表共用 50001 和 50022 的图鉴入口，各自新头像另存原备用 10004 与 10006。实战全部按独立 ID 取图。没有改动数值、碰撞、寻路、掉落或存档。

## 多面图与序列

|ID|小怪|AI 原画|提示词|实装帧|循环帧数 / 30 Hz|
|---|---|---|---|---|---:|
|50001|伏苇爪|[三面和动作](shadow50001.png)|[生成记录](shadow50001.txt)|[序列](frames/50001.png)|16|
|50002|踏浪伥|[三面和动作](shadow50002.png)|[生成记录](shadow50002.txt)|[序列](frames/50002.png)|21|
|50011|赤蹄影|[三面和动作](shadow50011.png)|[生成记录](shadow50011.txt)|[序列](frames/50011.png)|17|
|50012|驮碑兽|[三面和动作](shadow50012.png)|[生成记录](shadow50012.txt)|[序列](frames/50012.png)|22|
|50021|窥闸鱼|[三面和动作](shadow50021.png)|[生成记录](shadow50021.txt)|[序列](frames/50021.png)|24|
|50022|恶灵（骨鳍游）|[三面和动作](shadow50022.png)|[生成记录](shadow50022.txt)|[序列](frames/50022.png)|26|
|50031|九尾狐（衔书鸦）|[狐身](shadow50031.png) · [尾片](fox-plumes.png)|[狐身](shadow50031.txt) · [尾片](fox-plumes.txt)|[序列](frames/50031.png)|20|
|50032|空囊鬼|[三面和动作](shadow50032.png)|[生成记录](shadow50032.txt)|[序列](frames/50032.png)|29|
|50041|照面奴|[三面和动作](shadow50041.png)|[生成记录](shadow50041.txt)|[序列](frames/50041.png)|26|
|50042|背面奴|[三面和动作](shadow50042.png)|[生成记录](shadow50042.txt)|[序列](frames/50042.png)|16|
|50051|朱线傀|[三面和动作](shadow50051.png)|[生成记录](shadow50051.txt)|[序列](frames/50051.png)|17|
|50052|剪线傀|[三面和动作](shadow50052.png)|[生成记录](shadow50052.txt)|[序列](frames/50052.png)|17|
|90001|焦灯蠹|[三面和动作](shadow90001.png)|[生成记录](shadow90001.txt)|[序列](frames/90001.png)|16|
|90011|折纸童|[三面和动作](shadow90011.png)|[生成记录](shadow90011.txt)|[序列](frames/90011.png)|18|
|90012|重折童|[三面和动作](shadow90012.png)|[生成记录](shadow90012.txt)|[序列](frames/90012.png)|18|
|90031|逐风鸢|[三面和动作](shadow90031.png)|[生成记录](shadow90031.txt)|[序列](frames/90031.png)|15|
|90032|逆风鸢|[三面和动作](shadow90032.png)|[生成记录](shadow90032.txt)|[序列](frames/90032.png)|16|
|90041|潭底鳄|[三面和动作](shadow90041.png)|[生成记录](shadow90041.txt)|[序列](frames/90041.png)|18|
|90051|角面侍|[三面和动作](shadow90051.png)|[生成记录](shadow90051.txt)|[序列](frames/90051.png)|22|
|90061|伏城爪|[三面和动作](shadow90061.png)|[生成记录](shadow90061.txt)|[序列](frames/90061.png)|19|
|90071|影碑|[三面和动作](shadow90071.png)|[生成记录](shadow90071.txt)|[序列](frames/90071.png)|22|
|90081|照卷鱼|[三面和动作](shadow90081.png)|[生成记录](shadow90081.txt)|[序列](frames/90081.png)|26|
|100001|金纹影|[三面和动作](shadow100001.png)|[生成记录](shadow100001.txt)|[序列](frames/100001.png)|26|
|100002|水纹影|[三面和动作](shadow100002.png)|[生成记录](shadow100002.txt)|[序列](frames/100002.png)|28|
|100003|火纹影|[三面和动作](shadow100003.png)|[生成记录](shadow100003.txt)|[序列](frames/100003.png)|23|
|100004|风雷影|[三面和动作](shadow100004.png)|[生成记录](shadow100004.txt)|[序列](frames/100004.png)|21|

## 实装验证

[实测记录](results.txt) · [同屏候势](nightIdle.png) · [行进](nightWalk.png) · [受击](nightRecoil.png) · [首波](battle.png) · [密集同屏](density.png) · [动作谱](nightGallery.png)

独立源码副本由 Cocos Creator 2.4.6 构建为 Web Mobile 调试包，端口 19163。离线测试在布阵场景临时摆出 26 个关闭碰撞的样本。读取原生插槽确认 26 个纸身均为 RGB (26,22,20)，覆盖 208 张行进帧和 104 张姿态帧。9 个尾片插槽均可见，18 根尾骨及恶灵的 5 根局部骨骼从待机转入行进均有独立角度变化。放大检查只把显示节点放大 3.5 倍。随后移除样本，按原入口开战。已检查 41 条敌人及灯记录、回池、暂停、倍速、九卷背景和 147 个图标加载。未逐关通关，未检查真机与原生平台。图集按战斗尺寸制作，放大时纤细轮廓会有少量柔化，尾巴和后腿在奔跑时会短暂交叠。

两段录屏均在独立测试页面为阵容补入白凝霜和燕北川。芦灯渡录像沿用原出兵，为四侠补能。九尾狐与恶灵同场录像仅在测试页面把出兵 ID 交替设为 50031 和 50022，使用原路径、伤害、碰撞和速度。录到 24 只九尾狐、23 只恶灵，分别有 14 只和 11 只触发受击。实际关卡出兵表未改。

## 重建

依赖和浏览器参数见 [角色文档](../README.md)。先从项目根目录生成战斗图集及动作数据，导出实际着色的胶片后再从侧面帧生成头像。下面的命令不会重新生成侠客骨架。

```sh
python3 docs/modu/cast/slice.py --small-only
node docs/modu/cast/export-motion.cjs
node docs/modu/cast/record-night.cjs
python3 docs/modu/cast/slice.py --night-icons
python3 docs/modu/cast/night/archive.py
node docs/modu/cast/record-motion.cjs --night
node docs/modu/cast/record-motion.cjs --spirits
node docs/modu/cast/record-motion.cjs --monsters
node test/ink-cast.cjs
node test/ink-cast-gallery.cjs
CAST_PORT=19163 node test/ink-cast-web.cjs
CAST_PORT=19163 node test/ink-cast-web.cjs --spirits
```

只更新这两张头像时可用 `python3 docs/modu/cast/slice.py --night-icons 50031 50022`。同场测试产生的 spiritWave.webm 可用 FFmpeg 转成 H.264 MP4。

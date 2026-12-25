# 墨渡 · 技能和普通攻击制作手册

[金砺的金色法相](guardian.mp4) · [唐小满与金砺](duet.mp4) · [抬手前后对照](hand-compare.png) · [四人普攻慢放](attacks.mp4) · [同帧定格](attacks.png) · [两种斩击慢放](thread-cuts.mp4) · [19 人大招实录](ultimates.mp4) · [大招一览](ultimates.png) · [血雨万剑](blood-rain.mp4) · [逐人对照](index.html) · [原包与提示词](../ink-ensemble/freehand/README.md)

**19 位侠客的普攻均为单体直击。** 9 位用次元斩，10 位用飞白干刷斩。每人独立配色，大招和普攻共用一组七阶色。正式客户端只读取 `assets` 下的图集。[本机逐人回放](http://127.0.0.1:19932/?view=new#10002)可切换[同帧配色对照](http://127.0.0.1:19932/?view=both#10029)。两边都采用本次的单体直击和四轮血雨，仅替换配色图集与对应帧表。

![逐人斩击与细线色卡](strikes.png)

[四人普攻慢放](attacks.mp4)按四分之一速度放映，角色为骆乘风、沈照红、祝飞焰、金砺。标注根据实际扣血记录点亮，见[录制数据](attacks.json)。[五段连击原包](art/five)和[早期素材档案](../vfxsmith/source)供制作新招参考。

## 一张新招制作单

开始画之前把这几项写清楚。下面是祝飞焰的例子。

| 要定的事 | 大招 | 普攻 |
|---|---|---|
| 谁在什么时机施放 | 10006 祝飞焰，100062 三轮流火，施法时一次 | 同一侠客，100061，实战扣血时触发 |
| 最重要的轮廓 | 贴地聚火，三股红焰逆风翻卷 | 朱橙细笔，飞白散锋 |
| 哪一点必须不动 | 目标脚下。三轮共用一次火场 | 细线两端分别跟随侠客与怪物 |
| 如何读出发力 | 一小点火种先压低，火柱提起后反卷，碎火上扬 | 侠客抬手，连线和目标斩痕同时亮起，当帧扣血和跳字 |
| 颜色 | 朱砂暗边，橙红焰体，少量暖白焰心 | 取同一角色的朱砂色阶，保留透明笔丝 |
| 何时消失 | 现有视觉寿命 2.01 秒内收尽 | 细线 0.108 秒，斩痕 0.32 秒 |
| 验收 | 只见一个火场，中路不撞波次栏，不加命中圈 | 三只怪重叠只伤一只，目标失效不空画斩痕 |

保持一个清晰的主形、一条主要发力方向。手绘版可以重画轮廓、改变轻重节奏、留白和笔锋。受击者、伤害次数、技能时间、冷却和碰撞始终由游戏给出。角色分色独立，默认不叠加全屏染色、额外伤害或全局停顿。

## 第一步　把原包当作动作参考

1. 在自己的素材库导出 **Sprite sheet + JSON**，保留透明背景和原始尺寸。保留 ZIP、授权与来源。GIF 适合快速看片，后续分帧需要 PNG、JSON、支点和逐帧时间。
2. 运行 [inspect_zip.py](src/inspect_zip.py)。它使用 Python 标准库，默认只读。加 `--out` 可在新建或空的临时目录导出 `manifest.json` 和每招的原 PNG、JSON。新包可以先单独检查，无需改动 28 包历史基准。
3. 对照画面找四个关键瞬间。**起势**看力量从哪里开始，**行进**看朝向与转折，**接触**看最亮笔锋落在哪，**收势**看残墨往哪里消失。固定脚底、刃尖或阵心中的一个锚点。预览可参考 `beatFrames`，游戏结算仍看实际事件。

以下命令都从项目根目录运行。示例用现有「三轮流火」，换成新包时替换最后一个路径。

```sh
H=docs/modu/hand-runtime
E=docs/modu/ink-ensemble
D=docs/modu/vfxsmith
WORK=$(mktemp -d)
python3 "$H/src/inspect_zip.py" --out "$WORK/input" "$D/source/crimson-eclipse-blood-altar-v1-1cf20fdd.zip"
```

这个包共 67 帧，原图 2048 × 1728，格子 256 × 192，支点为单格左上角起算的 (128, 162)。总时长 2792 毫秒，节拍帧为 6、11、17、26、33、37。空帧和每帧的 `duration` 都有意义。`knownArchive` 表示与[本项目已有清单](../vfxsmith/sources.json)的 SHA-256 一致，新文件需要另核授权。

检查器接收 VFXSmith 的规则网格、无旋转无裁剪 RGBA8。单 ZIP 上限 40 MiB，PNG 上限 32 MiB 和 16,777,216 像素，JSON 上限 2 MiB，批量导出上限 128 MiB。大图可先在导出端拆成几组。旧 [unpack.py](../vfxsmith/src/unpack.py) 会刷新历史清单，且限定 28 份，新招用前面的检查器。

## 第二步　做可核对的彩墨版

给**单份新包**上色时，先按下文「准备环境」安装依赖，再运行这段。用上一节的 `input` 目录即可。`altar` 选择火焰的走笔方向，`cinnabar` 选择朱砂色阶。第二行列出其他走笔与颜色。

```sh
node "$H/src/colour.cjs" "$WORK/input" altar cinnabar
node "$H/src/colour.cjs" --help
```

文件在 `$WORK/input/colour-altar-cinnabar/` 下，`sheet.png` 和 `sheet.json` 可以直接配对查看。每次处理一包，改最后一个词即可另出其他配色。相同组合已有结果时会停止，重新生成可另选空目录。新的刀锋可试 `brush gold`，水寒用 `snow frost`，雷击用 `storm azure`。

彩墨是动作校样。它保留原有透明度、画布、时间和位置，只改内部色彩与纹理。适合核对飞行方向、前后层、爆发时间，以及不同角色是否一眼可分。

- [pack.cjs](../ink-ensemble/src/pack.cjs) 的 `byId` 把内部键连到素材短名。例子是 `altar` 对应 `crimson-eclipse-blood-altar`。`tones` 选朱砂，`roles` 定义每个普攻的色系。
- [paint.cjs](../ink-ensemble/src/paint.cjs) 按亮度取深、中、浅的色阶，沿招式方向采样 [笔触纹理](../ink-ensemble/art/pigment.png)。纹理位置跟着画面中的笔走，逐帧任意换随机种子会造成闪烁。
- [audit.cjs](../ink-ensemble/src/audit.cjs) 把裁切后的帧还原，比较每帧透明度、外框、重心、时间和支点。[现有校样](../ink-ensemble/fidelity.md) 的 1,355 帧全部通过。这个逐像素指标只适用于**原包和彩墨**。
- 重建现有校样可运行 `node "$E/src/pack.cjs"`。默认输出到独立归档，接着运行 `node "$E/src/audit.cjs" --check`。对照页服务用 `node "$E/src/serve.cjs"`，访问[三栏对照](http://127.0.0.1:19928/plates.html#altar)。依赖安装见后文。

## 第三步　重画动作

从彩墨校样里提取发力方向、色系和接触节拍，另画透明分帧。**这一步需要创作新原画。** 本次用内置图像生成工具创作手绘风分帧，接着按每一招编排笔锋、飞白、飞溅、雷枝与碎光。直接运行烘焙器会重复使用现有原画。

1. 画一张透明 4 × 4 图。通常上下两组各画 8 个连续姿态，特别复杂的火、雷各占 16 格。从左到右、从上到下，脚底或轴心固定，保持相同机位和光源。细丝也留在格内。禁止画出底纸、格子、黑底、文字、角色或界面。
2. [原画清单](../ink-ensemble/freehand/README.md)列出每张图和提示词。以 [流火](../ink-duet/art/fire.png) 为例，先画小火种、反卷和断裂的焰舌，再画余火散开。按技能区分落雷的断折、冰寒下坠、月弧侧掠和干笔斜挑。
3. 需要随碰撞独立运动的部分单画。[补画分件](art/details.png)的四行依次是箭、下落金剑、命中碎光和霜屑。参见[实际生成提示词](art/prompt.json)。不要把六枚箭与敌人的固定位置画在一个长条里。
4. 新的主图放入 `ink-ensemble/freehand/`。在 [score.js](../ink-ensemble/freehand/score.js) 的 `book` 定义名称、起始格、调色、最大宽高和爆发进度。`poses` 管姿态切换，`wake` 画运笔或余势，`finish` 画刃口与接触。为新动作检查 `group`、`fly`、`bottom` 的定位和节奏。
5. 运行 `node "$E/src/register.cjs"` 生成 [grid.json](../ink-ensemble/freehand/grid.json)。同组各格共用一个外框，避免每一帧都重新居中。分界处若有非透明像素，逐格查看，像 `edge` 和 `ward` 那样调整切线。分件的切线在 [bake.cjs](src/bake.cjs)，目前按 1254 × 1254 原图录入，替换不同尺寸时同步调整。
6. 重启三栏服务，按空格暂停，左右键看单帧，按「看爆发帧」核对重心。预览的三栏共享原包总时长，实战以游戏事件和战斗时钟驱动。

**可复用的原画提示词**　把方括号里的内容替换为制作单中的决定。

> 为原创皮影仙侠塔防创作一张透明背景的 4 × 4 连续动作原画图集。十六格等大，按行从左向右读。主体是 [贴地反卷的三股朱砂火焰]。镜头固定，[阵心] 在每格 [横向一半、纵向八成]。前四格压势聚气，接着四格运笔发力，再四格在落点爆开，最后四格断成碎墨消失。深色薄锋，大片 [朱砂] 干湿浓淡明显，亮色只放在 [焰心与卷边]。每格主形发生变化，碎点沿力的方向飞出，保留留白和飞白。四边留一道透明安全带。不要人物、场景、文字、边框、格线、地面光圈或全屏光雾。

## 第四步　把原画做成真正的游戏动作

[recipes.cjs](src/recipes.cjs) 的 `shows` 描述大动作，`details` 分配箭矢、落剑与碎光，`reprises` 复用对应的组合技，`pool` 更新原有图集里 64 个辅助小切片。[colours.json](src/colours.json) 存放角色普攻绑定和各自色阶。

### 用三轮流火走一遍

| 所在位置 | 这次如何填写 | 为什么 |
|---|---|---|
| `score.js → book.altar` | `['fire', 0, 'fire', 423, 399, .56, …]` | 用 fire 原画，从 0 格开始，归一化进度 56% 为主爆发 |
| `recipes.cjs → shows.altar` | `[44, .61, 420, 438]` | 在 840 × 528 设计画布取 44 个透明样本，离线绘制比例 0.61，(420,438) 为阵脚，坐标从左上量 |
| [SmithRoster.ts](../../../assets/scripts/app/model/SmithRoster.ts) | `10006 → 100062 → altar` | 一位开放侠客只选一个大招 |
| [InkRepertoire.ts](../../../assets/scripts/app/model/InkRepertoire.ts) | `release`，`ground`，2.01 秒，等比限高 210 | 只在施放时起一个火场，保留高分辨率原图，给顶端留白 |
| [InkTheatre.ts](../../../assets/scripts/app/model/InkTheatre.ts) | 取目标坐标并应用 `registration.altar` | 裁掉透明边后阵脚仍压住目标。三轮碰撞仍由原发射器负责 |
| [BrushEffects.ts](../../../assets/scripts/app/module/pve/BrushEffects.ts) | 朱砂封门、风火和预警复用同一原画，预警保留战术标线 | 复用的笔画也要跟随原图比例和落脚点 |

`release` 代表施放，`field` 代表实际区域生成，`pulse` 代表原技能的一次脉冲，`strike` 代表真实受击，`assist` 代表友方受益，`passive` 代表实际状态生效。触发点选择其中所需的事件，避免放一次技能叠出多个全尺寸主体。延迟区域按首次伤害时间调整画面的重笔进度。比如寒梅十落的首次有效延迟为 0.3 秒，随后落霜仍随原脉冲出现。

### 金砺的八面佛与唐小满的彼岸花海

[花海原速和半速](higan.mp4) · [花海定格](higan.jpg) · [金砺原速和半速](guardian.mp4) · [八风定格](guardian.jpg) · [三帧动作](guardian-motion.jpg) · [两招完整实战](duet.mp4) · [两招定格](duet.png) · [碰撞、命中与回收](duet-battle.json)

这两招从透明原画起稿，没有对应的像素原包。沿用[写意手绘规范](../ink-ensemble/freehand/README.md)的分格、统一支点和四段发力，按角色七阶色上色。原画由内置 `image_gen` 生成，保留了[提示词和参考图关系](art/duet/prompts.json)。[逐帧编排](src/duet.js)负责取格、运笔、透明边缘与飞溅。[烘焙程序](src/bake.cjs)输出共用图集和支点。战斗中只播放已烘焙的片段。

**八面佛 100022**　金砺背后浮起金色法相，双臂展开。目标周围的八道金风成对起笔，先沿切线走，再转向中心。双掌合拢的瞬间，落点炸开一道竖锋，两侧金墨贴地散开，碎墨随重力落下。动作共 1.83 秒。技能保留 360 射程、96 半径、1.15 秒出伤与 720% 基础倍率，同一敌人只结算一次。

- [合掌法相](art/duet/vow.png)有九个姿态。每格先清除相邻图案的毛边，再配合袖风、重心和掌间亮光，烘焙为十八帧。法相在金砺身后，脸部和胸腹透出纸面，合掌时的亮光只占掌心一小块。
- [八风与碎墨](art/duet/winds.png)将尖锋、回卷、竖向爆发和两侧飞溅拆开。八道风共用一段十二帧的 `windTip`。每道风以笔尖为支点，按方向和起笔时间独立转动，在最后约三分之一的蓄势时间内加速收拢。未收到实战命中事件时，八个笔尖与中心始终保留距离。
- [InkTheatre.ts](../../../assets/scripts/app/model/InkTheatre.ts)按真实区域实例匹配法相和风锋。收到命中事件才合掌、让八锋归心，并在中心播放一次十四帧的 `windBreak`。追猎回放若直接传入接触事件，直接播对应的合掌和爆发。密集战斗中若池内位置不足，整组风锋一起省略。伤害、受击与门派进阶独立结算。
- 受击者的皮影沿落点向外短暂偏移，战斗根节点和碰撞体保持原位。多个目标同时受击共用一次重音。[技能短片](guardian.mp4)是独立 Web Mobile 构建的实战画面。逐帧录制时不采集系统声音，在原速和半速的实际接触帧各同步一次游戏自带的 [fist-finish.wav](../../../assets/resources/inkHit/fist-finish.wav)。

**彼岸花海 100252**　射程 480，半径 125，落笔后 0.2 秒开花，持续 3.6 秒。用[俯视花冠与散瓣](art/duet/ground-petals.png)绘制 76 朵无茎小花，按距离分三层由内向外铺开。大部分花冠宽 25 至 40 个画布单位，先拢后开。层次只改变画面，整片 `higan` 共用一个判定区域，`pistil` 在真实受击时洒出花瓣。参考[彼岸花技能资料](https://bkso.baidu.com/item/%E5%BD%BC%E5%B2%B8%E8%8A%B1/20806430)中花海分层与入阵受伤的思路。实战使用《墨渡》的计时制和原创手绘分帧。

[HurtRect.ts](../../../assets/scripts/app/model/bullet/HurtRect.ts)以战斗时钟和怪物实例、uid 记录下次可受伤时间。每次基础倍率 100%，同一敌人间隔至少 0.6 秒，站满六次合计 600%。离开再进、两片花海重叠都沿用同一冷却。后来进入的怪物独立计时。

[双招实测](src/duet_battle.py)在经典模式布置两位侠客。常速、二倍速、特效开和关共 8 组，核对 200 次主动命中，其中 184 次花海伤害、16 次八风伤害，另有 2 组中途退出。实录用[单人施法场景](src/duet_movie.py)，实际怪物寻路和扣血，保留跳字。金砺单人片段在第 24 帧发动，第 93 帧八道笔锋同点汇聚，三只怪各受击一次。录制基准为每秒 60 帧。

**旧灯技能清理**　保留唐小满的侠客槽和动作。100252 对应花海，100253 只用于飞白干刷斩。旧掉落、状态免疫、每十二击银两或回怒、全队增伤和保留最后一格灯火的能力已移除。关卡船灯和消耗品护灯符仍然生效。见[表检查](../../../test/modu-tables.cjs)、[命中检查](../../../test/ink-evolution.cjs)和[扑灯检查](../../../test/last-light-harbor.cjs)。

### 顾雁行的五段剑式

[原包、彩墨与写意实战慢放](five.mp4) · [实战逐帧定位](http://127.0.0.1:19932/?view=new#10007) · [上传的五段连击](art/five/five-stage-sword-combo-vfx-v1-aaed4d8d.zip) · [透明原画](art/five/strokes.png) · [绘制要求](art/five/prompt.json)

顾雁行的「风卷千重」100072 沿用原表的五次 60° 扇形判定，每段造成攻击力 80% 的伤害。瞄准方向决定扇形和落点。[InkTheatre.ts](../../../assets/scripts/app/model/InkTheatre.ts) 让五式始终正着播放，只在目标位于左侧时水平翻转。即便朝斜上或正下方施法，第五式「落潮」也从上向下劈，砸地水花沿地面向两侧散开。

[下劈前后对照](sweep-compare.png) · [方向对照慢放](sweep-compare.mp4) · [八方向实测](sweep-direction.json)

用 [sweep_direction.py](src/sweep_direction.py) 在常速和二倍速各测八个方向。每次布置五个目标，其中两个在扇形内。两版各有 80 段、160 次实际命中。新旧落点、受击对象、伤害、命中时刻、各段动画帧都一致。原来正上、正下施法时第五段会横转 90°，现在全部保持 0° 旋转。

用户提供的[源包记录](art/five/manifest.json)来自 VFXSmith 的 Smith 导出，240 × 148，30 帧每秒，支点 (96,112)，46 帧共 1,533 毫秒。原包没有写入节拍点，以下分段为按画面选取的制作判断。彩墨试色保留每帧透明度、时长与支点。写意版按实战节奏重画，视频左侧两栏对齐每个动作的首尾，右侧为 60 Hz 实战采样。19 人横向对照里的两栏都使用正向五式，左栏演示原配色。沈照红和温含烟的配色已与原色一致，复查两人的采样画面没有可见颜色变化。

| 五式 | 参考帧（从 0 起） | 判定时刻 | 图集键 | 新画面 |
|---|---|---|---|---|
| 破风 | 0–11 | 0 秒 | `sickle` | 低位横掠，刃尖扬起短促墨浪 |
| 交锋 | 12–15 | 0.2 秒 | `sickle2` | 两笔一先一后，在受击点交叉 |
| 回挑 | 16–21 | 0.4 秒 | `sickle3` | 从左下反挑，锋尖勾回上方 |
| 环扫 | 22–29 | 0.6 秒 | `sickle4` | 刃尖绕低椭圆运动，近浓远淡 |
| 落潮 | 30–45 | 0.8 秒 | `sickle5` | 重弧向下，散墨抛落，水纹收尽 |

[分帧绘制](src/five.js)取九张原画，按笔锋方向逐渐露出笔丝，叠加旋转的刃尖及抛物线飞溅。[图集程序](src/bake.cjs)按每秒 40 帧收录为 8、8、8、8、16 帧。实战中前四刀各放 0.25 秒，仅末端可重合约 0.05 秒，最后一刀延至 0.56 秒。每次出招由 [BulletHcircle](../../../assets/scripts/app/model/bullet/BulletHcircle.ts) 的实际脉冲给出段位，按锥形方向和本段命中目标的平均距离落笔。未命中时只在锥内演出，受击层只在扣血时出现。段位跟随独立施法对象重置，开关特效不会补发上一刀。

复作这三栏需要先按下方步骤录好写意实战，并设置 `H`、`WORK` 和 `INK_CAPTURE`。保留原图的 Smith 导出名和 UUID 路径。复查脚本会比对原包散列和当前游戏帧表。

```sh
python "$H/src/inspect_zip.py" "$H"/art/five/*.zip --out "$WORK/five"
node "$H/src/colour.cjs" "$WORK/five" brush jade
FFMPEG=$(python -c 'import imageio_ffmpeg as f;print(f.get_ffmpeg_exe())') node "$H/src/five-reel.cjs" "$WORK/five" "$INK_CAPTURE"
```

### 沈照红的血雨万剑

[原画](art/rain/swords.png) · [生成提示](art/rain/prompt.json) · [逐帧编排](src/rain.js) · [命中定格](blood-rain.png) · [实战与慢放](blood-rain.mp4) · [伤害验证](rain.json)

沈照红的大招沿用 100012。施法距离 500，落点半径 136。在 [modu_native.json](../../../assets/resources/json/modu_native.json) 里将四次判定设为 0.30、0.55、0.80、1.05 秒，各取攻击力的 200%。持续在范围内的单个目标最多吃满 800% 基础倍率。实际出现时间取决于发射器加入场景的帧和战斗步长。验证中攻击力 40，吃满四次扣 320，减伤 25% 扣 240，半途进入或退出各扣 160，范围外不扣血。

原画拆成三种锋形、云层和两组落墨。程序将 40 把剑分成 9、9、9、13 四批，穿插 41 道细雨，最后由主剑压阵。`bloodRain` 用 42 帧表现 1.5 秒的整场剑雨。`bloodPoint` 仅在敌人实际受击时播放 8 帧。画面里的每把剑都不单独计伤。退出战斗的用例在第一轮后销毁场景，检查剑雨和四个命中层随场景释放。

### 金甲镇渡的随机落点

闻九章的 100192 每次发射重新选敌。施法时还不知道 15 次落击各自会命中谁，因此施法者身上不生成剑阵。只有原弹体真正命中时，才以同一名怪物为锚点，背后铺开金色剑阵 `rain`，身前落下剑锋 `smite`。目标移动时两层同步跟随。后续区域脉冲保留受击反馈，不再重放整组剑阵。

[查看这招的实战](http://127.0.0.1:19932/?view=new#10019)。[回放记录](replay.json)中闻九章的 `goldRain` 分别记录直接命中、剑阵和剑锋的帧号与坐标。复录时用新的 `INK_CAPTURE` 目录，避免复用旧片段。

### 普攻与角色身份

金砺使用自己的 `h10015` 站立骨骼、动作、角色头像和传记，继承 10002 的出战位、养成、残影、飞白干刷斩 100021 与八面佛 100022。通过 [SmithRoster.ts](../../../assets/scripts/app/model/SmithRoster.ts) 与 [NativeArts.ts](../../../assets/scripts/app/model/hero/NativeArts.ts) 在运行时映射形象和文案。原始表和存档键保持兼容，10015 的旧技能未开放。英雄信息、借招署名、实战和预览都使用金砺。

普攻在 [NativeArts.ts](../../../assets/scripts/app/model/hero/NativeArts.ts) 完成辅助角色转换后应用 [modu_native.json](../../../assets/resources/json/modu_native.json) 的 `attack.fields`，统一锁定一名敌人。保留各自的 150 毫秒准备时间、射程、攻速和单次倍率。准备期间目标阵亡可以重新选敌，出手时目标已退场则取消。出手帧由 [ActorBase.addLaunchStart](../../../assets/scripts/app/model/ActorBase.ts) 调用 `addAtkAct`，立即画线并直接交给 [HurtDeal.addHurt](../../../assets/scripts/app/model/states/HurtDeal.ts) 一次。扣血时发出一次无参数 `ink-hit`，受击者当帧显示斩痕与伤害数字。集火时 [FlyItem](../../../assets/scripts/app/module/pve/FlyItem.ts) 把同时出现的普攻数字错开，法术连击仍按原节奏跳字。受击轮廓跟随当前怪物，线段寿命 108 毫秒，飞白干刷斩持续 0.32–0.41 秒，次元斩持续 0.43–0.54 秒。

**以画面中手臂第一次抬起为准。** [四人对照](hand-compare.png)按每秒 60 帧录制，从 0 计数。旧版第 8 帧已出伤，第 13 帧才抬起武器。新版第 8 帧同时抬手、连线和命中。出手时 [InkRelease.ts](../../../assets/scripts/app/model/InkRelease.ts) 只将当前侠客的骨骼推进到抬手姿势，保留战斗时钟与伤害时刻。墨连丝和唐小满用 `cast`，其余角色交替使用 `strike` 和 `returnCut`。每帧按 `turnHand` 显示的手部选择对应的 `vN_Prop` 骨骼，[InkTheatre.ts](../../../assets/scripts/app/model/InkTheatre.ts) 将握点转换到特效层，线头跟手，另一端跟随受击者。

每次基础普攻只取原先一次命中的倍率。穿透、激光、随机多发、范围脉冲与普攻重复发射都不再参与结算，多个命中的数值也不累加到单体。装备、契约、进阶触发的附加效果另行计算。大招保留各自的目标规则和段数。开关特效、开关跳字各自独立。

- 在 [colours.json](src/colours.json) 以运行时技能编号填入 `families`，选 `voidCut` 或 `brush`。墨连丝和唐小满分别为 100212 和 100253。
- `body` 和 `jet` 同为 `wave_技能号`，表示[五帧连线](src/thread.js)。`hit` 为 `seal_技能号`。将两者的 `tones` 设成同一套独立的七阶色，按衣装和兵器标出深墨、基色和高光。受击高光使用色阶中间色。[角色表](角色与技能.md)列出每个中间色的 RGB。
- 在 [modu_roster.json](../../../assets/resources/json/modu_roster.json) 填入大招 ID 与主体，在 [modu_cues.json](../../../assets/resources/json/modu_cues.json) 关联出手和碰撞片段。大招主体、剑锋、落点和附属弹道与普攻共用所属角色的色阶。`baked.json.roles` 列出 19 人名下的 38 个大招片段。校验脚本抽查 377,426 个不透明度较高的像素。共用碎光保留白色。
- 温含烟的四叠瘴使用竹青。桑寄舟和棠惊蛰分别用藏青、绯金，普攻也跟随这两套色阶。逐人录像共 54 次基础普攻、54 条线、54 道命中斩痕，均在起手帧对唯一目标生效。
- 大招按招式分别延长收势。实际区域首次伤害仍与画面峰值对齐。飞行大招按 0.78 倍播放笔锋纹理，保留真实碰撞位置与速度。

## 第五步　生成与预览

### 准备环境

本次在 Mac、Cocos Creator 2.4.6、Node 24、Python 3.12 和本机 Chrome 上验证。图集工具依赖 [package.json](package.json)，回放工具依赖 [requirements.txt](requirements.txt)。只读原包检查只需要 Python。下列命令在同一个终端里执行，变量沿用第一步。

```sh
npm install --prefix "$H" --no-package-lock
export NODE_PATH="$PWD/$H/node_modules"
python3 -m venv "$WORK/venv"
source "$WORK/venv/bin/activate"
python -m pip install -r "$H/requirements.txt"
```

### 先在副本试做

[stage.py](src/stage.py) 把本地未提交的美术和脚本一起复制到项目外的新目录，使用示例构建设置，跳过原工程的导入库、构建输出、私有配置和编辑器插件。

```sh
python "$H/src/stage.py" "$WORK/hand"
INK_BAKED_RECORD="$WORK/baked.json" node "$H/src/bake.cjs" "$WORK/hand"
INK_BAKED_RECORD="$WORK/baked.json" INK_CHECK_OUTPUT="$WORK/check.json" node "$H/src/check.cjs" "$WORK/hand"
```

[bake.cjs](src/bake.cjs) 在本机 Chrome 离线重放手绘动作，裁透明边、记录偏移、去重、排入两页。动作从源画重新绘制，运行游戏无需浏览器绘图工具或原包。两页超过 4096 会报错，先检查空白和重复，再调整各招样本数量与比例。

**预览通过后更新主工程**。先保存自己的工作，核对本次要替换的六个文件。在项目根执行以下命令会写入主工程。只看效果时跳过这组命令。

```sh
node "$H/src/bake.cjs"
node "$H/src/check.cjs"
npm test
```

写入 `assets/resources/inkFx/` 的 `riverArts.png`、`current.png`、两份对应的 `.png.meta` 和 `stroke.png`，以及 `assets/scripts/app/model/SmithFrames.ts`。保留原贴图 UUID 和 `stroke.plist` 的格位。另写 [baked.json](baked.json) 和 [check.json](check.json)。不要手工修改自动生成的帧坐标。调整动作后重跑烘焙，换原图后先重跑注册。

### 本地运行

用 Creator 2.4.6 打开临时的 `hand` 工程，构建 Web Mobile。Mac 也可以用终端。下面使用 19931，已有预览服务时换一个空闲端口，后续校验地址相应调整。

```sh
CREATOR=/Applications/CocosCreator.app/Contents/MacOS/CocosCreator
"$CREATOR" --path "$WORK/hand" --build "platform=web-mobile;buildPath=$WORK/out;debug=false;md5Cache=false;sourceMaps=false"
python -m http.server 19931 --bind 127.0.0.1 --directory "$WORK/out/web-mobile"
```

要重建同场的彩墨基准，使用 `python "$H/src/stage.py" --colour "$WORK/colour"`，把上面两行里的 `hand`、`out`、`19931` 分别换为 `colour`、`colour-out`、`19933`。归档里包含与彩墨配套的旧帧表及表现脚本。不要把任意一页彩墨纹理单独换入新版。

## 第六步　如何判定做好了

| 检查 | 通过标准 | 本次记录 |
|---|---|---|
| 画面完整 | 透明正常，笔锋不串格，比例不变，前缘不跳 | [主图集](baked.json) 共 22 张源图，27 个主片段和 78 个派生绑定，1,514 条帧记录，去重后 1,212 块纹理，另有 64 个辅助切片 |
| 资源开销 | 控制单页大小，检查目标设备对纹理尺寸的支持 | 4020 × 4029 与 4020 × 4030，按 RGBA8 两页约 123.6 MiB，未含其他纹理与缓存 |
| 单体直击 | 连线、首帧斩痕、扣血和伤害数字与抬手同帧 | [152 例](direct.json)覆盖 19 人、三怪重叠、失效和重选、双倍速、特效开关和集火跳字。95 次有效命中，95 次跳字，57 次开启特效的出手都有且只有一条线和一道斩痕 |
| 可见抬手 | 渲染后核对抬手、可见连线、命中斩痕和实际扣血 | [骨骼逐帧记录](poses.json)覆盖 19 人的连续两次出手、常速和二倍速，共 76 组 |
| 真实接触 | 空击无伤，连线两端随动，命中跟随受击者 | [专项验证](lifecycle.json) 实测 22 组起手、2 组三目标和 2 组五式用例。普攻弹道数为零，跟随 425 次、连线 117 次。在手动推进检查中最大位置误差低于 0.001 个设计单位 |
| 密集与回收 | 暂停、二倍速、重复触发、退出后重进正常 | [图集与对象池](check.json) 和浏览器专项覆盖 350 次密集触发、90 个目标、10 组执笔比例检查，保留首领预警 |
| 配色对照 | 两套图集的施法、角度、支援、路径、伤害等 13 项完全相同 | [同场实录](replay.json) 各 19 组、3,496 帧。每版 671 次受击、40,377 个怪物位置和 2,867 个大招弹道位置样本 |

[四人慢放](attacks.mp4)保留伤害数字。19 人配色实录取自离线首关，布置确定数量的目标，保留关卡刷怪，隐藏跳字以便观察。骨骼检查另从提交攻击的那帧开始计数，在 `EVENT_AFTER_DRAW` 读取实际显示的手臂和兵器。常速下旧版画面晚 5–8 帧，二倍速晚 2–3 帧，新版都相差 0 帧。首帧地台缩放后，线头到握点的最大距离为 0.434 个设计单位以内。

专项检查单独推进发射、碰撞和受击队列。升级金光在专项中触发，本组录像没有自然升级。Web Mobile 通过桌面 Chrome 和窄屏页面检查，未做真机显存、发热或长局掉帧测试。

### 复查命令

重新打开终端时先设置 `H=docs/modu/hand-runtime`，激活上面的虚拟环境。如果只看录像，直接用 Chrome 打开 [index.html](index.html) 即可。以下复录步骤会更新本目录的验证记录和视频。

```sh
python "$H/src/replay.py" --verify
export INK_BEFORE=http://127.0.0.1:19995 INK_AFTER=http://127.0.0.1:19994
export INK_CAPTURE=$(mktemp -d)
export INK_URL="$INK_AFTER"
python "$H/src/duet_battle.py"
python "$H/src/duet_movie.py" "$(mktemp -d)"
# 下行单独使用抬手调整前的构建作为动作基准。INK_BEFORE 仅用于两版配色对照。
INK_BASE_URL=http://127.0.0.1:19968 INK_POSE_OUTPUT="$H/poses.json" python "$H/src/poses.py"
# 19971 保留顾雁行五式随瞄准角度旋转的旧版。
INK_OLD_URL=http://127.0.0.1:19971 python "$H/src/sweep_direction.py"
INK_REQUIRE_DRAW=1 INK_CHECK_RECORD="$H/check.json" python "$H/src/lifecycle.py"
INK_DIRECT_OUTPUT="$H/direct.json" python "$H/src/direct.py"
INK_RAIN_OUTPUT="$H/rain.json" python "$H/src/rain.py"
python "$H/src/four_attacks.py"
python "$H/src/four_attacks.py" --cuts
python "$H/src/record.py" after
python "$H/src/ultimate_reel.py" "$INK_CAPTURE"
python "$H/src/ultimate_cards.py" "$INK_CAPTURE"
INK_HD=$(mktemp -d)
INK_DOUBLE=1 INK_CAPTURE="$INK_HD" SOLO=0 python "$H/src/record.py" after
python "$H/src/rain_reel.py" "$INK_HD"
node "$H/src/strike_cards.cjs"
# 以下两行只在另有相同战斗脚本与帧布局的改色前构建时运行。
python "$H/src/record.py" before
python "$H/src/replay.py" "$INK_CAPTURE"
python "$H/src/replay.py" --serve
```

浏览器访问 [本机同场回放](http://127.0.0.1:19932/)。在另一个终端运行 `python "$H/src/replay.py" --verify-http` 可重查播放、切人、逐帧和连播。

## 下一次替换或新增

**换已有招的美术**最简单。保留已有键和触发方式，另存新原画，在 `book` 指向它，检查分格和重心，随后重新烘焙并拿实战对照。一个画页有两招时要保留同页另一招。

**增加独立动作**需要另一个键。先用 `inspect_zip.py` 和 `colour.cjs` 准备独立原包与彩墨，不动当前基准。为动作补齐 `book`、绘制分支、`shows`、`tones` 和实际事件绑定，同步扩充 `register.cjs` 的数量检查和 `check.cjs` 的 `primary` 清单与相应断言。如果还要纳入历史三栏对照，需更新历史清单、`pack.cjs` 的 `byId`、脚本中固定的 28 招与 1,355 帧基准，以及 `serve.cjs`、`plates.html`、`check-three.cjs` 的条目和验收数量。新英雄还需独立规划可用名单、有效技能数据和回放用例。只换美术无需改技能数值表。

**故障定位**　换图后仍是旧画面，先核对两页纹理与帧表的 SHA-256，再重新构建副本并刷新浏览器。画面发抖时检查 `grid.json` 的共用边界和目标的 uid。火焰漂浮时看 `registration` 的落脚点。出现重复爆发时核对是否同时监听了 `release` 和每次 `field`。实际命中由原伤害或增益事件触发。

# 沉江夜戏 · 守渡人与墨祟

[芦灯渡实战录像](verification/facets/pve.mp4) · [绝招手部特写](hands.mp4) · [交互动作谱](motion.html) · [侠客合演](motion.mp4) · [墨祟行卷](monsters.mp4) · [逐人对照](steps.md) · [图标总览](avatars.png)

## 丹青皮影

[当前战斗说明](../brush/direct/README.md) · [纸影守灯实战](../brush/watch/scene.png)

墨祟与河灯使用独立的 `inkFoes` 水墨图集，含 39 种敌人和两盏灯。[染墨工具](ink-wash.cjs)沿胸背方向走朱砂，保留原始轮廓、眼、金饰与独立尾羽。脚下残墨与散纸由战斗场景统一绘制，复用原有落脚点。

## 纸片侠客

画卷与经典战场均使用纸片原画。四张 2048 × 2048 的 `paperPlayers` 图集按原始角色顺序排列，每页八人，合计 647 个分件。十六份 `riverPlayers1_ske` 到 `riverPlayers16_ske` 对应原龙骨，预制体直接引用纸片图集。战斗和动作谱均使用同一套蒙皮、权重与动作。按角色 ID 核对名字、原画、头像和网格，见[回归测试](../../../test/ink-cast.cjs)。

白凝霜使用「悬莲听雪」七片原身，斜檐、长簪、银发、金饰和垂落的衣褶以[指定原画](mist-selected.png)和[构图说明](mist-selected.txt)为准。

[离线动作谱](motion.html)内嵌五张高清图集，收录 32 位侠客、41 个敌军与河灯记录，共 515 段动作。下文旧版截图和录像记录各阶段的制作过程。


## 夜渡小祟

[小怪造型和动作](night/README.md) · [九尾狐和恶灵](night/spirits.mp4) · [伏苇爪与踏浪伥](night/leads.png) · [26 种行进演示](night/sequence.mp4) · [逐帧看](motion.html#night) · [312 张透明分帧](night/night-frames.zip) · [当前实战](night/pve.mp4)

22 种小兵和 4 种元素影改为暖黑纸身、朱红眼和极少量浅金刻线。单个角色有正面、侧面、回身、受击和八格行进，共十二幅。原生龙骨按角色自有的步序切换蒙皮并持续驱动头、腰、尾、足、兵器或翅膀。操作方法、逐项素材映射和本轮测试见 [小怪交付](night/README.md)，早期验证记录反映当时版本。

## 三面纸影

[四位侠客的正侧背对照](verification/facets/leads.png) · [白凝霜侧身分件](verification/facets/split.png) · [游戏内正面](verification/facets/board0.png) · [游戏内侧身](verification/facets/board1.png) · [游戏内回身](verification/facets/board2.png)

在 [动作谱](motion.html) 里选一位侠客，点「正面」「侧身」或「回身」，能停在绝招对应片段。点「拆件」会分开显示当帧实际使用的六片网格。点「骨骼」或「继续」可回到合演，点「手部特写」会半速循环。每张三面原画都能从页面直接打开。全员对照见 [一](verification/facets/turns1.png) · [二](verification/facets/turns2.png) · [三](verification/facets/turns3.png) · [四](verification/facets/turns4.png) · [五](verification/facets/turns5.png) · [六](verification/facets/turns6.png) · [七](verification/facets/turns7.png) · [八](verification/facets/turns8.png)。

1. 以 32 位侠客的单人选稿为参照，用 imagegen 分别生成 [32 张三面原画](views)。每张从左到右是正面、侧身和转背，后两格按武器和绝招展开动作。原始 PNG 与同名提示词成对保存。[逐人对照](steps.md) 列出 ID、技能、原画、出招换面帧。侠客基础造型及头像沿用纸影版。
2. [turns.txt](turns.txt) 给出 96 幅画各自的腰、脸、肩、肘、腕、指尖、辅手、发梢、袖口和手中道具坐标。[cuts.txt](cuts.txt) 逐面指定兵器、袖摆或配饰的切线，部分握持角度另设手掌切线。以裁掉透明边的单幅画左上角为原点，每个四位数是横、纵两个百分数。可运行 `python3 docs/modu/cast/angles.py /tmp/modu-crops` 导出标定图。
3. [angles.py](angles.py) 每面裁出躯干和下摆、头发和面部、辅手或袖口、肩肘和衣袖、主道具或垂片、主手共六片，合计 576 片。衣袖遮住的部分保留可见袖口。主手指部分成并指和拇指。画面切缝两侧共用细分网格的控制点，并留两像素搭接。每面独立 13 根骨骼，主手走肩、肘、腕、指掌链，辅手用一个控制点。六个插槽各有三套带权网格。原生 displayFrame 选取角度，rotateFrame 驱动该角度的关节。三面按关键帧切换，角度之间没有绘制连续转头的中间帧。
4. [phrasing.txt](phrasing.txt) 用 F、S、B 代表正面、侧身、回身，逐人编排两种普攻取景、肩肘弧度、袖摆滞后和绝招帧点。白凝霜悬坐指路，侧身出招后转袖。燕北川先搭箭，再举弓，回背松弦。柳十音先转肩，正面拨弦，再伸手送音。汐问潮减少两臂摆角，让笛管贴唇。Cocos 战斗只读取烘焙好的原生资源，动作不会改变发射和命中时序。

## 战斗与造型

战斗使用 Creator 2.4.6 的 DragonBones。侠客留在原来的格子里，保持各自的站姿、悬坐、盘膝、负剑或半跪姿态。肩带肘、腕带兵器，手指按各自绝招节奏扣合或舒展，袖尖、发梢和垂饰跟着回落。重心和足尖的活动幅度按站定、悬空、盘坐分别设置。候势沿用原身段，普攻和绝招进入对应的分件视角，回势前切回原身段。

- 沈照红的重心靠后，剑尖斜垂，剑穗和马尾各走一条链。陆横舟伏身横刀，帽檐压低，红巾与刀背有不同的节拍。燕北川垂弓拈箭，弓臂和箭羽分开控制。
- 白凝霜的[原始悬坐稿](mist-selected.png)保留在制作记录里。原身段 42 根骨骼、7 个网格插槽，加入三面后共 81 根骨骼、13 个网格插槽，分别处理帽檐、帽坠、散发、指尖、大袖、膝部和主体。扇系技能和判定沿用原表。[查看转轴](verification/facets/bones.png)。
- [13 位首领](verification/facets/boss.png)采用大块黑墨、极细刻线和少量朱红。沉舟客肩扛长刀，焚笺使垂袖，锁江王单独制作横向鳄身，保留 177 × 60 的碰撞框。26 个普通兵及元素影使用本轮新画的多面序列，河灯与金灯保留暖色。它们也都改为龙骨。[查看小兵与灯](night/nightWalk.png)。
- 领主与三种盾继续使用独立小图集，未改为龙骨。

[参考视频](https://www.bilibili.com/video/BV1YWYS61EV1/)可以在内置浏览器播放。检查了宽袖、侧身和卷轴的相对位置，未能连续逐帧读取视频。具体转轴与时间按原画和实战尺寸独立设计。没有从该视频提取贴图或骨骼。白凝霜早期透明立绘用于三面设定。

## 纸面设色与手势

以白凝霜的悬坐原画为样式基准，重画其他 31 位侠客。保留身份、身段、服色和道具，用大块平色、细墨边、象牙白衣褶和少量主纹组织衣料。沿用白凝霜原来的脸、宽帽和遮眼花。头像和碎片从各自新原画同步裁切。13 位首领中，锁江王保留横向原画，其余 12 位在肩甲、袖口、护腕、腰封或兵器边缘增加白色刻纹。小兵、美术与数值表的分工不变。

- [全员手势表](steps.md) 逐人列出真实技能及动作。每位侠客的原身段有两组从肩、肘、腕到指尖和拇指的关节链，共 320 条手部动画轨道。三面各自沿用该人的手势曲线，另设肩肘的运弧方向。指尖控制一组并拢的手指，拇指另行控制。部分手掌藏在长袖或道具后，按遮挡关系驱动袖口。
- [手势数据](handwork.txt) 逐人设定起势、发力、跟随、辅助手角度与演出帧数。[动作计算](handwork.py) 让两臂依次发力，在弹针、提线、按孔、拨弦等动作处增加短促的指腕变化。晏无咎、苏长明、机衡、唐小满、汐问潮双手执物，副手按另一侧握点的移动解算肩肘角度，并限制可达范围。按 30 帧每秒烘焙到原生 cast 片段。原技能系统决定效果，无新增攻击或伤害判定。
- [手部特写视频](hands.mp4) 每卷四人，依次显示原画和骨骼版。交互谱的手部特写会半速循环当前侠客的绝招，可同时选中骨骼。[白凝霜](verification/facets/fingerBones.png) · [柳十音](verification/facets/pipa.png) · [首领白纹](verification/facets/boss.png)。
- 分件例图可查看 [沈照红](verification/facets/split10001.png) · [白凝霜](verification/facets/split10010.png) · [燕北川](verification/facets/split10017.png)。

## 原生接入与可编辑源

| 内容 | 骨架数 | 骨骼 | 插槽 | 蒙皮顶点 | 动画片段 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [侠客](motion.json) | 32 | 2,164 | 263 | 29,830 | 310 |
| [首领、小兵与灯](monsters.json) | 41 | 583 | 96 | 18,157 | 205 |

1. [joints.txt](joints.txt) 和 [procession.txt](procession.txt) 是逐人关节表。首行给出 ID、身段、待机秒数、悬浮幅度、登场角、发力点、动作类型、腰胸颈顶和面部坐标。每条支链给出名称、父骨、带方向的振幅和一串坐标。每个四位坐标前两位为横向百分比，后两位为纵向百分比，左上为原点。竖线右边是独立前景分件的切线。
2. [loom.py](loom.py) 按原画透明区裁出网格，侠客在腕指处局部细分，单点最多五根骨骼共同控制，怪物最多三根。沈照红的垂剑和剑穗在握点下方与衣摆分开计算权重。修改动作曲线可编辑 animate 和 monster_actions。网格、骨架、权重及关键帧输出为 DragonBones 5.5 JSON。每 8 位侠客共用一张 2048 图集作为编译输入，怪物另用一张。按 2 位侠客或最多 4 个怪物拆分骨架文件，避免解析时越过整型偏移范围。
3. [资源目录](../../../assets/resources/inkCast) 包含 riverPlayers1–16_ske、inkFoes1–11_ske、五份 _tex.json 和对应 PNG。[InkBones.ts](../../../assets/scripts/app/model/hero/InkBones.ts) 记录怪物画幅、分组与领主盾牌的裁切信息。heroItem 和 monsterItem 通过原生资产 UUID 引用龙骨。settings/project.json 只移除了 DragonBones 的禁用项。没有依赖额外运行库或 DragonBones 编辑器工程。
4. [InkCast.ts](../../../assets/scripts/app/model/hero/InkCast.ts) 负责 headIcon 下的可见本体，保留根节点、血条、碰撞、落点、朝向、队伍和对象池。[InkGesture.ts](../../../assets/scripts/app/model/hero/InkGesture.ts) 创建原生 ArmatureDisplay。活动骨架从引擎全局时钟移除，通过原战斗时间推进，避免重复变速。角色入场后交替候势与定势，有普攻的 27 人有两种出招。技能发射进入绝招并在结束后回势。行走以实际移动距离控制步频，受击监听 ink-hit。退场把可见层移交给引擎时钟，原单位仍按原时序回池。未改变技能命中、数值、存档、网络、聊天与离线入口。

### 原画与制作记录

内置 imagegen 生成透明原画，完整提示与 PNG 同名，逐人去向见 [steps.md](steps.md)。每个格号从左上角开始按行计数。

| 用途 | 本轮素材 | 同名提示词 |
| --- | --- | --- |
| 侠客三面原画 | [全 32 张](views)，各 3 个视角 | 每个 turn 加角色 ID 的 PNG 同目录配一份 txt |
| 侠客 10001–10017 | [一](paper1.png) · [二](paper2.png) · [三](paper3.png) · [四](paper4.png) | [一](paper1.txt) · [二](paper2.txt) · [三](paper3.txt) · [四](paper4.txt) |
| 侠客 10018–10033 | [五](paper5.png) · [六](paper6.png) · [七](paper7.png) · [八](paper8.png) | [五](paper5.txt) · [六](paper6.txt) · [七](paper7.txt) · [八](paper8.txt) |
| 白凝霜 10010 | [指定原画](mist-selected.png)，保留原画覆盖第三组第二格 | [来源说明](mist-selected.txt) |
| 13 位首领 | [第一卷](ivory1.png) · [第二卷](ivory2.png) · [锁江王](shade-river.png) | [一](ivory1.txt) · [二](ivory2.txt) · [锁江王](shade-river.txt) |
| 河灯、金灯与盾 | [首渡](lanterns.png) | [提示](lanterns.txt) |
| 普通兵与元素影 | [逐项原画](night/README.md) | 每个 shadow 文件配有同名提示词 |
| 执灯人、奖励、画框和两枚地图影身 | [阿尘](keeper.png) · [奖励](rewards.png) · [画框](mounts.png) · [影身](echo1.png) | [阿尘](keeper.txt) · [奖励](rewards.txt) · [画框](mounts.txt) · [影身](echo1.txt) |

still、tableau、shade1、shade2 是本次重绘前的选稿。brocade、mist-seat、mist-rise、mist-fan 和 warden 系列是造型迭代稿。heroes、stride、rest、vault 和 cut_motion.py 是早期分件方案。[cast.json](cast.json) 记录原身段来源，新增三面图、图集页码和换面帧见 [motion.json](motion.json)。旧图留在文档目录，不会随游戏资源构建。

## 接入范围

四个原目录共 147 张 PNG 全部原位替换，保留纹理和 SpriteFrame 的 UUID。尺寸归一化，防止自动裁边切掉头像留白。原图的路径、尺寸、两层 UUID、场景及预制体引用逐一见 [original.json](original.json)。[icons.json](icons.json) 以相同原路径为键，列出新源图格号、装裱格号及角色或物品标识。格子从左上按行读，首格为 1。[cast.json](cast.json) 逐个列出战斗本体的源图格号。

| 原位置 | 数量 | 现用内容和加载路径 |
| --- | ---: | --- |
| icon/hero | 37 | 32 位侠客的月轮半身像。登录和设置等旧装饰位 100030、100031、100032、10040、10060 依次用沈照红、陆横舟、白凝霜、燕北川、闻九章全身像。图鉴、排行、上阵、灯市、附身副将、点睛、伤害榜、弹窗沿用原图名和引用。 |
| icon/monster | 60 | 37 个表内资源名，另有 10004–10010 和 s10 备用图、守渡 s1–s6 和入影 ss2–ss10。MapPoint、MapPoint2、MapSelectLayer 按地图表 img，图鉴按怪物表 res 加载。河灯和金灯同样供奖励选择和战斗角标使用。 |
| icon/lord | 1 | 执灯人阿尘的原引用保留在 lordItem，实战使用同一立绘切出的提灯与躯干。 |
| icon/prop | 49 | 金币、由 static_item.value 校对的 32 枚残影、10 种奖励、芦花签到同心签 5 档和通用 prop。AwardItem 及 AdLayer 继续使用 img 和 res。15015 为弃用记录，原目录无对应文件。空白纸签留在新增目录 inkCast/15015.png，未接入掉落。 |

原 heroAtlas、monsterAtlas、propAtlas 的 .pac 配置不变。核对原工程 .fire、.prefab、.anim、.plist 和 .fnt，直接 UUID 引用集中在 login.fire、main.fire 和预制体，无本组独立帧动画或字体贴图。技能提示、伤害字、弹道、技能、按钮和场景动画由对应会话处理。旧 heroItem 和 monsterItem 不再取头像作为战斗本体。复用图名的 90061、90062、90081、90082 在图鉴仍按表分别取 50001、50003、50022、50023 的头像，实战已按记录 ID 各自分件。

## 历史记录 · 三面原画版

[实测输出](verification/facets/results.txt) · [同格距相邻布阵](verification/facets/adjacent.png) · [芦灯渡实战](verification/facets/battle.png) · [四人施法](verification/facets/signature.png) · [首渡同台](verification/facets/featured.png) · [密集同屏](verification/facets/density.png) · [缩小窗口](verification/facets/scaled.png)

- 从包含未提交文件的工作树复制完整源码到 /private/tmp/facets/ta，Creator 2.4.6 构建 Web Mobile 调试包至 /private/tmp/facets/output/web-mobile，端口 19136。未在主目录触发导入，未写集成试玩包。调试包实际加载 DragonBones 5.6.300。
- npm test 通过。静态测试核验 147 张图标的两层 UUID、所有图集和预制体引用、骨骼父子关系、动画时长、网格权重和动作谱离线数据。浏览器实测 147 张原图名全部加载成功。
- [浏览器测试](../../../test/ink-cast-web.cjs) 使用隔离的离线初始化，阻断测试服外请求。只在测试内存里补上白凝霜和燕北川，再通过原布阵接口放置四位侠客。首波采样 4.5 秒，有 18 次受击、11 次退场和 11 次出招。随后给四人补满能量，走原手动施法入口，四个主动技都进入对应回调。暂停时动作时钟和头部位移保持不变，三档测量值为 0.99、2.02、3.03。实战录像为另一次调试客户端录屏，使用相同布阵和补能方式。
- 检查过全体 32 人候势、普攻适用性、绝招、回势、受击和镜中影身。临时同屏摆放 64 个怪物，覆盖表内 41 条记录，另有 4 位侠客、领主和盾。128 次骨骼检查比较相对父骨的旋转，覆盖 32 位侠客、32 个镜像和 64 个怪物。沉舟客节点回池后复用为伏苇爪，碰撞宽度和血条高度正确，受击和退场残留清零。320 条基础手部轨道均在 Creator 的 Web Mobile 调试包里测得相对父骨的角度变化。另在 96 个视角实际显示期间检查肩、肘、腕、并指、拇指、袖摆和道具控制骨，共 672 条局部转动，核对手片出自对应视角、六槽同步、回势隐藏。游戏内三面截图是在开战前暂停后逐个采样原生动画取得，未在取图时触发伤害。复测无浏览器脚本错误。
- [折叠检查](../../../test/ink-cast-fold.py) 使用实际导出的权重与关节逐帧重建 32 段绝招和 54 段普攻，1,708 帧共检查 337,008 个三角形样本，未发现翻面或面积小于原始面积 20% 的样本。为排除图集透明边沿及微小边缘网格，只统计重心位置透明度大于 110 且初始面积超过 1 平方像素的三角形。
- 九卷对照在同一布阵下只切换背景，另外八个单位是无碰撞的外观样本。分别见 [芦灯渡](verification/facets/paper1.png)、[走马堤](verification/facets/paper2.png)、[回声闸](verification/facets/paper3.png)、[寄书滩](verification/facets/paper4.png)、[双生埠](verification/facets/paper5.png)、[无名津](verification/facets/paper6.png)、[夜灯浦](verification/facets/paper7.png)、[青崖涧](verification/facets/paper8.png)、[孤灯城](verification/facets/paper9.png)。
- [动作谱](motion.html) 与合演视频用实装 JSON、网格权重和 PNG 生成。页面通过 WebGL 独立采样关键帧，便于拖动检查，不模拟实战的混合时间、寻敌、弹道或结算。用新版 Chrome 直接打开，可选人、慢放、转向、暂停、显示骨骼或切换行走。测试选遍 73 条记录、检查动作变化和 390 像素宽布局。侠客合演、手部特写和墨祟行卷均为无声视频，依次长 40、40 和 36 秒。

### 复现

在项目根目录运行。已有成品图集时，直接运行 `node docs/modu/cast/export-motion.cjs` 更新动作谱的 `steps.js` 和 `steps.md`，无需重新切图。

从原画重建需要备齐原画并安装 Pillow、NumPy、SciPy、rectpack 和 Node 的 pngjs。先运行 `slice.py --cast-only` 生成骨骼与五张 2048 图集，[angles.py](angles.py)将四张纸片图集绑定至预制体。随后运行 [pixel-loom.cjs](pixel-loom.cjs) 校准秦听雨的针与石千叠的袖口权重，并给墨祟上色。该脚本沿用原命令名，保留侠客原图尺寸和颜色。最后导出动作谱并让 Creator 导入资源。浏览器检查还需要 playwright-core、Chrome 和本机 HTTP 服务。合演视频需要 FFmpeg，可用环境变量 CHROME、FFMPEG、NODE_PATH 和 CAST_OUT 指定工具与输出目录。

```sh
python3 docs/modu/cast/slice.py --cast-only
node docs/modu/cast/pixel-loom.cjs
node docs/modu/cast/export-motion.cjs
npm test
python3 test/ink-cast-fold.py
CAST_PORT=19136 node test/ink-cast-web.cjs
node test/ink-cast-gallery.cjs
node docs/modu/cast/record-views.cjs
node docs/modu/cast/record-motion.cjs
node docs/modu/cast/record-motion.cjs --hands
node docs/modu/cast/record-motion.cjs --monsters
```

### 限制与交接

自动测试直接触发离线初始化时，第一次在奖励面板加载前进入主页，MainScene.showChapter 读取到空预制体。测试已等到真实 awardPanel 就绪后再跳转。没有改动主页或登录入口，未排除手动快速进入时的加载竞争。

测试拦截了非本机请求。构建工具有自动图集忽略未使用资源过滤和临时副本缺少本地偏好设置的提示。三面原画版曾在隔离副本里重建并对照。

本组原 PNG 遗漏数为零。未逐关通关或逐人核对全部技能结算，未做真机或原生包验证。大量单位同位置时仍会交叠。三面图之间可能有少量发饰、衣褶和道具透视变化，拆件放大时可见切线与相邻纹样。低内存机型尚需实测。侠客实验见 [verification/facets](verification/facets)。小怪更新见 [night](night/README.md)。

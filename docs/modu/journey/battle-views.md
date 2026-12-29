# 墨渡 · 回合制战场

主线按关卡依次轮换五景，带玉再战跟随原关卡，论剑默认竹雨庭。深渊按区域选景。左下角地图按钮切换当前对局的场景，暂停时也可切换。下场战斗按模式和关卡重新选景。

| 场景 | 画面 | 游戏资源 |
| --- | --- | --- |
| 1 · 霁岚峰 | 青绿群峰、岩台、近处花瓣 | [battle_mist.png](../../../assets/resources/inkStage/battle_mist.png) |
| 2 · 寒栈关 | 雪峰、栈桥、不同景深的飘雪 | [battle_snow.png](../../../assets/resources/inkStage/battle_snow.png) |
| 3 · 竹雨庭 | 月洞门、石板院、风中竹叶 | [battle_bamboo.png](../../../assets/resources/inkStage/battle_bamboo.png) |
| 4 · 雁回沙 | 赭石纸本浅滩，静景 | [battle_ochre.png](../../../assets/resources/inkStage/battle_ochre.png) |
| 5 · 砚月汀 | 蓝墨水面与孤亭，静景 | [battle_moon.png](../../../assets/resources/inkStage/battle_moon.png) |

## 出手顺序和角色

- [BattleView](../../../assets/scripts/app/module/pve/BattleView.ts) 按各模式的画布宽高铺满底图。前三景结合透视站位、随深度变化的角色尺寸和接触阴影，近处粒子比远处移动更快。关闭特效后停止粒子。后两景保留留白。
- [TurnRail](../../../assets/scripts/app/module/pve/TurnRail.ts) 由上至下排列本轮行动者，金环指示当前角色，青色为我方，红色为敌方。主线、带玉再战及真人对局从服务端队列逐步移除已经出手的席位。角色退场在对应动作结算后移除。论剑演练与深渊按实际事件播放。未揭示下一步的残局保留点选和拖拽。
- 主线和困难再战在回合数下方显示本轮机制，点右上角敌方状态仍可查看整关规则。每轮读取该轮战报的 `forecast`，缺失时只显示回合数。回看和加速时同样使用该轮数据。深渊点「战况」展开五人明细。暂停仅控制本机演出，服务端时限不变。切景、复盘不会提交指令。
- 新画面不改 Luban 规则、战斗结算和清档版本。

## 异兽绝招

普通破阵首页、阵法说明和困难再战预览可打开「异兽绝招」，查看本阵五只异兽的攻击范围与触发条件。界面只展示服务端随阵容下发的说明。旧战局没有技能列表时隐藏入口。

群攻前一手和施法时，顶栏显示招式和实际受击阵位，下方保留该轮阵法提示。护卫拦截会改变主目标，受击阵位取当前回放的起始站位和战报。每招只演一次，副目标各自表现闪避、格挡和伤害，回血、护盾、回怒或削怒在整招结束后显示。战报可点开查看每个人的受击结果和异兽技能带来的实际变化。

第一阵用默认队，第三轮可见毕方的「焚羽燎原」同时击中 1、7 号位。以下实机脚本使用独立预览，在四倍速下比对战斗和复盘的受击时刻、段数及整招结算。

```sh
node test/beast-skills.cjs
PVP_BASE_PORT=19671 BRUSH_OUT=build/beast-proof node test/beast-skills-web.cjs
```

## 终局一斩

主线和带玉再战通关、论剑歼敌、深渊击杀首领时，[FinalCut](../../../assets/scripts/app/module/pve/FinalCut.ts) 在最后一次命中时放慢回放。阵效补刀按整招结束时的快照触发。黑墨晕开后写出白色「斩」字，刀锋从左上劈向右下。整段约 1.54 秒，跟随暂停，不受倍速影响。关闭特效或直接打开结算页时跳过。

WebGL 使用毛笔字的透明轮廓和笔顺遮罩。Canvas 使用项目楷体淡入。修改笔路后运行 `node scripts/final-cut.cjs` 重建遮罩。以下检查读取本机网页包，无需账号。

```sh
node scripts/final-cut.cjs --check
BRUSH_URL=http://127.0.0.1:19472/ node test/final-cut-web.cjs
```

## 实机回归

下列命令只用于独立的本机验收环境。示例使用隔离 API 19471 和指向该 API 的 Web Mobile 19472。测试创建临时账号，验证主线、回放、日周残局、演练、带玉再战和深渊。

```sh
PVP_BASE_PORT=19471 BRUSH_OUT=build/views BRUSH_SIZE=1280x720 npm run test:battle-views:web
PVP_BASE_PORT=19471 BRUSH_OUT=build/views-growth node test/story-growth-web.cjs
node scripts/battle-gallery.cjs build/views build/web-mobile/scenes
BRUSH_URL=http://127.0.0.1:19472/ npm run test:duel:normal
BRUSH_URL=http://127.0.0.1:19472/ npm run test:duel:motion
```

对比页使用同一回合、同一出手者的 WebGL 实机截图。可点按场景名或按左右键切换。重新生成前请确认截图目录中的 timeline.json 与截图来自同一次验收。

## 生成记录

使用内置 image_gen 生成五张独立的 1774 × 887 PNG 底图。每次输入由下方公共提示和一段独立场景提示用换行连接。游戏内的角色、血怒条、特效、出手头像与交互由客户端实时绘制。

### 公共提示

Create a finished original landscape background plate for a Chinese fantasy turn-based battle game. One wide panoramic 2:1 (2048x1024) image edge to edge, no borders. This is a usable EMPTY playfield with absolutely NO characters, writing, figures, HUD, labels, numbers, logo or other UI. Shot from slightly elevated near eye-level (~14 degrees downward) like a theatrical fighting stage with the entire floor visible. CRITICAL LAYOUT: compress all scenery/sky/architecture/mountains into the UPPER 32 percent band. Back edge of the arena crosses at y=32% from top. The bottom TWO THIRDS must be a single huge, unobstructed horizontal open fighting floor stretching from left edge to right edge, very quiet, muted medium values falling off a little darker at bottom edge, flowing naturally to the distance. No center decoration, no design on floor, no circle nor characters' shadows. Floor occupies visible foreground AND middle distance under all future fighters who will stand at y=45-80%. Very small grounding details only at extreme margins. Allow breathing room at sides for 16:9 crop. Restrained atmospheric contrast, no competing focal point or bright spot; future character sprites will dominate.

### 霁岚峰

霁岚峰. A high mountain duelling ground in spring, cool celadon jade and mineral sage-green. Great layered stacks of misty green karst, distant very small waterfalls, a pine bough entering from the very upper left edge, a low rim of old moss-covered rocks at the back of the arena and far distant arch of eroded stone at the right. Perspective foreground is a vast horizontal smooth cool grey-jade weathered bedrock floor, very subtle fissures and patches of softened green moss solely at the extreme edges. Soft shadow shapes at bottom corners. Pale warm morning haze. A serene hand-painted 2.5D game background with dimensional modeling, Chinese ink-inflected landscape and low-contrast layered aerial perspective, exquisite restrained paint.

### 寒栈关

寒栈关. High, snowy alpine pass above thin veils of cloud, powder blue and muted indigo. A few narrow, ancient wooden Chinese watch houses with curved eaves clinging to ONE high cliff at far upper left, thin distant suspension bridge receding into mist, a beautiful silhouette of overlapping peaks. Very low dark snow-capped stones near back edge, and a single dark bare pine branch framing far top right corner. Wide ground plane of smooth exposed slate-blue rock, mostly free of snow. Only faint perspective lines in rock and small tongues of velvety snow along OUTSIDE corners. No falling snow. Cool soft daylight, rich midtone floor. Dimensional 2.5D stylized hand-painted landscape for a polished wuxia game, atmospheric perspective and selective brush detail, soft edged tonal masses.

### 竹雨庭

竹雨庭. A secluded open martial arts monastery courtyard after rain in an old bamboo forest, dusky desaturated blue teal-green, calm, softly lit pale jade sky. Layered distant silhouettes of receding bamboo groves in silvery mist, small antique Chinese covered gallery at far right edge, a very low stone wall across back edge of the playing area and distant pale circular moon gate off-center LEFT. Small bamboo sprays on extreme top corners. The entire expansive foreground is a medium dark cool blue-grey matt stone tiled courtyard, broad quiet slabs with very faint lines in perspective and just a few scattered bamboo leaves AT CORNER EDGES ONLY. No strong reflection. Cinematic 2.5D painted game art, three distinct depth planes of landscape, an original tranquil scene.

### 雁回沙

雁回沙. An imaginative re-interpretation as a beautiful woodblock print on warm grey mulberry paper, extraordinarily spare and elegant, limited layered flat ochre and smoked plum, atmospheric fine brush accents. Low apricot dusk light washing the upper edges of distant layered mountains, an extremely small ancient beacon tower on the far left distant ridge and three very tiny flying geese silhouetted against the sky, fine contours of windswept dry reeds at the bottom left and right corners. Wide, flat swathe of dim taupe rose ash-grey river shoal as a game arena, horizontal flat gentle gradient, soft fan marks in sand only at outer edges. Chinese literati painting and minimalist modern graphic design, sophisticated asymmetric use of negative space. Quiet, luminous, no bright sun, red color used only as an extremely subtle sparsely applied accent.

### 砚月汀

砚月汀. An atmospheric minimalist Chinese ink-wash stage in Prussian blue, silvery moonlit fog. A small diffusely glowing faded ivory moon high in the sky to RIGHT OF CENTER, broken cloud, distant rooflines of a tiny lone waterside pavilion on an island of pines near the right edge, slender dark weeping willow branches barely framing the top-left corner. A poetic poetic layering of blue washed cliffs and water. The ground is an immense shallow placid water mirror at night extending across the whole canvas, a plane of medium dark muted steel-blue ink with a few extremely subtle horizontal lines and watercolor grain. Silhouettes of reeds barely intrude in the lower corners. No central egress path, no light streaks or moon reflection obscuring the field. Decorative negative space, fine silk painting, beautifully composed atmospheric shapes. Quiet and contemporary reinterpretation of a Chinese hand scroll.

# 墨渡 · 九卷江行

> 旧版演示视频和 ZIP 已清理。下文保留制作记录，部分回看页面需要原始录像。

2026-12-18 起，实战采用[素色宣纸](../lantern/README.md#战斗留白)。[打包脚本](pack.cjs) 使用 plainXuan 作为战场底图，silkA 至 silkC 与 wings 保留给选卷界面。下方为旧版山水画的制作记录。

[翻阅九卷](index.html) · 实战短片 · [三十二身段](../cast/motion.html) · [技能与打击](../ink-strike/README.md)

![寄书滩，桃枝下飞出衔书鸦，沈照红的朱砂剑弧渡江。](check/寄书滩.png)

十年前，掌簿人划掉了江中倒影的名字。如今江上的每一件旧物都能唤回一段旧事。桃枝上的信变成一群归鸦，渡簿翻到哪一页，哪一道影子便从江心站起。

## 画外与画内

月下的废亭在画外。纸卷、木轴和投影压住案面，触摸时只有亭台与远山缓移。画纸保持正面，展开约 0.46 秒。两岸用干笔，江心留给皮影。侠客用浓墨压住衣料，只在兵器、飘带和关节留色。怪物保留黑形、红眼、裂边。脚下洇墨随起落收放，受击位移只在画层发生。

[InkScroll](../../../assets/scripts/app/module/pve/InkScroll.ts) 读取本局地图和波次路线。每条路线首格放置入口，第二格决定出水方向。同一首格共用入口，怪物现身时才溅墨。上阵、行走与碰撞沿用原坐标。画卷就绪后根据地图砖层的坐标铺上[淡纹方格](qi/README.md)，开战后格线保留。缺图时保留原层作为后备。关闭特效可跳过展卷和飘落。

| 卷名 | 画里的入口 | 本轮取景 |
| --- | --- | --- |
| [芦灯渡](check/01-battle.jpg) | 亮灯的空舟、露出水面的船骨 | 芦灯渡 |
| [走马堤](check/02-battle.jpg) | 堤洞、系马桩旁的暗渠 | 走马堤 |
| [回声闸](check/03-battle.jpg) | 结冰的闸口、凿开的冰眼 | 回声闸 |
| [寄书滩](check/04-battle.jpg) | 挂信的桃枝、浸水的旧信 | 寄书滩 |
| [双生埠](check/05-battle.jpg) | 水榭、失去主人的倒影 | 双生埠 |
| [无名津](check/06-battle.jpg) | 江边的无字碑、江心的渡簿 | 无名津 |
| [夜灯浦](check/07-battle.jpg) | 灯船、沉船破口 | 吞灯夜宴 |
| [青崖涧](check/08-battle.jpg) | 临水桥亭、藏兵的桥影 | 鳄神潭 |
| [孤灯城](check/09-battle.jpg) | 旧城水门、封城后仍通江的暗渠 | 孤灯守城 |

六个守渡关和九个入影关共用九幅画。镜中客随抽到的地图换景。岸上留大景，穿过江心的出怪点用较小的水中物，避免遮住邻格。布阵时只在可放位置落朱印，开战收起。孤灯守城保留可放盾的淡墨位。

## 战斗读图

- [拖动](check/844-drag.jpg)和[点选](check/1280-tap.jpg)共用一条无填充的细圈。点选约 0.95 秒后[隐去](check/1280-rest.jpg)，取消、落位、开战立即收起。半径取敌方普攻技能的实际索敌距离，不画友方或无效范围。
- 怪物满血用淡朱线，受伤加深。侠客脚下青线为蓄力。自动施法开关下移到卷外，避免遮挡左岸。[触屏验证](hud/README.md)覆盖四人、六人与防守布局。
- 九卷短片长约 34 秒。画面取自真实 Creator Web Mobile 调试包，每卷在临时浏览器中使用测试阵容并按帧触发主动技。固定模拟步长为 1/60 秒，每两帧采一次画面。按实际播放请求重混新版短音，略去背景乐。没有写入玩家存档。

## 制作与复核

打包后另用全新浏览器存储阻断外部请求，走离线登录、守渡、寄书滩难度一，[拖入四位初始侠客](check/offline-team.jpg)，再[开战并切换全自动](check/offline.jpg)。这组截图未注入测试侠客或技能。

原画与提示保存在 [paintings](paintings)，另有 [亭台](pavilion.png)、[木轴](roller.png)、[十二个入口](sources.png)、[笔触](brush.png) 和 [脚下墨影](../../../assets/resources/inkGround/wash.png)。从项目根目录运行以下命令。装配依赖 sharp，浏览器检查使用 Chrome、playwright-core。录制使用 Python 的 playwright、numpy 和 imageio-ffmpeg。

```sh
node docs/modu/scroll/pack.cjs
npm test
# 在 Creator 2.4.6 重新构建 Web Mobile 调试包，以下端口按本机服务调整。
export SCROLL_URL=http://127.0.0.1:18473/
node docs/modu/scroll/check.cjs
RANGE_URL=$SCROLL_URL node test/attack-range-web.cjs
HUD_URL=$SCROLL_URL node docs/modu/scroll/hud/check.cjs
CAST_PORT=18473 node test/ink-cast-web.cjs
python3 docs/modu/scroll/record.py
```

[开局记录](check/stages.json)逐关保留首波路径、入口坐标、阵位数和实际出怪点。15 次开局共核对 65 个入口，短时间采样看见其中 57 个出怪。随机分支与后续波次未穷举。触屏测试使用 Chrome 模拟，尚未覆盖实体手机的帧率、温升及完整通关。

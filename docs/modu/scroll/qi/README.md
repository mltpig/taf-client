# 画卷格纹与技能就绪气流

> 旧版演示视频和 ZIP 已清理。下文保留制作记录，部分回看页面需要原始录像。

当前[布阵和就绪实测](../../lantern/README.md#战斗留白)使用纯色宣纸。格位仍为 75 × 75，路线和阵位的不透明度已分别降至 54/255 和 98/255。下面保留上一次测试的参数与录像。

7.5 秒实战录像 · [布阵](1280-100001-grid.png) · [开战](1280-100001-battle.png) · [蓄满](1280-100001-ready.png) · [出招](1280-100001-spent.png) · [小屏寄书滩](844-100004-ready.png)

[InkScroll](../../../../assets/scripts/app/module/pve/InkScroll.ts) 读取地图中所有 road 与 tower 坐标，交叠格只画一次。每格 75 × 75，路线底纹不透明度为 72/255，侠客位为 112/255。芦灯渡用芦苇，走马堤和孤灯城用风，回声闸用水波，寄书滩用羽，双生埠用莲，无名津用月，夜灯浦用灯，青崖涧用山。布阵朱印和防守盾位沿用原有规则。

[heroItem](../../../../assets/resources/prefab/fight/heroItem.prefab) 只替换技能提示子树的画面并将其置于皮影之后。继续用 HeroActor.showCanCastSkill 控制显隐。[原动画剪辑](../../../../assets/resources/animation/skillIconAnimation.anim) 改为两层气雾错开一秒上浮淡出，复用一张透明贴图。保留 canUse.png 给图鉴和防守商店。

使用内置 imagegen 按[完整提示词](prompts.json)生成[九格原图](waterCells.png)与[透明气雾](mistQi.png)，分别导入 [cells.png](../../../../assets/resources/inkScroll/cells.png) 和 [readyMist.png](../../../../assets/resources/inkScroll/readyMist.png)。格纹以 3 × 3 排布，每格 128 像素含边距，气雾为 192 × 192。

独立副本以 Creator 2.4.6 构建 Web Mobile。Chrome 模拟触屏检查所有 15 个关卡开局，另在 1280 × 720 与 844 × 390 检查格子中心、阵位、蓄满、出招、再次蓄满和拖动射程。录像与提示测试在临时离线会话用测试阵容加能量并调用既有主动技入口，便于观察四人同时就绪和依次释放。录像用固定模拟步长，音轨按实际触发的技能音效混合。游戏本身未调整技能消耗、蓄力速度或伤害。

在独立调试包运行时，可用安装了 playwright-core 的 Node 环境执行以下命令。

```sh
export SCROLL_URL=http://127.0.0.1:18254/
node docs/modu/scroll/qi/check.cjs
node docs/modu/scroll/check.cjs
RANGE_URL=$SCROLL_URL node test/attack-range-web.cjs
```

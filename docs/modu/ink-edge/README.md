# 墨渡 · 刃过墨身

> 旧版演示视频和 ZIP 已清理。下文保留制作记录，部分回看页面需要原始录像。

并排半速录像，左旧右新，20 秒 · 整屏混合怪实战，10 秒 · [剑弧接触帧](contact.png) · [密集交锋帧](dense.png)

两条均来自 Creator 2.4.6 Web Mobile 实际战斗。测试脚本在离线场景中布置敌群、调用游戏出招入口，每次模拟步长为 1/60 秒。录像按游戏接受的出手及命中音效队列重混，省略背景音乐。半速片固定上一轮人物、地图和战斗参数，右侧只更新特效组代码和资源。整屏片使用另一个包含角色组 DragonBones 变化的工作树副本。

## 可见变化

- [InkSurface](../../../assets/scripts/app/model/InkSurface.ts) 与 [contact.effect](../../../assets/resources/inkFx/contact.effect) 短时替换怪物各分件的材质。把分件顶点投到同一个受击方向上，保持原画的透明度和红黑纹理。剑痕留下暖色细线，箭针形成窄亮点，冰纹向外蔓延，火和毒从下往上浸开，雷光分叉，重击压向地面。连击有短暂的合并窗口，只限制画面。
- [InkBlade](../../../assets/scripts/app/model/InkBlade.ts) 与 [edge.effect](../../../assets/resources/inkFx/edge.effect) 从原有 AI 剑弧格采样墨色与飞白，沿实时弧线展开。100012 的 250 像素判定框、100172 的 200 像素判定框保持原状，刃口、箭尖移至前缘。穿透命中沿弹道方向取样，使用当前弹心衔接落点。激光在每次实际攻击时发出向目标移动的亮纹。
- [InkWake](../../../assets/scripts/app/model/InkWake.ts) 将短暂的曲线分在怪物前后两个绘制层。刀锋、末端细丝与碎墨的运动分开，角色可以遮住背后的线。冲击根据怪物相对位置变化。重复命中保留 [InkContact](../../../assets/scripts/app/model/InkContact.ts) 的阻尼反应。受击者节点仍只收到一次无参数的 `ink-hit`。
- [InkStage](../../../assets/scripts/app/model/InkStage.ts) 和 [FightManager](../../../assets/scripts/app/model/FightManager.ts) 接管有伤害的上层场效及怪物命中特效。减速和眩晕曾共用 30006bf，现分别表现为脚边霜屑和头部环绕的金光。标记跟随原 buff 节点，在实际状态消失时清理。伤害字略小并上移。减速、眩晕、伤害、碰撞、计时、技能表和本体动作由原逻辑处理。

原路径 `animation/hitEffect/*` 保留给无伤害效果及图集缺失的兼容路径。`animation/buff/30006bf` 和 `30001bf` 保留原文件，怪物状态标记由 `inkFx/stroke` 的 chip、flurry、gold、star 驱动。剑弧、箭、碎墨同样来自项目原有 [AI 源图](../ink-fx/source/) 及 [分格清单](../ink-fx/mapping.json)。本次新增两份原创 GPU 程序及 Creator 元数据。沿用 [此前核查的 PixelFX 技术参考和许可记录](../ink-strike/README.md)，未移入外部美术或代码。

## 验证

[逐帧路径摘要与渲染采样](motion.json) · [扣血、弹道及声音记录](results.json) · [GPU 采样与技能分派](surface.json) · [整屏版本生命周期](lifecycle.json)

| 半速片时间 | 出战 ID | 扣血次数 | 同帧受光目标峰值 | 新版绘制次数中位数 | 新版帧耗时 P95 |
| --- | --- | ---: | ---: | ---: | ---: |
| 0–5 秒 | 10001、10017 | 32 | 6 | 78 | 17.7 ms |
| 5–10 秒 | 10002、10010 | 56 | 10 | 89.5 | 18.4 ms |
| 10–15 秒 | 10019 | 55 | 9 | 75 | 18.01 ms |
| 15–20 秒 | 10003、10006、10024、10029 | 528 | 20 | 126 | 18.3 ms |

两版分别采集 600 帧。怪物根坐标、发射计数、671 次扣血的帧和数额逐项相同，每版均收到 671 次受击通知。单场接触轨迹峰值 18，笔触峰值 84。性能是本机 Chrome 调试包录屏采样，包含抓帧开销。

对表内 71 条正攻击配置逐条调用命中表现入口，覆盖 6 类材质表现和诅咒镜像 ID，逐条验证材质还原。该测试不逐项施放 71 招。另在暂停状态下对沉舟客的四个分件独立推进材质，采集中心 108×108 像素。剑、箭、冰、火、毒、雷、金甲七组前后阶段有 542 至 1471 个像素变化，结束时超出 RGB 通道绝对差之和 32 的残留像素均为 0。30 个目标同时受击时，独立材质上限为 24，超过预算时仍保留本体反应。关闭特效时还原原材质并清空曲线。

整屏版本实际测试了暂停、隐藏与恢复、二倍速、回池、清场、退出和再次进入。十次霜爆、六箭、十五次金甲天降及每个有效金甲落区的两段伤害均有断言。未覆盖真机、原生平台和 Canvas 渲染，Canvas 或着色器缺失时使用图集与曲线后备表现。未修改共享预览包。

## 复跑

从含未提交源码的独立副本构建 Web Mobile debug 包。旧版、新版和整屏版本分别在本机端口 18913、18914、18915 提供 web-mobile 目录。脚本沿用 [实战取帧工具](../ink-strike/compare.py)，需 Chrome、Python Playwright、NumPy、imageio-ffmpeg 及 macOS 黑体。每轮使用新的缓存目录。

```sh
INK_CAPTURE="$(mktemp -d)" python3 -B docs/modu/ink-edge/flow.py
INK_AFTER=http://127.0.0.1:18915 INK_CAPTURE="$(mktemp -d)" python3 -B docs/modu/ink-edge/mixed.py
INK_URL=http://127.0.0.1:18914 python3 -B docs/modu/ink-edge/surface.py
INK_URL=http://127.0.0.1:18915 INK_EVIDENCE="$(mktemp -d)" python3 -B docs/modu/ink-fx/check.py
```

本轮复核时，TypeScript、客户端与聊天模拟测试、世界观导表、地图和特效资源审计通过。共享工作树的 `npm test` 在 `test/ink-cast.cjs:50` 失败。该检查要求角色及倒影仍全部登记在 InkBones，当前角色分支已将人物转到 DragonBones。本组未改动角色数据或这条断言。

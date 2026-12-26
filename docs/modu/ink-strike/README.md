# 墨渡 · 听锋与落墨

> 旧版演示视频和 ZIP 已清理。下文保留制作记录，部分回看页面需要原始录像。

> 本页记录早期特效与合成音。旧版音效脚本已移除，现行命中声见[实录打击试听](../sound-design/ink-hit/README.md)。

本轮整屏实战 · 10 秒　与上一轮并排半速对照 · 20 秒　[密集交锋单帧](dense.png)　[最新共享源码实战](integration.png)

两条录像来自 Creator 2.4.6 Web Mobile 调试包，均用真实战斗场景。整屏片使用最后一次集成快照，按 60 帧播放。对照片固定同一轮角色、地图和界面，左侧为本轮开始时的未提交工作树，右侧仅替换本组改动，裁取战斗区，以 30 帧半速回放。两片都按引擎实际接纳的新版音效、触发帧和音量重混，省去背景音乐及旧音效。录制脚本用独立浏览器存储，直接进入离线战斗，固定模拟步长和随机输入，安排敌群并调用施法入口。没有给客户端增加演示逻辑或修改表。

## 技术核查

查阅 [PixelFX 固定版本](https://github.com/patch-gg/pixelfx/tree/5294518ce7c72e48b6100a744596e0acf57f2826)。[package.json](https://github.com/patch-gg/pixelfx/blob/5294518ce7c72e48b6100a744596e0acf57f2826/package.json) 标为 0.3.1、ES modules、Node ≥ 18。直连 Git 取远端引用超时，改由 GitHub 连接器读该提交的 20 个模块并用 Node 24.14 的隔离模块上下文运行。每步 1/30 秒，分别调用前后层并统计非空像素缓冲。命中火花、弓箭、霜爆均正常结束。[探针](probe.cjs) 与 [输出](probe.json) 中每项依次为名称、更新次数、颜色非空次数、光照非空次数、结束状态。可用 node --experimental-vm-modules docs/modu/ink-strike/probe.cjs /path/to/pixelfx 复核。

[LICENSE](https://github.com/patch-gg/pixelfx/blob/5294518ce7c72e48b6100a744596e0acf57f2826/LICENSE) 是 MIT，复制或分发实质部分需要保留版权及许可声明。[NOTICE](https://github.com/patch-gg/pixelfx/blob/5294518ce7c72e48b6100a744596e0acf57f2826/NOTICE.md) 另列 Sprite Fusion、Hollow Crown 等来源，[图库字体](https://github.com/patch-gg/pixelfx/blob/5294518ce7c72e48b6100a744596e0acf57f2826/gallery/fonts/NOTICE.md) 不在 MIT 范围内。交付没有引入其代码、字体、角色、素材或依赖。

| 查阅处 | 在《墨渡》中的落地 |
| --- | --- |
| [组合时间线](https://github.com/patch-gg/pixelfx/blob/main/src/core/chain.js) 与 [弓箭](https://github.com/patch-gg/pixelfx/blob/main/src/fx/moves/arrow-shot.js) | 普攻读取已有前摇。手动技能在真实发射时表现起势。距离分段的笔触跟随原弹道，命中由实际扣血触发。六箭保持原有角度，尾迹按移动距离分布 |
| [击中火花](https://github.com/patch-gg/pixelfx/blob/main/src/fx/impacts/hit-spark.js) 与 [粒子模拟](https://github.com/patch-gg/pixelfx/blob/main/src/core/sim.js) | 接触亮芯后沿来向飞白，碎墨带旋转和抛物线。暴击或致命击延后约 33 毫秒再开金环。序列独立于游戏随机数 |
| [重劈](https://github.com/patch-gg/pixelfx/blob/main/src/fx/melee/heavy-cleave.js)、[霜爆](https://github.com/patch-gg/pixelfx/blob/main/src/fx/ice/frost-nova.js)、[动作演出](https://github.com/patch-gg/pixelfx/blob/main/src/core/act.js) | 剑弧逆向散花、行进拖丝。攻速增益期随真实普攻交替快刀。扇面展宽、冰锥交错下落、末次霜爆开花。金甲双柱在后，戟从握点劈出。仅用局部明暗、快慢与收锋，无全局停帧、推人或震屏 |
| [画面与光照](https://github.com/patch-gg/pixelfx/blob/main/src/core/fx.js) | 在 Cocos 前后层用同一图集分开地面、锋线和亮芯，复用节点，不在运行时上传整块像素缓冲。音效设计与合成由本项目独立完成 |

## 改动与边界

- [InkStage.ts](../../../assets/scripts/app/model/InkStage.ts) 对接 ActorBase、BulletBase、单体弹、直线弹、持续光束、HurtRect 和 HurtDeal。光束长度跟随移动目标，仅影响子节点。怪物、盾牌和领主仍通过无参数 ink-hit 通知本体。本轮未改 InkCast、射程圈、碰撞、施法角度、伤害、UI 输入、网络或存档。
- [新增透明 AI 源图](../ink-fx/source/splinters.png) 由内置 imagegen 生成，[完整提示](prompt.txt)。新增碎墨、金箔、冰片、梅瓣、白锋、金针、朱迹、墨叉、墨环、金环、雪花、绸带、亮芯、刀月、飞墨、金尘 16 格。inkFx/stroke 现有 48 帧，保留前 32 个 UUID。用 [装配脚本](../ink-fx/pack.cjs) 加 --stroke 可只重装本图集，依赖同上一轮。[映射](../ink-fx/mapping.json) 与 [引用清单](../ink-fx/references.json) 已更新。
- `InkFoley.ts` 与 [合成脚本](foley.py) 使用扫频、衰减振荡和滤波噪声合成 12 段单声道短音，位于 assets/resources/inkFx/foley。保留未重制招式的已有音效入口。新版短音独立限流，最多六路，跟随音量、审核开关、暂停与退出。二倍速时出手和命中频次跟随事件，短音自身保持音高。关闭视觉特效与静音分别控制。
- 笔触总上限 96，先省去远端碎片，再压缩同一小区域内 75 毫秒内的重复爆点。重叠跳字让最新值占用同位置，近期暴击有短暂优先权，部分旧数字会提前隐去。所有结算和真实受击通知保留。降速状态缩到脚部，减少遮挡。通用招式按水、火、雷、霜、毒、暗器、辅助等分组，未为每个被动单独制片。

## 验证

四组各 150 帧，固定随机输入与 1/60 秒模拟步长，两版共用阵容、关卡、出生位置、表内等级与血量倍率。逐组比对发射统计和每一笔有效扣血的帧号、金额与顺序，均一致。每版 671 次有效扣血对应 671 次 ink-hit。每组只记录一份相等的扣血数组，见 [results.json](results.json)。未为此改动游戏随机数或调度器。百分位用剔除每组前 10 帧后的浏览器绘制完成间隔统计，含取帧开销。绘制为 cc.renderer.drawCalls 的中位数，峰值为新增活动笔触数，不含角色与原生节点。

| 出场 | 扣血次数 | 笔触峰值 前→后 | 绘制 前→后 | 帧间隔 P95 前→后，毫秒 |
| --- | ---: | ---: | ---: | ---: |
| 10001、10017 | 32 | 59→64 | 94→94 | 17.70→17.61 |
| 10002、10010 | 56 | 48→66 | 106→106 | 18.00→18.20 |
| 10019 | 55 | 28→61 | 90→91 | 18.50→17.80 |
| 10003、10006、10024、10029 | 528 | 86→67 | 144→145 | 18.61→18.60 |

[独立副本](lifecycle.json) 和 [最新共享源码副本](integration.json) 都通过二倍速、暂停恢复、弹道中切换特效、静音后恢复、清场、退出再进和复用检查。最新副本记录 96 次失血与 96 次事件，12 次弹体复用。实际随机目标可能在金甲到达前消失，故测试要求 15 发、1 次出将，每个有效落点有原表的两次判定。已通过 npm test。未测 Android 或 iOS 真机、极低帧率、全关卡和全角色排列，未实测混音硬件延迟。统计只反映本机 Chrome 调试包，不能由此声称跨设备提速或行业排名。

## 复现

按 [上一轮的独立构建步骤](../ink-fx/README.md) 从含未提交源码的副本构建。每个包用不同目录与端口。固定场景的前后对照需保留上一轮独立包，不能把 Git HEAD 当作上一轮。以下命令在项目根执行，需要 Chrome、Python 虚拟环境、Playwright、numpy、imageio-ffmpeg。视频标题使用 macOS 系统黑体。每次对照应设置新的 INK_CAPTURE 临时目录。

```sh
python3 -m pip install playwright numpy imageio-ffmpeg
export INK_BEFORE=http://127.0.0.1:18773
export INK_AFTER=http://127.0.0.1:18774
INK_CAPTURE=$(mktemp -d) python3 -B docs/modu/ink-strike/compare.py
INK_CAPTURE=$(mktemp -d) python3 -B docs/modu/ink-strike/realtime.py
INK_URL=$INK_AFTER INK_EVIDENCE=$(mktemp -d) python3 -B docs/modu/ink-fx/check.py
```

compare.py 刷新对照视频、密集帧和对照计数。realtime.py 只需要当前一份调试包并刷新整屏片。两者从游戏帧取样，接口请求在测试浏览器中拦截。验证结束可以关闭本机测试服务器。

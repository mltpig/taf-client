# 墨渡 · 招式画风对照

[原包、彩墨、写意手绘三版对照](http://127.0.0.1:19928/plates.html#altar)　·　[手绘版原画与提示词](freehand/README.md)　·　[28 招短片](three-styles.mp4)

当前主工程使用写意手绘，包含普通攻击。下文保留彩墨版的历史记录。[新工作流和复查命令](../hand-runtime/README.md) · [19 位侠客最新同场回放](../hand-runtime/index.html)。

[实战回放](index.html)　·　[四类普攻动图](four.gif)　·　[原包逐帧校对](http://127.0.0.1:19928/plates.html#altar)　·　[独立校验](fidelity.md)

实战页可以在 Chrome 本地打开。原包逐帧校对页通过本机服务读取 ZIP 里的 PNG、JSON 和 colour-proof 里的两张归档图集。服务停止时，在本目录执行 `node src/serve.cjs`，再打开 [本机入口](http://127.0.0.1:19928/)。两页可以分别检查实际战斗和原包的画面。

## 改动范围

- [原包目录](../vfxsmith/source) 共 28 份。与下载目录逐个比对，内容相同，全部通过 CRC、PNG、JSON 和 [SHA-256 清单](../vfxsmith/sources.json)检查。五段连击按之前的决定没有下载。
- 按[角色表与现有开放名单](../../../assets/scripts/app/model/SmithRoster.ts)保留 19 位开放侠客，一人一项主动技能。组合演出的若干段共用一次真实施法。被动沿用刃障、沐水、护魂、生花、升级金光五项已有事件。其余 13 位仍未开放。角色技能表、判定、数值、存档、网络和 UI 设置保持原样。
- [四类普攻](normal.md)沿用 17 位有普攻的侠客。墨连丝与唐小满的普攻 ID 均为 0。闻九章、柳十音的魔法球作用于友方。每次真实受击或增益触发相应反馈。新普攻基于原包运动段和完整受击段，原有 17 种独立飞行造型已从游戏图集移除。
- [原包到图集映射](atlas.json)记录每组原片段的支点、帧时长、帧盒和用途。完整原帧保持像素网格。保留全透明帧和透明度仅有 1 级的边缘。对照页以原包帧时长播放，战斗沿用技能事件、受击时刻及招式窗口，根据帧率和倍速取样。画面随战场目标移动、旋转和等比缩放，完整图集与实际播放帧数各自核验。
- 为了忠实原招式，三轮流火仍是一座朱砂红阵，惊蛰保留原包靛青雷云和分叉。未使用之前试映版另起构图的火焰与雷云。放大仍能看到原有像素轮廓。这里的彩墨为算法上色与笔触材质渲染，未逐张人工重新勾线。

## 技术与素材

[内置图像生成工具制作的笔触纹理](art/pigment.png)与[生成提示词](art/prompts.json)供[彩墨上色器](src/paint.cjs)采样。原始透明度作为固定画面边界，按姿态、边缘梯度和笔向在内部铺色。旋涡与法印沿环向走笔，剑光分出干笔锋，云头横扫、雷柱纵落。纹理随图集烘焙，运行时不单独加载这张原画。

[打包脚本](src/pack.cjs)从 28 份 ZIP 直接生成 [riverArts.png](colour-proof/riverArts.png)、[current.png](colour-proof/current.png) 及 [SmithFrames.ts](colour-proof/SmithFrames.ts)。原路径和资源 UUID 保持一致。[图集采样](../../../assets/scripts/app/model/PixelClips.ts)使用[沿轮廓采样的材质](../../../assets/resources/inkFx/river.effect)，[受击材质](../../../assets/resources/inkFx/contact.effect)用跨越肢体的连续波纹取代分格高亮。两张 PNG 共约 29 MiB，RGBA8 解码约 100.1 MiB，最长边 3630。桌面 Chrome 的 WebGL 已验证，低显存手机和原生平台未测。Canvas 降级路径使用烘焙图集。

## 实战与校验

两份 Cocos Creator 2.4.6 Web Mobile 构建在隔离副本运行。原版与彩墨版使用相同离线阵容、移动路线、施法输入和随机种子。为避免跳字遮挡，仅在录制用的临时浏览器里打开隐藏伤害数字的设置。短片静音。每人 164 帧，保留完整战场局部，左侧为项目旧像素版，右侧为当前彩墨版。

- [逐帧报告](fidelity.md)核对 1,355 帧，含 122 个空帧，8,267,876 个非透明像素的交集与并集一致。颜色、受击着色与画风不纳入轮廓指标。
- [录像校验记录](replay.json)覆盖 3,116 对同步帧。每版 820 次受击通知与扣血、35,491 个怪物位置样本。施放、支援、命中、弹道、扣血、额外伤害、受击通知、移动路径、脉冲、发射角与打击方向均一致。主技能和飞行特效抽查到 13,750 次彩墨材质绑定。伤害通知包含普攻。四项招式恢复了此前裁掉的淡色尾帧。
- [实战生命周期](lifecycle.json)覆盖暂停、二倍速、90 个裂隙斩目标、旋风三个最近目标、太极单印、流火单阵、350 次密集触发、开关、对象复用、清场与退出。npm test、类型检查和四类普攻的独立节点测试通过。
- 原版资料保留在 vfxsmith 目录。其旧打包和校验脚本对应原先 17 套独立普攻的版本。本版使用下列脚本。

## 复查

在项目根运行。需要 Node、TypeScript、sharp 和 unzip。录像使用 Playwright、Chrome、imageio-ffmpeg，四招动图配字使用 macOS 自带字体。原包校验与回放验证可直接针对现有文件执行。

```sh
npm test
node docs/modu/hand-runtime/src/check.cjs
node docs/modu/ink-ensemble/src/audit.cjs --check
python3 docs/modu/ink-ensemble/src/replay.py --verify
node docs/modu/ink-ensemble/src/serve.cjs
```

查看彩墨版请优先用手册中的 stage.py --colour 创建完整副本。只重建旧图集时可用 `node docs/modu/ink-ensemble/src/pack.cjs 副本工程根目录`，会更新指定工程的两张图集、元数据和帧表。复录在两个本机地址运行原版和彩墨版工程，用 INK_BEFORE、INK_AFTER 指定地址并用 INK_CAPTURE 指向空目录，依次执行 `src/record.py before`、`src/record.py after` 和 `src/replay.py "$INK_CAPTURE"`。运行 `src/lifecycle.py` 时使用 INK_URL 指定彩墨版地址。运行 `src/plates.py` 检查本机原包校对页。

## 角色分配

| 侠客 | 主动技能 | 技能 ID | 普攻 | 主图集片段 |
|---|---|---|---|---|
| [沈照红](movies/10001.mp4) | 一剑穿云 | 100012 | 月波形态剑气 | [lance-pierce-spiral](http://127.0.0.1:19928/plates.html#lance) |
| [陆横舟](movies/10002.mp4) | 疾风快刀 | 100022 | 飞白干刷斩 | [td-katana-iai-dash](http://127.0.0.1:19928/plates.html#dash) |
| [秦听雨](movies/10003.mp4) | 十针落雨 | 100032 | 飞白干刷斩 | [calligraphy-dry-brush-slash](http://127.0.0.1:19928/plates.html#brush) |
| [迟星野](movies/10004.mp4) | 五更潮 | 100042 | 月波形态剑气 | [feral-roar-howl](http://127.0.0.1:19928/plates.html#roar) |
| [祝飞焰](movies/10006.mp4) | 三轮流火 | 100062 | 魔法球 | [crimson-eclipse-blood-altar](http://127.0.0.1:19928/plates.html#altar) |
| [顾雁行](movies/10007.mp4) | 风卷千重 | 100072 | 月波形态剑气 | [scythe-reap-crescent](http://127.0.0.1:19928/plates.html#sickle) |
| [巫青篆](movies/10009.mp4) | 百川同印 | 100092 | 魔法球 | [bagua-taiji-seal](http://127.0.0.1:19928/plates.html#taiji) |
| [白凝霜](movies/10010.mp4) | 寒梅十落 | 100102 | 魔法球 | [blizzard-storm-zone](http://127.0.0.1:19928/plates.html#snow) |
| [晏无咎](movies/10011.mp4) | 朱砂破 | 100112 | 飞白干刷斩 | [shadow-crush-hand](http://127.0.0.1:19928/plates.html#grasp) |
| [燕北川](movies/10017.mp4) | 六雁齐飞 | 100172 | 月波形态剑气 | [multishot-fan-volley](http://127.0.0.1:19928/plates.html#fan) |
| [骆乘风](movies/10018.mp4) | 白驹过隙 | 100182 | 空间次元斩击 | [cyclone-launch-slash](http://127.0.0.1:19928/plates.html#cyclone) |
| [闻九章](movies/10019.mp4) | 金甲镇渡 | 100192 | 魔法球 | [sword-rain](http://127.0.0.1:19928/plates.html#rain) |
| [墨连丝](movies/10021.mp4) | 千丝照夜 | 100211 | 无 | [td-laser-beam-sweep](http://127.0.0.1:19928/plates.html#laser) |
| [裴止戈](movies/10023.mp4) | 藏锋式 | 100232 | 空间次元斩击 | [void-rift-slash](http://127.0.0.1:19928/plates.html#voidCut) |
| [温含烟](movies/10024.mp4) | 四叠瘴 | 100242 | 魔法球 | [void-rift-collapse](http://127.0.0.1:19928/plates.html#rift) |
| [唐小满](movies/10025.mp4) | 放灯愿 | 100252 | 无 | [calligraphy-scroll-spin](http://127.0.0.1:19928/plates.html#scroll) |
| [桑寄舟](movies/10027.mp4) | 八影同行 | 100272 | 空间次元斩击 | [dimension-cut-delay](http://127.0.0.1:19928/plates.html#delayCut) |
| [棠惊蛰](movies/10029.mp4) | 惊蛰 | 100292 | 飞白干刷斩 | [tempest-thunder-matrix](http://127.0.0.1:19928/plates.html#storm) |
| [柳十音](movies/10030.mp4) | 十面回声 | 100302 | 魔法球 | [katana-sheathe-cross](http://127.0.0.1:19928/plates.html#cross) |

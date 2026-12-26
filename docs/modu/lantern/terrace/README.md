# 墨渡 · 青石渡台

> 旧版演示视频和 ZIP 已清理。下文保留制作记录，部分回看页面需要原始录像。

B 方案已在客户端实装。实战录像从离线 Web Mobile 游戏的画布采集，没有音轨。可查看[芦灯渡](1440-battle.png)、[寄书滩](4-river-story-battle.png)、[夜灯浦](7-river-story-battle.png)和[小屏布阵](667-formation.png)。早期 A/B/C 试映仅作选型记录。

## 画面

- 新生成的[青石、苔痕、纸影纹和石壁](slabs.png)与[第一版水纹](../depth/materials.png)经 `pack.cjs` 切片、加防渗边和接触阴影，输出 `assets/resources/inkStage/terrace.png`。原有 `inkScroll/cells` 保留为历史资源，正式地图入口改用新图集。项目素材清单已登记纹理和帧 UUID。
- `InkScroll` 加载地图后，`InkTerrace` 逐格读取原路面和阵位。普通格用青石，固定阵位略高，侧壁只出现在台阶和临水处。船体覆盖的非阵位格保留原格号，画面留出泊船水面。各章按背景光调色，没改背景原图。切到素宣仍保留较淡的石格。
- 使用 2.5D 绘制。远近格面略微收放，角色图像按高度和脚点摆放，阴影跟随移动。自由布阵时若落在原格外，侠客带一小块落脚石。角色根节点、碰撞框和路线不随绘制偏移。战场与操作提示共用同一个纵向缩放，布阵图保留原坐标。`BrushAtelier`、`BrushHud` 和 `BrushScene` 同时识别身体与脚点，原有黑红阵眼不变。

## 验证

使用当前未提交工作区的独立副本构建 Cocos Creator 2.4.6 Web Mobile，包含已移除的鬼屋、音频，以及此前的 UI 文案、角色和特效改动。未在原工程启动 Creator。原地图、数值和存档格式未改。

`npm test` 通过。`docs/modu/brush/pixel/passages/check.cjs` 配合 `--fixed` 校验了九关和九个试炼的两种阵位，共 36 组。`test/atelier.cjs`、`test/hud-shift.cjs`、`test/brush-flow.cjs` 和 `test/signals.cjs` 覆盖拖放、技能、移动、预警、重试及通关。

在工程根目录为 `BRUSH_URL` 指定 Web Mobile 地址，准备 Chrome 和 playwright-core，运行 `node docs/modu/lantern/terrace/verify.cjs`。脚本在 1440 × 756、667 × 375 真实点按两位相邻侠客、核对路径不变与接触阴影数，在 844 × 390 校验经典首关。设 `FILM=1` 会另存浏览器画布录制文件。没有进行真机、联机或全设备性能测试。

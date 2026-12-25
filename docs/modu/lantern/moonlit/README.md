# 墨渡 · 靛夜灯影

Cocos Creator 2.4.6，Web Mobile。这里的图片取自实际客户端。选稿对照见 [三种样式](../mist-ui/README.md)。

| 场景 | 画面 | 复核点 |
| --- | --- | --- |
| 主页 | [2:1](1440-main.jpg) · [小屏](667-home.jpg) | 龙影、长翎武将、灯幕和独立功能入口 |
| 主线与备战 | [选关](1440-map.jpg) · [备战](1440-book.jpg) | 九卷、试炼、船票、换人和规则 |
| 加载 | [芦灯渡](1440-passage.jpg) · [小屏](667-passage.jpg) · [固定阵位](844-fixed-passage.jpg) | 船、月、戏台、实际卷名和模式提示 |
| 进战 | [布阵](1440-formation.jpg) · [战斗](1440-battle.jpg) · [小屏](667-battle.jpg) | 青石渡台、阵眼、四个原头像、银两、倍速和暂停 |
| 抽取 | [武学](rewards-1280-initial.png) · [奖励](rewards-1280-offer.png) | 侠客、招式、数值、触发条件和对策，借招与刷新沿用原消耗 |
| 辅助入口 | [更多](1280-more.jpg) · [聊天](1280-chat.jpg) | 角标、文字、原交互 |

## 资源与脚本

- [生成原图](../mist-ui/img) 中 c.png、loading.png、book.png 分别输出 inkStage 内 theatreHome.jpg、loadScene.jpg、theatreRiver.jpg，保留旧 UUID。按 C 版 parts.png、icons.png、c-screen.png 和 tabs.png 分件生成 22 张 moon 前缀贴图。[pack.cjs](pack.cjs) 记录每个切片位置、缩放、九宫格与引用。[资源清单](../../stage/inventory.json) 记录主纹理和子帧标识。
- main.fire、MainScene、WorldChat 使用真实按钮、文字与现有事件。进入战斗时由 load.fire 上的 NightPassage 读取本局章节与试炼。上一阶段加载完战斗资源，由原有场景切换通知更新状态。未添加等待计时或模拟百分比。仅预取当前章节与首屏所用面板，未更改切换条件。
- BrushUi、BrushBook、BrushHud 和 BrushSheets 负责菜单及战斗信息。选稿中省略的下一波预告、升级差值、当前货币和临时警告仍显示。饰纹与头像使用独立节点。提前出怪位于右下角，满足原有条件时可用。
- 使用独立临时副本同步当前工作树 assets、settings、project.json 和类型声明，覆盖本次界面改动及同期项目已有的执笔、原头像、青石棋盘、影人、战斗效果、文案和静音改动。未在原工程运行 Creator，未提交，未覆盖主工程 build 目录。

## 复测

从工程根目录执行 `npm test`，然后将 BRUSH_URL 指向独立的本地 Web Mobile 根地址，BRUSH_OUT 设为临时截图目录。使用 Node 和 playwright-core 运行 [crossing.cjs](crossing.cjs) 检查主页经备战、加载直至布阵。为捕获短暂的加载画面，测试浏览器对资源请求增加 340 毫秒延迟。游戏内无此延迟。另用 [运行时贴图检查](../silk/check.cjs) 验证实际头像与控件 UUID。

浏览器验证使用 Chrome 独立离线会话和触屏模拟。未接入线上聊天室、支付或真机，未完成所有章节逐波通关。

### 本轮结果

- npm test 与 Creator Web Mobile 构建通过。原服务器的临时独立构建已保留备份，预览地址仍是 [本机 18368](http://127.0.0.1:18368/)。
- 进战检查在 1440 × 720、667 × 375 以自由布阵通过，844 × 390 以固定阵位通过。检查场景序列为 load、pve，关卡名与操作提示正确。
- 触屏模拟覆盖主页、选关、招募、布阵、暂停、移动、帮助、聊天入口、更多菜单和设置。HUD 的倍速按钮此前和状态区重叠一个设计像素，修正后 hud-shift 在 667、844、1280 宽度均通过。经典地图首关保留 66 个有效格子。
- reward-pages 检查 1280 × 720 主线胜利、844 × 390 主线失败重试、1024 × 768 试炼 10007 胜利。brush-flow、atelier、river-passage 以及原头像与贴图检查均通过。


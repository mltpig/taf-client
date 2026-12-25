# 墨渡 · 登录与战况

本轮改动在 Cocos Creator 2.4.6 的 Web Mobile 客户端运行。旧界面中的换背景操作、快捷入口和偏好读写已删除。所有渡口都使用对应关卡画，青石格、阵眼、落点和玩法沿用现有实现。

## 画面核对

| 页面 | 游戏截图 | 设计目的 |
|---|---|---|
| 进入游戏 | [在线](check/1440-opening.jpg) · [未连接](check/1152-opening.jpg) · [离线确认](check/667-offline.jpg) | 武将与龙影留在两侧。连接失败后，金色强调转到离线入口，两按钮点击位置保持不变。|
| 纸人还乡 | [本局目标](check/1152-report.jpg) · [操作帮助](check/667-how.jpg) | 分清胜利条件、关卡特例和可选挑战。退出时说明后果，减速开关列出触发时机。|
| 队伍能力 | [已学招式](check/rewards-1280-learned.png) · [宝物](check/rewards-1280-more-skills.png) | 三条一页，各显示名称、作用对象和实际效果。翻页保留暂停。|
| 备战 | [试炼](check/667-trials.jpg) · [选人](check/667-roster.jpg) · [点睛](check/667-evolve.jpg) · [进入布阵](check/667-ready.jpg) · [布阵帮助](check/667-tips.jpg) | 按操作顺序解释换人、开战、升级和换位。|
| 其他入口 | [图鉴](check/667-heroes.jpg) · [兑换](check/667-exchange-count.jpg) · [设置](check/667-playLayer.jpg) · [改名](check/667-rename.jpg) · [经典选关](check/667-classic-detail.jpg) · [结算](check/rewards-1280-win.png) | 兑换显示每次选择的数量、单次消耗、累计消耗和余额。离线限制明确标出。|

## 源码和资源

- [无字原图](opening.png) 由 imagegen 生成，取材于项目已选靛夜灯影的长翎武将、墨龙和渡口。[title.cjs](title.cjs) 转出原路径 assets/resources/inkStage/login.jpg，沿用原纹理与子帧 UUID。标题、印文、加载状态、主次按钮均为真实节点。登录按钮的按压过渡不再重置动态选用的贴图。
- [panels.cjs](panels.cjs) 按界面种类更新原有菜单、提示、设置及经典战斗等 prefab 的底板和用语。[清单](../../stage/inventory.json) 记录图集来源及新增引用。脚本在项目根目录运行。本轮没有改写游戏表或清除用户存档。
- BrushSheets 管理遮挡和暂停，BrushReport 管理同一次暂停内的三个标签与翻页，BrushScene 不再读取旧版素宣设置。通关条件、额外目标、船灯、队伍、招式和宝物取自本局状态。其他会话同期修改了点睛、战斗与美术资源。独立构建包含同步那一刻的未提交工作树，没有回退或提交其他会话的工作。

## 验证

- [check.cjs](check.cjs) 在独立 Chrome 会话里模拟在线登录和断网，实际点按进入、重试、离线确认、二级菜单、三级弹窗、纸人还乡、暂停选项卡和继续战斗。1440 × 720 的在线测试使用本地模拟响应，667 × 375 和 1152 × 686 测试离线模式。
- npm test、Web Mobile 构建、brush-book、atelier、last-light-controls、hud-shift 与 [reward-pages](../../../../test/reward-pages.cjs) 通过。后者写入旧版 plain 偏好测试兼容性，检查换背景按钮已移除，关卡画和网格仍在，并实际切换招式与宝物页面。仅在临时测试会话操作本地数据。
- 没有在原工程启动 Creator 或改动原 build 输出。验证范围为浏览器和触屏模拟，未实际领取线上奖励、登录真实账号或覆盖所有设备和全部关卡组合。

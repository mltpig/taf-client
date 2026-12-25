# 墨渡 · 关卡选牌和操作提示

本次只改客户端显示。读取现有战斗效果、阵容、持有宝物和银两来生成说明。没有改抽卡、升级、波次、存档或数值表。

## 看一张牌

- 先读大字知道能做什么，再看两行说明知道何时生效、打多少人或持续多久。侠客、招式和宝物仍用原名。
- 武学跟着卡上的侠客。绝招触发新招，常青山额外写明命中触发与 9 秒间隔。升级比较的是当前等级和下一级的单次伤害，三级增幅四舍五入并标明约数。
- 奖励与武学合计只能拿一份。查看新借招会消耗一次机会，之后翻回同一批借招免费。刷新标出 25 两，悬赏写明下一波增加 6 人。船灯已满、已有护灯符和缺灯时各有说明。
- 经典河灯将代价与加成分行。秘籍要给侠客装备，至宝对全队生效。点睛详情、图鉴和战斗装备提示使用同一个文案模块，数值跟随当前表和咒术版本。

## Web Mobile 游戏截图

| 667 × 375 | 667 × 375 |
| --- | --- |
| [第一波武学](initial.png) | [宝物和银两](offer.png) |
| [全队绝招升级](style.png) | [护灯或追击幽船](risk.png) |
| [经典河灯](classic.png) | [升级对比，1280 × 720](upgrade.png) |

## 实现与核查

- `BrushArts`、`BrushSchools`、`BrushSheets`、`BrushPrize`、`BrushWorkshop` 负责武学、宝物、选择面板和支援。`BrushAtelier`、`BrushBook`、`BrushTypes`、`BrushHud`、`BrushScene`、`BrushChapter`、`BrushHarbor` 同步布阵、选关、预警、帮助和结算。`FerryRuneText` 负责经典秘籍与至宝。本次沿用底图，更新原有 `FerryKai.ttf` 字符子集，保留 UUID。
- Cocos Creator 2.4.6 在临时副本中构建，包含工作区当时未提交的角色、地图、战斗及移除音效等改动。用新浏览器配置离线跑测试，没有使用玩家的存档。
- 在工程根目录运行 `npm test`。设置 `BRUSH_URL` 指向 Web Mobile 地址，配置可用的 Chrome 与 `playwright-core`，执行 `node docs/modu/lantern/wording/verify.cjs` 可检查 32 位侠客的 192 种招式等级、12 件宝物、194 条经典表记录和一次河灯点击。未知表项保留原说明。若后续改了机制且数字个数不变，应对照技能逻辑同步核对短文案。
- `test/reward-pages.cjs` 另加一次 667 × 375 运行，原有 844 × 390、1280 × 720、1024 × 768 也通过。`test/last-light-controls.cjs`、`test/atelier.cjs`、`test/hud-shift.cjs`、`test/brush-flow.cjs` 验证固定阵位、自由布阵、移动、失败重试和通关。测试中加速了出怪和击杀，抽查典型画面，未逐牌截图。没有覆盖真机、联机和新玩家理解度实测。

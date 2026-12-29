# 墨渡 · 主会话联合验收

**历史版本**　本文记录五个原始任务的验收。账号招募、首日赠送及真人论剑的最新口径与独立验收见[06 收集养成](06-roster.md)。

[开发总纲](README.md) · [玩法策划](plan.md) · [五份实现日志](sessions.md) · [服务端](../../../../due-server/docs/journey/README.md)

## 统一构建实测 · 2026-12-26

**本地联合验收通过。** [六组共 18 项实测记录](verification/results.json)已落档，包含接口结果、按包统计的 Go 测试、开场录时和构建输入摘要。所有组退出码均为 0。联调完成后已停止本次临时服务，清理测试库和卷。

五个开发会话均已交付。协调会话确认 3,024 个客户端构建输入与候选包制作时一致，最终后端在五条线交付后重新构建。联调前后分别校验了客户端 3,024 个输入和服务端 217 个输入的文件内容，未发现偏移。一次性本机 MySQL、Redis 与同一 Go 服务为各组提供独立游客身份。Cocos Web Mobile 使用 Chrome 模拟触屏，覆盖 667×375 和 844×390。分组测试共用服务，不能将各组随机词条、队伍和录时拼成同一个玩家的战报。

| 检查 | 本次操作及观测 |
| --- | --- |
| 入口和新手六阵 | [窄屏重登](verification/paused-667.png)仍停在首阵第 2 轮。844×390 样局从场内就绪到出现选择约 4.36 秒，开游戏内加速后首战 22.45 秒。金钟[实际吸收 358](verification/guard-844.png)，剩余气血 1,824。第二阵火雨暴露从 2 人降到 1 人。新号连续六阵分别为 7、6、7、6、8、7 轮。第 3 阵从点睛返回第 4 阵，第 6 阵[只报雷鼓](verification/drum-844.png)，退出演练后回到第 7 阵 |
| 调优和配表 | 三种固定策略胜场从 25、28、26 降至 12、19、18。全留手首次败在第 9 阵。两条真实进度路线顺序完成 30 阵，共 225 和 224 轮。逐阵独立对照和连续通关口径不同，详见[调优报告](../../../../due-server/docs/journey/after.md) |
| 单轮复练与残局 | 第 12 阵第 10 轮，穷奇原本击退顾雁行。保留已揭敌令，[改用金钟后受伤 559 → 105](verification/retry-844.png)，顾雁行存活并反击。原局仍记败。两种屏宽验证正式记录不变、试令凭据独立、日题恢复与[周题双解](verification/weekly-667.png) |
| 魂玉与困难 | 跨玩法 HTTP 样局首胜补件延后领取、只到账一次。三件用时 21.61 秒，四件 19.32 秒。另一触屏号在第 4 胜后补齐六件，第 5 场用时 16.84 秒，[四件与六件各追击 4 段](verification/six-844.png)，356 + 504 = 860，与逐击记录一致。困难再战校验[倍率预览](verification/rematch-667.png)、99 次命中和重复领奖。普通首战重新开局一致 |
| 双账号论剑 | [暗选演练](verification/blind-667.png)重试沿用原敌令。真实后端两名独立游客完成六位房号和快配两场，均第 9 轮结束。覆盖第三方拒绝、取消竞态、45 秒超时、重登与不同魂玉公平性。双端浏览器快配自然结束，离房后[棋谱](verification/record-667.png)一致，真人倒计时从 55 降到 52 秒 |
| 存档与支线 | [三模式阵容复制](verification/copy-667.png)验证预览、取消、保存与重登。5 项服务端测试覆盖保存值、未建档、权限、快配心跳和超时不推进。在线首页能切换模式。两种屏宽断网进入[塔防支线](verification/offline-667.png)，验证选关、布阵、暂停和连续波次。截图专门隐藏文本来检查图标热区 |
| 自动化检查 | 同一新号主流程 239 个 HTTP 请求，12 次预期拒绝，无意外错误。Go 竞态测试 163 个顶层测试通过，默认跳过的 TestAbyssBalancePositions 另用全量开关通过。go vet、客户端 npm test、31 张资源表、七组 Luban 生成比对通过。旧逻辑与配置迁移校验覆盖山海 150 局 1,428 轮和 PvP 48 局 516 轮 |

**验证边界**　录时来自自动触屏操作，限本机环境。双账号由脚本控制，匹配人口、网络波动、真人理解率和次日回访仍待实测。没有使用线上存档、发布构建或改动生产配置。不可重建的旧战报保留只读，离场后归档以逐击记录查看。十人盲测继续采用[策划案中的门槛](plan.md)，没有将脚本结果当作玩家反馈。

## 联调期间发现与修复

| 复现场景 | 修复与依据 |
| --- | --- |
| 三个玩法独立编队，缺少预览和复制 | FormationCopy.ts 从本人已保存阵容取兼容字段，切换来源丢弃过期响应。只应用到可取消的草稿，保存走目标模块。阵容版本、装备、胜负和进度不随复制传递。深渊没有守护字段，复制到山海或论剑时保留目标原守护 |
| 直接调用来源玩法 profile 可能推进超时或触发匹配 | 改用仅返回阵容的 formation/preview。[服务端测试](../../../../due-server/docs/journey/formation.md)已验证排队时只读、跨账号隔离和未开档默认值，浏览器覆盖取消不落盘 |
| 快速返回论剑布阵时保存浮层盖住来源按钮 | 重新编辑清除上次保存反馈。覆盖窄屏、宽屏，检查切换、取消、保存和重登 |
| 第五阵击退旁怪、第六阵吃完雷鼓后自然获胜也能得印 | practice.csv 增 threat，用开局机制和实际事件约束。第五阵限阵主，首声雷鼓认可真实打断、挡下绝招或在其出手前击退阵主。丹火减少暴露后在火雨轮有真实出手也有换位证据。复盘默认轮与成就判据独立 |
| 第二十二阵回声的护卫原目标偶尔为空 | StoryGuardOrigin 接收已揭令轮前历史，使用当时仍存活的上轮攻击者。验证原令、试令与正式战报不变 |
| 带玉再战全员凝霜留手横扫 | [专用难度表与逐阵路线](../../../../due-server/docs/journey/rematch.md)只作用于新开的带玉再战，保留旧局快照和普通战斗 |
| 共享项目类型检查与繁忙时的测试失败 | ShanhaiArt 分开持有纹理引用与赋值。模拟网络测试等待回调完成，保留失败断言与等待上限 |

## 验收口径

五条线交付后，在同一份客户端 Web Mobile 构建和同一个 Go 服务上，使用独立测试数据库、新游客、双账号、两种触屏尺寸。服务端只收玩家指令，不改时钟、账号进度或战斗结果。正式战绩、练习印记、首胜额外奖励与 PvP 记录分别检查。脚本不连接生产。

本页收录协调验收，单线开发记录在各任务页。新玩家盲测、留存和线上压力数据单独评估。

## 复跑

从 ta 根目录启动本地隔离预览，脚本会构建 Web Mobile，生成临时账号数据所用的独立数据库，在退出时清理本次预览。另一个终端执行第二条命令。要求相邻的 due-server 仓库、Cocos Creator 2.4.6、Go、Docker Compose、Node.js、Python、Chrome 和可解析的 playwright-core。端口可改，两处须保持一致。

```sh
PVP_BASE_PORT=19461 sh scripts/pvp-preview.sh
PVP_BASE_PORT=19461 sh scripts/accept-journey.sh all
```

[联调脚本](../../../scripts/accept-journey.sh)可按 journey、campaign、reports、hunt、arena、side 分组。两组真人匹配测试串行执行。期间不要在同一预览排队。日志与截图输出到本地 build/pvp-preview-19461 的 journey、lessons、copy、arena 子目录。独立接口口径见[真实请求验收脚本说明](../../../../due-server/test/journey/README.md)。本轮因多套临时库并行曾遇内存不足，统一验收使用单独的低缓存 MySQL 实例。测试期间追加快配入口使两个在运行的外层脚本读取到变更，单项完成后外层退出异常，已固定脚本再按组复跑。campaign、side 和 arena 三组均重新通过，期间脚本文件摘要保持一致。

服务端先按[生成约定](../../../../due-server/docs/journey/README.md)设置 LUBAN_HOME，在 due-server 根目录校验。纯 go test 无测试数据库时会跳过部分接口用例，真实数据库测试单独执行。

```sh
for name in pvp abyss onboarding story practice arena; do sh "scripts/generate-$name.sh" --check || exit 1; done
sh scripts/generate-jade.sh --check --client
go vet ./...
sh scripts/integration.sh
JADE_SWEEP=all go test -count=1 ./internal/jade -run '^TestAbyssBalancePositions$'
```

客户端在 ta 根目录执行以下回归。

```sh
npm test
node test/formation-copy.cjs
node test/shanhai-server.cjs
node test/shanhai-rules.cjs --go
node scripts/check-modu.cjs
```

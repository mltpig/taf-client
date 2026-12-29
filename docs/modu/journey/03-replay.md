# 03　墨渡 · 战报改令复练与战术印记

**更新**　[融合版](08-turn.md)增加已结算败局的可翻盘轮次和整局推演。对局进行中继续只复练已揭示的单轮。

[共享总纲](README.md) · [策划与样局](plan.md) · [服务端约定](../../../../due-server/docs/journey/README.md)

**P0 → P1**　用真实战报解释胜负，提供服务端单轮改令对比，完成可选战术印记与每日山海残局及每周精选。

## 玩家路径

首场能看到「谁替谁挡了多少」。结算页给一个具体转折点，例如第几轮、谁开大、谁受伤。玩家点「回到这轮」，只改自己的灵令，比较原局与试练的目标、伤害、吸收、怒气、击退和生还。必须从当前战报取数。对不能还原的旧局保留只读历史。

## 实现分工

- 当前 DuelField.review 读取历史，ShanhaiBattle.results 提供结算。负责这两个方法与新增复盘模块。保留下一阵、再战、布阵和退出路径，给 01 的战后目标留出位置。其他战斗教学挂点归 01。真人棋谱只展示已公开信息，05 独立负责论剑练习。
- Go 新建 web/app/story_practice.go 与 internal/pvp/story_practice.go 等独立文件。先验证身份、归属、局号、已结算或已揭示的回合、规则版本、目标合法性与可负担的灵力。使用真正的轮前状态，或按开局快照及已公开历史重建至该轮。不能直接用灵令应用后的 round.start 作为原始状态。先用原令复现原事件，无法复现则禁用改令。
- 原对手令固定，重算该轮即停。练习不能改正式战斗、计时、进度、最佳纪录、掉落或真人战绩。不可预演未揭示的回合。03 的请求代码放独立服务，不覆盖 01 的 ShanhaiService。
- 第一阶段用 Luban practice 配可练场景、判据和讲解，按事件识别实际吸收、绕卫命中、压怒阻止绝招等。展示可选战术印记，允许多解。正式达成和练习记录分开，复练补印不得重复发奖、叠战力或卡住下一阵。第二阶段复用同一机制做配置驱动的每日山海残局，独立于 05 的 PvP 三段演练。服务端按配置日期和时区选取固定阵容、局面、灵力、回合预算和目标。当天可重复试解，跨日恢复旧局用原题。每周精选复用同一题池和规则，避免维护两套系统。

## 验收

1. 默认首阵测试金钟与留手，第六阵雷鼓或第十二阵失败实测对照。相同输入应复现相同事件，换令只重算一轮，正式记录前后不变。
2. 覆盖本人历史、越权查询、未来轮、重复请求、非法目标、旧快照和阵容变化。不能看到真人未揭令的操作。
3. 报告接口、事件判断、客户端入口、失败降级和验证证据。每日残局在核心复算可重现之后接入，验证当日同题、跨日切题、反复练习不重复计奖。

## 实现与验证日志

**开发会话已完成**　以下按开发顺序记录代码、配表与测试。跨模块结果见[主会话联调与验收](acceptance.md)。

### 2026-12-26 18:16 开工

已读两端总纲、策划和本页，并核对 01、02、04、05 页。当前两仓有大量未提交与未跟踪文件，保留原工作。主线只在 story_profiles 快照留当前 Match（含私有 Enemy、Rules 和 Battle），leave 会清空 Match，resolve 每轮用已锁敌令结算。DuelField.review 已有逐击和序列帧回看，ShanhaiBattle.results 仅给解锁或关卡提示。尚无 practice 表、轮前复算或残局。本线独立模块开发，拟用 19103 与隔离库。01 可在结算下方预留区挂推荐，02 沿用 StartStory / ResolveStory 与开局 Rules，本线不改其关卡表与引导段。

### 18:18 配表与接线约定

服务端新增 configs/practice/luban.conf、Datas/__tables__.csv 和 practice.csv。逐阵 30 行 id（从 1 起）、version、highlight（0 为按实战取轮）、events（任一成立）、name、goal、next。用服务端总纲的 LUBAN_HOME 执行 `sh scripts/generate-practice.sh && sh scripts/generate-practice.sh --check` 通过，仅增量输出 internal/pvp/luban/tbpractice.json。配置和开局阵容将随 storyMatch.Practice 私存，复算使用 02 冻结的 m.Rules。将在 web/app/story.go 补字段、开局与结算归档挂点，保留 01/02 改动。客户端预留 01 的 y=-323，改令入口位于结算上部和逐轮战报，印记册与日周残局入口位于 ShanhaiCampaign.map 顶部。只在本线使用 19103 API，客户端用独立 19303。

### 18:21 单轮复算与题池实测

服务端 internal/pvp/story_practice.go 和同名测试提供 NewPractice、Compare、Summarize。按开局阵容和历史双方令逐轮调用 ResolveStory，逐字段比对整轮后才允许本轮换令；前一轮实际被动、阵法、轮初效果和灵力均保留。护卫落点在每次出手前用当时存活单位及同一选敌器排除拦截求出。压怒、催招、绕卫对照同轮留手事件，金钟必须实际吸伤。第六阵初测普通小兽提前倒下会盖过镇魂证据，已收窄到提前击退阵主并按表内事件优先级选证据。

`go test -v ./internal/pvp -run '^TestPractice'` 通过 30 阵全留手逐轮同令一致、非法轮次和灵令、灵力不足、换阵、旧协议和篡改历史。第一阵第二轮金钟给陆横舟，受伤 358 → 0，拦截原目标 10007、10001；第三阵第一轮当康受伤 0 → 326；第六阵第三轮夔牛造成伤害 941 → 178。未触敌的金钟不亮印。

configs/practice/Datas/puzzle.csv 已接入同一生成及校验脚本，新增 tbpuzzle.json。七题共用 anchor、zone、stage、team、cells、spirit、opening、mana、budget、objective、survivors、goal。internal/pvp/story_puzzle.go、story_puzzle_test.go 通过 `go test -race ./internal/pvp -run '^TestStoryPuzzle' -count=5`，七题逐一验证两种不同首令获胜及全程留手失败，上海跨日、周一切换与旧题 JSON 恢复。待接 02 的 ForStory 冻结和 Web 存档。

### 18:26 跨线入口已可用

web/app/server.go 已挂 registerPractice，story.go 开局存 Practice，结算在同一事务调用 archivePractice，room.review 为 {round,index,sealRound?,name,goal,next}。01 可直接复跑服务。复盘已复用 01 的 StoryGuardOrigin 和 02 的 ForStory，服务端 `go test ./internal/pvp -run TestPractice -count=1` 和隔离 MySQL/Redis 下的 TestStoryConcurrentSettlement 通过。公开 API 均为登录后 POST /api/v1/story/…，无需客户端提交任何阵容或战报。

- practice 用 {id,rev,round} 读本人当前或归档的已揭示轮，增加 {requestId,skill,target} 提交试令。返回 comparison.{rule,before,mana,numbers,skills,original,trial?}，original / trial 含 log、protected（攻击下标到原目标）和 seal?。旧局只能读 readOnly、log、skills，写入拒绝。400 参数非法，409 过期、越权、未揭令、无法复现或请求号复用冲突。
- notebook 用 {} 读 entries，按阵提供最近已结算的 id、归档 rev、stage 和首次达成的 official / trial 证据。归档 rev 随记录固定，不随之后换阵改变。internal/store/story.sql 增 story_reports、story_marks、story_puzzles，启动时建表。无进度或奖励回写。
- puzzle 用 {mode:daily 或 weekly,action:profile} 读题，order / restart / current 加 {key,rev,requestId}，order 另加 round、skill、target。返回 {puzzle,rev,newPeriod,openers}。跨期保留原题，current 显式换至新题，restart 重开原题。成功首令按技能和目标去重。不下发 Rules 和 Enemy。具体实测与客户端接入待续。

### 18:39 HTTP、客户端与首轮实机尺寸回归

- 独立测试进程在随机 Compose 项目，MySQL 8.4 与 Redis 7.4 只绑定回环随机端口，设置 TAF_TEST_ADDR、TAF_TEST_REDIS_ADDR 和两项测试口令。服务端执行 `go test -race -count=1 -v ./web/app -run '^TestPractice'` 与 `go test -race -count=1 -v ./web/app -run '^TestStoryPuzzle'` 通过。story_practice_test.go 检查未登录、跨人/伪造、进行中已揭令、未来轮拒绝、同号重试和冲突、SQL 与 Redis 原局字节不变、退出后换阵重启仍用原战报、实战/练习首印不覆盖和旧档只读。story_puzzle_test.go 检查两随机身份同题、缺权和串模式、过期缓存、模拟请求时钟跨日和跨周、旧题续解重开、四路并发、首令去重、正式三种快照不变。
- 新增 assets/scripts/app/module/pve/StoryPracticeService.ts、StoryPracticePanel.ts、StoryPractice.ts、StoryNotebook.ts 及 .meta，文案只加 modu_text.json 的 StoryPractice 段。ShanhaiBattle.results 显示真实转折，DuelField.review 在已结算山海历史可换令，真人保留原战报。试算按出手者对齐，支持查看气血怒气、护卫原目标、伤害、吸收、击退和生还。重看改令复用 DuelStage 的序列帧。首阵金钟仅回放吸收段，结束还原正式棋盘。ShanhaiCampaign.map 的「战术印记 · 残局」打开 openNotebook(mask, stages)，按阵查询存档与两类首次达成凭据；日周题可重复解、查看上轮、跨期换题及比较已解首令。
- 已接上 01 的 StoryGuardOrigin（含前轮历史）、02 的 ForStory 和并行协作补入的 practice.threat、story_practice_threat.go。fire、lord、drum 分别限定后排火雨、阵主绝招、首声雷鼓，换位也可点亮避火。未改技能资源与共用总纲。
- `node_modules/.bin/tsc --noEmit`、`node scripts/check-modu.cjs`、`PVP_BASE_PORT=19103 sh scripts/pvp-build.sh` 通过。服务端隔离库曾因 Docker 内存不足退出（137），重启本项目数据库、重读映射端口后 /healthz 正常。19103 为本地 API，19303 为 `python3 -m http.server 19303 --bind 127.0.0.1 --directory build/pvp-preview-19103/web-mobile`。执行 `BRUSH_OUT=build/pvp-preview-19103/shots node test/story-practice-web.cjs` 已过 667×375 和 844×390 两个 Chrome 触屏视口，截图在同名输出目录。先用服务端实际下令完成首阵，恢复结算，点击换令、两段吸伤回放、逐轮再试、退出、印记凭据、归档翻轮、日题恢复与周题两解。雷鼓将鸣的镇魂夔牛后金钟顾雁行、传功沈照红后留手均成功。此为浏览器自动化，不代表实体设备或新玩家试玩。

### 18:52 最终复测与边界

- 失败局选轮已改为按真实伤害、关键绝招及击退排序，避免与败因无关的首轮普攻盖过击退。room.review 增可选 protected（拦截原目标），comparison 增 rageMax。只在确有己方金钟且吸伤时汇总，受击回满怒、抵消敌令、未耗盾分别提示，试练动画带复练标记。压怒和点杀对照不会读取下一轮暗令。第 12 阵默认留手 12 轮败，回到第 10 轮，穷奇击顾雁行的 559 致命伤改为 105，金钟吸收 500。顾雁行随后出手，反击穷奇 595 并击退。该轮我方生还 1 → 2，原局胜负不变。首阵实战金钟结算显示陆横舟替顾雁行拦下九尾狐，本轮共吸收 358，余血 1824。两局均为实际战报。
- 服务端 [配表说明](../../../../due-server/configs/practice/README.md)、[协议](../../../../due-server/docs/story.md) 和 [隔离测试](../../../../due-server/scripts/test-practice.sh) 已补。先前在多项目并发时遇到隔离 MySQL OOM、约战超时、复用旧测试库时聊天记录非空，以及并行 formationPreview 挂点暂未定义。已复用 01 的低内存测试配置，每次新建独立项目及空库，按包顺序执行。挂点就绪后运行 `sh scripts/generate-practice.sh --check` 通过，`sh scripts/test-practice.sh` 的 20 项顶层竞态用例全过（internal/pvp 2.391s，web/app 7.740s）；`sh scripts/test-practice.sh --all` 完整通过 internal/pvp 2.618s、internal/jade 5.063s、web/app 23.259s。脚本退出自动清理本次测试项目。
- 客户端重新执行 `node_modules/.bin/tsc --noEmit`、`node scripts/check-modu.cjs`、`PVP_BASE_PORT=19103 sh scripts/pvp-build.sh` 通过。重新启动本地测试端后用下列三次实际战斗复测，全部通过。记录在 [构建证据目录](../../../build/pvp-preview-19103/evidence/) 和 [26 张本地截图](../../../build/pvp-preview-19103/shots/)，含 [首阵实战](../../../build/pvp-preview-19103/shots/667-ward-result.png)、[吸伤对照](../../../build/pvp-preview-19103/shots/844-compare.png)、[失败改令](../../../build/pvp-preview-19103/shots/844-loss-compare.png)、[每周双解](../../../build/pvp-preview-19103/shots/844-solved.png)。build 为本机忽略目录，可按命令重建。

```sh
export BRUSH_OUT=build/pvp-preview-19103/shots
PRACTICE_VARIANT=ward BRUSH_SIZE=667x375 node test/story-practice-web.cjs
PRACTICE_VARIANT=loss BRUSH_SIZE=844x390 node test/story-practice-web.cjs
node test/story-practice-web.cjs
```

- 每阵保留最近一份结算、首个实战与首个练习达成证据。更早已被清空且无归档的战报不能追补。旧快照无法复现时禁用换令。残局只记录每期去重后的成功首令，显式切至新题后更新当期记录。跨期验证用服务端请求时钟，没有更改系统时间。此版残局用阵面、指令和战报展示，复练动画仅在当前结算及其战报复用已加载的序列帧，离场归档以逐击表格查看。仍未验证实体手机、十名新玩家盲测和线上负载。多会话同一最终版本的联合验收由主会话登记。本线测试进程已停止，临时数据库已清理。未部署、提交、推送，未改共享总纲。

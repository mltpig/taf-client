# 04　墨渡 · 魂玉四件成长与带玉再战

[共享总纲](README.md) · [策划与样局](plan.md) · [服务端约定](../../../../due-server/docs/journey/README.md)

**P0 → P1**　落地寒江浅渊首胜补件、四件追击与六件目标、实战对比，再做隔离成绩的已通关带玉再战。

[寒江破阵首版](tide.md)已更新共工推荐席位与战报，下面开发前的时间仅供历史比较。

## 玩家路径

第三阵后可进入点睛，看到沈照红凝霜套装已穿、已有、缺少的部位，直接挑战寒江浅渊。每局直战首领，保持约 20 秒的日常节奏。先让玩家看到第一次追击，再给可选择的六件目标。没有刷玉要求，玩家可随时回主线。

## 实现分工

- 当前逻辑从 web/app/jade.go 的 jadeFinish、jade_store.go、internal/jade/ledger.go 与 five.go 检查。基于现有三枚凝霜璞玉，保留随机掉落，按到账后实际库存优先补心位，再补指定顺序的缺位，齐套折算玉髓。Luban first_reward 定义首胜条件、顺序、套装、品级、折算与账号级键。不得把当前库存件数当作历史发奖标记。
- 权威判定和入账放在同一事务，兼容并发结算、重试、已通关老号、延后领取及跨端登录。不能让老号反复拆解领取。普通更新保留现有魂玉、点睛和通关数据。玩法重构时按项目统一清档规则执行。
- 客户端 JadeService、InkEvolution、BrushEvolution、BrushSheets 的深渊相关段及新组件归本会话。显示缺位与现有玉髓差额，区分背包和已穿戴。将首个追击段数、实际追加伤害、同首领同档纪录和用时差写在结算。来源不同的纪录须标明阵容等变化，不能把全部提升归因于追击。提供可由 01 调用的跳转，避免修改主线 UI。
- 第二阶段在主线已通关后提供独立「带玉再战」。单独入口、存档、奖励与成绩，服务端冻结有效阵容和玉属性，复用 02 的主线规则，单独模块实现接入。普通山海统一属性。真人论剑与困难再战按[收集养成规则](06-roster.md)读取各自的侠客、星级和魂玉。塔防完全独立。

## 验收

- 覆盖新号、首胜随机已掉心位、已有心位、齐套、背包未装、并发、失败、重连、补领与重复请求。普通随机奖励和额外奖励分别可查，账号只领一次。
- 同一寒江样例，开发前三件 21.61 秒，四件 19.32 秒、5 段追击共 445，六件 18.08 秒、8 段共 868。验证新战报、库存和装备状态，数值从当次结果读取。折算进度根据当前表动态显示。
- 验证带玉再战无法越关、重复领奖或覆盖普通纪录，换玉不改变普通山海与 PvP 数值。记录协议、迁移、生成命令和两端测试。

## 实现与验证日志

**开发会话已完成**　以下按开发顺序记录代码、配表与测试。跨模块结果见[主会话联调与验收](acceptance.md)。

### 2026-12-26 18:16 开工

已读总纲、完整策划、本页和服务端约定。两端已有大量未提交和未跟踪的五人猎首、山海、UI 和技能表现文件，保留现场增量接入。当前已有 SimulateFive、jade/finish 的 battleId 去重与 best 区域最高档，尚缺额外领取键、同档对照与独立带玉再战。预留本地 19104，测试仅用隔离库。先做首胜和点睛，再做再战。

**给 01、03 的入口约定**　从 `pve/BrushEvolution` 导入 `openJadeJourney(parent:cc.Node, onClose?:()=>void)`，parent 用与山海同级 1440×720 的可见根节点。在线从服务端取目标与深渊阵容，关闭回调仅在当前页返回时调用，进深渊后走原有场景切换，不写山海进度。对接可先按此签名，完成后本页标注实测。01 继续负责第三阵推荐与返回第四阵，03 无需接入主线战报统计。

### 18:24 首胜与追击来源

`configs/jade/Datas/first_reward.csv` 单行表由 `__tables__.csv` 注册，含 key、region、tier、hero、set、grade、slots、dust、rematchDust。按服务端约定导出 LUBAN_HOME 后 `sh scripts/generate-jade.sh && sh scripts/generate-jade.sh --check` 通过，仅新增服务端 tbfirstreward.json。账号键 hanjiang_frost，优先心、魂、神、天、地、人，齐套给 12 玉髓，带玉再战每阵首胜给 3 玉髓。internal/jade/{first_reward,ledger,luban,tables,five,equipment,battle}.go 与 internal/pvp/{encounter,battle}.go 给五侠快照和追击段附加 jadeSet、pieces，沿用原伤害与各自冷却。

web/app/{jade,jade_journey,server}.go 与 internal/store/schema.sql 新增按 (uid,reward_key) 唯一的 jade_first_rewards 和按 (uid,battle_id) 唯一的 jade_hunt_reviews，原表无需改列。profile/finish 返回 first.rule/status/award，start 可传 deferFirst=true，普通 loot/dust 原样，finish.review 含 extra/deferred 和同档 previousMs、deltaMs、本次与原纪录的阵容、装备、规则变化。jade/claim {requestId,key} 补领，jade/action op=fit {requestId,id,set} 只填空槽。奖励私有快照在开局时锁表和副属性，普通掉落入账后才决定缺位。旧战报保持原结算，最高档正好匹配或有确切浅渊胜场的老号可补领。首次 `go test ./internal/jade ./internal/pvp ./web/app` 通过（未设集成变量）。并行 03 新增接口过程中临时缺 storyPuzzle，待联调复测。

**入口已可调用**　`BrushEvolution.openJadeJourney(parent, onClose?)` 已实际导出，配置由 jade/profile 读，按钮 journeyHunt 直达当前目标或重连待战。常驻路径为深渊 → 魂玉点睛 → 追击目标 → 带玉再战。01 请在主线结算 leave 后调用上述签名；有未结深渊局时优先续战。

### 18:31 实库与伤害验证

`go test ./internal/jade -run 'TestFirstRewardAndFit|TestHanjiangJourney' -v` 通过。推荐队与默认副属性循环，战报 a、d 均为三件 21610ms、四件 19320ms／5段445、六件18080ms／8段868（四件组360、六件组508），均 20 回合上限，序列化回放一致。脚本内的固定值只作回归断言。

首次联调时本次隔离容器 MySQL 因内存不足退出，缩小本容器缓冲池后原卷恢复，同一隔离库下配置 TAF_TEST_ADDR、TAF_TEST_REDIS_ADDR 及对应密码，`go test -count=1 ./web/app -run 'TestJade(Journey|API|Rematch.*)$' -v` 通过。web/app/jade_journey_test.go 验证随机心位、已有心位、齐套、失败、回滚、普通掉落分账、延期跨端四路并发、拆解、老号、旧战斗、换装换阵及跨档对照。web/app/jade_rematch_test.go 覆盖 30 阵、超时、装备快照、主线与 PvP 隔离、已通关校验、重登和重复并发下令。

带玉模式服务端 web/app/jade_rematch{,_store}.go、internal/store/jade_rematch.sql 随启动建表，jade_rematches 存档，jade_rematch_rewards 按账号章节去重，缓存 taf:jade:<uid>:rematch。复用 02 的 ForStory 和 RestoreStory 冻结规则。POST jade/rematch/profile {}，start {requestId,rev,stage,loadoutRev}，order 与 leave 同 story。返回 rev、formation、nextFormation、loadoutRev、stage、stages（仅已通关）、beasts、rules、best（未胜为0）、room?、rewardDust 及本场 dust。沿用深渊存档五人阵位和默认守护，快照内保存开局装备效果与冷却。客户端 JadeRematch{,Service}.ts 复用 DuelField，DuelService 仅显式带玉模式接受追加段。`node test/jade-rematch.cjs` 在 19104 真实 API 已通过首胜、再战、断线、未解锁拒绝、主线不变；界面验收继续。

### 18:34–18:50 客户端与跨会话实测

- `assets/scripts/app/module/pve/` 下 JadeService.ts 读取首胜状态、处理延后和补领、覆盖服务端档案。InkEvolution.ts 的 setProgress 按不同部位计算已穿、背包可穿、其他人占用与缺失，使用当前品级的价格扣除现有玉髓。BrushEvolution.ts、JadeJourney.ts 负责目标页、补领、填空槽、合成前确认、换阵、待战恢复及再战入口。BrushHud.ts 在首个实际追击命中后提示段数与伤害，BrushSheets.ts 在结算分列普通奖励、补件、追击、同档用时和比较条件，旧局保留原显示。文案为 `assets/resources/json/modu_text.json` 的 JadeJourney 和 JadeRematch，新增脚本均配套 .meta。
- 01 第三阵结算的 storyDetour 已调通。18:34 先用隔离热更新副本跑通默认发奖与延后领取，再独立构建复验。首次临时导入遇到并行新增脚本尚缺源文件，补齐后临时路径的构建虽报成功，浏览器启动却栈溢出，模块依赖映射有空项。改用项目原脚本 `PVP_BASE_PORT=19104 sh scripts/pvp-build.sh` 生成独立预览，启动与实操通过。以下结果均来自此预览。
- 服务端 `go build -o "$work/taf-next" ./web`，使用本次专用 MySQL 8.4、Redis 7.4，TAF_ADDR 为 127.0.0.1:19104，TAF_ORIGINS 为 http://127.0.0.1:19404。客户端在 ta 下用 `python3 -m http.server 19404 --bind 127.0.0.1 --directory build/pvp-preview-19104/web-mobile`。浏览器脚本各建新游客，真接口、触屏、667×375 和 844×390。
- `node test/jade-journey.cjs` 从深渊经点睛进目标页，初始 3 件未穿，穿戴后首胜随机 1 件、额外 1 件，装四件后还缺 2 位，玉髓 3，按表每件 12 算得差 21。第二场 20.99 → 18.70 秒，4 段 360。冒烟测试的随机结果随战报变化。
- `JADE_STORY=1 JADE_DEFER=1 node test/jade-journey.cjs` 用接口实打前三阵，浏览器重连第三阵结算，经 01 入口挑战、[延后领取](04-jade/reward-667.png)、补领、[穿满四件](04-jade/after-844.png)、[首次追击](04-jade/proc-844.png)，[第二场对照](04-jade/comparison-844.png) 为 19.94 → 18.70 秒，快 1.24 秒，4 段 352，明确显示配玉有变化。[归航回到第四阵](04-jade/back-844.png)，接口仍为 stage 3、best.length 3。两条路径均监听到本地 cc.systemEvent 的 `jade-milestone` 事件 obtained、equipped、triggered、reviewed。事件仅报告动作，不含身份、战报或令牌，未接外部采集。
- 已合入协调线的 [带玉再战难度表](../../../../due-server/docs/journey/rematch.md)。新局走 StartRematch，读取 configs/story/Datas/rematch.csv，difficulty 随已解锁 stages 下发，按 hpPct、damagePct 预览，续战仍读固化后的规则。JadeRematch.ts、JadeRematchService.ts 负责选关、重连、再战和独立结果。DuelStage.ts 在同一出手内依次显示追击与连携，不增加新一轮。见 [接口及增量建表](../../../../due-server/docs/jade.md)。
- `BRUSH_URL=http://127.0.0.1:19404/ node test/jade-rematch.cjs` 通过。断线重登第二阵 7 回合、5 段 450、首胜 +3 玉髓，再胜 +0。[第一阵预览](04-jade/preview-667.png) 的气血 140%、招式 115% 与下发一致，[实战结果](04-jade/result-667.png) 7 回合、6 段 540、首胜 +3。逐击比对 99 个接触含 1 次连携的命中对象、生命、怒气和追加飘字。战报只读回放无改令入口、版本不变。再战撤退未改成绩和奖励。另一端打通第七阵后可[刷新翻页](04-jade/full-map-844.png)，仅显示七阵。

### 18:51–18:58 回归与六件实测修正

- `BRUSH_URL=http://127.0.0.1:19404/ node test/jade-command.cjs` 通过。新客先穿三件，手动、自动、守护、四人四种退役请求均返回 400，五人新局暂停后退出无结算。冷登录恢复相同战报，只发生一次开局与一次结算，普通奖励与额外补件都核对入袋。
- `sh scripts/generate-jade.sh --check --client && sh scripts/generate-story.sh --check` 通过。配置说明增补在 configs/jade/README.md。未设集成变量的 `go test -count=1 ./internal/jade ./internal/pvp ./web/app` 通过。隔离库第一次竞态检查遇到本机高负载连接超时，服务恢复后 `GOMAXPROCS=4 go test -race -count=1 -p 1 ./internal/jade ./internal/pvp ./web/app -run '^(TestJade|TestRematch|TestHanjiangJourney|TestFirstReward|TestFive|TestStoryStagesAndRecovery|TestStoryRejectsInvalidOrders|TestStoryFinale|TestManualTurns)'` 三包通过。协调线 `go test -count=1 -v ./internal/jade -run '^TestJourneyRematchRoutes$'` 30 个子用例通过，逐阵通关路线见再战难度页。
- 客户端 `npm run typecheck && node test/jade-voyage.cjs && node test/jade-turn.cjs && node test/ink-evolution.cjs` 通过，含 19 位侠客、纯序列帧、塔防与配玉隔离。两端所改文件的 git diff --check 通过。
- 新增可选 `JADE_SIX=1 node test/jade-journey.cjs`，全程真实浅渊胜利并用随机掉落或所得玉髓补齐。首次跑到第 4 胜兑神位、第 5 场出战，发现 Creator 把可选链与内层命中循环编成同名临时变量，首次出手同时触发两组时分组漏 1 段，显示 360 和 381，真实总伤害 868。已在 JadeService.chaseSummary 避开该转译冲突，用逐组比对防回归。同步将件数提示改为读取当前 thresholds，并在材料足够时提示可兑换。

### 19:02 最终复验

- 重新运行 `PVP_BASE_PORT=19104 sh scripts/pvp-build.sh` 和 `JADE_SIX=1 node test/jade-journey.cjs` 通过。新号首胜 19.94 秒，穿四件后 18.08 秒，5 段 369。第 4 胜持有 5 个部位和 12 玉髓，[确认兑换](04-jade/craft-844.png)前余额不变，确认后只扣一次，补齐神位并[穿满六件](04-jade/six-844.png)。第 5 场 [17.46 秒的六件结算](04-jade/double-844.png)，比原纪录 18.08 秒快 0.62 秒，四件组 4 段 360、六件组 4 段 508，总计 8 段 868。每轮取服务端真实掉落、副属性和战报，之前表中的固定样例仅用于 Go 回归。
- 同一新包复测 `JADE_STORY=1 JADE_DEFER=1 node test/jade-journey.cjs`、`BRUSH_URL=http://127.0.0.1:19404/ node test/jade-rematch.cjs`，第三阵转点睛、归航第四阵、困难再战、99 次接触比对都再次通过。Chromium 模拟触屏切换视口会提示部分 touchstart 已不可取消，未见页面异常或点击失败。实库 `go test -count=1 ./web/app -run '^(TestJade|TestManualTurns)' -v` 8 个顶层用例通过，无跳过。
- 仅在本地验证。预览位于 ta/build/pvp-preview-19104/web-mobile，已停止本次 19104、19404 服务并移除专用数据库容器、卷和临时凭据。未部署、提交或推送。旧号迁移已在隔离样本验证，未对真实用户库演练。旧战报缺少装备对照数据，保留历史记录，同档比较从有新快照的胜场起算。若以后更改领取键，需先迁移老键和未结算快照。尚未做实体手机与 10 人独立试玩，四件理解率和主线回流率待协调线组织实测。

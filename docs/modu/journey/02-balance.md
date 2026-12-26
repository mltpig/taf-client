# 02　墨渡 · 山海三十阵配表与难度平衡

[共享总纲](README.md) · [策划与样局](plan.md) · [服务端约定](../../../../due-server/docs/journey/README.md)

**P0**　先将三十阵与异兽无损迁到 Luban，再调整威胁、提示和数值，保留不同解法，交付逐阵回归。

## 开发前实测

[原始对照](../../../../due-server/docs/journey/before.md)的默认队主动留手 25/30、只点杀阵主 28/30、只点杀最低气血 26/30。留手前 11 阵连胜。各阵独立开局，不代表真实玩家通关率。第十二阵目前可通过首轮传功白凝霜改变胜负，保留这类可解释的差异。

## 实现分工

1. 当前主线的数据和机制位于 internal/pvp/story_tables.go、story.go、story_effects.go。负责这些文件及对应测试。将关卡、物种、阵容、阵位、守护、机制参数、提示和难度配置迁至 configs/story 的 Luban 源表。机制执行写在 Go，表内引用已校验的机制键。生成命令支持 --check，缺表、索引无效、重位、非法机制参数明确报错。
2. 先固定旧版输入和逐轮输出，证明纯迁移前后等价，再单独调参并保留前后报告。维持 StoryStages、StartStory、StoryOrder、ResolveStory 的兼容调用，保障重连与 03 复算使用开局规则，旧存档有兼容路径。01 维护 web/app/story.go 教学区，03 维护 story_practice.go。需要共享快照扩展时在此页记录确切字段。
3. 第一、二阵可观察过关，三至五阵奖励具体操作，第六阵无高亮，多解有效。七至十二阵加入点杀反例、灵力取舍和第一次可读的失败。十三至十八阵鼓励换主攻和守护，十九至二十四阵考站位和预算，二十五至三十阵保留多解。每六阵复测一次。优先调整威胁时机和可见预告，避免仅抬血量。
4. 普通主线均可在统一属性和 20 回合内通过。维持前六阵对应角色和教学机会。需要改变策划样局时写明新样例与迁移原因。不得靠检测「选了某个按钮」判负、要求刷玉或改变真人对战参数。

## 验收

- 独立重跑三种固定策略，写出调前、无损迁移、调后三组逐阵结果。调后全留手不再连过前 11 阵，单一策略不能横扫后期。不要用虚构胜率代替战报。将新对照另存于服务端 docs/journey/after.md，保留 before.md。
- 给出全部 30 阵至少一条合法可重放的胜利路线，重点阵至少展示两种策略及其代价。按关列出胜负、回合数、生还或伤害差异。补回合上限、坏表、老快照、PvP 不受影响的回归。
- 更新服务端 docs/story.md 中自己维护的数据来源段，记录表目录、生成与复测步骤。

## 实现与验证日志

**开发会话已完成**　以下按开发顺序记录代码、配表与测试。跨模块结果见[主会话联调与验收](acceptance.md)。

### 2026-12-26 18:16 开工

已读总纲、策划、任务页和服务端约定。当前关卡与异兽仍在 internal/pvp/story_tables.go，尚无 configs/story。固定基准在 docs/journey/before.md，三策 25、28、26 胜待独立复测。两仓存在大量既有未提交文件，含主线、技能、魂玉和界面。只增量接入本线，先留存旧版输入及逐轮对照，再迁移并验证，最后调整难度。联调采用隔离数据。

### 2026-12-26 基线与接入约定

迁表前执行 `go run ./docs/journey/baseline.go` 后用 cmp 对照 before.md 完全一致。旧引擎在 `internal/pvp/testdata/story-v1.tsv` 固定 90 局 806 轮。每行关号、策略 0/1/2（留手、点阵主、点最低气血）、地图行与默认队和初盘摘要，后续列为双方灵令与含全部历史的轮后 Battle JSON 的 SHA-256。独立开局，无账号数据。

03、04 可继续用 `StartStory/StoryOrder/ResolveStory`。计划在服务端私有 `*pvp.Rules` 增加可选 `Story`，保存单关开局数据。主线由 02 在 web/app/story.go 的开局和读取处小范围接入。03 重建使用 `m.Rules` 即可。04 和独立残局若另存战斗，开局先用 `frozen, err := rules.ForStory(stage)`，再用 frozen 开局、随局持久化及复算。stage 仍从 0 开始，公开 stages/foes/beasts 和令的协议不变。前六阵不改战斗样例。

### 18:24 无损迁移完成，ForStory 可用

- 新增 configs/story/luban.conf、Datas/__tables__.csv、stage.csv、beast.csv 与只读 v1/ 兼容表。stage 含 id、阵名和机制说明、foes/cells/spirit、key、周期与伤害/怒/盾/灵参数、气血与初怒、招式威力、首轮偏好及镇魂相位。beast 含固定物种下标、名称、速度、远近、招式、表现键、段数及被动引用。按总纲设置 LUBAN_HOME 后 `sh scripts/generate-story.sh && sh scripts/generate-story.sh --check` 通过，只生成 internal/pvp/luban 下四个 tbstory*.json。
- internal/pvp/story_tables.go、story_validate.go、rules.go、story.go、story_effects.go 现由机制键驱动。调优前 cmp 当前与 v1 两组生成表均相同，`go run ./docs/journey/baseline.go` 仍与 before.md 完全一致，`go test -count=1 ./internal/pvp` 通过，TestStoryMigration 核对 90 局 806 轮所有摘要，旧表可随时重跑。
- 已提供 `frozen, err := rules.ForStory(stage)`，03 题池和 04 带玉开局可直接接。私存 `Rules.Story` 含 Version、ID、本关 StoryStage 的各字段、机制与难度列和 Beasts 五兽，V1 表示原版，V2 为配表开局。web/app/story.go 仅补开局、恢复及展示，缺 Story 的老档通过 `RestoreStory` 固定 V1，已有快照不再读新表，未知版本拒绝。01 的 story_intercept.go 和 03 的 story_practice.go 各一行改为共用 `r.storyTurn(stage, &board)`，保留原逻辑。web/app 测试首次遇到 03 正在接入的 registerPractice / archivePractice 未定义，待重试。

### 18:31 调优与公开预告

- 当前 stage.csv 增加 lordSpeed（0 用物种值）、forecast 轮前文案。仅按关调整阵主速度、怒气、出手威力及 AI 偏好，所有气血沿用旧值。前六阵战斗参数、第十二阵翻盘与第三十阵老路线保留。第 7、22 阵调整阵主在五兽中的出手顺序，减少偏好选敌总被护卫覆盖。第 9 阵烛龙满怒开场，第 10 阵朱厌速度 172，起手 40 怒，点杀另加 60 怒。新三策 12、19、18 胜，首次留手失败在第 9 阵。
- internal/pvp/story_forecast.go 的 StoryForecast 只读公开战场及已揭令记录，web/app/story.go 可选返回 `room.forecast`。客户端 ShanhaiService、ShanhaiBattle 和 DuelField 接入同名字段，在未选令且未超时的原提示行显示。无预告回退阵法 hint，说明页保留完整机制和 tip。第六阵仅保留原本雷鼓说明与 01 的教学，无答案高亮。
- 重试 `go test -count=1 ./web/app` 已通过（未设库变量），`go test -count=1 ./internal/pvp` 与客户端 `npm run typecheck` 通过。ta/test/shanhai-server.cjs 改为调用旧档 RestoreStory 与迁表前 TS 冻结样本独立核对，`node test/shanhai-server.cjs` 30 阵 150 局 1428 轮一致，`node test/shanhai-rules.cjs --go` 真人 48 局 516 轮一致。后者打印的山海成绩属于旧版测试夹具。新路线与隔离账号待验证。

### 18:34 双路线逐阵通过

`internal/pvp/testdata/story-routes.json` 是纯测试输入，每阵两条。路线甲默认五侠、镇岳龟、原站位；路线乙可换守护或单人改站位。orders 每项为轮、令、目标，move 为侠客和显示号，未列轮主动留手。`STORY_REPORT="$PWD/docs/journey/after.md" go test -count=1 -v ./internal/pvp -run '^TestStory(Migration|Routes)$'` 通过，生成[三阶段对照与 60 条胜路](../../../../due-server/docs/journey/after.md)，每条含灵耗、轮数、存活、剩余总血。每六阵三策分别为 6/6/6、3/5/4、1/4/4、2/1/3、0/3/1。第九阵首轮镇魂烛龙 7 轮 3 人胜，换首轮金钟陆横舟再传功白凝霜 6 轮 5 人胜。第十阵连续点杀失利，第三轮单点夔牛可 7 轮 4 人胜。03 题池与 04 重战已发现调用 ForStory。

### 18:49 实库恢复与双尺寸验收

- 新增 `internal/pvp/story_tables_test.go` 覆盖缺表、重位、阵容长度、非法索引、被动、机制参数、预告占位符、未知快照版本、20 轮上限和 PvP 隔离。生成脚本在回写前调用 TestStorySourceTables 校验临时输出。04 已加入 rematch.csv / tbrematch，保留并共用该校验；rematch_scale.go 的覆盖长度用 storyCount，避免首次生成时依赖尚不存在的嵌入表。服务端 docs/story.md 数据来源段、configs/story/README.md 已更新。
- `go test -count=1 -race ./internal/pvp ./internal/jade ./web/app` 通过。独立 Compose MySQL 8.4 与 Redis 7.4 设置 TAF_TEST_ADDR、TAF_TEST_REDIS_ADDR 及口令，`go test -race -count=1 -v ./web/app -run '^(TestStory|TestLesson|TestPVPSealedOrdersAndClock)'` 13 项通过，无跳过。新增 web/app/story_balance_test.go 的 TestStoryLegacyWire 用缺 Story 的第十阵第一轮后存档、旧 Redis 缓存重登。V1 说明和已锁第二令恢复，重算完整 Battle 一致，离场新局读取新预告，轮询不改局。第十阵首轮留手与点杀朱厌对照，同为祝飞焰承伤，普攻 203 对提前绝招 707。
- 客户端 test/shanhai-web.cjs 的 SHANHAI_BALANCE=1/2 读取同一测试输入。每次全新游客跳过教学，用真实 ShanhaiService 逐阵调用 save/start/order/leave/profile，按服务器解锁，未改进度。路线甲 30 胜 225 轮，乙 30 胜 224 轮。再用触屏点击选关、开局、留手、播放、撤退，核对 667×375 第十阵朱厌 40→80 怒、844×390 第二十四阵上路→中路涨水，两个视口各两轮都显示服务端预告。图在 ta/build/pvp-preview-19102/balance/{667x375,844x390}/，共四张。
- 在 ta 执行 `PVP_BASE_PORT=19102 sh scripts/pvp-build.sh`。首次 Creator 因并行中新添孤立 .meta 停在导入，终止本次进程后，以其已移除孤立元文件的隔离副本重新执行同一 Creator 构建成功。API 19102，静态端口 19302，首次隔离 MySQL 遇 137，临时库降至 32M 缓冲池并关闭 performance_schema 后恢复。并行跑两路线一度遇到数据库超时，最终按路线串行验证。临时库与服务均已清理。浏览器自动化没有逐轮点击全部 449 轮，不代替实体设备和新玩家试玩。

```sh
# 在 ta，配套服务使用上述本地端口与临时库
export BRUSH_URL=http://127.0.0.1:19302/
SHANHAI_BALANCE=1 BRUSH_SIZE=667x375 BRUSH_OUT=build/pvp-preview-19102/balance/667x375 node test/shanhai-web.cjs
SHANHAI_BALANCE=2 BRUSH_SIZE=844x390 BRUSH_OUT=build/pvp-preview-19102/balance/844x390 node test/shanhai-web.cjs
```

### 18:52 收尾回归

- `sh scripts/generate-story.sh && sh scripts/generate-story.sh --check` 在已合入 04 再战表后通过。另在临时完整副本将首阵前两只异兽都放在格下标 4，生成脚本报 `story v2 stage 0: invalid or duplicate cell 4` 并非零退出，四个 tbstory*.json 校验值原样保留。未修改实际源表。旧摘要与 before.md 均经 cmp 确认未变。
- `go test -count=1 -v ./internal/pvp -run '^TestStory(Migration|Routes|TeachingWindows)$'` 通过。新增 TestStoryTeachingWindows 逐局核对 1–6、12 阵的默认留手和关键操作，14 局新旧战场与全部事件一致。第十二阵全留手 12 轮负，首轮传功白凝霜 10 轮 2 人胜。报告新增每六阵分段统计。`go vet ./internal/pvp ./web/app`、`go test -count=1 ./...` 和调后的 baseline.go 复测通过。实库范围见上段，未跑全仓所有数据库集成用例。
- 客户端最新工作树复跑 `npm run typecheck`、`node scripts/check-modu.cjs`、`node test/shanhai-stages.cjs`、`node test/shanhai-server.cjs`、`node test/shanhai-rules.cjs --go` 通过。Web Mobile 画面验收取 18:31 隔离构建副本，未覆盖其后其他会话新增的全部 UI。末轮补充了烛龙离场不再显示其怒气，已过引擎回归。当前本线无需等待其他接口。尚需协调会话用合并后的最终构建做跨玩法验收和真人首轮试玩，重点留意第九阵首次失败和后六阵的复练成本。未部署、提交或推送。

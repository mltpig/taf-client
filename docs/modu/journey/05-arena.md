# 05　墨渡 · 渡口论剑三段演练与真人快配

[共享总纲](README.md) · [策划与样局](plan.md) · [服务端约定](../../../../due-server/docs/journey/README.md)

**P0 → P1**　落地三段 5v5 首回合演练、演练转真人和快配，保留六位房号与公平对局。

## 玩家路径

复核当前首页 FerryMap 的 duelMenu，复用现有入口，统一「渡口论剑」语义。允许随时约战，第六阵后由 01 可选推荐。训练明确标注演练对手，先教点杀，再教金钟，最后让玩家猜一次对手的防守。

| 演练 | 信息边界 | 结算反馈 |
| --- | --- | --- |
| 一，主动集火 | 明示对手留手，默认镜像队 | 顾雁行、沈照红的两击是否落到白凝霜 |
| 二，保护目标 | 换视角，展示对方点杀 | 金钟是否抵消点杀，实际落点如何回到陆横舟 |
| 三，自己判断 | 只给前两次记录，本轮对手先暗选 | 揭令后可换目标、留灵或重试同一对手令，比较差异 |

## 实现分工

- Go 新增独立演练模块与真人匹配逻辑，沿用现有 web/app/pvp.go、pvp_store.go、内部规则和六位房号。Luban arena 配镜像阵容、同速优先方、脚本、可见性、复练规则、匹配扩圈和等待参数。与 03 的主线 practice 分开。
- 三次各打一轮，复用服务端结算，首次同速优先权按配置，真实房沿用原有轮换。演练不计入真人战绩，不伪装真人。保留六位房码、直接约战、重连、20 回合上限和双方暗选。首场完整真人战斗无论胜负均可看已揭令棋谱。
- 客户端 DuelRoom、DuelPages 大厅段、DuelService 和独立模块归 05。FerryMap 只做缺失的入口接线，现有 UI 和特效工作保留。给 01 一个稳定的直接演练入口。禁止把主线、演练和真人阵容写到同一个存档。
- 第二阶段真人快配优先接近经验的在线玩家。禁止自己匹配自己、重复入队或一人同时进入两房。实现取消、超时、并发成房、断线恢复与空队列转练习的主动选择。不得静默换成机器人。排位、赛季和数值奖励留到后续。

## 验收

1. 三次演练正确展示落点，第三次在揭令前客户端拿不到对手令，重试不改变正式数据。演练可跳过，可直接开房。
2. 本地用两份独立身份验证匹配、加入同房、交令、重连、结束与棋谱。覆盖只有一人、超时、取消竞态、重复请求、已在房间和房号旧流程。
3. 证明魂玉差异不改变真人计算，开局与战斗上限保持兼容。记录公开协议、配置、前端截图或复跑步骤及尚未验证项。

## 实现与验证日志

**开发会话已完成**　以下按开发顺序记录代码、配表与测试。跨模块结果见[主会话联调与验收](acceptance.md)。

### 2026-12-26 18:16 开工

已通读总纲、策划、本页、服务端约定。当前 FerryMap 的在线 duelMenu 已调用 openDuel(root)，原 pvp 仅有 profile/save/create/join/order/leave、六位邀请码、房间规则快照与暗令。两仓均有大量既存未提交及未跟踪文件，保留现有 UI、技能和战斗改动，公共文件只增量接线。计划用隔离 MySQL、独立回环端口（19105 当前空闲）验证。未部署、未改总纲。

**给 01 / 03 的接线（18:17）**　已导出 `import {openDuelPractice} from "./DuelRoom"`，调用 `openDuelPractice(root:cc.Node):boolean`，root 传首页常驻 FerryMap 节点，与 openDuel 相同。返回 false 代表离线、节点不可见或重复打开，保持主线。true 为独立遮罩，关闭即回原界面，无须重置选关。优先恢复已在进行的真人房或快配，其余直接进演练。入口签名已就位，演练逻辑与验证下接。

### 18:23 服务端演练和配表

- 新增 due-server/configs/arena/luban.conf、Datas/{__tables__,mirror,drill,match}.csv。mirror 的 team/cells/spirit 只给演练，drill 按 stage 定义 side/priority、attacker/actions、allowed、hintSkill/Target、visible、retry、enemySkill/targets/weights。第三段在开档时按 4:1 抽金钟护白凝霜或祝飞焰，仅私存一次。match 配初始场次差 3、每 5 秒扩大 5 场、15 秒建议、45 秒超时、8 秒心跳。按总纲设置 LUBAN_HOME，`sh scripts/generate-arena.sh && sh scripts/generate-arena.sh --check` 通过，严格生成 internal/arena/luban/tb{mirror,drill,match}.json，客户端不含脚本。
- internal/arena/{tables,drill,drill_test}.go 调用真实 pvp.Start/Resolve，三次均独立开局，只取一轮。已通过 `go vet ./internal/arena`、`go test -count=50 ./internal/arena`、`go test -race -count=1 -cover ./internal/arena`。默认样局首段点杀后顾雁行、沈照红打白凝霜 196、216。第二段换席，留手同前，金钟后两个护卫落点为陆横舟 82、151。第三段对比两种私有脚本，未作答公开投影逐字节一致，重试仍保留对手令。数值只是样局，不下发假战报。
- web/app/arena.go 通过 server.go 注册，沿用 pvp.go 的登录、请求号和事务。POST pvp/drill 开启或续玩，drillOrder 带 {id,rev,skill,target}，drillNext、drillRetry、drillReset 带 {id,rev}，均需 requestId。私有快照独立放 internal/store/pvp.sql 的 arena_drills。data.drill 公开 id/rev/stage/side/done/hasNext/canRetry/allowed/battle/history，明示时有 enemy/hint，揭令后有 result/previous。done 以是否已揭一轮为准。接口联调待下文。
- 初跑 `sh scripts/test-pvp.sh` 在并行的 TestPracticeOutcomes 第六阵印记断言处停止，随后隔离 web 测试编译遇 storyTurn.stage / Rules.Story 迁表中间态。未改其他线，等其接线后重跑。

### 18:29 真人快配、棋谱与客户端首构建

- due-server/web/app/arena_match.go、pvp_store.go 和 internal/store/pvp.sql 新增 arena_queue、arena_results。POST pvp/match {requestId} 返回 queue{id,deadline,suggestAt} 或双席真人 room。profile 续心跳并尝试成房，超时移除并提示 queueExpired。cancel {id,requestId} 只取消本人当前票，过期/已成房返回 409，不能触发认负。按两人都能接受的场次差、平滑胜率差、入队时间排序。对候选账号用 FOR UPDATE SKIP LOCKED，重查在线和唯一房间，复用 create/join、一次事务写双席房间指针与快照缓存，邀请未对外开放。排队/房中拒绝重复和交叉操作。
- 有已揭令回合的真人终局才计经验和连败，记录本人棋谱引用。首个自然完局（wipe/limit）优先，无自然完局时可看首个已揭令的超时/认负局。确认后 profile 的 recordId 指示可用，pvp/record {} 返回 archive=true、本人 done 房及旧规则，只读且不占房。原 DuelField 的回合战报与序列帧重播继续使用。连续失败两场的账号收到可选演练提示。
- 隔离 compose MySQL 8.4 + `go test -count=1 -race -v ./web/app -run '^TestPVP'` 首轮通过快配 5 项及旧邀请/并发/暗令/迁移，Redis 用例无地址跳过。web/app/arena_match_test.go 含 6 账号 12 并发入队、取消与成房竞态、近似场次和双边扩圈、离线、重登、单方三件魂玉与裸 PvP 逐轮一致。演练 HTTP 与 Redis 另跑。
- 客户端 assets/scripts/app/module/pve/{DuelRoom,DuelService,DuelPages,DuelPractice}.ts、DuelPractice.ts.meta、assets/resources/json/modu_text.json 已接上大厅、排队、演练、落点比较、六位房和棋谱。复用 FerryMap.duelMenu，无需修改主场景。01 页已确认收到入口。PVP_BASE_PORT=19105 sh scripts/pvp-build.sh 隔离副本构建成功。初次 npm run typecheck 的两处错误位于并行 ShanhaiArt.ts:39、ShanhaiCampaign.ts:100，将复跑。

### 18:34 双端第一轮通过

并行接线后 `npm run typecheck` 已通过。独立 MySQL + Redis 的 `go test -count=1 -race -v ./web/app -run '^TestPVP'` 共 17 项通过，无跳过。新增 web/app/arena_drill_test.go 验证两身份演练、越权、旧版本、重复回执、重登、第三段投影、重新抽档、切真人与阵容隔离。客户端在第一个终端运行 `PVP_BASE_PORT=19105 sh scripts/pvp-preview.sh --built`，另一个终端运行 `PVP_BASE_PORT=19105 node test/arena-online.cjs`，完成后预览终端 Ctrl+C 清理本次临时服务、容器与卷。Chrome 触摸测试 667×375 和 844×390 独立登录，跳过、恢复、三段、同令换目标、排队重登和主动转练习、从结算建房、六位码加入、快配、首轮锁令重登，9 回合全灭自然结束，双方退出后重看同一份完整战报。首轮无 JS 异常。截图在 ta/build/pvp-preview-19105/arena/，含 opening3-667.png、retry3-667.png、queue-844.png、record-844.png。已复核 01 的 StoryTeaching.detour 调用，待新构建交叉实测。

### 18:43 协议补齐与兼容复测

- 服务端 docs/pvp.md 已补齐写请求、公开字段、快配恢复与只读棋谱。统一由 web/app/arena.go 的 registerArena 注册原六个端点与新增端点，保留 server.go 并行注册。match.csv 另配 pollMs=1400、lossStreak=2，重新生成及 --check 通过。queue.pollMs 直接控制客户端心跳。连败的 suggestion 从末局已揭令记录分辨点杀被金钟化解、未护住对方点杀目标或通用提示。无有效版本的演练存档返回 422，使用 profile.drillRef 明确选择重开，拒绝旧 id/rev 覆盖。无改动首通、魂玉奖励或塔防。
- `go test -count=1 ./internal/arena ./internal/pvp ./internal/jade ./web/app` 和 `npm run typecheck` 已通过。scripts/test-pvp.sh 补上 internal/arena 和临时 Redis。执行 `sh scripts/test-pvp.sh` 的内部包与 16 项 web 用例（含不兼容存档重开、按上局被挡的点杀推荐）通过，TestPVPRedisSnapshots 在 snapshot_cache_test.go:58 出现一次 i/o timeout。此前同一测试 18:31 已通过，保留超时阈值另跑。

### 18:46 第六阵分流联调

第二次 Web Mobile 构建含 01 的 StoryTeaching。预览脚本首次启动临时 MySQL 容器退出，按脚本释放后重开成功。`PVP_BASE_PORT=19105 node test/arena-online.cjs --detour` 通过，667×375 新号用真实 ShanhaiService 逐轮留手打完前六阵，再从实际结算面板点「试一轮渡口论剑 · 去演练」，进入首段，跳过 → 返回后停在第 7 阵逆风阵。重拉 profile 已连续通关的 6 项成绩完全一致且无旧主线房。截图见 build/pvp-preview-19105/arena/{story6,detour,story7}-667.png。这条用例的前六阵采用服务接口快速推进，跨玩法入口与返回用触摸操作，非 6 阵全程人工试玩。

### 18:50 最终回归与边界

- 第二轮 `PVP_BASE_PORT=19105 node test/arena-online.cjs` 同样通过。第三段服务器选择金钟护白凝霜，首次点杀被化解，两招被陆横舟拦截合计 233。保持同一对手令改点祝飞焰，命中合计 412。第一轮与第二轮预览分别实际抽到两种不同防守。第二轮双方真人房均在第 9 回合自然结束，退出后重读棋谱一致，无客户端异常。 [同令再试](../../../build/pvp-preview-19105/arena/retry3-667.png) · [排队入口](../../../build/pvp-preview-19105/arena/queue-844.png) · [第六阵分流](../../../build/pvp-preview-19105/arena/story6-667.png) · [第七阵返回](../../../build/pvp-preview-19105/arena/story7-667.png) · [终局棋谱](../../../build/pvp-preview-19105/arena/record-844.png) · [本机成功输出](../../../build/pvp-preview-19105/arena/verified.txt)。这些证据位于本机构建目录，可按上文命令重建。
- 共享 Docker 内存约 3 GB。并发预览期间一次脚本重试遇 MySQL EOF/连接失败，第二轮预览的双方棋谱截图在 18:47:24 已落盘，18:47:41 起后台连接丢失，检查该临时 MySQL 容器为 OOMKilled。先停止本次预览，最终以单套独立临时 MySQL 8.4 + Redis 7.4 执行 `GOMAXPROCS=2 GOFLAGS=-p=1 sh scripts/test-pvp.sh`，internal/arena、internal/pvp、internal/turn 及 17 个 TestPVP 全部通过 -race，无跳过。仅本次临时 Compose 覆盖了 MySQL 启动参数 `--performance-schema=OFF --innodb-buffer-pool-size=32M --key-buffer-size=4M --table-open-cache=128 --max-connections=50`，没有放宽测试断言或业务超时。临时资源已释放，19105–19107 无监听。
- 交付截至本次本地验收。第三段目标权重、快配等待和扩圈、连败门槛均为首版配表选择，未用线上供给或真人胜率校准。队列随 profile 请求推进，心跳窗口之外不参与配对，旧终局不追溯补写棋谱引用。未进行 10 人独立试玩、原生设备适配、跨服压力验证和线上部署。01 入口已打通，不依赖真人胜利解锁主线。保留既有 UI、技能和并行会话改动，未改总纲、提交或推送。

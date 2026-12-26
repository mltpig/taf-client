# 01　墨渡 · 首六阵引导与当前目标

[共享总纲](README.md) · [策划与样局](plan.md) · [服务端约定](../../../../due-server/docs/journey/README.md)

**P0**　完成首页单目标、六阵渐退式教学、服务端停表与断线恢复，第三、六阵衔接点睛和论剑。

## 玩家路径

新号进入山海破阵，优先恢复未完成战斗。首屏当前目标讲「保护谁、躲开什么」，只保留一个推荐动作，原有自由切换、展开说明和跳过提示仍可用。老号由服务器进度推导，跳过后不反复弹出。离线保留支线入口。

| 阵 | 提示强度 | 可观测的选择 |
| --- | --- | --- |
| 青丘迷阵 | 首次演示护卫，再提示危险 | 留手仍普攻，第二轮可金钟护陆横舟。只展示本局实际拦截和吸收 |
| 丹火阵 | 标出危险格 | 祝飞焰从 9 换到空置的 4，或保盾。换位预览按实际格位计算 |
| 丰年阵 | 提醒敌前卫 | 点杀当康后观察前两次落点。通关后可选去配玉，亦可继续第四阵 |
| 玄甲阵 | 展示机制与怒气 | 白凝霜有机会提前放绝招时提示传功 |
| 裂岳阵 | 预告威胁 | 玩家留灵、镇魂刑天或选其他处理方法 |
| 流波雷阵 | 仅报雷鼓倒计时 | 不高亮答案。通关可去论剑演练或继续推阵，塔防只作支线推荐 |

## 实现分工

- 当前客户端由 ShanhaiCampaign、ShanhaiFormation 和 ShanhaiBattle 组织选关、布阵、提交与倒计时。负责这三处教学逻辑与 ShanhaiService 的教学协议。DuelField 只加教学挂点，优先新建独立控制器。ShanhaiBattle.results 的战后展示交 03，提供可调用的战后目标组件或回到主线时的推荐。沿用主页现有切换，避免重做 FerryMap。
- 在服务端 web/app/story.go 及独立教学文件中限定首两阵的首次教学停表。记录步骤、是否暂停、剩余决策时间与已允许公开的预告。重连不偷走时间，确认、跳过、下令、退出及重试均有明确处理。非教学和 PvP 不受影响。只在教学配置允许且服务端锁定时预告敌令。
- Luban 负责 lesson 和 goal。配置触发前提、阶段、提示强度、触发事件、停表规则、完成与跳过、推荐入口、文案键和优先级。不能把某个固定站位、怒气、伤害或默认阵容当作现局事实。03 负责战报中达成事件和印记。
- 03 负责场后改令和结果页，04 负责实际配玉落地页，05 负责论剑演练。优先调用已存在的入口，新增依赖通过适配层接入。目标未就绪时回到可用的当前主线，不展示死按钮。

## 验收

1. 实测新号、部分进度、已过第六阵、已跳过、阵容改变、教学暂停后重登、超时与同号重试。首两阵读提示时服务端不推进，恢复后只结算一次。
2. 用默认队及换位队各跑一次，选择不同策略均能正常完成。第六阵无答案高亮，推荐入口都可返回原进度。记录首个有效选择与首场时长，30 秒和 90 秒为体验目标。
3. 客户端验证横屏窄屏、宽屏与现有 PvP 倒计时。记录请求字段、回放事件、可复跑命令及截图路径。

## 实现与验证日志

**开发会话已完成**　以下按开发顺序记录代码、配表与测试。跨模块结果见[主会话联调与验收](acceptance.md)。

**2026-12-26 18:16 开工**　已通读四份约定。两端已有大量跟踪与未跟踪改动，含 FerryMap、MainScene、modu_text、序列帧资源、Shanhai*、DuelField、web/app/story.go 与 server.go。当前 FerryMap 有 duelMenu，默认逻辑优先深渊待战和塔防草稿。主线只有绝对 deadline，服务端 advance 会追赶超时，客户端 ShanhaiService 拒收无 deadline 的进行中房间。已有 story_profiles 快照、rev 与 story_requests 可复用。将把教学和目标隔离至独立表和模块，不触碰真人时钟、03 的结果页及技能资源。尚未运行测试。

**协作接口预告**　服务端计划加 story/ack、story/skip，沿用 storyRoute、rev 与 requestId，主线暂停的 room.deadline=0、room.lesson.paused=true，其余照旧。可直接 order 留手或下令，不强制先 ack。03 的 results 不改，拟由 DuelField 的 result 在 campaign.results 后调用独立可选挂点，推荐控件位于结算面板下缘 y=-323（不占统计与按钮行），只在首通第三、六阵出现。点后先 leave 确保主线落到下一阵，再进入 04、05 提供的入口。请 04、05 在各自任务页写明签名。DuelPages 仅在 formation 增可选布阵提示挂点，不碰 lobby。联调端口用 19111/19112/19113，避开 19101 连续三端口占用 02、03。

### 18:19 配表与目标筛选

已新增服务端 configs/onboarding/luban.conf 与 Datas/{__tables__,lesson,goal}.csv。lesson 的 stage 从 0 起，round 从 1 起，按 trigger、subject、mode、level、pause、reveal、copy、feedback、period、cells 驱动。goal 按 stage、trigger、skip、complete、entry、copy、priority 选一项，首胜分流单独匹配。执行服务端总纲 LUBAN_HOME 后 `sh scripts/generate-onboarding.sh && sh scripts/generate-onboarding.sh --check && go test ./internal/onboarding` 通过。只更新 internal/onboarding/luban/{tblesson,tbgoal}.json。测试含跳过、已过关、恢复、首胜及越权预告、坏表拒绝。接口接线与界面验证待下文。已查阅 05 的 openDuelPractice(root) 签名，03 已确认结算下缘位置，02 保留前六阵样例。

### 18:22 服务端教学可用

web/app/story.go、story_lesson.go、server.go 已接入。新号 profile 返回 goal、canSkip、skipped，丹火布阵另有 danger（格下标）。房内 room.lesson 含 id、round、copy、level、paused、remainingMs、合法 skill、target、other、count 和可选 preview。仅第一阵第二轮有真实护卫且锁定传功时可见。lessonNote 的 event、round、index、target、from、count 对应已揭令攻击，拦截原目标由 internal/pvp/story_intercept.go 复用选敌规则求出。第三、六阵首次获胜返回 detour.entry=jade / arena。story/ack 带 id，story/skip 在房内带 id，首页省略，两者均须 rev、requestId。ack 只恢复当前停表，skip 在账号上永久跳过后续教学和分流，直接 order 不需要 ack。撤退结束当前局，已出现的单次教学不再停表。旧活动快照无 Guide 时照原时限推进。
  
web/app/story_lesson_test.go 的 TestLessonRoute、Clock、ChangedFormation 首轮通过。默认队用推荐令、9→4 换位队全留手都过六阵，第一阵实际吸收 358，实测默认刑天第 3 轮已首次满怒，故依现场状态预警。隔离库脚本 scripts/test-onboarding.sh 初跑遇并行 03 的 registerPractice / archivePractice 尚未写入，未验证项为 HTTP 重登、去重、并发及真人计时，稍后复跑。

### 18:25 事务联调通过

03 注册完成后重跑服务端 `sh scripts/test-onboarding.sh`，独立 Docker Compose 随机端口 MySQL 8.4 和 Redis 7.4，结束自动删除本次卷。-race 下 9 项通过，含 TestLessonWire 的 ack、skip、order 同号重投、改参拒绝、删缓存并重开 HTTP 和重登恢复第二轮，TestStoryConcurrentSettlement 六次并发交令、TestStoryTimeout 跳过后两轮超时、TestPVPSealedOrdersAndClock 的真人暗令计时。02 已将原目标查询接到开局冻结的 storyTurn。新增 arrangeNext 用于第一阵首胜「下一关」先进入可返回的火雨布阵。

### 18:34 客户端接线

- main/FerryMap.ts 有主线在途时优先恢复，新号默认主线，保留四入口和离线塔防。pve/ShanhaiCampaign.ts 按 goal.copy、当下主队护卫、阵主和进度更新主按钮。ShanhaiFormation.ts 和 DuelPages.formation 可选绘制钩子用于折叠首阵选将、展开被动、标记危险格、换位人数及名单预览。第一阵首胜点「下一关」先 leave，再在丹火布阵保存后开战。
- ShanhaiService.ts 支持 ack / skip 和合法的零截止时间，ShanhaiBattle.ts 暂停轮询。StoryTeaching.ts 和 .meta 按 lesson 与 lessonNote 显示决策、实战收益、金钟捷径和首胜分流，DuelField 仅在 campaign.teaching 存在时调用。DuelStage 将已播放的真实攻击附给原命中回调，用于首次护卫线。文案位于 assets/resources/json/modu_text.json 的 StoryGuide。已接入 BrushEvolution.openJadeJourney(root) 和 DuelRoom.openDuelPractice(root)，只有离场成功后才进入目的地。已小范围更新服务端 docs/story.md 与 test/shanhai-web.cjs。
- `npm run typecheck` 和 `go test -count=1 ./internal/onboarding ./internal/pvp ./web/app` 通过，数据库验证另见隔离脚本。新脚本 test/story-onboarding.cjs 将用实际触屏输入、真实接口与 Web Mobile 录时、截图，待验证。首次 19111 构建遇到并发生成中的孤立 .meta，停止本次 Creator 进程，在独立构建副本临时排除孤立文件后重跑。原文件未改动。

### 18:46 最新客户端、重登和教学录时

并行 StoryNotebook 的脚本补齐后，`PVP_BASE_PORT=19111 sh scripts/pvp-build.sh` 已用正式脚本构建成功，包含 03 战报和 04、05 入口。旧构建缺少 StoryNotebook，旧隔离 MySQL 因 Docker 内存不足退出，均未用作通过证据。新增 due-server/configs/onboarding/test.compose.yaml 限制一次性测试库内存、README.md 说明表约束。启动示例在 ta 根目录执行，最后 Ctrl+C 仅清理这个随机项目。

```sh
PVP_BASE_PORT=19111 COMPOSE_FILE="$PWD/../due-server/compose.yaml:$PWD/../due-server/configs/onboarding/test.compose.yaml" sh scripts/pvp-preview.sh --built
node test/story-onboarding.cjs --restore
node test/story-onboarding.cjs
node test/story-onboarding.cjs --clock
```

- `--restore` 已过，667×375 首页、折叠和展开选将、确认恢复 55 秒、留手后首次拦截、第二轮重登自动回同一人同一令和停表、跳过后撤退和重登再战按正常倒计时。UI 截图位于 build/pvp-preview-19111/lessons/667x375/{home,formation,resumed,intercept,choice,reconnected,skipped}.png。
- 844×390 首次测试遇到隔离库负载过高，order 连续超时后出现了「重新同步」。增加重新同步后的局号和轮号检查再跑，新号实测场上资源就绪至出现保护选择 5.301 秒，触屏选择 5.503 秒，首战 7 轮至结算 24.333 秒。实际拦截线路为祝飞焰至陆横舟，实际吸收 358，剩余气血 1824，与 03 结算一致。9→4 换位覆盖从白凝霜、祝飞焰 2 人变成仅白凝霜，丹火 6 轮胜。上述是本地自动触屏使用加速的样本，不作为十人试玩结论。
- 新增启动交叉校验，关卡表与教学表的周期、火雨和雷鼓机制、优先侠客须一致。TestLessonPreviewScope 验证非传功与无效目标不会显示预告，TestLessonRoute 增补换位后推荐令路线。完整 `go test -count=1 ./internal/onboarding ./internal/pvp ./internal/jade ./web/app`、Luban --check 与 `npm run typecheck` 通过。完整六阵、PvP 双端与新增测试下的 -race 待补。

### 18:59 六阵、跨玩法与故障复测通过

同一新游客用 844×390 Web Mobile 从第一阵打到第六阵。以下数字来自本次真实结算，换人、换位或改令后以各自战报为准。

| 阵 | 胜利轮数 | 触屏操作与可见结果 |
| --- | ---: | --- |
| 青丘 | 7 | [首页单目标](01-evidence/home.png)引向陆横舟。留手后播放[真实拦截](01-evidence/intercept.png)，对方已锁定传功。金钟[吸收 358](01-evidence/absorbed.png)，最终剩余气血 1824 |
| 丹火 | 6 | 祝飞焰从 9 换至 4，[火雨范围内由 2 人降至 1 人](01-evidence/after.png)，只剩白凝霜 |
| 丰年 | 7 | 点杀绕过刑天，顾雁行和沈照红前两招均落在当康。第三阵首胜进入点睛，返回第四阵 |
| 玄甲 | 6 | 白凝霜有 60 怒时传功，寒梅十落对旋龟造成 1123 伤害 |
| 裂岳 | 8 | 收到留灵预警，刑天满怒时用镇魂，战报显示它出手时只使出普攻 |
| 流波 | 7 | 每轮断言只给[雷鼓倒计时](01-evidence/drum.png)，无推荐灵令、目标或保护捷径。全留手获胜。[第六阵首胜](01-evidence/win6.png)进入第一段论剑演练，跳过演练退出大厅后仍可打第七阵 |

复跑使用上一段的 19111 隔离服务。以下命令在 ta 执行，另两项主流程和重登命令见上节。两轮预览均已停止，临时容器、网络与数据卷已清理。

```sh
node test/story-onboarding.cjs --jade
node test/story-onboarding.cjs --clock
BRUSH_URL=http://127.0.0.1:19112/ BRUSH_SIZE=667x375 \
  BRUSH_OUT="$PWD/build/pvp-preview-19111/disconnect" \
  SHANHAI_DISCONNECT=1 node test/shanhai-web.cjs
```

- `--jade` 另用新号经实际接口留手打过前三阵，重登打开第三阵结算，点分流给沈照红[实穿三件凝霜](01-evidence/equipped.png)，离场重登仍是三阵已过、第四阵破甲目标。首跑自动点击过早被同步遮罩拦截，脚本已等 journeySync 消失并复跑通过。深渊补第四件和带玉再战由 04 验收。
- `--clock` 两个独立游客分别在 667×375、844×390 用六位房号约战。一人首页跳过教学、另一人未跳过，一方锁定留手后双方倒计时 55 → 52 秒，均无山海提示、停表或预告。另一方认输后双方正常退出。
- `SHANHAI_DISCONNECT=1` 先取消换人、保存新守护。只对第一轮 story/order 在数据库提交后连续丢弃首次和自动重试两次响应。两次 requestId、rev 及历史长度均相同，手动同步只取到一次揭令。首阵 5 轮胜，战报回放、下一阵布阵、重登回原局、撤退后重登均通过。另跑 `--restore`，补等场景贴图就绪再截取[第二轮停表重登](01-evidence/reconnected-667.png)，原房间、教学内容、预告和零截止时间保持一致。
- 本地原始截图和录时见 ta/build/pvp-preview-19111/lessons/844x390/ 下的 metrics.json、bypass-report.png、armor-report.png、threat-report.png、return3.png、practice.png、return6.png、clock-{667,844}.png，以及同级 667x375/、预览根目录 disconnect/{interrupted,review,second,unlocked}.png。上表和本节保留 8 张关键截图，重建后可直接查阅。
- 服务端 `sh scripts/test-onboarding.sh` 最终 13 项全部通过，竞态检测无报告，含旧局兼容、三种六阵路线、跳过、停表、账号隔离、重投、并发结算、超时、残局和真人时钟。按服务端总纲设置 LUBAN_HOME 后复跑 `sh scripts/generate-onboarding.sh --check` 和 `DUE_ETC="$PWD/etc" go test -count=1 ./internal/onboarding ./internal/pvp ./internal/jade ./web/app` 均通过。客户端当前工作树 `npm run typecheck` 通过。
- 截图来自约 18:37 复制、18:42 完成的隔离构建。后续并行的首页字宽、布阵说明、复练播放和技能飘字调整未纳入本次画面。最终并行合并构建仍由协调会话联验。自动触屏在首阵第二轮起使用游戏内加速，真人理解度、十人盲测和留存尚未验证。未部署、提交或推送。

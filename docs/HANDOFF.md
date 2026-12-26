# 墨渡 · 双仓开发与 AI 接手手册

2026-12-26　适用版本为五人猎首、山海三十阵、真人论剑和离线塔防并存的客户端。下文以 `ta/` 为客户端根目录，`due-server/` 为同级服务端。GitHub 仓库名分别为 taf-client、taf-server。

## 目录

1. [首次运行与目录定位](#首次运行与目录定位)
2. [玩法与数据归属](#玩法与数据归属)
3. [美术生产与验收](#美术生产与验收)
4. [从配表到命中](#从配表到命中)
5. [调参与基准](#调参与基准)
6. [配表与生成方向](#配表与生成方向)
7. [联调与清理](#联调与清理)
8. [发布与问题定位](#发布与问题定位)

**接手第一步**　先看两个仓库的 `git status -sb` 和 `git log -1 --oneline`。根据下表选入口，复现一例，再改动。规则冲突时，先区分新局、已冻结的旧局、测试夹具和历史设计稿。现行在线行为以当前服务端创建的新局和实际返回的战报为准。

| 任务 | 第一处入口 | 改后最短检查 |
|---|---|---|
| 换首页、图鉴、按钮、横屏适配 | [庭院](modu/ui/README.md)、`MainScene.ts`、`HomeUi.ts`、`PaperMenu.ts` | `npm run typecheck`，离线和联网各点一遍 |
| 换一只异兽、改动作与命中特效 | [异兽原画](modu/shanhai/art.md)、`ShanhaiArt.ts`、`ShanhaiMoves.ts` | `node scripts/shanhai-cels.cjs --check` 和 `node test/shanhai-casts.cjs` |
| 改侠客、护卫、分段伤害 | [服务端规则与发布手册](https://github.com/mltpig/taf-server/blob/main/docs/HANDOFF.md)、`HuntPlayback.ts` | 两端生成比对、Go 规则测试、`node test/jade-turn.cjs` |
| 改教学、首胜、复盘、匹配 | [首周五项实现日志](modu/journey/sessions.md)、[联合验收](modu/journey/acceptance.md) | 根据下文选择 campaign、reports、hunt、arena |
| 改塔防波次、成长、秘籍 | [客户端表索引](modu/tables/README.md)、`BrushBalance.ts`、`MartialBattle.ts` | `node scripts/check-modu.cjs`、`npm test`、`npm run test:balance` |
| 查登录、重连或聊天 | [客户端网络说明](../DUE-CLIENT.md)、`CloudCommand.ts`、`ChatSession.ts` | `node test/due-client.cjs`、`node test/world-chat.cjs`、服务端 `make integration` |

## 首次运行与目录定位

新机器在同一父目录执行。已有工作区跳过克隆。准备 Cocos Creator 2.4.6、Node.js 18+、Go 1.25+、Docker Compose、Make、OpenSSL。两仓相对路径由构建、表生成和验收脚本使用。

```sh
git clone https://github.com/mltpig/taf-client.git ta
git clone https://github.com/mltpig/taf-server.git due-server
cd ta
npm ci
test -f settings/builder.json || cp builder.example.json settings/builder.json
npm test
cd ../due-server
make run
```

`make run` 在本机启动 Go，MySQL 和 Redis 运行在 Docker 内。其他终端访问 `curl -fsS http://127.0.0.1:18080/healthz`，应得到 `{"ok":true}`。用 Creator 打开 `ta`，从 `assets/res/scene/login.fire` 预览。手工联调用常驻库，自动化验收用下文独立预览。`make stop` 保留常驻卷。若 DragonBones 测试找不到运行库，将 `DRAGONBONES_RUNTIME` 指到 Creator 的 `extensions/dragonbones/lib/dragonBones.js`。

| 路径 | 内容 |
|---|---|
| [场景](../assets/res/scene/) | login、load、main、pve 等 .fire 场景，检查序列化节点、组件绑定和 UUID |
| [模块](../assets/scripts/app/module/) | `login/LoginScene.ts` 管入口，`main/` 管庭院、图鉴和聊天，`common/` 管弹窗和通用组件 |
| [战斗与玩法界面](../assets/scripts/app/module/pve/) | 下文未写目录的战斗 TS 文件都从此处找。Duel 为论剑，Shanhai 为主线，Hunt 为猎首和回合演出，Brush 为塔防，Jade 为养成 |
| [模型](../assets/scripts/app/model/) | 塔防单位、英雄、怪物、发射器、状态、碰撞和墨迹反馈。`hero/NativeArts.ts` 是查原生技能的入口 |
| [资源](../assets/resources/) | `json/`、`inkStage/`、`inkCast/`、`inkFilms/`、`inkOriginals/`、`inkFx/`、图标和音效。资源与同名 .meta 一起提交 |
| [工具](../scripts/) 和 [测试](../test/) | 生成、比对、压力模拟、Cocos 构建和触屏自动化。`test/fixtures` 存历史基准，不能当线上数据源 |
| [服务端](https://github.com/mltpig/taf-server) | `web/app` 管接口和持久化，`internal` 管规则，`configs` 管 Luban 源表，`deploy` 管生产容器 |
| [专题档案](modu/README.md) | 设计和实测沿革。历史文章中的本机端口、旧视频和 ZIP 是当时的参考，构建不读取它们 |

## 玩法与数据归属

| 模式 | 运行链路 | 必须守住的边界 |
|---|---|---|
| 山海破阵 | `ShanhaiCampaign → ShanhaiService → ShanhaiBattle`，教学看 `StoryTeaching`，复练看 `StoryPracticeService` | 30 阵，五侠对阵主及四兽。普通首通用统一属性。教学暂停恢复到原局。复练只改已揭示的一轮，不回写正式结果。带玉困难另走 `JadeRematchService` |
| 深渊猎首 | `JadeService → HuntFormation → HuntPlayback`，首胜看 `JadeJourney` | 五侠对一神，五区三档，带玉，无守护和灵令。旧四人战术只用于兼容。开局和结算分开，暂停退出不能发奖 |
| 渡口论剑 | `DuelService → DuelRoom / DuelPractice → DuelStage` | 五对五，同步暗选，双方锁定或超时才揭令。演练、房号、快配、棋谱彼此隔离。统一属性，不继承魂玉 |
| 塔防 | `BrushScene → BrushChapter / BrushField → BrushArts / MartialBattle`，经典另看 `ClassicRoute / ClassicManuals` | 离线可玩，本地进度。第 3、6、9、12、15 波清场研习，第 6、12 波兼顾护灯与追击。不要把局内加成带进在线对战 |

游客身份按 API 地址分开保存，换地址可能像新号。三种在线阵容分别存储。跨模式复制看 `FormationCopy.ts` 和 `formation/preview`，只把兼容字段放入草稿。取消时不落盘，确认后走目标模式保存。不要调用其他模式的 profile 代替预览，可能推进超时或匹配。

## 美术生产与验收

**定稿前先选资源路径。** [场景与庭院](modu/ui/README.md)用横屏布局，按 667×375 和 844×390 检查按钮热区、文本截断、刘海安全区和层级。`inkStage` 放场景与字体，`BrushUi` 和 `AtlasUi` 负责常用节点。新增字先检查字体子集与授权，补齐表内文案，避免只在原机系统字体上正常显示。

### 山海异兽

1. 在 [三十阵索引](modu/shanhai/README.md) 定位物种。用 [原画记录](modu/shanhai/art.md) 和 [提示词](modu/shanhai/ultimate-prompts.json) 对照。待机朝左，轮廓清晰，墨线有粗细，黑金甲饰、有限色阶和透明留白。选关、实战、战报共用 `ShanhaiArt.ts` 的裁切和纹理。
2. 25 个专属动作页在 `inkOriginals/shanhaiCast/<编号>.png`，每页 1536×1024，四行四列。上两行 8 格角色，下两行 8 格特效。保留透明沟槽和统一脚点，避免逐格缩放。另五只沿用妖神原画。替换后执行 `node scripts/shanhai-cels.cjs`，检查生成的 `ShanhaiCels.ts` 和 .meta。
3. 在 `ShanhaiMoves.ts` 调蓄力、路径、受力方向和停顿，在 `ShanhaiCast.ts` 调角色和特效遮挡。二者共用战报时钟。用 `node test/shanhai-casts.cjs` 检查 30 招及提前击退，实机看最后一次有效命中后是否立即收招。

### 侠客、妖神和塔防

- **回合角色**　`HuntPaper.ts` 加载 `inkFilms/<id>.json` 和分页 PNG。每帧记录页、裁切矩形、脚点、握点和武器尖。原稿与场上效果在 `inkOriginals/` 和 `inkOriginals/field/`。`HuntSheets` 定裁切，`HuntCastScore` 定节奏，`HuntPigment / HuntCast` 合成。18 位侠客和五神各用 12 格出手、8 格场上效果。沈照红走血雨万剑专用演出，八面佛另有合掌层。近战看突进与回位，远程看原地出手和弹道。
- **制作与复核**　先查 [绝招与制作记录](modu/brush/jade/README.md) 和 [五人实测](modu/brush/jade/five/README.md)。改骨骼先核对 `docs/modu/cast/motion.json`、`inkCast` 与 `InkBeats.ts`。执行 `node scripts/jade-rigs.cjs --check`、`node scripts/jade-edges.cjs --check`、`node scripts/jade-halos.cjs --check`。需要重烘单个角色时执行 `node scripts/jade-films.cjs 10002`，再带 `--check` 比对同一 ID，审阅变化的 PNG、JSON、.meta。无需用视频反推帧。
- **塔防**　看 [手绘流程](modu/hand-runtime/README.md)、[逐人招式](modu/hand-runtime/角色与技能.md) 与 [声音设计](modu/sound-design/README.md)。塔防用 DragonBones 动作和接触事件，`model/InkTheatre.ts`、`InkContact.ts`、`InkHitSound.ts` 管表现。分开检查常驻地面层、释放、命中、消散。暂停时不能继续命中，重用节点须清理旧特效和计时。历史原包已清理，从现有图集和配置开始。旧脚本若直接读取 ZIP 需另备原包。
- **验收**　关闭特效或立绘、开启加速、左右镜像、同名对战、连续多击、中途击退、掉线续播和二次进场各跑一次。检查血条与飘字、脚点、前后景、音效去重、释放纹理后再次加载。美术变更不应改变 Go 战报。

## 从配表到命中

**例子一，改秦听雨的十针落雨。** 先确定只改动作、只调竞技倍率，还是改所有回合模式的段数。这三项的入口不同。

1. 在服务端 `configs/jade/Datas/skill.csv` 找 `10003`，目前为远程、`fx=venom`、`damage=0.8`、`beats=10`。竞技倍率在 `configs/pvp/Datas/scale.csv`，基础值在 `rule.csv`。当前竞技整招基础值为 `round(0.8 × 0.97 × 110 × 10) = 854`。改段数同时改变总威力，保持总威力时要联调每段倍率并复算。
2. `internal/pvp/rules.go` 读表，`battle.go` 中 `Resolve → resolve → actions → strike` 处理揭令、选敌、出手和命中。先判被动和模式修正，免疫或闪避为零，护卫、格挡、暴击按整招组合取整。依累计伤害之差拆到每击，先扣盾再扣血。无减免且目标存活时，十次之和应为 854。击退后停止，不补齐动画里剩余的伤害。
3. 只改表现就从 `HuntMotion.ts` 的 `timeline / stageClock / beatTime` 和 `HuntPlayback.ts` 入手，核对 `hero、target、kind、hits[].at、hp、damage、absorbed`。动画帧数与战报击数独立。保持原顺序，回怒按整招处理，不能从飘字反算血量。专项检查镜像同名、护盾全吸收、多段中途击退和追击。
4. 如果改了公共规则，跑 Go 战斗测试、Luban 比对、两边新局和旧局回放。山海有自己的物种表与机制，深渊用 `internal/jade/five.go` 和 `internal/pvp/encounter.go`，分别验证模式差异。

**例子二，改塔防的一次额外打击。** 在 `modu_roster.json` 查侠客与技能映射，`modu_native.json` 查基础修订，`modu_martial.json` 查本局研习与融合，`modu_effects.json` 查组合。`MartialKit.ts` 管研习，`BrushArts.ts` 管联动，`MartialBattle.ts` 管额外打击。额外段走 hit，避免重新走 contact 引发递归。用 `node test/ink-evolution.cjs` 和 `node test/brush-arts.cjs` 验证升级前后、触发间隔、目标死亡和退出清理。再用真实场景看第一击接触点、延迟段和暂停续播。

## 调参与基准

每次留存双仓提交号、原始表、种子、队伍与站位、先手、装备、操作策略、样本数和改前改后结果。一次只动一个可解释的参数组，先抽查一条战报，再批跑。以下是可复现实验，不能替代玩家胜率或留存。

| 模式 | 先改哪里 | 对照方法 |
|---|---|---|
| 普通山海 | `configs/story/Datas/stage.csv` 管单阵，`beast.csv` 管物种，`story_effects.go` 管机制 | 服务端 `go run ./docs/journey/baseline.go`。全留手、点阵主、点最低血量分别 12、19、18 胜，首次留手失败第 9 阵。另测两条连续通关路线。客户端旧 TS 夹具输出属于迁移对照 |
| 带玉困难 | `story/Datas/rematch.csv`，垂直分五档 | 单测 `internal/jade/rematch_routes_test.go`，核对普通首通无变化。旧快照与新局分开比 |
| 论剑 | `pvp/Datas/scale.csv`、`passive.csv`、`spirit.csv` | `go run ./scripts/pvp-balance.go -quick` 初筛，再用 `-compare` 对照。固定队友、敌手、先手和令，检查换位、镜像、被动触发和超时 |
| 五人深渊 | `abyss/Datas/boss.csv` 单区倍率、`jade/Datas/jadeproc.csv` 追击 | 逐区逐档对比相同站位、两种同速优先权、0/2/4/6 件。参照[五人回归](https://github.com/mltpig/taf-server/blob/main/configs/abyss/README.md)，不要沿用旧四人胜率 |
| 塔防 | `modu_waves / balance / trials / pacts / progression`、`BrushBalance / BrushGrowth / ClassicBalance` | 同一开局分别看出怪间隔、血量、有效 DPS、普通怪击杀时间中位数、负载 P95、积压、升级收益。再用 `BrushTelemetry / BrushMonitor` 看实机 |

**待处理的塔防告警**　2026-12-26 用下方命令复测。168 项各 600 次，共 100,800 次队列模拟。首波普通怪击杀时间中位数目标为 1.2–1.4 秒，自由布阵 18 项为 0.798–0.9482 秒，固定阵位 18 项为 0.7806–0.8298 秒，经典 132 项为 0.6331–1.0831 秒。全部低于下限，脚本返回 1。最高 P95 负载 0.7919，无饱和项，最小升级收益 12.5%。先用真实战斗校对 `CLASSIC_DPS`、出怪编排和统计窗口，再决定改表还是修正模拟。保留当前阈值作比较。

```sh
mkdir -p build
node scripts/brush-stress.cjs build/handoff-balance.json 1247 600
```

## 配表与生成方向

**先查源文件。** 客户端加载器为 `ModuTables.ts`。`static_*` 为历史基础数据，`modu_*` 中既有手写数据也有 Luban 产物。检查新表的 UUID、资源注册、引用、文案和默认值。只改输出 JSON 会在下次生成时丢失。

| 方向 | 在哪个仓库操作 |
|---|---|
| 侠客、敌人、姿势、阵位、风格、点睛触发等 CSV → 两端 | 服务端 `sh scripts/generate-jade.sh --client`。精确映射看 [generate-jade.sh](https://github.com/mltpig/taf-server/blob/main/scripts/generate-jade.sh)。例如 skill → modu_units，pose → modu_poses。保留 .meta |
| 客户端六张手写表 → Go 内嵌 | 改 `modu_{jade,abyss,roster,progression,effects,chapters}.json` 后在服务端执行 `sh scripts/sync-jade.sh`，检查六份差异。塔防 `modu_martial` 不在复制名单内 |
| 其余服务端配置 | `sh scripts/generate-名称.sh`，名称为 pvp、abyss、story、arena、onboarding、practice。各自只更新负责的产物，再加 `--check` 校验 |
| 仅客户端 | 改本地数据后 `node scripts/check-modu.cjs`，当前检查 31 张表。原始 Excel 重导时先看 [DUE-CLIENT](../DUE-CLIENT.md) 的文案说明 |

Luban 的安装、七组检查和数据库迁移见[服务端手册](https://github.com/mltpig/taf-server/blob/main/docs/HANDOFF.md)。Go 会嵌入配置，Creator 会打包资源。改表后重编两边并开新局。存档里已冻结的配置不会自动变更。`node scripts/shanhai-pvp.cjs --check` 对比跨仓导出，`node test/shanhai-server.cjs` 核对迁移战报。先解释差异，再决定是否更新夹具。

## 联调与清理

在 `ta` 根目录开两个终端。脚本使用 macOS 的 Creator CLI、rsync、lsof、Python 3 和相邻的 Go 工程。Web 用例还需要 Chrome 和脚本可加载的 playwright-core。Creator 路径可设 `CREATOR`。以下端口只作例子，需连续三个空闲端口。

```sh
# 终端 A，构建隔离副本并启动独立 MySQL、Redis、API 与两个前端
PVP_BASE_PORT=19321 sh scripts/pvp-preview.sh
```

看到 `{"ok":true}` 和两个网址后打开 `http://127.0.0.1:19322/` 与 `http://127.0.0.1:19323/`。端口隔离两个游客身份。`--built` 只适用于同端口且源码没变化的现有包。

```sh
# 终端 B，按任务选一项，或串行跑 all
PVP_BASE_PORT=19321 sh scripts/accept-journey.sh side
BRUSH_URL=http://127.0.0.1:19322/ npm run test:jade:commands
PVP_BASE_PORT=19321 sh scripts/accept-journey.sh all
```

`journey` 跨玩法 HTTP，`campaign` 教学与连续通关，`reports` 复练与残局，`hunt` 魂玉与困难，`arena` 两账号、快配和真人时钟，`side` 首页与离线塔防。匹配用例串行，测试期间不手动排队。日志、截图在 `build/pvp-preview-19321/`。历史验收数据和脚本边界见[联合验收](modu/journey/acceptance.md)。旧文档中的固定地址通常没有运行中的服务。

结束时在终端 A 按 Ctrl+C，等待脚本清理。用 `docker compose ls -a` 和 `docker volume ls` 复核。如异常退出，先核对预览日志中的随机项目名与容器的 Compose 工作目录，再到 `due-server` 按[清理步骤](https://github.com/mltpig/taf-server/blob/main/docs/HANDOFF.md#临时库与常驻库)处理。共享开发库 `taf` 与部署库 `taf-server` 均须保留。

## 发布与问题定位

| 现象 | 检查顺序 |
|---|---|
| 登录失败或新游客 | `/healthz` → [CloudCommand.ts](../assets/scripts/app/net/CloudCommand.ts) 的 apiBase → 构建内 URL → 端口与 Origin → token 过期。聊天另取一次性票据 |
| 画面和伤害不一致 | 记录模式、阵号、回合、双方带符号 ID 与命中数组。先核 Go 战报，再查 `HuntMotion` 的时间映射、对象复用和受击层 |
| 改了数值没变化 | 核源表归属、生成脚本、内嵌二进制、Creator 包、是否打开旧局、是否错用测试夹具 |
| 保存冲突或重复结算 | 拉取当前档案和 rev，检查同一操作是否沿用 requestId。不得用清卷或改玩家数据处理版本冲突 |

客户端默认本机 `http://127.0.0.1:18080/api/v1`。发布前在**发布副本**配置可访问的 API，对应调整服务端 `TAF_ORIGINS`。预览脚本依赖源码中的本机地址。Creator 选择 Web Mobile、横屏、login 场景，实际设备复测登录、恢复、断网、聊天和新局。服务端升级见 [Docker 说明](https://github.com/mltpig/taf-server/blob/main/deploy/README.md)。

交付时记录两端提交号、变更表、生成命令、复现参数、通过与失败项。检查 `git diff --cached --stat`，排除 .env、真实凭据、玩家数据、构建目录和本地录像。按依赖顺序先发布兼容旧请求的服务端，再发客户端。Git 推送和线上更新是两个独立步骤。

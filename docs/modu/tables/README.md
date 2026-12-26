# 《墨渡》客户端配置表

客户端的可编辑数据位于 [assets/resources/json](../../../assets/resources/json)。原有 33 张 `static_*.json` 继续提供账号、地图、关卡、掉落、道具、侠客和技能基础数据。当前共 31 张 `modu_*.json`，供新玩法、经典关适配和界面共用。先按[生成方向](../../HANDOFF.md#配表与生成方向)区分手写 JSON 和 Luban 产物，公共战斗表从服务端 CSV 生成。

## 改一处看结果

1. 打开 [modu_progression.json](../../../assets/resources/json/modu_progression.json)。`silver` 是开局银两，`recruit` 按场上已有侠客人数从零开始索引。默认 160 两，前两人各 60 两。`train` 和 `repair` 各 80 两。
2. 修改数值后，在项目根目录运行 `node scripts/check-modu.cjs`。它会读取正式客户端安装器、检查 JSON 形状、表间引用、文案引用、UUID 和登录场景绑定。
3. 用 Cocos Creator 2.4.6 重新预览或构建。新开一局确认价格与扣费。继续旧局时，存档中的银两和已经生成的怪物队列会按原值恢复。已发布的 Web 包使用构建时的资源，需要重新构建发布。

## 查表

| 表 | 内容与常用字段 |
| --- | --- |
| [modu_chapters](../../../assets/resources/json/modu_chapters.json) | 章节顺序、名称、故事、地图和波次 ID、画卷、岸口、任务、怪物、增援、首领三个阶段。`cast` 按普通、快速、先锋、首领排列。 |
| [modu_waves](../../../assets/resources/json/modu_waves.json) | 共用波次。`seconds` 为预算秒数，`pressure` 决定补充敌人的密度，`groups` 记录每队敌人。`fixedHp` 和 `riverHp` 分别对应固定阵位和自由布阵。 |
| [modu_trials](../../../assets/resources/json/modu_trials.json) | 试炼对应章节、起始灯火、增援、首领血量倍率、修灯、分身、山洪等特例。 |
| [modu_pacts](../../../assets/resources/json/modu_pacts.json) | 契约名称、说明、上阵人数、敌方生命和伤害等属性。 |
| [modu_balance](../../../assets/resources/json/modu_balance.json) | 敌方生命曲线、行进时长、战斗节奏、移位打击、范围加成、初始怒气、河灯与金灯编号。经典关中需要保留首波间隔的怪物填入 `classic.keepOpeningSpread`。 |
| [modu_martial](../../../assets/resources/json/modu_martial.json) | 塔防基础能力、研习波次、各门局内属性、技能参数、融合门槛和刷新次数。 |
| modu_channels、modu_spells、modu_conditions、modu_presets、modu_intents | Luban 生成的通灵规则、招式、条件、预设和首领预告，战斗结果由服务端计算。 |
| [modu_jade](../../../assets/resources/json/modu_jade.json) | 回合制点睛的品质、槽位、属性、套装、强化和兑换。在线使用服务端下发值，追击回合冷却由 Luban 的 jadeproc 表提供，客户端副本为 modu_jadeprocs.json。 |
| [modu_abyss](../../../assets/resources/json/modu_abyss.json) | 单首领限时、阵位、分区、难度、奖励和权重。在线用服务端下发值。 |
| [modu_progression](../../../assets/resources/json/modu_progression.json) | 初始阵容、上阵波次、银两收支、布阵时机、提前出怪、灯火上限、基础成长和幽船奖励。 |
| [modu_roster](../../../assets/resources/json/modu_roster.json) | 32 位侠客的流派、元素、外观替换、绝招映射、塔防基础招式和演示。当前 19 位有 `ultimate`，会进入可用名单。`onCast` 可选 `water` 或 `chord`，在达到合招所需等级后施放绝招时触发。护灯和琴音按 `effect` 匹配。 |
| [modu_native](../../../assets/resources/json/modu_native.json) | 基础表覆盖项、普攻模板、技能修订、经典秘籍。保留存档 ID。 |
| [modu_schools](../../../assets/resources/json/modu_schools.json) | 8 个流派的基础与两种分支射程、名称、分阶说明。 |
| [modu_combat](../../../assets/resources/json/modu_combat.json) | 流派招式倍率、目标上限、施放间隔、扑灯、精英和首领机制的数值。 |
| [modu_effects](../../../assets/resources/json/modu_effects.json) | 19 套基础招式效果和 5 种合招。`roster.effect` 指向 `skills` 中的效果。`damage` 为倍率，例如 1.4 表示 140%。 |
| [modu_cues](../../../assets/resources/json/modu_cues.json) | 技能动画触发点、时长、位置方式、尺寸和透明度。没有 `key` 的绝招动作按侠客的 `ultimate` 映射取素材。 |
| [modu_text](../../../assets/resources/json/modu_text.json) | 57 个模块共 720 条文案，含登录、首页、布阵、战中、结算、帮助和经典秘籍短句。保留 `{0}` 等参数、`{waves}`、`{anchor}` 与富文本标签。秘籍的 `#` 按原始表中数值顺序填入。 |

### 波次怎么改

`wave` 从 1 开始。`chapters.lanes` 每波有四个下标，依次代表 `lead`、`flank`、`reserve`、`rear`。数字下标从 0 开始，指向该地图可用路径。`enemy` 可写 `normal`、`swift`、`captain`、`boss` 或基础怪物表 ID。`at` 为出场秒数，`count` 为数量，`gap` 为间隔秒数，`hp` 为生命倍率。程序按模式和契约换算实际出场时间。

一关某波有 `replace[波号]` 时，使用该组代替共用编排，再依次加入 `extra[波号]`、独立货物和试炼增援。第一关第一波就有单独编排。首领转阶段时的召唤另看该关 `phases`，和到场前的普通编排分开。修改关卡数量时同步核对选关位置、画卷资源、试炼引用、成长节点和存档编号。经典模式仍以六段三拍和 900 秒为验收基准。

### 读取顺序

[LoginScene](../../../assets/scripts/app/module/login/LoginScene.ts) 通过登录场景直接引用同一份文案，加载中和失败重试时也有文字。[StaticManager](../../../assets/scripts/app/manager/StaticManager.ts) 加载全部 JSON 后，先由 [ModuTables](../../../assets/scripts/app/module/pve/ModuTables.ts) 校验并发布新表，再按原有流程处理基础表。模拟脚本使用 [同一个安装器](../../../scripts/load-modu.cjs)。

侠客、技能与秘籍覆盖发生在克隆出来的基础行上。`modu_native.heroDefaults` 先应用，随后是单个侠客覆盖。技能按 `skillDefaults`、`moves[技能 ID]`、普攻专用 `attack.fields` 的顺序生效。普攻射程和伤害描述从该技能最终射程与伤害倍率计算。修改基础表中已被覆盖的字段时也要核对这里。已有角色 ID、绝招 ID、存档键和阵容迁移规则继续沿用。

## 验证和边界

在 667×375 的[默认布阵](./defaults.png)与[临时改表](./configured.png)中，开局银两从 160 变为 213，首人招募费从 60 变为 37。实测招募后剩 176 两，撤销后恢复 213 两。

- `npm test` 已包含 [配置变更回归](../../../test/modu-tables.cjs)。运行时在内存里改数据，验证招募、升级、修灯、撤销、出怪、技能命中、错误表拒绝和重新装载。若正式调平衡，原测试中的默认数值断言也需复核。
- 构建后运行 `BRUSH_URL=http://127.0.0.1:18384/ node test/modu-tables-web.cjs` 可验证真实浏览器读表。需要 Chrome 与测试环境已有的 Playwright Core。测试只在当前浏览器拦截 JSON，工程文件保持原值。
- 本轮 [验证记录](./verification.json) 包括独立构建、对照与已知失败。`inputTables` 是每个 JSON 源文件的 SHA-256。10.08 万次队列模拟的 168 组结果与迁移前一致，首波击杀时间均未达标。采用相同即时普攻时，经典关 60101 的对照包和读表包都测得 0.75 秒，目标为 1.2–1.4 秒。测试保留原门槛和难度。
- 表驱动当前覆盖已列出的内容和参数。动作执行、命中和寻路算法、存档兼容、网络协议、控件布局、部分旧模式特殊判断及提示、资源内部动画仍在代码、场景或 prefab 中。新效果类型需要先实现对应处理逻辑。部分描述包含独立写入的数值，调整机制时应同时核对说明。新表没有生成 Excel 副本，也未增加在线热更新。

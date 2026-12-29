# 10　五位通灵师 · 纸片与试阵

2026-12-27　[共用名册](10-medium-roster.md) · [五侠合图](10-evidence/五侠图鉴.jpg) · [五阵图谱](10-evidence/fx/fields.png) · [场效分帧](10-evidence/fx/sequence.png) · [验收记录](10-evidence/play/audit.json) · [Go 与 Luban](../../../../due-server/configs/mediumroster/README.md)

本次交付为 **MR6 独立五对五回放**。五名新侠客各有一场担任我方通灵师，敌方按名册顺序轮换下一位。原有江听澜 10034 仍在[独立样板](09-hero.md)。并行的[六阵演武](10-acceptance.md)和[数值候选](../../../../due-server/docs/journey/medium-roster.md)单独记录。

本机交付在 `/Users/hjl/Documents/Codex/2026-12-21/new-chat-2/outputs/五位通灵师/`。打开「五位通灵师试阵.html」后点顶部头像切人。默认从开阵前一招开始，点「从头」可看第一轮。下方能跳到加速、原地觉醒、五人群攻、阵效、退场、退场后触发。空格暂停，左右键逐招，播放速度有 0.5、1、2、4 倍。切到「侠客图鉴」可看全身造型，切换常态与觉醒后形态，拖动帧号检查各动作与场效。

「验收图册.html」链接逐人截图、分帧与战报，移动时请保留相邻的「验收图」目录。「五位通灵师实录.mp4」从离线回放按时间取样，1920×1080，20 帧每秒，55.2 秒无声节选。五人依次从 0、9.9、21.7、33.5、43.4 秒开始。录像下方序号对应本场战报的 `seq`。单文件试阵可独立拷走。

![五名通灵师的最终图鉴造型](10-evidence/五侠图鉴.jpg)

## 五人逐项验收

每行均为该角色所在的我方样本。数字是从 1 开始的事件序号，包含双方觉醒。首绝的逐击数与实扣只统计全体直击，不合并阵效。五场双方首次绝招均命中五个活目标。以下每个事件均可点开对应的 Chrome 实际回放截图。

| 角色与动作原画 | 首次加速 | 原地开阵 | 首绝 · 逐击 / 实扣 | 首次阵效 | 退场及后续实际结算 |
|---|---|---|---|---|---|
| [10035 凤离歌](10-evidence/play/10035-book.jpg) · [96 帧](10-evidence/10035-film.jpg) | [21 秦听雨暴击](10-evidence/play/10035-gain.jpg) | [25 焚羽阵](10-evidence/play/10035-awake.jpg) | [26 千翎燎原](10-evidence/play/10035-group.jpg) · 15 / 1299 | [26 火羽追击](10-evidence/play/10035-field.jpg) | [56 退场](10-evidence/play/10035-fall.jpg)，[61 沈照红追击闻九章 64](10-evidence/play/10035-linger.jpg) |
| [10036 夜无眠](10-evidence/play/10036-book.jpg) · [96 帧](10-evidence/10036-film.jpg) | [10 闻九章击中高怒的裴止戈](10-evidence/play/10036-gain.jpg) | [25 锁夜阵](10-evidence/play/10036-awake.jpg) | [26 夜幕沉钟](10-evidence/play/10036-group.jpg) · 20 / 807 | [41 蚀怒](10-evidence/play/10036-field.jpg) | [58 退场](10-evidence/play/10036-fall.jpg)，[68 白凝霜削顾雁行 15 怒](10-evidence/play/10036-linger.jpg) |
| [10037 苏长生](10-evidence/play/10037-book.jpg) · [96 帧](10-evidence/10037-film.jpg) | [7 拂叶实回 27](10-evidence/play/10037-gain.jpg) | [22 回春阵](10-evidence/play/10037-awake.jpg) | [29 千叶回风](10-evidence/play/10037-group.jpg) · 15 / 1091 | [26 青叶急救](10-evidence/play/10037-field.jpg) | [36 退场](10-evidence/play/10037-fall.jpg)，[42 裴止戈回复 112](10-evidence/play/10037-linger.jpg) |
| [10038 楚惊雷](10-evidence/play/10038-book.jpg) · [96 帧](10-evidence/10038-film.jpg) | [4 接力集火裴止戈](10-evidence/play/10038-gain.jpg) | [22 奔雷阵](10-evidence/play/10038-awake.jpg) | [26 九霄雷动](10-evidence/play/10038-group.jpg) · 25 / 744 | [26 落雷](10-evidence/play/10038-field.jpg) | [51 退场](10-evidence/play/10038-fall.jpg)，[54 巫青篆引雷击陆横舟 58](10-evidence/play/10038-linger.jpg) |
| [10039 洛九幽](10-evidence/play/10039-book.jpg) · [96 帧](10-evidence/10039-film.jpg) | [25 闻九章跌入危线](10-evidence/play/10039-gain.jpg) | [27 渡魂阵](10-evidence/play/10039-awake.jpg) | [28 百灯照夜](10-evidence/play/10039-group.jpg) · 20 / 1201 | [32 灯影](10-evidence/play/10039-field.jpg) | [53 退场](10-evidence/play/10039-fall.jpg)，[60 沈照红点灯，61 墨连丝协战秦听雨 75](10-evidence/play/10039-linger.jpg) |

五场总计 376 个事件，其中独立行动 366 次、原地觉醒 10 次。836 条逐击，阵法实际结算 34 次，另有普攻治疗 4 次。双方用带正负号的 ID 区分队员，查美术时取绝对值。双方站位为 1、4、5、8、9，通灵师在 5 号。为让双方都保有完整首绝目标，1 号护卫气血设为 190%。这批样本分别在第 10、10、11、12、10 轮结束，均为我方胜利，不能据此推断胜率。

## 原画与出招

角色通过内置 image_gen 制作。[提示词与每张图的参照路径](10-art/prompts.json)覆盖 5 张最终造型与 30 页动作原画。两版被撤下的初稿没有用于图鉴、头像、纸片或导出物。苏长生最终为青衬白衣、悬玉葫的青年医师。楚惊雷最终为银发束高马尾、黑金轻装的双剑女侠。

| 侠客 | 常态、攻击与觉醒剪影 |
|---|---|
| [凤离歌](../../../assets/resources/inkOriginals/10035-stand.png) | 赤羽双髻，合扇前刺，旋身开扇扫出火羽。觉醒腾身，金发与凤翼在背后展开 |
| [夜无眠](../../../assets/resources/inkOriginals/10036-stand.png) | 月冠垂铃，长索从低处摆起再猛然沉钟。觉醒后发色转浅，脑后常驻紫色月蚀 |
| [苏长生](../../../assets/resources/inkOriginals/10037-stand.png) | 白玉叶簪与青玉药葫，扬袖弹叶，旋葫卷风。觉醒后银青长发与金绿银杏枝随身展开 |
| [楚惊雷](../../../assets/resources/inkOriginals/10038-stand.png) | 双剑交错翻身出招，绝招斩出金色交叉雷光。觉醒时双刃上举，金发、白绦和电弧常驻 |
| [洛九幽](../../../assets/resources/inkOriginals/10039-stand.png) | 黑笠白氅，提灯前挑，墨带随身回旋。觉醒后白发、玄衣和一列魂灯跟随动作 |

- [分帧](../../../scripts/medium-roster/sheets.cjs)读取每页 4×4 RGBA 透明原画，沿透明间隔裁切，核对外缘和相邻格。脚点按下摆和鞋底登记，升空仍以原位为基准。[握点与武器端](../../../scripts/medium-roster/marks.json)单独校准普攻起势到发射的六幅姿势。飞行轨迹使用发射时的坐标，收招不会拖回弹道。
- [图集](../../../scripts/medium-roster/films.cjs)沿用 [HuntPaper](../../../assets/scripts/app/module/pve/HuntPaper.ts) 的页号、裁切矩形、脚点、握点、武器端。每人 4 页、96 幅不同裁切、19 段。待机两种形态各用 8 张吸气姿势往返成 32 格，2100 毫秒。普攻、受击与退场每种形态合用一页 16 幅，群攻两种形态各 16 幅，独立觉醒另 16 幅。按项目舞台配置停格，普攻为 12/5/10，群攻为 17/13/12，受击 6 格，退场 8 格。无骨骼变形、实时换色或战斗技能立绘。
- `assets/resources/inkOriginals/<id>.png` 是常态群攻原画，`<id>-stand.png` 供图鉴，头像在 `icon/hero/hero<id>.png`。其余五页动作原画在 [10-art](10-art/)。战斗实际读 `inkFilms/<id>.json` 与同号 `_0.png` 至 `_3.png`。保留 Creator 的纹理、SpriteFrame、JSON 元数据。
- [场效](../../../scripts/medium-roster/effects.cjs)由[绘制脚本](../../../scripts/medium-roster/effects-art.js)预烘，路径为 `inkOriginals/field/<id>-*.png`。主阵与脚阵共用 circle，每格 512×256，1200 毫秒循环。ward 反馈 192×192，wave 群攻落点 192×256。每图 4×3 共 12 格，15 张图共 180 格。目标受击层分前后景，名牌在其上。左、右阵分别按队伍开阵标志播放，与通灵师是否存活分离。

## 服务端与数值版本

[独立 Luban 源表](../../../../due-server/configs/mediumroster/Datas/)导出[客户端表](../../../assets/resources/json/modu_mediumroster.json)和 Go 生成表。仅[独立命令](../../../../due-server/cmd/mediumroster/main.go)在本进程副本注册。复用[对战基础](../../../../due-server/internal/pvp/mediumroster.go)处理选敌、护卫、被动、伤害与胜负。[阵法](../../../../due-server/internal/mediumroster/field.go)和[战报](../../../../due-server/internal/mediumroster/report.go)由服务端结算。[客户端 TS](../../../assets/scripts/app/module/pve/MediumRosterTrial.ts)按最近快照、命中与阵效时间采样，[离线导出](../../../scripts/medium-roster/build.cjs)校对双端表，嵌入战报与图集。跳转和倍速都不重新计算战斗。

按共用名册起步，先用 MR1 核对，再锁定 MR6。每次完整独立行动 +8，每轮首次有效条件 +8，封顶 100。只在整招结束后、下一人之前插入 1800 毫秒的原地觉醒。不开回合手令，不扣怒气、不追溯本招、不消耗行动。开阵后退场仍保有队伍效果。阵法附加结果不再蓄能。满怒群攻只清一次怒，逐人计算防御。五个目标时总额 140%，主目标分 65%。战报 SHA-256 为 `d09d5597b00388cad41a388523383115c7a2e2f85f0e65da3a9e518d4ab14dca`。

用[对照程序](../../../../due-server/configs/mediumroster/compare.py)在数值组归档 MR6 运行相同五场，面板、触发与分摊映射差异为 0。逐招复核气血、怒气、通灵、命中、开阵、阵效与结局，五场一致。交付时另核对数值侧当前源表及冻结导出，两者均为 **MR8**，与本试阵相差 12 项映射字段。两版保留相同触发条件和每目标 3/4/3/5/4 段。

| 通灵师 | 制作试阵 MR6 | 数值候选 MR8 的变化 |
|---|---|---|
| 凤离歌 | 暴击实扣后追 64，每轮最多 2 次 | 无差异 |
| 夜无眠 | 命中前怒气至少 60，未满怒扣 15，同目标后续 2 轮免扣。群攻每段 1.70 | 每段 1.71 |
| 苏长生 | 气血 1820，普攻 1.04，附 1.5% 治疗，最多 4 次。阵内 40% 危线急救 3%，整局最多 3 次 | 气血 1830，普攻 1.03，普攻治疗最多 3 次 |
| 楚惊雷 | 气血 1820，普攻 1.15，两人先后实扣同一主目标后追加 58 | 气血 1810，普攻 1.13，改为主击实扣的 12%，上限 80 |
| 洛九幽 | 气血 1820，普攻 1.12，队友跌入 40% 危线或倒下可加速，开阵后濒危存活才点灯，协战 75，无复活 | 气血 1800，普攻 1.08，协战改为主击实扣的 15%，上限 110 |

## 复跑与范围

客户端根目录执行。已有图集、生成表时可直接从构建开始。构建需要相邻的 due-server 仓库、Go、Node、TypeScript 和 sharp。图集检查使用 pngjs 与 @napi-rs/canvas，浏览器检查使用 playwright-core 和本机 Chrome。移除 `--check` 可从源图或绘制脚本重新烘制，仅覆盖本批同名产物。

```sh
node scripts/medium-roster/films.cjs --check
node scripts/medium-roster/effects.cjs --check
node scripts/medium-roster/paper-test.cjs
node scripts/medium-roster/build.cjs
node scripts/medium-roster/web-test.cjs --proof
node scripts/check-modu.cjs
npm test
```

若需导出录像与验收目录，先安装带 libx264 的 FFmpeg 或设置 `FFMPEG` 指向其可执行文件。录像复跑依赖已生成的试阵。图集、场效的 `--proof` 可刷新动作接触表和阵谱。

```sh
node scripts/medium-roster/record.cjs
node scripts/medium-roster/review.cjs '/Users/hjl/Documents/Codex/2026-12-21/new-chat-2/outputs/五位通灵师'
```

服务端根目录执行。Luban 校验以临时目录比对现有生成表。数值组的候选对照也只写临时目录。

```sh
export LUBAN_HOME=/Users/hjl/Documents/Codex/2026-12-21/new-chat-2/work/luban
sh scripts/generate-mediumroster.sh --client --check
go test -count=1 ./internal/mediumroster ./internal/pvp ./cmd/mediumroster ./internal/roster ./internal/jade ./internal/tinglan
go vet ./internal/mediumroster ./cmd/mediumroster ./internal/pvp
python3 configs/mediumroster/compare.py
python3 configs/mediumroster/compare.py --against MR8
python3 configs/mediumroster/compare.py --against Datas
go run ./cmd/mediumroster > /tmp/mediumroster.json
```

本轮实测通过以上构建与校验。62 个新增 UUID 对照 1677 份资源元数据，50 张 PNG 未复用旧图。纸片测试以 Creator 接口替身执行项目真实 HuntPaper，验证 480 张不同原画、所有片段、加载失败重试、与旧侠共存及释放。15 张场效图集共 180 格无重复，最少 2 像素边距。Chrome 断网打开导出文件，实测逐招快照、十次开阵、双方退场后继续触发、跳转、倍速、逐帧浏览及八种窗口宽高。[667×375](10-evidence/play/phone-667.png) · [844×390](10-evidence/play/phone-844.png) · [390×844](10-evidence/play/phone-390.png)。

本轮没有真机安装 Creator 包。手机截图是浏览器视口仿真，离线文件只回放五组固定战报。首领替代收益、星级和魂玉、真人论剑、困难及深渊复刷用时不在这五场验收内。未改正式规则、招募、养成、奖励、塔防、清档版本或账号数据，未清档、发布、提交或推送。

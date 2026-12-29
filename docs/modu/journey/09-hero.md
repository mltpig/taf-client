# 09　江听澜 · 第一位通灵师

[六位通灵师共用的 MR8 联调、换位样例和验收](10-acceptance.md)沿用本页角色资源。本页保留独立试制时的数值与回放。

2026-12-27　[共用约定](09-medium.md) · [侠客图鉴](09-evidence/book.png) · [通灵觉醒](09-evidence/awake.png) · [前排获盾](09-evidence/shield.png) · [五人群攻](09-evidence/sea.png) · [退场留阵](09-evidence/fall.png)

本轮交付独立五对五试阵。运行下文的导出命令后，双击 [江听澜试阵.html](../../../build/tinglan/江听澜试阵.html) 即可离线使用。打开时从第三轮第一招开始。点「从头」可看前两轮的普攻、护卫和蓄怒。切换 9 号位可重看同一开阵窗口。「侠客图鉴」能切换立绘、动作、白发形态和逐帧滑杆。两份对局都由 Go 预先裁决，按钮只操作回放。

本机导出目录为 `/Users/hjl/Documents/Codex/2026-12-21/new-chat-2/outputs/`。文件为「墨渡-江听澜五人试阵.html」「墨渡-江听澜五人试阵.mp4」和「墨渡-江听澜试阵战报.json」。录像为从战报取样的 27.2 秒无声节选。录像与离线包留在工作区输出目录，仓内保留图源、代码和截图。

## 本次接入

- 基线为客户端 `df47637` 和服务端 `136c77a` 的共享在改工作区。核对客户端角色、技能、图集和服务端注册、招募表后使用空闲编号 **10034**。试阵导出会检查正式对战规则中没有同号侠客。图鉴、头像、序列帧与巫青篆 10009 分离。
- [TinglanTrial.ts](../../../assets/scripts/app/module/pve/TinglanTrial.ts) 登记资源路径、职业数据类型和战报采样。沿用 [AtlasUi](../../../assets/scripts/app/module/pve/AtlasUi.ts) 的头像入口和 [HuntPaper](../../../assets/scripts/app/module/pve/HuntPaper.ts) 的分页、裁切和脚点协议。新增头像仅按该 ID 取资源。试阵读取独立的 [modu_tinglan.json](../../../assets/resources/json/modu_tinglan.json)，不修改全局表清单或塔防职业。
- [服务端源表](../../../../due-server/configs/tinglan/README.md) 在 `configs/tinglan/Datas`。Luban 由同一张 `hero.csv` 生成新侠双端配置，`trial.csv` 只生成服务端阵容。职业键为 `medium`，职业名为通灵师，射程为 `ranged`。新侠只在 [试阵命令](../../../../due-server/cmd/tinglan/main.go) 载入的规则副本注册。独立的 [对战适配](../../../../due-server/internal/pvp/tinglan_trial.go) 调用现有选敌、护卫、被动、逐击伤害和胜负裁决。[战报](../../../../due-server/internal/tinglan/report.go) 记录双方进度、逐目标命中、开阵事件、受盾者和整招后的状态。
- [离线导出](../../../scripts/tinglan/build.cjs) 核对双端表一致性，将战报、上述 TS 采样器、项目月渡背景、老侠客与江听澜图集嵌入单文件。舞台使用 Canvas 读预烘纸片，按带符号 ID 区分两边的陆横舟。跳转时读取最近的服务端快照和本招已发生的命中。飘字合计逐击结果，不重算伤害。通灵值已满但没有通灵师的一方不显示阵。阵法与受益者护盾分层绘制，护盾耗尽后脚下阵法仍在。

## 美术与动作

战斗技能立绘统一关闭，暂无开启入口。江听澜在 8 号位原地觉醒，16 格都保持原脚点和绘制高度。队友、血条和法阵全程可见。「万川归海」直接从场上出招。立绘与分镜保留在图鉴中。

月牙鱼簪、朱色绦带、金环和潮纹长袖贯穿造型。黑发时以墨蓝长裙压住青色，通灵时金环升到脑后，发色变白，袖子展开，开阵后保留白发与青碧衣饰。绝招向敌阵推浪，通灵只在本方展开双鲤阵，护盾的金色盾印朝向对手。人物由预制 RGBA 序列帧播放，没有骨骼、网格动画或运行时换色。使用内置 imagegen 生成纸片、立绘、浪花与特写原画，完整[提示词](09-art/prompts.json)及[分动作图源](09-art/)随记录保存。光阵和护罩由 [wards.cjs](../../../scripts/tinglan/wards.cjs) 单独绘制生成。

| 用途 | 文件与口径 |
|---|---|
| 造型与头像 | [透明立绘](../../../assets/resources/inkOriginals/10034-stand.png)、[头像](../../../assets/resources/icon/hero/hero10034.png)、[技能特写](../../../assets/resources/inkPortrait/10034.jpg)。特写沿用 1280×1600 的一张主画加六格分镜 |
| 局内纸片 | [绝招原画](../../../assets/resources/inkOriginals/10034.png)、[觉醒原画](09-art/10034-awaken.png)、[动作索引](../../../assets/resources/inkFilms/10034.json)、`inkFilms/10034_0.png` 至 `_4.png`。五页共 144 个裁切帧，19 个片段。每格登记页、矩形、脚点、握点和环端 |
| 站姿与防守 | 两种形态各用 8 幅吸气姿势往返，配合逐帧环光烘为 32 格，按 `modu_stage` 的 2100 ms 循环。受击 6 格，倒下 8 格，分别使用 175 和 240 ms。动作格含原画停留，不把所有格数算成独立姿势 |
| 普攻与回位 | `tidePalm0/1/2` 与 `brightPalm0/1/2` 按 12、5、10 格播放。俯身收环、前送、撤回，280 ms 命中，620 ms 回位 |
| 万川归海 | `tideSea0/1/2` 与 `brightSea0/1/2` 用 16 幅旋身推环原画，按 17、13、12 格播放。当前三次命中为起招后 510、655、800 ms，1050 ms 收完。每个活目标各自播放命中 |
| 回潮阵 | 独立的 `awaken` 16 格，1800 ms，无命中。法阵在变身过程中展开，服务端从下一招起授盾。持续至终局，队伍主阵、存活者脚点和受益者护罩各自绘制 |
| 场效 | [八格浪花](../../../assets/resources/inkOriginals/field/10034-wave.png)、[双鲤光阵](../../../assets/resources/inkOriginals/field/10034-circle.png)、[潮盾](../../../assets/resources/inkOriginals/field/10034-ward.png) |

以上时刻均为本轮战报毫秒。回放在这位侠客的觉醒和绝招处以 0.62 倍展示，其余动作正常播放，全局可再调速。图鉴单独放慢出招方便检查。

## 试阵与实测

试阵配置为气血 1800，初怒 20，速度 138，普攻「听潮」倍率 1.1，绝招「万川归海」每人 3 段、每段倍率 0.7。整招完成 +8，防守方每轮第一次实际拦截 +8。满 100 且江听澜存活才开阵，不占行动、不消耗个人怒气、不追溯发盾。开阵后每次己方绝招为存活 1 号位叠加其最大气血 8% 的当轮盾。当前样本允许当轮叠加，跨轮清零，1 号位倒下后不转赠。

两场为固定阵容与先手的确定性样本，无手令、守护、升星或魂玉。己方 1、4、5、8 号位固定为陆横舟、白凝霜、沈照红、江听澜，对手对应 1、4、5、8、9 号位为裴止戈、闻九章、燕北川、陆横舟、晏无咎。仅对手 1 号位用 190% 气血，保留首次群攻的五个目标。两场前两轮结束均为 96。第三轮第一招后，江听澜在 13450–15250 ms 开阵，21550–22600 ms 满怒群攻。开阵后个人怒气仍为 100。

| 己方 9 号位 | 触发顺序 | 六雁齐飞 | 首次万川归海 | 后续 |
|---|---|---|---|---|
| 顾雁行 | 顾出手、开阵、沈出剑 | 抵消 160，实扣 429 | 五人共 15 次命中，实扣合计 1063，陆横舟身上共 320 盾 | 69 个事件，第 10 轮胜 |
| 祝飞焰 | 沈出剑、开阵 | 未获盾，实扣 589 | 五人共 15 次命中，实扣合计 971，陆横舟身上共 480 盾 | 71 个事件，江听澜第 8 轮倒下，阵仍在，第 11 轮负 |

五对五的伤害与寒江单首领样板分别统计。这里主要核对先后次序、群攻分目标反馈和同招只授盾一次。两场无法推断平衡胜率。战报 SHA-256 为 `99b8560d920e6fdd3c7559f87f14700ee0b0e324fe577d74b9a2ac4e85b788e4`。

## 复现与测试

先在客户端根目录操作。已有生成表时，首条命令只需 Go 与客户端依赖。脚本优先使用已安装的 Node 包，也可解析本机 Codex 运行时。图集和离线导出使用 `@napi-rs/canvas` 0.1.100，浏览器检查与场效复烘使用 `playwright-core` 和本机 Chrome。所有命令都不启动数据库。

```sh
node scripts/tinglan/build.cjs
node test/tinglan-web.cjs
node test/tinglan-paper.cjs
node scripts/tinglan/films.cjs --check
node scripts/tinglan/wards.cjs --check
node scripts/check-modu.cjs
npm test
```

其中两条 `--check` 去掉该参数即按当前图源重新烘制本角色。浏览器离线检查逐招覆盖两路的命中、阵状态、血盾与快照，逐帧验证觉醒脚点和身高不变，并检查暂停、下一招、速度、图鉴、[667×375](09-evidence/phone667.png)、[844×390](09-evidence/phone844.png) 和竖屏。纸片测试在 Node 中用替身模拟 Creator 资源及 Sprite 接口，运行项目真实的 HuntPaper 代码，核对与老侠共存、预览、19 个片段、锚点、加载失败重试和释放。以上命令本轮均通过。

服务端根目录按下列命令核对。要修改参数，先改 `configs/tinglan/Datas/hero.csv` 或 `trial.csv`，重新生成时去掉 `--check`，再导出离线文件。当前 Go 测试固定本轮基准，变更数值后需复核差异。

```sh
export LUBAN_HOME=/Users/hjl/Documents/Codex/2026-12-21/new-chat-2/work/luban
sh scripts/generate-tinglan.sh --client --check
go test -count=1 ./internal/tinglan ./internal/roster ./internal/jade ./internal/pvp ./cmd/tinglan
go vet ./internal/tinglan ./internal/pvp ./cmd/tinglan
go run ./cmd/tinglan
```

## 留给正式切换

本轮完成角色试制和独立预览。未改正式战斗协议、旧局、招募、养成、奖励或清档版本。未在 Creator 真机包中接入整套通灵规则。并行的[数值设计稿](../../../../due-server/docs/journey/medium-design.md)另测了气血 1860、四段分摊、被动及各模式发盾上限。本页的三段演出基准与该候选配置分开保存。正式整合时须统一这些口径，复核人物脚点与新命中节奏，再做各模式、旧局兼容和真机验收。未清档、重启服务、提交或推送。

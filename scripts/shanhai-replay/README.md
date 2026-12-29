# 山海破阵战报录像

在项目根目录运行。需要本地 Cocos Web Mobile 构建、Chrome、`test/jade-roster.cjs` 使用的 Playwright、Go 1.23 或更高版本，以及带 libx264 的 FFmpeg。默认从同级 `../due-server` 读取 Go 代码与配置。可用 `DUE_SERVER` 和 `FFMPEG` 指定路径。

```sh
node scripts/shanhai-replay/reports.cjs
BRUSH_URL=http://127.0.0.1:18532/ node scripts/shanhai-replay/record.cjs
node scripts/shanhai-replay/gallery.cjs --preview
node scripts/shanhai-replay/check.cjs --preview
node scripts/shanhai-replay/gallery.cjs
node scripts/shanhai-replay/check.cjs
```

1. `reports.cjs` 将服务端的 `internal/pvp` 复制到临时 Go 模块，运行 `report.go`。每关轮换默认侠客站位，分别尝试留手和点杀。对方用 `StoryOrder` 决策，双方用 `ResolveStory` 结算。选择阵主打满全套的一次出手，新关再选一次侠客打中阵主的出手。两段可以取自不同场次。
2. `record.cjs` 将选定回合保存到 `build/shanhai-replay/reports.json`。从回合起始状态依次应用前序事件，再将所选出手的时间原点移到零。保留每击的相对时间、伤害、气血、怒气及格挡等战报字段。演出复用 Cocos 的 `DuelStage`，以 60 Hz 调用战斗时钟，每次等场景完成绘制再采样。录像为 1280 × 720 的静音战场特写，省去布阵、下令和其他角色的出手。
3. 临时文件位于 `build/shanhai-replay/`。每段的 JSON 记录出手与逐帧状态，`*-hit*.jpg` 为命中帧。合照按关卡从小到大、逐击从左至右排列。回看页显示本击的伤害和命中后的气血。游戏浮字显示本招截至该击的累计伤害。页面上的毫秒数取自本回合的战报，视频帧号还包括命中停顿与片头待机。
4. `gallery.cjs --preview` 在临时目录生成预览页。去掉 `--preview` 会将两段分章录像复制到 `docs/modu/shanhai` 并替换 `kings.html` 的内嵌目录。网页可用文件路径直接打开，`#50` 和 `#50-hurt` 分别定位到西王母的大招和受击。旧版 `ultimates.*` 不受影响。
5. `check.cjs` 逐位选择、逐击暂停，检查浏览器实际送显的视频帧、战报数值、慢放、逐帧操作、末章连播及手机横竖屏布局。

录制中断时，沿用相同构建和战报设置 `RESUME=1` 续录。局部重录可设置 `CAST_IDS=31,36,50`，只更新所选的中间帧和 `sample*.mp4`。加上 `CAST_ONLY=1` 可保留受击片段，仅更新大招。中间帧齐全后用 `REPACK=1` 重新合成全部章节。若游戏实现、贴图或战报已经更新，应重录受影响的段落。录制及合成临时文件需要约 7 GB 空间，复查完可清理 `build/shanhai-replay`。

## 单独检查反应与提前收招

```sh
BRUSH_URL=http://127.0.0.1:18532/ VARIANTS=1 node scripts/shanhai-replay/record.cjs
```

这组演出测试只在浏览器内复制战报，分别设置普通命中、格挡、闪避和免疫，检查双方击退、受击姿态、停顿及回位。对每位新阵主的每一种提前击杀位置，再截取实际命中序列的前几击，将目标初始气血调整至恰好在最后一击归零，检查随后的收势。结果写入 `build/shanhai-replay/variants.json`，这些测试画面不会录入成片。可用 `CAST_IDS` 限定测试关卡，旧关中沿用塔防原画的五位不套用新图集断言。

## 长连击补帧

五位阵主除了各自的 8 格动作和 8 格特效，还从 [shanhaiBeats.png](../../assets/resources/inkOriginals/shanhaiBeats.png) 各取专属的动作与特效对。每一对先排角色动作，再排同一击的特效。下表从第 1 格开始计数，关号与击数对应回看页按钮。

| 关 | 阵主 | 使用补帧的击次 | 图集格号 |
| --- | --- | --- | --- |
| 35 | 凤凰 | 第 3 击 | 1、2 |
| 37 | 毫彘 | 第 3、4 击 | 3、4 和 5、6 |
| 43 | 何罗鱼 | 第 3 击 | 7、8 |
| 48 | 雷神 | 第 4 击 | 9、10 |
| 50 | 西王母 | 第 4 击 | 11、12 |

[ShanhaiMoves.ts](../../assets/scripts/app/module/pve/ShanhaiMoves.ts) 的 `insert` 按从 0 开始的击次选择补帧对。[ShanhaiCast.ts](../../assets/scripts/app/module/pve/ShanhaiCast.ts) 遇到 `frame` 或 `spell` 大于等于 8 时切到 `ShanhaiArt.beats`。录制器逐击验证实际纹理来源，并检查同一招内的命中动作与特效组合互不重复。回看时选择对应阵主的「大招」，点「连击补帧」即可打开原画。若战报在补帧前已经击杀，后续击次会直接省略。

仅重录这五招、保留其余已有中间帧，可运行以下命令，再按上面的步骤生成和检查页面。

```sh
BRUSH_URL=http://127.0.0.1:18534/ CAST_IDS=35,37,43,48,50 CAST_ONLY=1 RECORD_ONLY=1 node scripts/shanhai-replay/record.cjs
CAST_ONLY=1 REPACK=1 node scripts/shanhai-replay/record.cjs
```

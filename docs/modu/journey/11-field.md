# 11 · 自动通灵与六阵演出

[五组约定](11-combat.md) · [MR8 基线](10-acceptance.md) · [绘制实现](../../../scripts/combat11/field/index.js) · [Luban 源表](../../../../due-server/configs/combat11/field/Datas/) · [实测统计](11-field/matrix.json) · [33 帧定位清单](11-field/frames.json)

在五组合并的六阵演武里，选江听澜对楚惊雷，双方换入 7 号位，保持原位，同速首段我方先。播放到 12.965 秒，双方通灵都在 96。接下来江听澜先换装，楚惊雷仍保持蓄力。第 22 招结束，楚惊雷才开阵。展开「回看 / 选招」后，用「我方开阵」「敌方开阵」回看，或用「阵效」观察队伍实际受益时的亮度。

![江听澜的回潮阵已降低亮度，楚惊雷的奔雷阵正在依次点亮脚圈](11-field/bolt-team.jpg)

## 定位实战画面

时间均为这局从开战起算的战报毫秒。MR8 通灵按整招结算，刻度在首次跨过百分比时点亮。截图保留实际值，未添加中间数值。

| 进度 | 时间 | 我方 / 敌方 | 脚下变化 |
|---|---:|---|---|
| [25%](11-field/charge-25.jpg) | 3,855 | 32 / 32 | 一枚菱形点亮，弧线随通灵值增长 |
| [50%](11-field/charge-50.jpg) | 6,955 | 56 / 56 | 第二枚点亮，外侧出现两段转弧 |
| [75%](11-field/charge-75.jpg) | 11,105 | 80 / 88 | 三枚点亮，光丝沿两侧向上汇聚 |
| [90%](11-field/charge-90.jpg) | 12,965 | 96 / 96 | 四枚全亮，出现浪头或电纹，环绕加快 |

| 事件 | 聚气 | 换装 | 扩阵 | 队友呼应 | 回稳 |
|---|---|---|---|---|---|
| 江听澜，第 21 招后，13,880–15,680 | [14,358](11-field/tide-gather.jpg) | [14,814](11-field/tide-change.jpg) | [15,090](11-field/tide-spread.jpg) | [15,320](11-field/tide-team.jpg) | [15,630](11-field/tide-recover.jpg) |
| 楚惊雷，第 22 招后，16,730–18,530 | [17,208](11-field/bolt-gather.jpg) | [17,664](11-field/bolt-change.jpg) | [17,940](11-field/bolt-spread.jpg) | [18,170](11-field/bolt-team.jpg) | [18,480](11-field/bolt-recover.jpg) |

- [18,530 双阵常驻](11-field/both.jpg) 后，第 23 招结束在 19,580 触发敌方落雷，第 24 招结束在 20,630 给我方陆横舟授盾。分别在 [19,675](11-field/thunder.jpg) 和 [20,725](11-field/shield.jpg) 看己方阵面及相应脚圈。收益发生在招末，画面上可能已显示下一位行动者。
- 两边都换江听澜，其他选择不变。第 21 招双满，按 Go 的顺序从 13,450 和 15,250 先后开阵。[第一段](11-field/double-1.jpg) · [第二段](11-field/double-2.jpg) · [17,050 双方回稳](11-field/double-rest.jpg)。同名时我方阵沿为青色，敌方为珊瑚色。
- 两边都换楚惊雷，仅把敌方 7、9 号位互换。第 51 招结束时我方阵主已退场，[40,486 落雷追击](11-field/linger.jpg) 仍有我方脉冲，倒下的阵主没有脚圈。双方都选无阵，[19,130 双边满值](11-field/none.jpg) 时两边都没有阵效。
- 其他四阵也用 7 号位、原位和我方先。对照[焚羽与锁夜](11-field/fields-10035.jpg)、[回春与渡魂](11-field/fields-10037.jpg)。分别以[凤羽余烬](11-field/open-10035.jpg)、[月蚀钟波](11-field/open-10036.jpg)、[青叶飘落](11-field/open-10037.jpg)和[浮灯](11-field/open-10039.jpg)区分。
- [667 横屏](11-field/mobile-667.jpg) · [844 横屏](11-field/mobile-844.jpg) · [390 竖屏](11-field/mobile-390.jpg) · [减弱镜头](11-field/reduced.jpg) · [关闭镜头](11-field/flat.jpg)。

## 绘制与数据边界

- `window.Modu11.field` 只在世界层提供 `background`、`foreground` 和可独立验证的 `sample(v,side)`。读取 `rosterFrame` 的通灵、开阵标志、存活状态和已发布反馈。以当前战报毫秒计算弧线、光丝和微粒，不累计历史时钟。角色仍由共用纸片播放器在原位播放 16 帧 `awaken` 和后续觉醒待机。无战斗立绘、弹框或手动指令。
- [独立导出器](../../../scripts/combat11/field/pack.cjs) 在私有临时目录用 Luban `--strict` 生成三张客户端表。`charge.csv` 控制刻度、半径、亮度和节奏，`field.csv` 控制六种阵纹、分色和环境流速，`cue.csv` 控制相对时点、余韵与阵面尺寸。通灵上限和觉醒总时长取 MR8。峰值对齐原画第 8、9 帧的换装切点。阵纹、卷浪、剑边电弧与微粒为本组手绘 Canvas 路径，无额外位图下载。
- 两边按带符号 ID 查战斗状态。阵法按战场坐标裁到各自半场，个人圈锚在存活者的阵位，突进时留在本方。镜头和投影交给 director。双满第二段开始时，采样器的两方 `open` 均可为真。当前阵主优先使用自己的觉醒进度，已完成一侧维持常驻，避免第二方阵面提前出现。
- 回潮以远景水面涟漪、袖后卷浪和衣摆前浪花分层。奔雷以山间电痕、双刃分叉与脚下折线分层。大阵常驻透明度 0.37，脚圈 0.62。开阵后只依据本方 `feedback` 中已生效的阵法收益起一次 560 毫秒脉冲。授盾和回春点亮实际受益者，追击和控怒点亮原行动的触发者。技能轨迹和音效由 cast 提供，说明与数字由 hud 提供。
- 本次仅改本组脚本、独立表和本页证据。沿用既有 MR8 战报与服务端裁决，未改正式规则、账号、存档、旧演武或其他组文件。

## 实测结果与范围

2026-12-28，在 Chrome 中先仅接 field，再接入 director、motion、field、cast、hud 的当时版本，按同一批 Go 实战样本复核。表内数字含换边和换位，不能解释为胜率样本。

| 检查 | 结果 |
|---|---|
| [战报矩阵](../../../scripts/combat11/field/check.cjs) | 1,470 局，含 180 局同名镜像和 30 局双方无阵。89,346 招，207,636 次逐击，其中 22,284 次实扣为零，3,560 招多目标。2,502 次开阵，102 招双满。逐招比对各方脉冲与 Go 累计 procs 的变化 |
| 阵内反馈 | 4,306 次实际收益，含 844 次退场后收益。普通治疗 1,198 次、点灯 818 次、熄灯 66 次均未单独触发脉冲 |
| 原版对照 | 跑完既有 six-sampler 全矩阵。另对照旧入口和新版同一场江对楚，含两次觉醒的 60 条事件、逐招结束状态与胜负相同。我方胜，原因 wipe |
| [浏览器复核](../../../scripts/combat11/field/review.cjs) | 在 1×、2×、4× 及 30、60 fps 六组导演时钟采样中，双方每组均取到四个蓄力档和完整五阶段。两人 16 幅原位姿势全部读到。来回跳转后独立阵效画布逐像素一致。单方无阵和双方无阵共 7 帧透明画布检查，无阵半场的非透明像素均为 0 |
| 联调与离线 | 导演调整两侧留白后重跑 `--cinema --check --export`，Go 490 局换边回归、TS 对照与导演组检查通过。在线与断网单文件各留 33 帧，战报定位一致，32 张图片逐字节相同。390 竖屏整页仅 y=815–843 的模式页脚不同。离线无 HTTP 请求。战场逻辑尺寸 1280 × 550，画布 1920 × 825，桌面截图受外框影响显示为 1278 × 550。已检查三种手机视口，窄竖屏下刻度较小 |
| 未验证 | 这些是浏览器时间采样，未测 Creator 真机包、真机持续帧率或正式匹配。矩阵没有仅消耗护盾、实扣为零的阵法追击样本。未另造事件。录屏无声，未对音效或其他组作独立验收 |

## 产物与复跑

本机交付目录为 `/Users/hjl/Documents/Codex/2026-12-21/new-chat-2/outputs/战斗表现11/field/`。直接打开 `六阵回看.html` 可断网选阵回看，内含全部 1,470 个真实战报。`online/` 和 `offline/` 分别保留截图及定位清单。`通灵与开阵.mp4` 为 1920 × 1080、30 fps、839 帧的无声节选。0 秒起看蓄力，9.70 秒起看开阵，15.23 秒起看阵效，18.17 秒起看同名双满，22.67 秒起看退场留阵，24.57 秒起看其余四阵。

在客户端 ta 根目录执行。需使用项目已有 Go、Node、Luban、Chrome 与 Playwright 环境。第一条命令只接导演和 field，省略环境变量即可使用已就绪的各组。启动后在另一终端用打印出的地址运行检查。以下用固定本机端口举例。

```sh
(cd ../due-server && COMBAT11_GROUPS=field python3 test/journey/six.py --cinema --port 8117)
```

```sh
node scripts/combat11/field/check.cjs http://127.0.0.1:8117 /tmp/combat11-field-proof
node scripts/combat11/field/review.cjs http://127.0.0.1:8117 /tmp/combat11-field-proof/online
```

完整合并版可直接用下列命令导出并断网复查。最后一行是可选的[实录生成](../../../scripts/combat11/field/record.cjs)，需要带 libx264 的 FFmpeg，可设置 `FFMPEG` 指向可执行文件。

```sh
(cd ../due-server && python3 test/journey/six.py --cinema --check --export /tmp/combat11-field-proof/六阵回看.html)
node scripts/combat11/field/review.cjs /tmp/combat11-field-proof/六阵回看.html /tmp/combat11-field-proof/offline
node scripts/combat11/field/record.cjs /tmp/combat11-field-proof/六阵回看.html /tmp/combat11-field-proof/通灵与开阵.mp4
```

# 11　战斗导演与共用播放器

[共同接口](11-combat.md) · [六阵基线](10-acceptance.md) · [组装器](../../../scripts/combat11/director/assemble.cjs) · [导演](../../../scripts/combat11/director/index.js) · [时间映射](../../../scripts/combat11/director/timing.js) · [注册示例](../../../scripts/combat11/director/example.js)

## 主会话复跑

在同级 `due-server` 仓库运行。第一条保持本机服务运行，访问终端打印的回环地址。第二条构建、验证、写证据，完成后关闭临时 Go 进程。

```sh
python3 test/journey/six.py --cinema
python3 test/journey/six.py --cinema --check --export /tmp/combat11-director --evidence /tmp/combat11-director/evidence
```

第二条写出 `cinema.html`，也可直接传 .html 文件路径。在线版读取 `/api/config`，更换阵容后只向本机 `/api/fight` 提交版本、双方阵容和优先席。离线 HTML 收录同一服务提供的 1,470 份原始响应、图集、字体、各组导表数据与资源。直接用 Chrome 打开即可断网回看。关闭浏览器音效时不会请求其他声音资源。

按需隔离模块或复跑老版本。未指定组名时按约定扫描四组，目录里仅有 pack.cjs 时按未交付处理。显式指定不存在的模块、组装失败、缺少注册或钩子异常均报告组名。

```sh
COMBAT11_GROUPS='' python3 test/journey/six.py --cinema --check --export /tmp/combat11-director/solo
COMBAT11_GROUPS=field,cast python3 test/journey/six.py --cinema
python3 test/journey/six.py --check --export /tmp/combat11-director/legacy.html
```

在客户端 `ta` 仓库，已启动的试阵可直接交给[浏览器验证器](../../../scripts/combat11/director/check.cjs)。`ORIGIN` 取上方服务实际打印的完整网址。[全量核对](../../../scripts/combat11/director/audit.cjs)的第二个参数可选，传入后逐一比较新旧包的配置和所有压缩响应。[实录](../../../scripts/combat11/director/record.cjs)需本机带 libx264 的 ffmpeg，支持以 `FFMPEG` 指定路径。

```sh
SIX_OFFLINE=/tmp/combat11-director/cinema.html SIX_EVIDENCE=/tmp/combat11-director/evidence node scripts/combat11/director/check.cjs "$ORIGIN"
node scripts/combat11/director/audit.cjs /tmp/combat11-director/cinema.html /tmp/combat11-director/legacy.html
node scripts/combat11/director/record.cjs /tmp/combat11-director/cinema.html /tmp/combat11-director/四侠演武.mp4
```

## 默认样板与定位

选择江听澜对楚惊雷，双方换入 7 号位，保持原位，同速我方先。这个组合保留沈照红与陆横舟，四人都有绝招。点「回看 / 选招」展开本局完整定位工具，再点「选招」可直达首次绝招或最后一招。点「上招」「下招」暂停在行动起点。拖动时间轴按战报毫秒采样。精确复核可在页面控制台执行 `seek(20135)`。该局 58 次行动、141 条命中，两段原地觉醒，战报全长 46,010 毫秒。

## 首播与换阵复核

- [首播](11-director/first-play.jpg)只显示固定的「回看 / 选招」按钮。点击后才按战报生成[绝招、开阵、阵效、群攻和终局](11-director/review-open.jpg)。收起、从头播放、重播和换阵时移除节点与提示。普通局与双方无阵的首次播放都没有提前生成禁用项。浏览器验收还在 667、844 横屏和 390 竖屏检查了展开后的工具区。
- 联调脚本可继续调用 `await start()`、`seek(ms)`、`paintBattle(ms)` 和 `cinema.score.playback()`。需要操作定位控件时，等 `$('loading').hidden && battle` 后先执行 `cinema.review(true)` 或点击 `#review[aria-expanded="false"]`，之后沿用 `#chapters` 和 `#marks`。关闭可调用 `cinema.review(false)`。加载期间 `battle`、`party`、`cinema.score` 和 `cinema.current` 为空。
- [换阵等待](11-director/switch-loading.jpg)从请求发出前开始。同步停止旧音源，清理旧战报、画布、两侧说明、时间轴与定位项。播放、变速、逐招、镜头、声音和回看锁定，布阵、换边与换位可继续操作。[请求失败](11-director/switch-failed.jpg)保留当前拟用阵容，点击「重试本阵」或重选角色即可重试。仅最近一次请求成功、图集解码完毕且首帧绘制成功后解锁。
- [在线切换测试](../../../scripts/combat11/director/switch.cjs)由 `--cinema --check` 自动执行。浏览器拦住响应并按指定顺序放行，成功响应来自本机 Go。验证挂起、HTTP 503、重试成功、旧成功晚于新失败、旧失败晚于新成功、旧成功晚于新成功。开启音效后在真实接触帧立即换阵，观察到一次播放与一次同步停止。详见[记录](11-director/switch.json)。旧演武入口保留原有定位方式。

| 片段 | 战报毫秒 | 观察点 |
| --- | --- | --- |
| 近战与护卫 | 1,520 和 2,140 | 双方沈照红先后接触陆横舟。只使用实际承伤方，未推测原始受护对象 |
| [陆横舟](11-director/live-10002.jpg) | 10,430 至 10,720 | 八面佛四击，末击短停 |
| [江听澜开阵](11-director/awake.jpg) | 13,880 至 15,680 | 镜头推进、回稳，脚点不变 |
| 楚惊雷开阵 | 16,730 至 18,530 | 按服务端另一次开阵顺序播放 |
| [沈照红](11-director/live-10001.jpg) | 20,090 至 20,380 | 血雨万剑，敌我同人按正负编号隔离 |
| [楚惊雷](11-director/live-10038.jpg) | 21,140 至 21,430 | 九霄雷动，主目标陆横舟，另四人波及 |
| [江听澜](11-director/live-10034.jpg) | 24,290 至 24,580 | 万川归海，主目标楚惊雷，另三人波及 |
| 暴击 | 33,170 | 祝飞焰普攻，命中前不加暴击推镜 |
| [终结](11-director/finish.jpg) | 45,670 至 46,010 | 最后一击后回到全景，直到终局才显示结果 |

## 播放与分层

- 仍用 [SixFieldsTrial](../../../assets/scripts/app/module/pve/SixFieldsTrial.ts) 和 [MediumRosterTrial](../../../assets/scripts/app/module/pve/MediumRosterTrial.ts)。按服务端时间和行动边界预排命中批次，时间相同的不同目标合并取景。战报只读。变速、暂停、拖动、逐招、镜头切换和从头播放均不重新请求对战。
- [镜头表](../../../../due-server/configs/combat11/director/Datas/cuts.csv)和[取景表](../../../../due-server/configs/combat11/director/Datas/framing.csv)由本组 [pack.cjs](../../../scripts/combat11/director/pack.cjs) 在临时目录内独立严格导出。普通近战、绝招、群攻、暴击、终结的末击分别停 38、58、52、74、98 毫秒，取最高优先级的一档。无扣血且无吸收的批次不定格。停顿占用本招收招余量，行动起止、阵效和胜负时点不变。觉醒直接使用 MR8 的 1,800 毫秒。
- [时钟测试](../../../scripts/combat11/director/clock.cjs)覆盖正向采样与反向定位。播放游标独立于已显示的战报毫秒，切换倍率不重置游标。落帧优先保留首击、末击和行动边界。十击连招最短间隔 32 毫秒，4 倍速、30 帧时不可能每击独占一帧。每次传出上次采样之后、本次采样之内的全部 `v.beats`，各批 `hits` 保留原始对象和顺序。定位时 `v.seek` 为真，`prevMs=ms` 且批次为空，静止和回看不补播历史音效。
- 世界层按场景、群攻背景、单位、动作与阵法及群攻前景的顺序绘制。每钩子独立保存和恢复画布。motion.pose 收到已定位的单位，返回属性覆盖项。motion.sprite 严格返回 true 时接管纸片。缺组时分别回落基础纸片、原场效、波浪与收益或原信息层。图片预解码，音频保留 data URL。更换战报时先 dispose 再 start。
- 镜头按主目标或当前觉醒者取景。普通攻击保留全景，绝招、群攻、原地觉醒、暴击和直接终结最大推进分别为 3.6%、2.7%、4.2%、4.8%、6.5%。减弱取标准强度的 40%，关闭时投影为恒等映射。HUD 在变换还原后绘制，仅用 `project` 定位世界锚点，字形与顶栏不跟随缩放。样板把外列脚点留白调到 165 画布单位，推镜时保留至少 132。角色格位、同速顺序和旧演武布局均未更改。

## 实测与边界

- 用隔离目录将注册示例作为唯一 HUD 载入，其余三组缺失时能组装。另验过指定组缺失、未知组名、注册时异常、脚本语法错误和资源地址无效，均能辨认出错的组或入口。
- MR8 严格导表、Go 请求校验与 490 场换边、TS 和 Go 全量对照通过。旧演武独立运行 `--check --export` 通过。新旧离线包配置与 1,470 份压缩响应全量相同。六档时间采样共 10,916,364 次，覆盖 89,346 次行动、207,636 条命中、169,658 个命中批次、2,502 次开阵。逐条检查次序、重复、漏失和关键边界。见[全量结果](11-director/matrix.txt)。
- 仅导演、场景与 HUD 两组、四组齐备均做过浏览器验证。最终合装包含 motion、field、cast、hud。仅导演与四组合装分别跑通在线请求、断网单文件、镜头三档、1/2/4 倍、拖动、逐招、换边、无阵与重播。在线与离线各对真实近战和五目标群攻做 268 次画布绘制，检查钩子顺序、图片解码、世界投影和固定 UI。音效默认关，合装版用 Web Audio 播放调用验证开启后一次接触只响一次，连帧、回拖、静音无新增播放。见[在线记录](11-director/online.json)和[断网记录](11-director/offline.json)。
- 102 次同招双满。江听澜镜像、双方换入 2 号位、保持原位、我方先，第 21 招分别在 [13,450](11-director/double-0.jpg)、[15,250](11-director/double-1.jpg) 毫秒开始觉醒，17,050 毫秒恢复行动。无阵时仍蓄力。另核到 844 次通灵师退场后收益，[夜无眠退场后控怒](11-director/linger.jpg)发生于 31,090 毫秒。
- 有 8 局由行动结束时的阵效收尾。凤离歌对夜无眠、双方换入 7 号位、我方换位、我方先，比较[46,629 毫秒](11-director/assist-before.jpg)与[46,630 毫秒](11-director/assist-end.jpg)。火羽追击和终局按同一快照出现，未提前推镜宣告终结。
- [667 横屏](11-director/mobile-667.jpg) · [844 横屏](11-director/mobile-844.jpg) · [390 竖屏](11-director/mobile-390.jpg) · [离线样板](11-director/offline-10034.jpg)。浏览器检查控件可见、无页面横向溢出。画布基准 1280 × 550。帧率验证是按固定时间步进的采样与绘制，未测真机持续帧率、扬声器听感或全部场次逐像素遮挡。未接正式服、Creator 包、账号、奖励、塔防和存档，未做清档。
- 本机交付目录为 `/Users/hjl/Documents/Codex/2026-12-21/new-chat-2/outputs/战斗表现11/director/`。内含可交互的 `cinema.html`、`evidence/` 和 1280 × 550、30 fps 的默认局无声实录 `四侠演武.mp4`。视频按浏览器同一时钟录制，音效请在 HTML 中开启。

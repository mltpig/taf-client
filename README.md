# 墨渡 · 沉江夜戏

**[AI 接手与开发手册](docs/HANDOFF.md)** · [美术与动作](docs/HANDOFF.md#美术生产与验收) · [技能实现](docs/HANDOFF.md#从配表到命中) · [数值回归](docs/HANDOFF.md#调参与基准) · [联调清理](docs/HANDOFF.md#联调与清理)

[新版庭院与操作说明](docs/modu/ui/README.md) · 联网后从左侧切换主线、深渊、塔防和论剑。离线可直接进入塔防。

[武学进化、魂玉点睛与深渊猎首](docs/modu/brush/jade/README.md) · [回合绝技与塔防同招对照](docs/modu/brush/jade/ink-skills.html?id=10002&compare=tower) · [启动本机双端预览](docs/HANDOFF.md#联调与清理)

主线「山海破阵」共 30 关，每关一位阵主和四只同阵异兽。战斗沿用侠客约战的 5v5 回合制。在九宫格布下五名侠客，选通灵守护，每回合用点杀、金钟、镇魂或传功指定目标并锁定，也能留手。点阵主可查看当关规则和应对方法。阵容、战斗和通关记录由服务端按账号保存。联网登录后点「继续」可恢复上一场。[30 关机制与打法](docs/modu/shanhai/README.md) · [异兽造型与制作记录](docs/modu/shanhai/art.md)

塔防的守渡与试炼在第 3、6、9、12、15 波清场后修习武学，第 6、12 波保留护灯与追击。[深渊猎首](docs/modu/brush/jade/five/README.md)由五名侠客迎战一位妖神。速度、九宫格、护卫、怒气绝技与 19 项条件被动沿用约战规则，深渊没有通灵。服务端计算回合、伤害与奖励。18 位侠客与五位妖神的绝技在原阵施放，近战突进，远程守位。每招十二格出手和八格场上特效按战报同步，「八面佛」另有八格合掌法相。沈照红「血雨万剑」保留原演出。下方记录涉及旧版规则时以本页最新说明为准。

经典塔防的秘籍从「塔防 → 秘籍」进入，也可以在经典选关页点「查看」。选用一卷后，开战时点河灯领取卷中的秘籍或至宝。每位侠客最多装备 4 本秘籍，至宝获得后全队生效。布阵时或暂停后点「本局秘籍」，可查看已获得的奖励、装备归属和点睛效果。

[九渡行舟图与写意战场](docs/modu/brush/crossings/README.md) · [上一版选关](docs/modu/brush/intuitive/README.md)

[历史版本 · 灵墨进阶实测](docs/modu/brush/evolution/README.md) · [三阶路线](docs/modu/brush/evolution/paths.png) · [失守与进阶](docs/modu/brush/evolution/defeat.png)

[纸影守灯玩法与实测](docs/modu/brush/watch/README.md) · [小号斜笔飘字](docs/modu/brush/watch/small.gif) · [字号对照](docs/modu/brush/watch/crowd.gif) · [五段伤害慢放](docs/modu/brush/watch/damage.gif) · [新版实机](docs/modu/brush/watch/damage.png) · [九卷战场](docs/modu/brush/watch/chapters.png) · [十七式普攻](docs/modu/vfxsmith/weapons.png)

[融合版实战与性能对照](docs/modu/fusion/README.md) · [世界观、美术规范与资源核验](docs/modu/README.md)

[服务端仓库](https://github.com/mltpig/taf-server) · [联调与验证](DUE-CLIENT.md) · [原项目](https://github.com/mltpig/tatatata3)

基于 Cocos Creator 2.4.6 和 TypeScript 的横屏回合制游戏。主线、约战、深渊和魂玉养成需要联网，使用服务端返回的数值与结算。MySQL 保存正式记录，Redis 缓存已提交的快照。塔防可离线游玩，进度仍存本地。灯市自选补给和战斗额外奖励无需广告 SDK。

## 本机运行

1. 安装 Cocos Creator 2.4.6。在线模式先按 [taf-server 的说明](https://github.com/mltpig/taf-server#本机启动) 启动 Go、MySQL 和 Redis。
2. 克隆项目并为本机准备不含密钥的构建设置。

   ```sh
   git clone https://github.com/mltpig/taf-client.git
   cd taf-client
   cp builder.example.json settings/builder.json
   ```

3. 用 Creator 打开项目目录，等待资源导入，打开 `assets/res/scene/login.fire` 并预览。发布时选择 Web Mobile、横屏，起始场景设为 login。
4. 点庭院底部的「聊天」打开全服聊天。普通和无痕窗口可模拟两个独立玩家。

默认 API 地址为 `http://127.0.0.1:18080/api/v1`。在 [CloudCommand.ts](assets/scripts/app/net/CloudCommand.ts) 修改 `apiBase` 后重新构建。WebSocket 地址随 API 地址切换。真机需使用手机可访问的地址。

## 开发与测试

使用 Node.js 18 或更新版本，在项目根目录执行以下命令。测试包含客户端类型检查、游戏接口和聊天会话模拟，以及世界观、分件、地图与界面资源核验。

```sh
npm ci
npm test
```

- `assets/res/scene` 包含登录、主界面和战斗场景。提交 Creator 资源时保留对应的 `.meta` 文件。
- `assets/scripts/app` 包含游戏逻辑、网络请求和聊天界面。
- `assets/resources` 包含运行所需的资源和 JSON 数据表，`excel` 保留原始表格。重新导表时按上方文档合并《墨渡》文案。
- `settings/builder.json` 为本机构建配置。发布用的加密密钥、私有插件及旧 CloudBase 配置均不入库。

## 来源与许可

本项目延续 [mltpig/tatatata3](https://github.com/mltpig/tatatata3)。TAF 项目新增的原创代码采用 [MIT 许可](LICENSE)，包括 Due 接入、全服聊天及配套测试。原有代码、引擎声明、第三方组件、字体、音频、美术及数据表的权利归各自权利人所有，本许可不改变这些内容的授权范围。

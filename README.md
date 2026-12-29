# 墨渡 · 沉江夜戏

**[AI 接手与开发手册](docs/HANDOFF.md)** · [美术与动作](docs/HANDOFF.md#美术生产与验收) · [技能实现](docs/HANDOFF.md#从配表到命中) · [数值回归](docs/HANDOFF.md#调参与基准) · [联调清理](docs/HANDOFF.md#联调与清理)

[账号登录](docs/modu/journey/07-account.md) · 输入 2–24 位英文字母和数字组合，首次使用自动建号。无需密码，知道账号即可进入该存档。

**Web 发布**　在干净工作区使用 Cocos Creator 2.4.6 和 Python 3.10+，选择尚无 `web-mobile` 的输出目录。

```sh
npm ci && npm test
python3 -m venv build/web-tools
build/web-tools/bin/python -m pip install -r scripts/web-requirements.txt
PYTHON="$PWD/build/web-tools/bin/python" sh scripts/build-online.sh build/online
```

构建脚本只在临时副本中合并启动表、拆分关卡表并裁剪登录字库。编辑器仍使用原表和原字体。将完整的 `build/online/web-mobile` 交给服务端 [Docker 部署流程](https://github.com/mltpig/taf-server/blob/main/deploy/README.md)，保留带版本号的文件名、预压缩文件和字体副本。发布版通过页面所在地址访问 `/api/v1` 和聊天 WebSocket，禁用开发库清档逻辑，保留浏览器本地存档。本地预览地址保持不变。

**回合制加载**　导出后 `scripts/turn-textures.cjs` 在 `web-mobile/turn` 生成完整帧序列的低分辨率 WebP 和版本清单。WebGL 使用原图坐标绘制，先取当前阵容的动作和特效，随后逐张替换为原分辨率。小图失败时回退到 Creator 资源。原图失败时继续使用小图。Canvas 和原生版本直接使用原资源。深渊专用角色预制体仅在导出副本中生成，保留技能、状态与碰撞组件。塔防使用原预制体。

在独立的同源测试环境运行下列命令。脚本会创建临时账号并发起真实对局。第一轮打开菜单即点击，第二轮停留十秒后点击，分别统计点击到战场可用的时间。双人论剑包含房主轮询时间。回归还要检查首击、逐击血量、高清切换、重播和结算。

```sh
export BRUSH_URL=http://127.0.0.1:18759/
node test/turn-entry-web.cjs
TURN_WARM_MS=10000 node test/turn-entry-web.cjs
JADE_API="${BRUSH_URL}api/v1" node test/jade-rematch.cjs
```

[新版庭院与操作说明](docs/modu/ui/README.md) · 联网后从左侧切换主线、深渊、塔防和论剑。离线可直接进入塔防。

[武学进化、魂玉点睛与深渊猎首](docs/modu/brush/jade/README.md) · [回合绝技与塔防同招对照](docs/modu/brush/jade/ink-skills.html?id=10002&compare=tower) · [启动本机双端预览](docs/HANDOFF.md#联调与清理)

**[蓄势天赋与商城](docs/modu/journey/06-roster.md#蓄势天赋与商城)**　点击「侠客 → 天赋」查看开局怒气。二至六星逐级解锁，蓄势丹用玉髓购买。回合制新局中，侠客、异兽和首领每次释放绝招消耗 100 怒，多出的怒气可留到下回合。

**六阵通灵**　[25 人名册](docs/modu/journey/README.md)包含六位可招募、升星和装备魂玉的通灵师。新号永久拥有五名一星侠客，其中江听澜为通灵师。建号即得 50 张招募帖，可直接单抽或十连。首次签到送一位新侠客，首通主线第二阵得十帖。首次累计招募十次后，可自选一名符合条件的新侠客，包括通灵师。

[真人论剑](docs/modu/journey/05-arena.md)每轮暗选一道灵令，双方同时揭令后侠客依次出招。主线、带玉再战和深渊继续自动战斗。每队五人，最多一位通灵师。布阵决定谁先接敌，通灵师满怒可群攻，队伍通灵值满 100 后自动开阵。战场沿用演示中的月夜场景和六阵绘制，普攻优化了近战接敌、命中和回位。论剑三段演练用真人局的四道令练习集火、反制和抢先。每日、每周残局沿用原题。

主线「山海破阵」共 50 关，每关一位阵主和四只同阵异兽。点阵主可查看当关规则和应对方法。阵容、战斗和通关记录由服务端按账号保存。联网登录后点「继续」可恢复上一场。[50 招逐击回看](docs/modu/shanhai/kings.html#31) · [50 关机制与打法](docs/modu/shanhai/README.md) · [异兽造型与制作记录](docs/modu/shanhai/art.md)

塔防的守渡与试炼在第 3、6、9、12、15 波清场后修习武学，第 6、12 波保留护灯与追击。[深渊猎首](docs/modu/brush/jade/five/README.md)由五名侠客迎战一位妖神。深渊沿用九宫格、护卫、怒气绝技和通灵阵法，服务端计算回合、伤害与奖励。近战突进，远程守位，动作和特效按战报同步。「八面佛」另有八格合掌法相。沈照红「血雨万剑」保留原演出。下方记录涉及旧版规则时以本页最新说明为准。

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

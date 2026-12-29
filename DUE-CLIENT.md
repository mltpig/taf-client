# TAF 客户端联调

Cocos Creator 2.4.6 的构建入口为 `assets/res/scene/login.fire`。启动时 `StartGame` 初始化管理器，`LoginScene` 等待输入[英文数字账号](docs/modu/journey/07-account.md)，成功后按 UID 读取本地存档并校时。用 Creator 从源码预览或重新构建。仓库不包含本地生成的构建目录和旧 CloudBase 插件。

## 回合制与养成联调

在线登录在校时后并行请求 `story/profile`、`jade/profile` 和 `roster/profile`。山海破阵、深渊猎首、侠客约战、魂玉管理都使用服务端档案。塔防、秘籍、船票和普通道具按 UID 分开保存在本机。离线塔防沿用独立的离线存档。详见[主线](docs/modu/shanhai/README.md)和[魂玉联调](docs/modu/brush/jade/README.md)。

服务端按回合裁决。主线、带玉再战的 `order` 仍传双零。[真人论剑](docs/modu/journey/05-arena.md)以 `battle.tactics` 开启暗选，`skill` 取自 `battle.skills`，`target` 是带正负号的战斗编号。双零表示主动留手。双方都锁定或到期再结算。重连读取 `mine` 和已揭战报，连续未下令也不判负。三段演练也读 `battle.tactics` 和 `battle.skills`，用 `drillOrder` 结算首轮。第三段只公开两名 `candidates`，锁定后才能看到对手的目标。固定残局沿用原题，塔防单独运行。

[通灵联调](docs/HANDOFF.md#玩法与数据归属)时，核对 25 名侠客中有六名 `profession=medium`，同队最多一位。主线、再战和论剑读取 `battle.rounds[].actions`，同轮的 `queue` 是服务端排好的行动顺序，包含轮初存活、途中可能退场的角色。深渊读取 `battle.actions`。每招按 `events` 合并多目标命中，用 `after` 同步血量、护盾和怒气。镜像对局用带正负号的角色 ID 区分双方。运行 `node scripts/sync-medium.cjs --check` 校验客户端通灵四表。

## 配置与行为

- 在 `assets/scripts/app/net/CloudCommand.ts` 修改 `apiBase`，默认值为 `http://127.0.0.1:18080/api/v1`，末尾不加斜杠。真机使用可访问的主机地址，HTTPS 页面使用 HTTPS 服务。Web 跨域需要放行 POST、OPTIONS、Authorization 和 Content-Type。
- 登录发送 `{"account":"<账号>"}`，账号为 2–24 位英文字母与数字的组合，不区分大小写。首次使用自动建号。按 API 地址在 cc.sys.localStorage 预填上次账号，令牌只留在内存。知道账号的人即可进入该存档，请勿公开账号。
- 本轮本地清档版本为 5。首次加载时清理本项目旧进度和默认本机地址的旧账号预填。普通登录、重启和重新构建保留新进度。
- 单次请求超时 6 秒。登录后业务请求的网络错误和 5xx 自动重试一次，401 用原账号续期一次。登录失败可点击重试或离线进入塔防。离线不请求排行和兑换码。在线上传失败仍可退出结算页。
- 兑换码请求串行执行，同一会话内超时或 5xx 后再点相同兑换码沿用 requestId。单码和 666 共用原本地已领列表。服务时间使用毫秒，跨日按设备本地时区计算。
- 自选瓜摊五档均可直接重复领，250 毫秒内合并连点。两种 PVE 结算只要有基础奖励，每场就可再领一次，无胜负、波次和每日次数限制。在线、离线均累计原每日任务和成就。领取不调用广告 SDK 或网络接口，不读取 adMode。保留旧广告存档字段以兼容已有存档。

## 验证记录

最新验收见[账号登录](docs/modu/journey/07-account.md)。下方游客流程保留为历史记录。

在项目根目录执行以下命令。TypeScript 检查范围限定为游戏脚本和 Creator 类型声明，以排除 Tiled 地图使用的同名 `.tsx` 文件。

```sh
npm ci
npm test
```

- 模拟 Cocos 组件和网络，验证并发登录、401、超时和迟到事件、5xx、排行排序、上传失败解锁、单码与 666 去重、跨日计时、离线拦截。在线和离线各测五档、重复领和两种结算，16 次有效领取均累计任务与成就，领取期间网络请求为零。
- 本机服务联调使用独立测试游客。跨域预检通过，游客密钥复登录得到相同 UID，版本为 1.1.49，排行读取成功。测试单码 tttttd 和 666，后者返回 28 个条目，相同 requestId 重试结果一致。客户端联调使用 Node 网络适配和模拟引擎、物品表，未写入真实榜单。
- 未运行 Creator 图形预览或真机。预览时可分别在正常联网及关闭服务后进入，检查登录重试、离线入口、瓜摊切换英雄和档位、结算按钮领取后隐藏、任务进度及重启后存档。

## Web Mobile 本机预览补测

2026-12-17 使用 Creator 2.4.6 命令行从独立源码副本构建调试包，输出到 `build/due-preview/web-mobile`，旧包 `build/web-mobile` 保持原样。Chrome 独立测试会话打开 http://127.0.0.1:18081/ 后，登录和时间请求均返回 HTTP 200。点击“进入游戏”切换到 main 场景，打开瓜摊点击“直接领取”，显示 25 个碎片和 20,000 金币，金币从 0 变为 20k，未请求广告接口。未测试真机及完整战斗。

如果已构建到 `build/due-preview/web-mobile`，可在项目根目录启动静态服务。在线模式需要本机 18080 服务运行。

```sh
python3 -m http.server 18081 --bind 127.0.0.1 --directory build/due-preview/web-mobile
```

重建时使用物理路径。此环境中从 /var 符号链接路径构建时，Creator 会将模块依赖输出为 void 0，浏览器启动出现调用栈溢出。使用 pwd -P 取得真实路径重新构建后已解决。

```sh
work=$(mktemp -d)
work=$(cd "$work" && pwd -P)
mkdir "$work/ta"
git archive HEAD | tar -x -C "$work/ta"
cp "$work/ta/builder.example.json" "$work/ta/settings/builder.json"
/Applications/CocosCreator.app/Contents/MacOS/CocosCreator --path "$work/ta" --build "platform=web-mobile;buildPath=$work/output;debug=true;md5Cache=false;sourceMaps=false"
python3 -m http.server 18081 --bind 127.0.0.1 --directory "$work/output/web-mobile"
```

## 全服聊天

主界面顶部点击“全服聊天”。进入主界面后在线连接，关闭面板仍接收消息，退出场景释放连接和重连计时器。离线模式保留入口并显示说明，不申请聊天票据。未读数只统计本次主界面会话中新收到的其他玩家消息，首次历史不计入。向上滚动时保留阅读位置，点“回到最新”清除未读。关闭面板期间缓存最多 300 条，更早记录可分页读取。

- `assets/scripts/app/module/main/ChatSession.ts` 复用 CloudCommand.request 和 apiBase。每次先 POST chat/ticket，再用一次性票据连接同路径前缀下的 chat/ws，HTTP 对应 WS，HTTPS 对应 WSS。部署代理需支持 WebSocket 升级。首帧超时 10 秒，断开后按 1、2、4 秒等间隔重试，最长 30 秒，也可点“重连”。重连用最近 50 条重建列表，较长断线期间的更早内容需手动加载，未读数不含快照以外的漏收消息。
- 点击“加载更早”调用 chat/history，每页 50 条。发送通过 chat/send，使用当前昵称和登录 UID 对应的身份。消息去首尾空格后限单行 1～200 个 Unicode 码点，昵称 1～32 个。失败保留输入，同昵称同内容直接重试沿用 requestId。服务端限速每秒一条。返回消息与推送按十进制字符串 ID 去重、排序。
- `WorldChat.ts` 使用 Creator 原生 Label、ScrollView 和 EditBox。昵称旁显示 UID 末六位和设备本地时间，自己靠右。消息按纯文本显示。升级引擎时需复测换行测高，当前使用 Creator 2.4.6 的 Label._forceUpdateRenderData()。
- `npm test` 已包含 `test/world-chat.cjs`。模拟覆盖离线、票据和安全连接地址、未读、分页、大整数去重、Unicode 上限、限速重试、重连及旧连接迟到事件。

2026-12-17 使用上述独立副本方式构建 Web Mobile 并更新 build/due-preview/web-mobile。脚本类型检查、due-client.cjs 和 world-chat.cjs 均通过。Chrome 两个独立游客通过本机服务双向收发，核对同名短标识、自己消息、未读和标签原文。主动关闭 WebSocket 后取得新票并恢复历史。通过原离线入口进入后显示离线提示，未申请聊天票据。使用浏览器内模拟的 50 条消息和历史分页响应验证 200 字换行、滚动、前插定位与回到最新。未测真机。

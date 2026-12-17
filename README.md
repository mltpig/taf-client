# TAF 塔防小游戏客户端

[服务端仓库](https://github.com/mltpig/taf-server) · [联调与验证](DUE-CLIENT.md) · [原项目](https://github.com/mltpig/tatatata3)

基于 Cocos Creator 2.4.6 和 TypeScript 的横屏塔防小游戏。支持离线游玩，联网后可用游客身份登录、查看分榜、兑换奖励和参加全服聊天。养成进度保存在本地。瓜摊和战斗额外奖励无需广告 SDK。

## 本机运行

1. 安装 Cocos Creator 2.4.6。在线模式先按 [taf-server 的说明](https://github.com/mltpig/taf-server#本机启动) 启动 Go、MySQL 和 Redis。
2. 克隆项目并为本机准备不含密钥的构建设置。

   ```sh
   git clone https://github.com/mltpig/taf-client.git
   cd taf-client
   cp builder.example.json settings/builder.json
   ```

3. 用 Creator 打开项目目录，等待资源导入，打开 `assets/res/scene/login.fire` 并预览。发布时选择 Web Mobile、横屏，起始场景设为 login。
4. 在主界面顶部打开「全服聊天」。普通和无痕窗口可模拟两个独立玩家。

默认 API 地址为 `http://127.0.0.1:18080/api/v1`。在 [CloudCommand.ts](assets/scripts/app/net/CloudCommand.ts) 修改 `apiBase` 后重新构建。WebSocket 地址随 API 地址切换。真机需使用手机可访问的地址。

## 开发与测试

使用 Node.js 18 或更新版本，在项目根目录执行以下命令。测试包含客户端类型检查、游戏接口和聊天会话模拟。

```sh
npm ci
npm test
```

- `assets/res/scene` 包含登录、主界面和战斗场景。提交 Creator 资源时保留对应的 `.meta` 文件。
- `assets/scripts/app` 包含游戏逻辑、网络请求和聊天界面。
- `assets/resources` 包含运行所需的资源和 JSON 数据表，`excel` 保存对应的表格源文件。
- `settings/builder.json` 为本机构建配置。发布用的加密密钥、私有插件及旧 CloudBase 配置均不入库。

## 来源与许可

本项目延续 [mltpig/tatatata3](https://github.com/mltpig/tatatata3)。TAF 项目新增的原创代码采用 [MIT 许可](LICENSE)，包括 Due 接入、全服聊天及配套测试。原有代码、引擎声明、第三方组件、字体、音频、美术及数据表的权利归各自权利人所有，本许可不改变这些内容的授权范围。

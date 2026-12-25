# 墨渡 · 从开始到开战

[打开本机可点的九图对比](http://127.0.0.1:18379/#overview) 或查看 [九张画面对照](shots/overview.jpg)。行对应三种方案，列依次为开始页、主页和开战前的布阵。浏览器顶栏只用于比较方案。

| 方案 | 从开始到开战 | 适合的情况 |
| --- | --- | --- |
| [A 推荐开局](http://127.0.0.1:18379/#a-start) | 开始游戏 → 进入关卡 → 开始第 1 波 | 第一次玩，先明确守什么。默认帮玩家布好两人，可拖动、撤销 |
| [B 地图选关](http://127.0.0.1:18379/#b-start) | 开始游戏 → 点选渡口 → 去布阵 → 拖入侠客或自动布阵 → 开始第 1 波 | 经常切换关卡。九个地标可点，默认选第一关 |
| [C 棋盘主页](http://127.0.0.1:18379/#c-start) | 开始游戏 → 拖入侠客或自动布阵 → 开始第 1 波 | 想尽快动手的玩家。主页就是战场，底栏选人，左上角换关 |

## 如何比较

- 方向键左右换方案、上下换页面。可按 A、B、C，或点屏幕上方按钮。不同方案共用本次选中的队伍和关卡，每次换方案都会重新布阵。
- 三版用同一份独立 Web Mobile 调试构建。演示从普通规则的第一关芦灯渡开始，默认四人是沈照红、白凝霜、祝飞焰、顾雁行。初始 160 两，前两位各 60 两，由游戏的 BrushWorkshop 计算。开战调用实际 march 流程，此后沿用现有游戏 HUD。右下角“返回选稿”回到当前方案。
- 选稿仅覆盖开始到第一波。这里直接进入本地离线体验，跳过登录、真实存档进度和续局，未改动生产工程的入口或战斗逻辑。浏览器使用单独端口，试玩数据同正式版本分开。界面上的文字和按钮可交互，九图总览使用浏览器截图。
- 选稿阶段没有做原生设备、在线服务和通关验证。三版均已在桌面 Chrome 跑到第一波，另以 667×375 触摸模拟检查换队员、试炼切换、地标、拖放、撤销、已上阵侠客详情和返回。844×390、1366×768、1792×828 检查总览和地图控件边界。九张主线地图另逐一验证 A 的推荐布阵，均上阵两人并余 40 两。

## 美术与构建

- 本次 imagegen 生成的无字原图保存在 [夜渡](art/harbor.png)、[九渡图](art/atlas.png)、[影戏开场](art/performance.png)。画面在浏览器按用途降低饱和度并留出操作区。A 的渡船对应关卡守护目标，B 的地标与关卡一一对应，C 保留皮影人物在开场，进入后直接操作棋盘。
- 其余原图均来自本项目。A 开场取自 `assets/resources/inkStage/login.jpg`，B 开场取自 `docs/modu/lantern/mist-ui/img/a.png`。章节小图、灯、图标及两款字体取自 `assets/resources/inkStage`，侠客头像取自 `assets/resources/icon/hero`。见 [字体许可](art/OFL.txt)。
- `serve.cjs` 仅监听本机回环地址，把 `/play/` 映射到已有的 Cocos Creator 2.4.6 Web Mobile 调试构建副本。需包含 BrushScene、BrushWorkshop、BrushSchools 和离线入口。实测构建的 `assets/main/index.js` SHA-256 为 `ee8312d61571d857314cd3dece327db63fdd6322d54c6680783d1f8927638024`。本目录不含游戏构建副本。
- 从仓库根运行 `node docs/modu/lantern/playflow/serve.cjs /path/to/web-mobile`。端口默认 18379，可通过环境变量 `FLOW_PORT` 调整。服务启动后，安装了 Chrome 和 playwright-core 的环境可用 `node docs/modu/lantern/playflow/render.cjs --overview` 重拍所有截图，`node docs/modu/lantern/playflow/check.cjs` 重跑触摸与边界检查。


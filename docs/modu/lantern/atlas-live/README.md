# 墨渡 · 九渡地图与棋盘布阵

按选稿中的 B 开场、B 主页、C 布阵接入 Creator 客户端。[打开本次 Web Mobile 构建](http://127.0.0.1:18381/)。

| 画面 | 操作 |
| --- | --- |
| [开场](check/start.jpg) | 点「开始游戏」。断网可离线进入，保留原离线确认与重试。 |
| [九渡地图](check/home.jpg) | 点地标切换主线，点头像换人，再点「去布阵」。点关名查看详情，试炼与固定阵位保留原入口。 |
| [开战前](check/board.jpg) | 头像拖到路边，或点头像再点战场。也可点「自动布阵」。 |
| [推荐位置](check/placed.jpg) | 拖动已上阵的侠客换位，点侠客选择升级，确认后点「开始第 1 波」。 |
| [实战](check/wave.jpg) | 战斗界面与原战斗规则沿用当前工程。 |

小屏实测截图包括 [667 × 375 的布阵](check/667-placed.jpg) 和 [844 × 390 的地图](check/844-home.jpg)。

## 工程变更

- `assets/resources/inkStage/login.jpg` 和 `theatreHome.jpg` 保留原 UUID，使用已选 B 版的 [松桥影戏](../playflow/art/pine.png) 与 [九渡地图](../playflow/art/atlas.png)。`backgrounds.cjs` 只导出无字美术层，原图 1774 × 887。`docs/modu/stage/inventory.json` 已更新来源。
- `LoginScene` 保留网络初始化、更新、失败重试和离线入口。`MainScene`、`FerryMap` 负责地图、九个落点和更多菜单。金币、碎片、图鉴、聊天与设置放在「更多」。`BrushBook` 接收地图选中的队伍，保留规则、船票、点睛、试炼及经典关卡。
- `AtlasUi` 提供真实控件和共用换人页。`BrushScene`、`BrushAtelier` 将布阵视野和触摸换算统一到战场节点，保留原招募、升级、撤销、补灯及中途布阵。第一波前换人会重新布阵，返回地图使用内存里的临时队伍，正式记录仍在开战时写入。
- 保留布阵底栏的「一键开战」快捷操作。原来的路线颜色图例移入「玩法」。地图上的「去布阵」不经过二级选关页。
- 与工程中的其他未提交改动一起构建，包括现有角色、战斗表现、点睛、战场、关卡、战斗界面及移除打击音效的更新。构建目录为独立临时副本，未覆盖主工程 build 或已交付的压缩包。

## 验证

在安装了 Chrome 和 playwright-core 的环境里，从项目根目录执行下列命令。`BRUSH_URL` 指向此次 Cocos Creator 2.4.6 的 Web Mobile 调试构建。

```sh
export BRUSH_URL=http://127.0.0.1:18381/
npm test
BRUSH_OUT=/tmp/modu-map-offline node docs/modu/lantern/atlas-live/game.cjs
FLOW_ONLINE=1 BRUSH_OUT=/tmp/modu-map-online node docs/modu/lantern/atlas-live/game.cjs
node test/atelier.cjs
node test/last-light-product.cjs
node test/river-passage.cjs
node test/hud-shift.cjs
node test/brush-book.cjs
node test/hero-identity-web.cjs
node test/last-light-audio.cjs
```

`game.cjs` 默认通过浏览器拦截外部访问验证断网流程。联网测试连接项目本机接口，使用独立浏览器上下文。测试点击九个地图点位、换人、返回选关、拖动、换位、升级、撤销和第一波。`test/atelier.cjs` 使用战场空间投影触摸点，在玩法面板检查路线图例、船灯和首领进度。

屏幕检查使用 Chrome 触摸模拟，没有测试原生 iOS、Android 包或正式外服。各关卡均可在地图选中，未逐关打完全部 18 波。

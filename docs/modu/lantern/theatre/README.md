# 墨渡 · 影戏与雾山

[逐关实机截图与界面](index.html) · [九卷总览](nine.jpg) · [芦灯渡实战](check/1440-battle.jpg) · [小屏主页](check/667-home.jpg) · [获得奖励](check/offer.png)

2026 年 12 月 20 日，Creator 2.4.6，Web Mobile，Chrome 触屏模拟。

主页沿用玩家选择的 C「影戏」构图。皮影戏幕和投影只在菜单出现，主按钮、选关、固定阵位、更多和聊天均为真实节点。角色名与收集进度放在「更多」里，聊天保留未读角标。战斗保留左侧选侠客、右侧操作、上下显示战况的格局。共享工程同步精简了战斗系统，移除了原稿中的笔力、拉线、格挡和换装开关。界面跟随现有玩法，右侧对应放招模式、移动、战况或武学、帮助。

## 战场

远山轮廓和云带留在上缘，枝叶和岩石收至边角，中心保留连续、低反差的水面。九张无字场景没有烘焙格子、单位、血条或路径。网格始终采用真实地图的道路与可布阵点去重生成。自由模式中仍可在战况页切换素宣。两岸均有入口时镜头居中，只有左岸进怪时给左侧城门留余量。缩放与平移作用于整个战场，触控与格子保持一致。

| 章节 | 新图原件 | 实战 |
| --- | --- | --- |
| 芦灯渡 | [松影青江](river/jade.png) | [第 1 卷](check/river-1.jpg) |
| 走马堤 | [秋堤黄昏](river/ochre.png) | [第 2 卷](check/river-2.jpg) |
| 回声闸 | [冰湖雪岭](river/ice.png) | [第 3 卷](check/river-3.jpg) |
| 寄书滩 | [烟霞枫滩](river/letter.png) | [第 4 卷](check/river-4.jpg) |
| 双生埠 | [双岸柳桥](river/bridge.png) | [第 5 卷](check/river-5.jpg) |
| 无名津 | [暮云紫岫](river/dusk.png) | [第 6 卷](check/river-6.jpg) |
| 夜灯浦 | [月夜渔火](river/night.png) | [第 7 卷](check/river-7.jpg) |
| 青崖涧 | [青崖悬瀑](river/blue.png) | [第 8 卷](check/river-8.jpg) |
| 孤灯城 | [金霞山城](river/citadel.png) | [第 9 卷](check/river-9.jpg) |

## 接入与复核

- [原图提示词](river/prompts.json) 和 [手绘控件图集](../choices/art/prompts.json) 对应本次原创生成的场景与 UI。[资源记录](frames.json) 列出 55 个纹理路径、来源、裁切范围、尺寸与 UUID。[打包工具](pack.cjs) 在项目根目录通过 Node 与 sharp 运行，保留原资源 UUID。新增图片只放在 assets/resources/inkStage 下。旧 inkScroll/passage1 至 passage9 文件留存供历史版本查阅，现版通过 BrushUi 或 BrushScene 切换到 inkStage 内同名的新场景。theatreRiver 是菜单戏幕，未用于实战。
- 主场景修改 main.fire、MainScene、WorldChat。二级界面修改 BrushBook、BrushSheets、PlayLayer 和对应界面预制体。选人、招募、战斗侧栏与图鉴统一使用原有 icon/hero 头像。四位首发的替代图及其生成和加载逻辑已移除。战斗调整 BrushScene、BrushUi、BrushHud 和 BrushAtelier。这次调整没有改动战斗数值、地图数据和网络协议。
- 在隔离副本中同步含未提交修改的 assets、settings、packages 和构建所需工程文件。使用 builder.example.json 生成副本中的构建设置。构建包含同期的战斗精简、单位造型、数值与登录流程改动。主工程目录没有运行 Creator。
- 本地 Web Mobile 服务地址通过 BRUSH_URL 传给 [界面回归](play.cjs) 和 [九卷回归](chapters.cjs)。测试使用离线玩家，在 Chrome 中以 1440 × 720、1280 × 720、844 × 390 和 667 × 375 验证首页进战、自动布阵、移动、暂停、背景切换和网格。额外运行 npm test、npm run test:pixel:web、test/hud-shift.cjs、test/reward-pages.cjs 和 docs/modu/lantern/silk/check.cjs。截图在 check 下。
- 范围不含 iOS 或 Android 原生设备、外部网络联机压测，也没有逐波通关全部难度。九卷画面取自开场，结算与河灯页使用工程的奖励回归场景。

## 头像与静音复核

- `docs/modu/lantern/silk/check.cjs` 核对备战、招募和战斗侧栏的四个原头像 SpriteFrame UUID。
- 完整客户端已移除旧音效接口、占位调用、音量滑杆和 118 条技能记录中的音效字段。重新导表时，`scripts/merge-modu-text.cjs` 会剔除原始归档中的旧音效列。同期工程也移除了配乐模块和音乐资源。
- `test/last-light-audio.cjs` 在登录、战斗、重试、失败、获胜、设置和经典模式中验证了音频资源、音频请求和播放调用均为零。设计归档及历史录像未打入客户端。

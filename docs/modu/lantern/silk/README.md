# 墨渡 · 绢本设色

2026-12-20 · Cocos Creator 2.4.6 · Web Mobile

![实际运行的主页](check/1440-home.png)

[离线登录](check/667-login.png) · [模拟重连](check/844-online-mock.png) · [小屏主页](check/667-home.png) · [宽屏主页](check/844-home.png) · [更多](check/1440-more.png) · [设置](check/667-playLayer.png)

[主线九卷](check/844-chapters.png) · [试炼](check/844-trials.png) · [图鉴](check/1440-collection.png) · [备战](check/1440-plan.png) · [选侠客](check/667-roster.png) · [布阵](check/1440-setup.png)

[实战](check/1440-battle.png) · [素宣和网格](check/1440-grid.png) · [战斗帮助](check/1440-help.png) · [三选一](check/rewards-1280-offer.png) · [通关](check/rewards-1280-win.png) · [失败](check/rewards-844-loss.png)

## 界面与战场

主页用一盏朱灯和月下渡船衬托皮影剪形，船夫独自撑篙。船、灯、异影分开运动。右侧绢纸上写当前关卡、真实通关数和防守目标，点红色笔触进入备战。执笔使用固定阵位，底栏用淡金花纹区分四个入口，奖励和设置仍在「更多」。

选关和结算共用九张独立剪影，按实际卷次取图。胜负界面把战绩行与插图分开。战斗栏使用连续深青底和细金线，数值直接排在底纹上，按钮保留明显的轮廓。人物、战斗栏内的侠客头像、敌人、技能动画和默认战场仍沿用像素美术，侠客换装及切换素宣网格的功能保留。

## 美术、字体与引用

内置 imagegen 生成原画。[完整提示词](prompts.json)、[图集切分脚本](pack.cjs)、[逐图来源和 UUID](sprites.json) 与 [工程清单](../../stage/inventory.json) 随项目保存。

| 素材 | 去向 |
| --- | --- |
| [登录](prologue.png)、[月下渡口](twilight.png)、[夜幕](curtain.png) | 登录、主页、过场、更新页与菜单背景 |
| [舟与灯](skiff.png)、[仙鹤绢纸](ticket.png) | 船夫剪影及分离的船灯、独立章节底牌 |
| [九卷](chapters.png) | inkStage/leaf1 至 leaf9，选关和结算复用 |
| [绢面](buttons.png)、[入口](signs.png)、[操作](marks.png) | 九宫格、战斗栏、导航、货币、技能按钮图案 |
| [原项目 AI 图集](../atlas.tsv) | 复用纸上印章、反射、笔触和经典关卡图标等高清切片 |

本轮导入 117 张贴图。69 张位于 [inkStage](../../../../assets/resources/inkStage)，其余 48 张位于 [icon](../../../../assets/resources/icon) 的 big、common、fight 子目录。已有路径沿用纹理和精灵 UUID，新图拥有独立的 .meta。旧像素控件与字体保留源文件，场景及预制体不再引用。BrushUi 将界面贴图指向 inkStage，战斗头像单独从 pixelUi 读取。战斗关卡、地图路径、角色数据、数值、联网、存档没有在本轮改写。

界面采用 [霞鹜文楷 Medium 1.530](https://github.com/lxgw/LxgwWenKai/releases/tag/v1.530) 的 1,546 字符子集，改名为 Ferry Kai。题字沿用墨渡手书，昵称和聊天保留系统字体。附 [OFL 授权](font/OFL.txt)、[来源校验值](font/source.json) 和 [子集脚本](font/subset.py)。在工程根目录使用 Node 和 sharp 0.33.5 运行 `node docs/modu/lantern/silk/pack.cjs` 可重新切图。界面新增文字后可用 fontTools 运行 `python3 docs/modu/lantern/silk/font/subset.py /path/to/LXGWWenKai-Medium.ttf`。

## 实测

独立副本包含构建时工作区的未提交代码及素材，包括并行更新的 InkTheatre、InkRepertoire 和 SmithRoster。只在副本中设置构建参数和启动 Creator。Web Mobile 用 Chrome 模拟触屏，离线操作使用独立浏览器上下文。

- [npm test](check/suite.log) 通过，包含 TypeScript、UUID、地图、数值、启动与网络模拟。
- [界面引用检查](check.cjs) 和 [运行日志](check/interface.log) 覆盖 117 张图的尺寸、采样和精灵引用。浏览器内运行时，选关 42 个、备战 32 个、布阵 32 个及实战栏 27 个文字控件均加载文楷。主页有 19 个，另外三个为题字、昵称和聊天。复测时把 BRUSH_URL 指向 Web Mobile 静态服务，在能加载 playwright-core 的环境下运行 `node docs/modu/lantern/silk/check.cjs`。
- [热区与文字](check/controls.jsonl) 在 667×375、844×390、1440×720 上测试登录、离线、主页、聊天、图鉴、执笔、开始守渡和战中换纸。另测 1280×720 通关、844×390 失败重试以及 1024×768 试炼结算。
- [布阵与战斗](check/field.log) 和 [格挡](check/parry.jsonl) 在最后更新九卷小图和结算排版前完成。覆盖 18 个滚动列表、移动、收线、格挡，以及 36 组地图模式与 180 个入口。地图脚本在临时副本中按 SmithRoster.released.length 等待当前名单加载，原脚本的等待条件是固定 32 人。最后一次构建再次跑过选关、备战、开战、素宣和胜负结算。

没有测试原生手机或正式在线服务。

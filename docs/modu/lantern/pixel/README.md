# 墨渡 · 皮影塔防

2026-12-19 · Cocos Creator 2.4.6 · Web Mobile

![运行中的主页](check/1440-home.png)

点 **开始守渡 → 自由布阵 → 自动布阵 → 开战**。船灯要守住 18 波。执笔使用固定阵位。奖励和设置在底栏的「更多」里。

[小屏](check/667-home.png) · [宽屏](check/844-home.png) · [登录](check/667-login.png) · [重连成功的模拟结果](check/844-online-mock.png) · [更多](check/1440-more.png) · [设置](check/667-playLayer.png) · [聊天](check/1440-chat.png) · [帮助](check/1440-guide.png)

[图鉴](check/1440-collection.png) · [经典选关](check/667-mapBtn.png) · [出战准备](check/1440-plan.png) · [默认战斗](check/1440-battle.png) · [素宣和格子](check/1440-grid.png)

## 信息层级

- 登录标明「皮影塔防」。断线时在按钮上方显示原因，突出「离线进入」。重连恢复后突出「进入游戏」。两次切换都保持按钮位置和原有确认流程。
- 主页减去双凤门楼、挂绳、独立的执笔吊牌和重复的底栏边框。保留夜渡的月、灯、单人撑篙和水下异影。船、灯与倒影分别驱动。关名、进度、波数与侠客总数从游戏数据取得。
- 主操作用朱红色，执笔用青色。设置和奖励共用次级菜单。聊天和常用入口共用一条底栏。按钮保留原热区逻辑，点击红色区域和整张关卡牌都可进备战。
- 图鉴、经典选关、排行榜、奖励及灯市共用暗色戏幕。表单和经典战斗复用同系列的九宫格。正文、人名和聊天沿用完整字库，界面短字使用像素字，墨渡题字保留书法。
- 当前并行玩法版本的九卷战斗默认用像素山水。自由布阵战斗可切换素宣并显示格子。这里没有更改战斗路线、格子开关、角色开放名单、波次、存档或网络协议。

## 素材与工程

内置 imagegen 绘制。完整 [提示词](prompts.json) 及 [切分和导入脚本](pack.cjs) 随图保存。运行时只读取打包后素材。所有文字、按键和数字由客户端渲染。

| 来源 | 在客户端中的用途 |
| --- | --- |
| [port](port.png) → [mist](mist.png) | 第二版清除船后方的深色房屋带，让皮影落在灯光中。用于主页、过场和更新，复用 inkStage/loadScene.jpg |
| [intro](intro.png) | 以项目的 pixelUi/prologue.png 为编辑底稿，重画无金属扣的肘膝。登录引用 inkStage/login.jpg |
| [props](props.png) | 船夫、独舟、影面、水中倒影、灯、印。试作的双凤牌保存在 bill.png，主页已停用 |
| [wings](wings.png) | icon/big 的戏幕和健康提示底幕 |
| [icons](icons.png) · [tools](tools.png) · [stats](stats.png) | 灯笼、傩面、书、折扇、聊天、资源、职业、状态及战斗属性 |
| [上版 AI 图集](../atlas.tsv) 及项目 pixelUi | 经典关卡插画、细挂绳、印框及九宫格 |

[逐图清单](sprites.json) 列出 94 张输出图的路径、图集位置、像素尺寸与精灵 UUID，包含 47 张 inkStage、2 张 icon/big、32 张 icon/common 和 13 张 icon/fight。沿用旧 UUID 的资源原地替换，新增 routeLamp、brushNib 及 FerryPixel 字体。源文件见 [inkStage](../../../../assets/resources/inkStage) 及 [icon](../../../../assets/resources/icon)。在项目根目录用 Node 与 sharp 0.33.5 运行 `node docs/modu/lantern/pixel/pack.cjs` 可重新切图。保留近邻采样及透明通道，关闭这些贴图的自动打包。

界面字体使用 [Fusion Pixel Font 12px zh-Hans 2026.11.10](https://github.com/TakWolf/fusion-pixel-font/releases/tag/2026.11.10) 子集，改名为 Ferry Pixel。附 [原始包与校验值](font/source.json)、[SIL OFL](font/OFL.txt)、[随包字体授权](font/LICENSES) 和 [子集脚本](font/subset.py)。需要扩字时在项目根目录用安装了 fontTools 的 Python 运行 `python3 docs/modu/lantern/pixel/font/subset.py /path/to/fusion-pixel-12px-monospaced-zh_hans.ttf.woff`。目前覆盖 260 个界面字符。

## 实测范围

使用包含工作区未提交文件的独立副本，在副本设置构建参数并输出 Web Mobile。构建包含同期 SmithRoster、SmithFrames、InkTide、InkRepertoire、HeroStyle、BrushUi 与 BrushHud 的改动。主界面当时显示可用侠客 4/19，现有数据测试仍覆盖完整表的 32 人。

- [npm test](check/unit.log) 通过。含 TypeScript、存档相关逻辑、界面 UUID、启动、战斗及网络模拟检查。
- [触屏脚本](check.cjs) 与 [实际文案和热区检查](check/controls.jsonl) 覆盖 667×375、844×390 和 1440×720。检查重试、离线进入、底栏、图鉴、执笔、红色开始按钮、布阵、开战和战中素宣网格。844 宽度额外模拟连续失败与重连，检查高亮互换且按钮位置不变。
- [菜单路径](../actions.cjs) 在 667 和 1440 两种宽度通过。[菜单和列表记录](check/menus.log) 包含经典阵容与 18 个列表回收。离线改名的旧独立脚本跳过「更多」，在临时副本补上这一步后通过。原测试未改动。
- [36 种战场组合](check/passages.log) 在登录提示最后调整前通过，合计 180 个入口。使用同一版本战斗代码，临时测试副本把等待 32 位角色改为等待 SmithRoster.released.length，未改玩法或测试判定。未测试原生设备或真实在线服务。

本地预览启动后，设置 BRUSH_URL 指向构建地址，在已安装 Chrome 和 playwright-core 的环境中运行 `node docs/modu/lantern/pixel/check.cjs`。ACTION_OUT 可指定截图目录。

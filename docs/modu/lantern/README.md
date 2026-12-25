# 墨渡 · 客户端界面

当前版本见 [12 月 20 日绢本设色界面与触屏实测](silk/README.md)。[12 月 19 日的像素界面](pixel/README.md)保留作对照。

## 早期版本 · 水墨点染与皮影剪形

2026-12-18 · Cocos Creator 2.4.6 · Web Mobile

![主界面入口和功能说明](check/actions-home.png)

[新手帮助](check/actions-guide.png) · [更多菜单](check/actions-more.png) · [出战准备](check/actions-plan.png) · [技能选择](check/actions-skills.png) · [战斗帮助](check/actions-help.png)

第一次玩可以依次点 **开始守渡 → 自由布阵 → 自动布阵 → 开战**。保护船灯，打完 18 波。自动布阵会花银两招人，开战前点「撤销」可以退回。

## 从画面到操作

主界面用河岸、朱日与远山点染纸色。船夫独自撑船，船头留空，船灯悬在篷下，墨祟藏在水下。船、灯和倒影分开运动。主页单独使用 [loneFerry 原稿](loneFerry.png)，已移除女剑侠、剑和长飘带，补全船头栏杆。过场与聊天仍用原图。底栏用灯笼、傩面、书卷和折扇表示四个入口。图案、标题、数值和热区各自独立。

登录页与船上人物采用连续墨线，肩、肘、腕和膝踝由衣纹连接，袖口与衣摆留出飞白。[手臂细节](check/arm.png)取自实际的 login.jpg。选关页也重绘了提灯人、奔马、衔书鹤和撑船人。关节处的铜扣和牵线已移除。回声闸与双生埠继续使用原插画。

[MainScene](../../../assets/scripts/app/module/main/MainScene.ts) 保留 7 个常驻入口。顶部显示玩家名、解锁人数、金币与灵魂碎片。右侧影灯显示当前关卡和通关进度。

| 位置 | 点击后 |
| --- | --- |
| 开始守渡 | 进入当前关卡。可以换侠客、技能和本局规则，再自由布阵 |
| 执笔 | 用固定阵位布阵，也能单独练习拉线 |
| 主线、入影 | 分别选故事关卡、特殊试炼。右下角可进经典模式 |
| 图鉴 | 升级侠客，查看两套秘籍、至宝和敌人资料 |
| 更多 | 领奖、兑换残影、查看任务和排行、打开新手帮助或游戏设置 |
| 左下角[聊天](../../../assets/scripts/app/module/main/WorldChat.ts) | 预览最近一条消息，展开查看完整聊天。保留未读、重连、输入和离线提示 |

## 战斗中怎么操作

点右下角「帮助」暂停战斗。页面按本局选中的技能、自动放招状态和拉线效果显示操作说明。

![按钮与操作对照](check/actions-help.png)

| 按钮 | 用法 |
| --- | --- |
| 拉线拦敌、收线 | 点一下自动拉线，或从侠客身上拖出一条线。敌人被拦住后，4 秒内点收线 |
| 落影、移分身 | 点地面召唤分身，再点可以移动分身 |
| 移动 | 选侠客，再点新位置。每波一次 |
| 提前出怪 | 让下一波提前进场，换取额外银两。两波敌人会同时进攻 |
| 画墙拦敌、范围定身等技能 | 先选技能，再按底部提示点地面或拖动。按钮下方显示笔力消耗 |
| 自动放招、手动放招 | 点按切换。手动时先点已蓄满的头像，再选攻击目标 |
| 归灯、战况 | 船灯受损后，点左上角的灯看回放。点战况查看已选专精、武学和秘宝 |
| 练习本波、重玩本关 | 前者使用波初阵容练习，不记战绩。后者从第一波重新开始 |

经典关卡的「普通」「特殊」决定关卡类型，「秘籍一」「秘籍二」决定可用的秘籍。河灯选奖可换一批，跳过可多换 3 次。

## 素宣与格线

下方记录素宣版本。同期的新版守渡、入影加入了背景开关。打开战斗帮助，点「换素宣背景」可恢复下图的纸面和格子对比度。

![芦灯渡开战后，格子留在侠客与墨祟下方](check/grid-battle.png)

[布阵](check/plain-rivers.png) · [小屏守渡](check/grid-667.png) · [入影](check/grid-trial.png) · [执笔](check/plain-brush.png) · [经典守渡](check/plain-guard.png) · [经典入影](check/plain-special.png) · [守灯回看](check/plain-replay.png) · [寄书滩技能就绪](check/plain-qi.png)

[战斗场景](../../../assets/res/scene/pve.fire) 的 gameBg 直接引用[素宣](plainXuan.png)的压缩图。守渡、入影、执笔、经典关卡和[守灯回看](../../../assets/scripts/app/module/pve/BrushDiary.ts)共用浅米色纸面。实战已移除山水、太极水印、画框、题诗、飘叶与背景视差。旧图保留给选卷、卡面等界面。

[InkScroll](../../../assets/scripts/app/module/pve/InkScroll.ts) 将格子和布阵朱印分层。所有战斗从布阵到开战都保留 75 × 75 格子，开战只收起布阵朱印。路格不透明度为 54/255，阵位为 98/255。新版守渡、入影仍可自由放置侠客，执笔和经典关卡沿用原阵位。地图、路线、波次与射程沿用工程数据。满能量继续用[透明气流](../scroll/qi/README.md)。

## 图像与原路径

本目录顶层 25 张 PNG 是 imagegen 原创源稿。客户端只加载切片和压缩后的图。原始游戏截图用于分析色彩、构图和操作位置。静态表、单位、技能、头像和打包交付原件未纳入这轮界面修改。

[切图表](atlas.tsv) 按左上角起算，列出源图、切片编号、裁切矩形、运行路径、尺寸和子帧 UUID。共 126 个输出，其中 122 个也列在[界面清单](../stage/inventory.json)中，另 4 个是 inkScroll/bank7–9 和 pavilion。[场景引用表](../stage/bindings.tsv) 扫描 6 个场景、76 个预制体。原路径保留 UUID，新增界面素材在 assets/resources/inkStage。

| 源图 | 运行去向 |
| --- | --- |
| plainXuan | inkStage/plainXuan.jpg。场景直接绑定，回看经 BrushUi 加载。单独打包用 `node docs/modu/scroll/pack.cjs --paper-only`，依赖 sharp |
| splash、river、reeds、wings | login、shore、loadScene、公共菜单与选卷外幕 |
| loneFerry、inkFerry、passage | 主页 ferryHull 绑定 homeFerry。过场与聊天的 boat 以及兼容图 taptapcn 来自 inkFerry。passage 仅取下半幅 reflection |
| arch、marks、brushIcons、circles | 影灯、通用标题、印章、底栏与货币。旧的五张墨签保留原路径，已从主页解绑 |
| skins、paints、paper、rig、hangers | 弹窗、按钮九宫格、卡面、题字衬底、提钱与皮影装饰 |
| icons、tools、crests | icon/common、icon/fight、icon/big 旧路径，保留职业、属性和提示引用 |
| inkFigures、vignettes、silkA 至 silkC | inkFigures 取第 1、2、4、6 格，vignettes 取第 3、5 格，分别写入对应的 crossing 插画。bank1–9 选卷插画用[纸幕打包脚本](../scroll/pack.cjs)按三行切分 |

首轮[场景与字体记录](../stage/README.md)保留原图盘点及字体选择。沿用五字标题字体 MoDuBrush 和此前的数字字形。普通文本使用楷体并允许平台回退。

## 验证

按钮文案版在 `/private/tmp/modu-actions.IaMToD/ta` 独立构建 Web Mobile。副本包含同期更新的招募、移动、布阵、奖励和背景开关。此轮使用原有美术、控件与事件，更新登录和首页两个场景、17 个界面预制体及运行时文字。

通过 npm test 和 [按钮触屏测试](actions.cjs)。在 667 × 375、1440 × 720 用离线账号点过首页、主线、试炼、固定阵位、技能选择、自动布阵、开战、帮助及拉线收线。667 × 375 另检查更多菜单、升级入口、两套秘籍、经典关卡切换和新手说明的文字边界。复测了移动、两种专精、奖励、结算、练习和回放。未测真实设备、联网领奖与外部跳转。

素宣版复制当时未提交的客户端工程到 `/private/tmp/xuan.IyZCzj/ta`，含并行开发的 BrushScene、BrushBook、BrushAtelier、BrushWorkshop、BrushTerrain、BrushDiary、BrushHarbor 与侠客、敌人、特效。Creator 2.4.6 构建到同级 final-build/web-mobile，再同步到本地预览目录。npm test 通过，核对了 126 个导出图的尺寸与子帧 UUID。

格子常显版使用当时未提交的工程副本 `/private/tmp/modu-grid.4ZxI40/ta`，包含同期更新的固定路线和招募界面。Creator 2.4.6 Web Mobile 构建、npm test 和 Chrome 离线触屏模拟通过。[经典模式 15 关](check/stages.json)由[地图测试](../scroll/check.cjs)检查开战后的格子数量和可见性。[新版守渡、入影与执笔 36 种组合](check/brush-paper.json)由[战斗测试](../scroll/plain-check.cjs)轮换 667 × 375、1280 × 720、1600 × 720，首批出怪后逐格核对坐标、数量、尺寸和贴图。另复测触屏招募、拖动、撤销、开战、技能气流和跨波整备。未将全部关卡打至结算，未测真机和线上服务。

## 先前的界面验证

精简主页的独立工程位于 `/private/tmp/lamp.6DPxx8/homeproject`，包含同一工作区并行接入的 BrushBook、BrushScene 与 BrushHud。Creator 2.4.6 Web Mobile 构建到 homebuild/web-mobile。npm test 和 [Chrome 触屏验证](check.cjs) 通过后，同步到预览目录 output/web-mobile。常驻按钮由脚本枚举。点击影灯上部可以收起已打开的「更多」，不会打开难度选择。

另在 [667 × 375](check/667-brush.png)、844 × 390 和 [1600 × 720](check/1600-brush.png) 分别点按「执笔」文字、竖签中心和毛笔图标，验证各触发一次事件，打开选卷页并返回。最小屏幕上的实际热区约 55 × 110 像素，与守渡热区分离。此处只验证执笔入口和返回。

主页独舟版使用 homeFerry，过场仍引用 boat。精简主页前已复查登录、原船和倒影的文件校验值。原角色图鉴的图集测试已在后续版本通过。

人物笔绘修订沿用独立工程副本，先生成 brush-output/web-mobile，再同步到本地预览目录。肩袖和膝踝的修订只涉及静态插图。选关标题和墨底上移 30 个设计单位，保留原点击区域。重新检查了 124 条切片坐标、输出尺寸及现有 UUID，并复跑 npm test 和三种分辨率的主流程。下表中的全地图、技能气流与射程为同版本战场的前轮记录。

以 79eda26 工作区未提交文件为输入，复制 assets、settings、packages 和 Creator 工程文件到独立目录 `/private/tmp/lamp.6DPxx8/ta`。仅在副本把 builder.example.json 复制成 settings/builder.json，构建到同级 output/web-mobile。包含并行更新的静态表、32 名侠客与 41 名敌人的 DragonBones、InkCast、InkBones、InkBlade、InkBreath、InkContact、InkFoley、InkStage、InkSurface、InkTide、InkWake 及相应图集。构建成功，保留 Creator 原有的资源目录自动图集与编辑器会话提示。

| 检查 | 结果 |
| --- | --- |
| npm test | TypeScript、服务端及聊天模拟、表合并、角色骨骼、界面 UUID 通过 |
| node scripts/modu-art-audit.cjs | 原界面与场景图片 75 条路径均有改动，无缺失。另核对子帧和引用 |
| [主界面与河灯](check.cjs) | Chrome 触屏模拟 1440 × 720、844 × 390、667 × 375。1440 拦截登录与时间请求并返回本地测试数据，其余模拟断网。三种宽度检查首页入口清单、菜单打开和外侧关闭、设置、守渡、挑战、开战和两次选牌。844 额外检查两组选关页签、四个图鉴分类、灯市、兑换、提示、聊天及离线任务和排行 |
| [全地图](../scroll/check.cjs) | 6 守渡、9 入影均验证地图入口、布阵、进战、出怪和隐藏操作。镜中客按开局抽出的地图记录 |
| [气流与格线](../scroll/qi/check.cjs) | 1280 × 720、844 × 390 验证格位中心、蓄满、出招和再次蓄满 |
| [战斗控件](../scroll/hud/check.cjs)与[拖动射程](../../../test/attack-range-web.cjs) | 844、667、812 宽度下检查暂停、变速、自动与收起。1280 和 844 宽度下检查实际拖动射程 |

复测时把 PLAY_URL、SCROLL_URL、HUD_URL、RANGE_URL 指到独立 Web Mobile 调试包所在的同一个本地 HTTP 根地址。Playwright 使用 Chrome 和临时用户目录。主流程用现有阵容与地图坐标调用游戏布阵接口，必要时在浏览器内补一次河灯以检查两种选牌，未改存档或游戏数值。

本轮未连接线上服务，未覆盖真实在线聊天、排行榜发奖、真机或原生平台。update 与 tiledMap 未列入原 Web Mobile 构建场景，保留静态检查。各平台的中文回退字体仍可能不同。

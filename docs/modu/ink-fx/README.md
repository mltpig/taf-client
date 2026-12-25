# 墨渡 · 战斗特效与秘籍图集

[四人网格实战](volley.png) · [二倍速战斗](battle.png) · [闻九章金甲落击](guardian.png) · [实测计数](evidence.json)

本页保留首轮验收记录。[第二轮动效与实战录像](../ink-strike/README.md) 补充 16 格、12 段合成音和开关测试。现用图集共 48 帧，清单和复验脚本随工程更新。

## 资源和引用

内置 imagegen 共生成七张原创透明源图。完整生成提示见 [prompts.json](source/prompts.json)。[逐图去向](mapping.json) 以 assets/resources 为根，旧路径即新图落地路径。[引用表](references.json) 记录 UUID、技能与增益表键、物品名、预制件、场景及路径加载点。源图按从左到右、从上到下编号，起点为 1。格号接在图名后，如 book112 表示 book1 的第 12 格。具名格由 mapping.json 顶部的 steel、spirit 数组定义。

| 源图 | 用途 |
| --- | --- |
| [steel](source/steel.png) · [spirit](source/spirit.png) | 4 × 4 各 16 件。弧光、箭羽、冰、墨点、兵甲、戟、光柱、瞄准圈、状态等。新图集 inkFx/stroke，独立 UUID，按帧名查找 |
| [book1](source/book1.png) · [book2](source/book2.png) | 各 5 × 5。rune1–25 和 rune26–35、38–46、48–53 |
| [book3](source/book3.png) · [book4](source/book4.png) | 5 × 5 的 rune1001–1025，4 × 4 的 rune54–56、1026–1030 及飞针、鹤、翼刃、江豚、灵珠、龙纹等 |
| [treasure](source/treasure.png) | 5 × 5。前 22 格为 rune101–122。余格提供飞燕、鱼与灯等素材 |

对照 79eda26，组内原有 180 张 PNG 全部同路径替换。另换了 heroGet.plist 的 gzip 内嵌贴图。装配脚本只读取新源图和旧布局数据，保留原图集的旋转裁切、帧序、九宫格、原路径及 UUID。旧序列以新素材的位移、转角、缩放、透明度和叠层制作，未逐帧单独生成。新增特效与角色共用场景坐标，不附加碰撞或伤害。

| 位置 | 覆盖与边界 |
| --- | --- |
| icon/rune | 105 图。四张秘籍表共 194 行使用 97 个图名，包含咒印复用。破浪诀、回澜珏、听风扇、叠浪经、引潮灯、照影面按实际 img 取图。防守商店盾牌 80001–80003 仍共用 rune1–3。原表未引用的 8、10、12、14、31、45、102、108 也已换图，未新增掉落。runeAtlas.pac 保留。图鉴、装备、河灯三选一、点睛、防守商店等 13 个动态引用点见引用表 |
| animation/bullet、buff、hitEffect、other | 23、26、22、1 张原序列图集，连同 plist/skillDrag 共 449 子帧。原表未直接指向的 100021b、100052b、100072b、110008b、30009bf 和加载转环仍保留，方便兼容。当前 Loading.ts 用节点呼吸动效 |
| animation/spine、particle | ball.png 原 18 个区域全部重装配，保留 ball.json 和 atlas 的绑定。fly_rune.png 及 heroGet.plist 贴图已替换，未找到活动场景直接引用，不强行新建触发入口 |
| plist/skillDrag | 6 帧供 DragOne、DragCircle、DragFan、DragSelf、DragRect、DragFull、DragLine 读取。保留径向填充、拉伸边界和输入判定 |
| animation/*.anim | 伤害数字由 FlyItem 按战斗时间直接驱动。普通与暴击分别绑定墨字、朱砂描金两套 BMFont，见[实机慢放](../brush/watch/damage.gif)。 |

## 实战接入

- ActorBase.addLaunchStart 接出手，BulletBase 和 BulletActor 在原弹体的 aniNode 上显示飞行图。剑弧、飞白和羽箭跟随实际角度与位置。100172 的六条射线沿用 LaunchLineActor 的原计算。100022 仅读取增益，100021 的刀光跟随实际普攻和范围触发。
- LaunchRandActor 标记本次发射是否为末发。100102 开扇，HurtRect 按原延时落冰，末发向上收束。100192 第一个实际选中目标演双柱、金甲和独立戟，其后按各自落点与判定时刻显示闪光及震地。发射、范围判定和扣血分开计数。目标丢失时沿用原取消逻辑。
- HurtDeal 在有效扣血后向受击者发出一次无参数 ink-hit，直接攻击附带的秘籍追伤共用一次本体反应。独立持续伤害、盾牌及领主失血另有接入。英雄的 changeHp 原本直接返回，零伤、治疗和纯增益不触发。暴击和致命击追加局部金光。没有全局震屏、停顿、伤害调用、额外随机选敌或时间修改。
- FightManager 预取图集。InkStage 按原弹道步长推进，暂停时保留状态。新增笔触节点池上限 96，密集时先省去部分拖尾与重叠爆点，原碰撞、事件及跳字数值独立。跳字沿用原字体、随机位置调用和回收上限，密集时错位缩小。清场销毁活跃笔触与跳字，退出释放图集引用并清池。

## 复验

在项目根目录运行。下面在独立目录安装辅助工具、复制含未提交变更的源码并构建，主工程无须导入或安装额外依赖。Chrome 需已安装。仅重做贴图时才在副本根目录执行 node docs/modu/ink-fx/pack.cjs，该命令会重写本组 PNG 和粒子内嵌图。

```sh
npm test
node test/modu.cjs
node scripts/modu-art-audit.cjs
work=$(mktemp -d)
work=$(cd "$work" && pwd -P)
mkdir "$work/ta"
npm install --prefix "$work" sharp@0.33.5 plist@3
export NODE_PATH="$work/node_modules"
node docs/modu/ink-fx/audit.cjs
python3 -m venv "$work/venv"
"$work/venv/bin/pip" install playwright
rsync -a assets settings packages project.json builder.example.json tsconfig.json jsconfig.json package.json "$work/ta/"
cp "$work/ta/builder.example.json" "$work/ta/settings/builder.json"
/Applications/CocosCreator.app/Contents/MacOS/CocosCreator --path "$work/ta" --build "platform=web-mobile;buildPath=$work/output;debug=true;md5Cache=false;sourceMaps=false"
python3 -m http.server 18671 --bind 127.0.0.1 --directory "$work/output/web-mobile" &
server=$!
"$work/venv/bin/python" docs/modu/ink-fx/check.py
kill "$server"
```

2026-12-17，Creator 2.4.6 Web Mobile 调试包，Chrome 1200 × 750。检查脚本使用隔离浏览器存储并拦截 API，进入离线模式，调用项目的加载、布阵、生成敌人和发射入口。首局在芦灯渡 60101 中额外放置 13 位 50003 验证密集命中，第二局在隔离内存中提供 10019 的测试解锁数据。使用实际表与引擎碰撞。最后将测试场景置于 ended 检查释放。截图和 evidence.json 会随复验刷新，随机选敌、打击次数和时机均可能变化。

- 记录样本中，85 次有效扣血、85 次无参数事件。首局 6 箭、10 次霜爆、1 次末发收束、2 次增益期间刀光、12 次子弹节点复用，笔触峰值 79。暂停 220 毫秒位置及笔触年龄保持不变，恢复后二倍速步长 0.03333 秒。退出主界面后活动列表、池和图集引用清空，再进战斗成功。
- 第二局金甲 15 次发射，1 次出将，14 个到达的范围各触发 2 次判定。判定次数与实际受伤人数无固定比例。关闭特效时的新增命中特效抑制、清场回收均通过。运行时加载 105 张物品帧、23 张弹体图集、26 张状态图集、22 张命中图集、32 枚笔触、6 帧指示及 1 个粒子文件。
- 类型检查、离线与聊天模拟测试、文案导表检查、图集尺寸和非空帧检查通过。构建提示 resources 中的自动图集会忽略过滤未使用资源参数，保留原项目设置。未做真机、低配帧时对照、逐件装备、全部关卡与变体实战或完整通关。测试直接调用施法入口，未覆盖所有拖拽手势、随机奖励分支及未挂载素材的屏幕表现。

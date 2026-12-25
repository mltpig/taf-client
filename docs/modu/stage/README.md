# 墨渡 · 场景与界面交付

当前版本见 [水墨点染与皮影剪形](../lantern/README.md)。[逐项清单](inventory.json) 已更新为 167 个文件，[引用表](bindings.tsv) 对应本次场景和预制体。下方保留 2026-12-17 首轮界面验收记录以及[第二轮手卷](../scroll/index.html)。Creator 2.4.6，基线 79eda26。

![渡口](check/844-main.png)
![画中实战](../scroll/check/04-battle.jpg)
![河灯三选一](check/667-pick.png)

## 文件与来源

首轮盘点 assets/resources 下本组 139 个文件、源图、纹理 UUID、子帧 UUID 及直接或动态引用。原 106 条路径逐一和 Git 基线比对，所有主 UUID 和子帧 UUID 保留。当时新增 [inkStage](../../../assets/resources/inkStage) 共 32 张图和 1 个标题字体。盘点 6 个场景与 76 个预制体，包括非本组单位和特效文件以便交叉检查。首轮改动涉及 6 场景、59 个界面预制体。其余复用共享资源、仅作容器或归其他组。

内置 imagegen 生成 15 张原创源图，使用 [完整提示词](prompts.json)。另采用上游 [ferry-login.png](../ferry-login.png) 无字候选。原始资源目录保持不动。按用途从新图中裁切、对齐、压缩、提取透明通道或字形轮廓。图集格号自左至右、从上往下，起始为 1。源图与截图仅供制作与复核，运行时不依赖 docs。

| 范围 | 已落地 | 工程入口 |
| --- | --- | --- |
| icon/common 41 图 | menus、jobs、frames、tiles 图集，另用舟、水岸作旧装饰位。按钮、红点、职业、说明、框体和勾选全部换图。按新图边饰调整九宫格 | commonAtlas.pac，界面与动态资源沿用原路径 |
| icon/fight 16 图 | combat、jobs、frames、tiles，攻击、暴击等八种属性徽章，四元素、沙漏、面板、进度 | fightAtlas.pac，战斗 HUD、图鉴、弹窗 |
| icon/big 5 图 | night 作菜单背景与健康说明底，旧启动标识路径换为灯和舟。原金环仅保留兼容资源 | 拖动与点选共用 AttackRange 绘制无填充细圈，按普通攻击技能的敌方索敌距离显示。健康说明在 update.fire 用 Label 重排 |
| map 11 图 | 亮格、木台和路面保留作加载失败时的后备，map_1 存日间渡口 | 10 个 TSX、14 个 TMX 保留坐标和路线。画卷加载完成后 MapView.hideTiles 关闭地图图层渲染 |
| font 2 图、2 份 FNT、1 个 TTF | [数字生成脚本](ink-digits.cjs)以斜笔字形绘制墨色普攻与朱砂描金暴击。字身 64 像素，每张图集 256×256。attributes 与 digits 轮廓替换 mplus_hzk_12.ttf 内容 | hurtAtlas.pac，FlyItem 的两套 BMFont。原 TTF 路径现在是 MoDuStats 小字库，只供 heroItem 序号与 flyAttr 的 12 种属性、正负数和小数 |
| inkStage | shore、boat、tickets、menus、frames，places 六张选关插画，calligraphy 提取为 MoDuBrush.ttf | 主界面舟、倒影、船灯分别运动。守渡和入影用独立按钮。标题字库仅有墨渡守入影五字，其他界面使用系统楷体及平台中文回退。MapPoint 依 index 取 crossing1–6，InkScroll 按实际地图取 bank1–9。WorldChat 异步取面板 |

本组 75 张既有位图均在原路径更新。清单中空引用表示未在场景、预制体或已识别的动态加载中找到活跃入口。包括 icon/big 的 taptap、taptapcn，icon/common 的 fight_btn_1、fight_btn_1_click、image2、image3、no_image、titleBgX、titleDi，icon/fight 的 dialog_bg，以及 map/map_1。这些兼容位也已换图。旧球体、滚屏、启动标识和装饰人物已从登录、主界面或过场解绑。引擎内置遮罩、纯色进度、系统输入控件仍按引擎方式工作。

## 运行验证

- [离线登录](check/667-login.png) 和 [确认弹窗](check/667-modal.png)。在临时浏览器上下文拦截本地 API 触发真实重试与离线分支，预期有两次登录请求失败。未给角色或存档注入数据。
- [主界面](check/667-main.png)、[聊天离线提示](check/844-chat.png)、[设置](check/844-settings.png)、[提示](check/844-rule.png)、[灯市](check/844-ad.png)、[图鉴](check/844-book.png) 和 [侠客详情](check/844-detail.png)。无 UID 时显示离线模式并防止复制无效文本。
- [守渡](check/667-map.png) → [难度](check/667-challenge.png) → [布阵](check/667-pve.png) → [相邻四侠](check/667-team.png) → [战斗](check/667-battle.png)。[入影](check/667-special.png) → [吞灯夜宴](check/844-specialstage.png) → [特殊布阵](check/844-specialpve.png)。按原触点拖动上阵，未改变射程、速度、伤害或地图坐标。
- [第一波河灯自选](check/667-choice.png)，确认后继续。切到三倍速，第三波出现河灯后打开 [真实三选一](check/667-pick.png)，可刷新次数为 0，点击刷新未换牌。选第一张后 [恢复战斗](check/667-result.png)。未提前塞入预览样例或调整掉落逻辑。
- 另一轮 [携带破浪诀](check/844-equip.png) → [装备栏更新](check/844-equipped.png) → [二倍速](check/844-double.png) → [设置](check/844-fightset.png) → [主动结束并结算](check/844-settle.png) → [返回](check/844-returned.png) → [再次进战保留四侠](check/844-again.png)。主动结束按原规则记为失败。最后一次裁正路砖边缘和缩短提示框后，重新构建并复测 844×390 登录、提示、四人布阵和二倍速。
- npm test、node test/modu-stage.cjs、node scripts/modu-art-audit.cjs、git diff --check 在本组范围通过。独立测试检查 PNG 尺寸、UUID、九宫格、位图码位、两份字库调用边界、场景与预制体父子引用、入口、三选一和所有地图实际使用的 GID。map001 的旧声明 lr_s1.tsx、lr_s2.tsx 缺失，解压后无格子使用 11、12，保留原地图内容。
- 物理副本 /private/tmp/inkstage.5U4yMD/ta，输出同级 output/web-mobile，使用独立端口 18241。按 DUE-CLIENT.md 的 CLI 参数构建，副本来自工作区 assets、settings、packages 和工程文件，复制 builder.example.json 到副本的 settings/builder.json。构建日志含编辑器本地配置、会话令牌和旧依赖提示，末行 Built to ... successfully。web-mobile 依现有配置包含 login、main、load、pve，排除 update、tiledMap。
- [并行变更快照](parallel.txt) 记录最后一次构建前在工作树中看到的相关文件。含 16 张新表、灯市等术语、LogicManager、inkCast、inkFx、InkStage、InkBones、HeroIcon、CrewItem、单位和特效资源以及更新的构建标题。静态表、构建配置、角色和特效逻辑由其他会话维护。本组没有改动它们。图像依据最新静态表核对六渡及四名角色，早期界面截图与后期截图可能有并行素材版本差异。

## 验收边界

未接实体手机、原生热更新、地图编辑器或在线服务。未逐一游玩全部难度、特殊模式、结局、首领波和满槽状态。排行、任务、兑换和聊天在线功能保留原入口，并运行项目模拟测试。系统楷体在缺少该字体的设备上可能回退，需复核小屏字距。属性字体只含当前调用所需字形，扩展属性名应同步补字或切换系统字体。最后一次二倍速抽样记录到 1367 个活动节点与 110 次绘制，未做相同波次的旧包对照或长期帧时间测试。

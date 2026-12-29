# 侠客技能与通灵师法阵

25 位侠客施放绝技时，远山、竹林和地面逐渐转为黑灰水墨，收招后恢复场景原色。人物、技能主体和界面保留各自的配色。19 位常规侠客沿用原版兵器轨迹与命中特效。六位通灵师（10034 至 10039）保留水墨普攻、绝技和侧边题字。连续播放两类绝技、切回普攻或提前结束战斗时，检查背景能否复原、题字有无残留。

## 按战报验收

| 检查对象 | 应看到的画面 |
| --- | --- |
| 夜无眠《夜幕沉钟》 | 紫色大钟落在第一目标身后，四声钟鸣激起紫色墨浪。主目标先倒时，边路只留下各自有效的余波。 |
| 楚惊雷《九霄雷动》 | 双剑引雷，金色主雷沿折锋劈下，电弧贴地分岔。完整五拍能看清雷光变化，免疫者脚下不落雷。 |
| 江听澜《万川归海》 | 一条蓝色水龙游入敌阵，随后四波浪花在每个命中目标脚下翻起。检查前后排落点，镜像时龙身不断、不反跳，下一招开始时水带已收走。 |
| 洛九幽《百灯照夜》 | 一盏莲花灯悬在敌阵上方，花瓣展开后分射金光。完整四拍时，检查灯位是否稳定，光束和脚下涟漪是否分别对准各目标。 |
| 苏长生《千叶回风》 | 竹叶从施法者身后卷起，聚成弧形剑阵，分三轮斜切敌阵。近景碎叶应避开人物面部，免疫者脚下不出现斩痕。 |
| 凤离歌《千翎燎原》 | 三波朱红火球斜落，远处小火球与近处主火球错开。落地时，火浪和墨痕贴住各人阵位。画面上缘不应出现一条水平截线。 |
| 沈照红《血雨万剑》 | 剑尖特写和血月后方仍可见水墨山景，血月与剑雨保留红色。第一次实际命中才落剑，四击有轻重，首击倒地后不续剑。 |
| 秦听雨《十针落雨》、燕北川《六雁齐飞》 | 飞针、箭从实际手部或兵器锚点离开，命中拍对准目标，截断连击后不补末段。 |
| 巫青篆《百川同印》、晏无咎《朱砂破》 | 检查独立画页，尤其要在其他绝技刚播完后检查，切换材质时主体不能消失。 |

论剑和深渊按战报的命中时间、伤害、护盾吸收、闪避、免疫和剩余生命播放。切换视角只镜像战斗画面，题字始终正读。通灵师蓄力时脚下显出阵纹，觉醒时展开圆阵。核对每人的阵心纹样、外圈墨迹和队友脚下的小阵，触发时只强调受益者。阵法名称、条件、数值和生效时间由原有规则决定。

## 资源和调参

- 同级仓库 `due-server/configs/combat11/cast/Datas/skill_fx.csv` 为客户端表现表。编号 0 是缺省值，其他行对应 25 位侠客。`auxAlpha` 控制波及，`trailAlpha` 控制拖尾，`groundAlpha` 控制落地墨迹，`impactMs` 和 `flightPower` 控制余韵与飞行速度。
- `fieldGain` 控制绝技峰值时常驻阵纹的保留量。论剑和深渊共用 `BattleAtmosphere`，按首击和末击时间控制背景抽色与还原。WebGL 材质不可用时，`veilAlpha` 和 `tint` 控制备用暗色遮罩。通灵师阵法色板和觉醒节奏来自同级 `field/Datas`。
- `InkTitle` 使用 `inkFx/inscriptions.png`，按通灵师编号升序排成一行六格。墨钟与墨雷题字保留手绘笔路，其余题字使用项目楷体和飞白纸边。纹理随通灵师战斗资源一起保留和释放。
- 常规侠客的绝技由 `HuntField` 播放原画与印法。`HuntCastFx` 按战报采样弹道和接触，`HuntHalo` 使用 `heroHalo.png`。沈照红由 `HuntRift` 单独控制血月、弧光和剑雨。
- 六位通灵师经 `MediumStage` 分发。水带采用 Cocos 前后三角网格和流动 UV，其他主体结合透明原画与笔触分层。遮挡由绘制顺序、轨迹和角色层级决定。无 Canvas 时以矢量墨笔简化显示。
- `SpellScene` 把战报的目标映射到本方视角下的阵位。`InkLotus`、`InkLeaves` 和 `InkFirefall` 使用同一份命中时间表。闪避和免疫保留起手，在接触前收招。主目标倒地后，其余目标各自继续。修改三招后用 `node scripts/medium-roster/effects.cjs` 同步预览图集。

## 复验

从客户端根目录执行。需要重新导出时去掉对应的 `--check`。生成的 TypeScript 应与源脚本一并提交。

```sh
node scripts/combat11/cast/sync-skills.cjs --check
node scripts/combat11/cast/sync.cjs --check
node scripts/combat11/cast/water-art.cjs --check
node scripts/jade-halos.cjs --check
node scripts/combat11/cast/inscriptions.cjs --check
node scripts/combat11/field/sync.cjs --check
node scripts/medium-roster/effects.cjs --check
node scripts/tinglan/wards.cjs --check
npm run typecheck
npm run test:skill-fx
```

本地提供 Web Mobile 构建，并在服务端根目录运行 `python3 test/journey/six.py --port 19678`。以下示例只访问本机的测试页面和 Go 推演，跳过账号服务。

```sh
export BRUSH_URL=http://127.0.0.1:19677/
export TRIAL_URL=http://127.0.0.1:19678
node scripts/combat11/field/check.cjs "$TRIAL_URL"
MEDIUM_OUT=build/skills-review/screens node test/medium-stage.cjs
BRUSH_OUT=build/skills-review/qin node test/hero-cast-fx-web.cjs
node test/jade-duel-ink.cjs
node test/jade-five-stage.cjs
node test/normal12-web.cjs
node test/duel-motion-web.cjs
```

`medium-stage` 比对各落点绘制前后的像素、WebGL 纹理朝向、水带网格、题字与背景恢复。截图中 `windup` 为起手，`group` 为首击后 65 毫秒，`late` 为后段，`normal` 为普攻离手。桌面回放用于检查构图与时序，持续帧率和发热需用手机测量。

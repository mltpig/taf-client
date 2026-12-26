# 墨渡 · 渡口与庭院旧版资料

当前客户端的布局、操作和截图见[新版庭院](../ui/README.md)。以下保留旧画面的美术制作记录。

## 界面

| 画面 | 本地客户端截图 | 操作 |
| --- | --- | --- |
| 登录 | [日照孤舟](courtyard/login.png) | 联网时突出「开始游戏」，连接失败时突出「离线开始」。两种状态保留相同触控位置。 |
| 庭院 | [回合制](courtyard/hunt.png) · [塔防](courtyard/home.png) | 右侧切换模式，底部左侧管理队伍，常用入口靠右。 |
| 魂玉 | [魂玉点睛](courtyard/jade.png) · [19 枚测试数据](courtyard/jade-full.png) | 联网进入回合制，点「魂玉」。左侧查看装备，中间每页八格，右侧查看属性与操作。 |
| 选关 | [主线](courtyard/chapters.png) | 在塔防页点关名或「主线」，左侧九景选关，右边查看关卡，右下角去布阵。 |

截图来自 Web Mobile 构建在 Chrome 中的横屏预览。满页示例使用独立浏览器内的测试数据。运行 `test/brush-book.cjs` 可复查背包翻页、筛选、装配和选关。

## 设计取舍

- [《绘真·妙笔千山》](https://www.taptap.cn/app/91969?os=android) 的青绿山水与层次感给了背景构图灵感。这里用淡墨远山和大面积暖白，把可操作区域留在画面右侧。
- [《对马岛之魂》UI 美术师的图标设计说明](https://mikeackerman.art/project/ghost-of-tsushima-ui) 强调小尺寸下依然清晰的粗线条和简洁轮廓。首页以宝塔、狐面、书卷、灯笼等剪影区分功能。
- [《原神》圣遗物界面示例](https://www.hoyolab.com/article/12380162) 供参考物品与详情的相对位置。背包和选关都把选择区与详情分开，切换对象时主按钮留在原处。

## 原创资源

两张场景图由本轮内置 ImageGen 生成，提示词见下文。第二张以第一张为角色和画风参考。文字、导航和按钮由客户端单独渲染。朱砂镂花按钮和墨刷控件使用 [BrushUi.ts](../../../assets/scripts/app/module/pve/BrushUi.ts)，首页图形见 [BrushGlyph.ts](../../../assets/scripts/app/module/pve/BrushGlyph.ts)，六种魂玉见 [JadeCharm.ts](../../../assets/scripts/app/module/pve/JadeCharm.ts)。

### 登录场景 [courtyard.png](../../../assets/resources/inkStage/courtyard.png)

```text
Use case: illustration-story. Brand new original game background art, extra-wide 2:1 horizontal. An exquisite minimalist lyrical Chinese ink-wash river landscape painting, xieyi, on perfectly smooth ivory white. A beautiful graphic composition with enormous negative space, a few very intentional, confident brushstrokes and bold shapes, serene. No lettering or interface.
At x=33%, y=57%, a solitary graceful adult wandering swordswoman with windblown long black hair wearing flowing black ink hanfu robes and a single long trailing vermilion scarf, seen from behind in three quarters view standing by the bow of a long, slender, dramatically curved ink-black wooden sampan. Her cloak billows to the left. A sheathed sword at her waist. An elegant almost silhouette like traditional shadow theatre. Figure height about 29 percent of entire image, her head at y=36%, her feet at y=65%. Slender boat extends from x=13% to x=49%, with a small red lantern attached to the tip, and 3 delicate brush strokes in the still water for reflection. Large hand painted flat faded red-orange sun disk at x=27%, y=34%, framed by a single graceful ink pine branch entering the extreme upper left edge. Three very tiny distant wild geese in the upper center. A few layers of softly graded misty distant blue-green and cool gray mountains dissolved in fog on the far left. One distant pagoda on a slope on the left. Spacious soft untouched warm ivory-white river and light misty sky. Extreme right bottom corner just a faint whisper of low jade mountains. BOTTOM 15% AND THE ENTIRE RIGHT HALF from x=53% to x=100% MUST BE EMPTY warm off-white negative space to allow adding UI, kept absolutely clean. Like a poetic luxury museum poster. Muted restricted palette of bone white, soft mineral jade haze, deep charcoal ink, one pop of flat cinnabar vermilion. Very calm and uncluttered, smooth light washes, absolutely NO grain, no speckling, no noise, no distressed paper texture, no splatters, no confetti, no blossoms or particles, no busy background, NO text, no seals, no characters or lettering, no borders, no signature.
```

### 庭院场景 [ferryBridge.png](../../../assets/resources/inkStage/ferryBridge.png)

```text
Use case: illustration-story. New original in-game home background, 2:1 ultra-wide horizontal landscape, companion to the previous image, same Chinese xieyi ink wash art style but a different scene. A poetic travel poster, minimal, silky, muted. Monumental soft layers of misty blue-green jade peaks rising up the LEFT ONE THIRD, peaks dissolve into still water and negative space towards the right. The focus of the painting is a single graceful arched vermilion bridge with tall curve, leaping over a silvery green river at x=27%, y=53%, bridge spanning x=6% to x=46%. The same solitary adult black-robed swordswoman as the reference, vermilion scarf blowing, a very small vivid silhouette at the crest of this bridge. Its faint curving reflection in the water. One elegant dark-roofed traditional Asian pavilion nestled under a windblown pine at the LEFT end of the bridge. Three swallows above. Harmonious atmosphere, simple broad sweeping washes of ink and confident outlines, a masterfully observed composition like a painted scroll. Focal subject must be in the left half. Entire RIGHT HALF, beyond x=50%, MUST BE COMPLETELY CLEAR solid light WARM ivory negative space. The entire bottom 20% and uppermost 12% across the canvas also clear very light off-white mist, reserved for game navigation overlays. A couple of very pale jade ridges dissolve into the fog in distance. Smooth and clean, absolutely NO grain, NO flecks, no paper texture or speckles, NO saturated gold or loud colors, no crowd, calm. No sun, no boat. No letters, no poetry, no seals, no calligraphy, no signature or watermark, no text, no borders, no graphic elements.
```

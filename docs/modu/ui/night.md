# 墨渡 · 渡口夜景与界面用色

[返回实机截图](README.md)

## 美术参考

- [《九日》标题画面](https://soarempty.weebly.com/reviews/nine-sols)给了夜色和暖金字的配色方向。渡口把亮色留给月光、关名和铜边，青黑山影衬出原有阵主的轮廓。
- [《燕云十六声》角色界面](https://www.altchar.com/guides/where-winds-meet-character-progression-explained-aFLqf9w8bLby)把信息放在画面两侧。渡口最左侧切换玩法，右侧放阵容和出战，月亮、船与阵主之间留出水面。
- [《逸剑风云决》队伍界面](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1876890/ss_7bd0a51ffa30ba3da0b084822a1b1d6a97e79dde.1920x1080.jpg?t=1727233344)提供了队伍与属性分区的参考。布阵时左侧换位，右侧显示守护目标，底栏保留当前侠客的关键属性。[Steam 游戏页](https://store.steampowered.com/app/1876890/Wandering_Sword/?l=schinese)

三款游戏只用于视觉参考。项目继续使用《墨渡》原有的侠客、异兽、渡船与战斗场景。新画面的红枫呼应侠客衣饰，界面用朱红标出出战、保存等主要操作，青绿标出可选项与当前状态。

## 项目资源

- [渡口夜景 moonFerry.png](../../../assets/resources/inkStage/moonFerry.png) 为 1774 × 887 的横向背景。登录、大厅和论剑按比例铺满画面。阵主独立于背景，随取景范围调整脚下位置。
- [器物图集 ferryTools.png](../../../assets/resources/inkStage/ferryTools.png) 为 1254 × 1254 的透明图集，含 16 个图标。[HomeUi.ts](../../../assets/scripts/app/module/main/HomeUi.ts) 按图标间隙切分，贴图就绪前使用线绘图标。图标与点击区域分开设置。
- [BrushUi.ts](../../../assets/scripts/app/module/pve/BrushUi.ts) 统一面板、文字和按钮用色。[FerryMap.ts](../../../assets/scripts/app/module/main/FerryMap.ts) 管理玩法菜单、资源栏和底栏切换。

## 内置 imagegen 生成记录

两张图均从文本生成，未引入其他游戏的素材。以下为生成时使用的完整提示词。

### 渡口夜景

```text
Use case: stylized-concept. Asset type: ultra-wide 2:1 full bleed landscape background plate for an original hand-drawn Chinese wuxia / mythical beast RPG. Background ONLY, no interface, no text. A breathtaking nocturnal cliffside ferry crossing with Chinese pavilions, a silvery turquoise river snaking between layered steep blue-green mountains, streaks of stylized carved curling clouds and a luminous, warm pale gold full moon in the upper sky at x=33%, y=20%. A gnarled wind-bent pine and rich red autumn maple foliage overhang from the top left, with two small warm hanging lanterns. On the middle far shore to the right of center, a Chinese many-tiered black tiled pagoda with lit windows atop the cliffs, a few ochre lights at water level. Red maple leaves catch the light and drift in the wind. Very deliberate atmospheric perspective. In the near foreground a broad EMPTY dark slate stone ledge at the water's edge, its flat upper surface at y=69% of image height, crisp angular dark boulders with thin warm edge highlights and sparse crimson maple leaves. An open view to the river and moonlight in the left-center: keep the area from 21% to 54% width quiet simple mid-tone turquoise-blue silhouettes as a stage for a creature we will add later. Keep distant scenery light enough behind this area. Darker towards the outer edges, rightmost third mostly dark.
Art direction: striking elegant 2D Chinese folk-art woodcut with modern cel shaded game illustration finish, confident varied near-black linework, bold graphic shapes with subtle hand-painted color gradients, tiny gold accents and graceful ornamental cloud lines, a restrained saturated palette of deep peacock teal, midnight indigo, warm marigold and bright cinnabar. Atmospheric, refined, distinct silhouettes, authentic architecture, readable on small screens. No characters or animals, no calligraphy or seals, no parchment, no paper grain, no ink wash, no white space, no UI, no frames, no typography or watermarks, no photorealism, no 3D. Horizontal 2:1.
```

### 器物图集（透明背景）

```text
Use case: stylized-concept. Asset type: transparent sprite sheet for a 2D hand-painted Chinese wuxia RPG. Create a SQUARE atlas, 4 columns x 4 rows = exactly SIXTEEN evenly spaced individually isolated, small inventory icons at the EXACT CENTERS of an invisible uniform 4 by 4 grid. Each icon fits in 72% of its square cell, with a generous transparent gutter all around each one. No grid lines or frames. Each sprite is one distinctive boldly outlined colored object. Consistent intricate Chinese folk-art woodcut illustration, bold black contour and thin pale-gold rim highlights, jewel tones, lacquered red tassels, rich cel-shaded antique gold and teal enamel, expressive brush lines. Slight three-quarter angle on items. Strong iconic shapes, high contrast for a tiny scale over a nearly black background. No text or numbers anywhere.
In this exact reading order:
Row 1: two crossed silver Chinese swords with gold grips and red ties; white fox mask with red streaks and gold trim; red war banner pennant on a pole; small three-tier golden Chinese pagoda.
Row 2: a lone masked wandering swordsman's bust in a straw hat with a red scarf; a crimson invitation envelope with a golden seal; turquoise carved jade ring pendant on red thread; a tied cylindrical bamboo slip bundle with red ties.
Row 3: a closed dark blue martial arts manual with gold edging; a warm glowing orange Chinese lantern with a red tassel; a pair of interlocked gold coins; a golden laurel trophy cup with two handles.
Row 4: a gold folding fan with black handle; a small red cloth money pouch; a small rolled green and gold map tied with a golden knot; a silver gear.
Use a true alpha transparent background with no scenery and no shadows outside the subjects. Perfectly aligned on the invisible grid. One object per cell. No icon bases, no labels, no writing, no UI, no borders, no watermark.
```

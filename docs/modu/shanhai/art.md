# 山海破阵的异兽

内置 ImageGen 按项目待机造型改绘，当康、旋龟、穷奇、烛龙共用 `assets/resources/inkOriginals/shanhai.png`。游戏直接按透明间隔取帧，保留原图。四张参考图依次是刑天、夔牛、共工的 `inkFilms` 待机首帧，以及会话中的四兽初稿。

## 最终提示词

Radically redesign the four creatures of the LAST image into sinister bloodthirsty evil Chinese demon gods (邪神，狰狞暴戾，凶神恶煞，上古凶兽，恶煞现身), in the hand-inked 2D cel sprite style of the FIRST THREE existing in-game boss models, most of all the black and gold axe demon of image one. Deliver the new 4 in the same 2x2 arrangement as last sheet. Keep only the SPECIES and basic palette from the last image. REPLACE the cute faces, neat outlines, baby proportions and static poses completely! Mature dark mythic villain designs, unnerving malicious elongated faces, angular wicked brows over tiny searing RED SLIT EYES inside deep black sockets, long snarling muzzles, jaws open hungrily with bared rows of wicked ivory teeth, adult musculature in tense crouched ready-to-pounce poses, savage talons, aggressive silhouettes with swept back jagged points. Long vicious tapering locks, dark obsidian shadows, ancient sinister taotie face ornaments in antique gold, tattered straps, scarred armor, spiked edges. Dramatic threatening and imposing, evil guardian deities, no blood. Use the FIRST three images' irregular thick to thin brush ink contours, sharp strokes, limited flat 2-tone cel shadows, gold graphic patterns on near-black armour. NOT a logo or vector art, NOT chibi, not adorable or playful, NO photorealism, NO gradients, NO realistic detailing, no tiny hatching or intricate texture.
TOP LEFT: monstrous war boar Dangkang, long dark bony snout, jagged black and dark red bristles like hooked blades, mauling serrated teeth and four massive scythe tusks, snarling lowered head, braced forelegs, wide shoulders in broken black and gold armor with menacing demon mask.
TOP RIGHT: Xuangui, a demonic armored turtle with vicious skull-like hooked eagle head thrust forward and screaming, wicked horned brow, dark jade spiked shell with a gold maze motif, massive hooked talons, striking viper-headed tail.
BOTTOM LEFT: Qiongqi, muscular dark orange and black winged demon tiger in prowling pose, predatory feral open snarl, blood-red eyes and long upper saber fangs, ragged blade-like black wings swept up and back, ancient bronze iron shackles, huge extended killing claws. 
BOTTOM RIGHT: Zhulong, coiled crimson serpentine Chinese dragon of the underworld rising, long narrow angular fearsome demon face with a vertical burning third eye, gold antlers like jagged blades, long ferocious open jaws, windswept jet black knife-like mane, talons poised to grab.
ONE SQUARE TRANSPARENT game sprite atlas, TWO columns TWO rows. EXACTLY FOUR individual idle sprites all facing LEFT. Each sprite centered completely within its square quadrant, separated by CLEAR EMPTY GUTTERS, including a clear transparent vertical band down the center and horizontal across middle. Allow at least 8 percent clear margin on each side within each quadrant. No touching, no cropping. NO background, text, border, shadows, effects or scenery.

## 关卡缩略图

五位已有首领的选关图使用 `inkOriginals/idle-{1,4,5,6,7}.png`。来自项目已有的同名 Boss 待机首帧，已与 `inkFilms` 中对应的 `breath[0]` 核对像素。主界面和战斗仍播放原动画。

## 三十关扩展

新增 21 只异兽使用内置 ImageGen 制作。参考项目中的 `assets/resources/inkOriginals/shanhai.png`、`idle-1.png` 和 `idle-6.png`，保留朝左的待机轮廓、墨线和金饰。形貌取材于《山海经》的[南山经](https://zh.wikisource.org/wiki/山海經/南山經)、[西山经](https://zh.wikisource.org/wiki/山海經/西山經)和[北山经](https://zh.wikisource.org/wiki/山海經/北山經)，如朱厌白首赤足、狍鸮腋下生目。装甲、配色和战斗行为为游戏设计。

图集在 `assets/resources/inkOriginals/` 下按行从左向右排列。[ShanhaiArt.ts](../../../assets/scripts/app/module/pve/ShanhaiArt.ts) 记录每只异兽的裁切范围。选关、战斗和战报共用待机形象。

## 异兽绝招

[逐招回看](ultimates.html)支持按异兽选招、慢放和停在任意一击。[完整录像](ultimates.mp4)用固定阵容与测试战报在 Cocos 战斗场景中录制，按关卡编号分章。录像每秒 60 帧，画面时间包含命中停顿。

25 只新异兽各自以待机为参考，用内置 imagegen 生成[透明原画](../../../assets/resources/inkOriginals/shanhaiCast/)共 400 格。[最终提示词和修订](ultimate-prompts.json)按图集文件名索引。每张上两排是 8 格发力动作，下两排是 8 格对应特效。九尾狐、毕方、刑天、夔牛、共工沿用各自已有的绝招原画，按山海战报的击数播放。

[ShanhaiMoves.ts](../../../assets/scripts/app/module/pve/ShanhaiMoves.ts) 分别安排每招的起势、位移、出手节奏、受力方向和停顿。[ShanhaiCast.ts](../../../assets/scripts/app/module/pve/ShanhaiCast.ts) 控制动作与特效的前后遮挡。例子是巴蛇先吸后咬，朱厌先挥拳再跳起下砸。战报提前结束时，异兽直接收招，省去后续打击。

替换原画后运行 `node scripts/shanhai-cels.cjs` 更新取帧坐标。`npm test` 会复核裁切结果，并用 `test/shanhai-casts.cjs` 检查 30 招及每种提前结束的位置。

### 第 10 至 15 关

[透明图集 2](../../../assets/resources/inkOriginals/shanhai2.png) 收录朱厌、狰、蛊雕、驳、猰貐、蠃鱼。

#### 最终提示词

Edit and expand the existing original Chinese RPG shadow-puppet idle boss sprite sheet in the FIRST image. Completely REPLACE the creatures by new species listed below, while faithfully preserving the fierce art style of this series. Secondary references for line and flat pigments. All full-body characters face LEFT in 3/4 profile, weight grounded, in tense battle-ready IDLE stance. Fierce, malicious and ancient, angular faces, snarling mouths, tiny searing eyes in dark sockets, aggressive jagged silhouettes, claws, ancient dark gold trim, small areas of taotie ornamentation. 邪神，狰狞暴戾，凶神恶煞，上古凶兽. Same irregular thick to thin brush ink contours, limited flat 2-tone cel shadows, faceted opaque pigments, graphic antique gold detail on dark. Very readable at only 100px. Vary each silhouette, dominant color, posture and body proportions. NOT cute, NOT baby proportions, NO realism, NO 3D, no gradient shading, no fine texturing, no effects, no shadow, no ground, no scenery, no frame, no text or cell borders, no white outline. Transparent background. No human clothes except ancient armor on hybrid deities.
LANDSCAPE 3:2 sheet, SIX distinct separate sprites in THREE columns TWO rows. Each character MUST be completely isolated and centered inside its own square tile with VERY CLEAR TRANSPARENT SPACING across rows and columns. Each tile has a generous 10 percent empty transparent margin on all four sides inside tile. No clipping, keep all spikes and tails in their own tile! 
TOP LEFT: Zhu Yan, massive white-headed war ape with blazing scarlet clawed feet and hands, ash black back, upraised head screaming, weight resting on knuckles, gold bracers. 
TOP CENTER: Zheng, a lean scarlet leopard with a single sharp horn and FIVE long spiked leopard tails curled upwards like a fan, yellow eye, spots and black broken stripes.
TOP RIGHT: Gu Diao, huge ominous vulture demon with a single long golden forehead horn, dark violet and black wings folded, ivory neck ruff, hooked beak wide open, large talons.
BOTTOM LEFT: Bo, a ferocious white war HORSE demon with black tail, single long gold horn, predator fangs and clawed paws instead of hooves. Blue-black mane like torn banners.
BOTTOM CENTER: Yayu, deep red muscular ox body with heavy horse hooves and a furious tusked human-like male demon face with a long black beard and crown of gold, bronze neck chain.
BOTTOM RIGHT: Luoyu, flying monstrous cobalt blue fish with two large swept-back bird wings spread, spiked gold fins, orange tail and a monstrous maw of sharp teeth. No legs.
Strict regular grid on transparent canvas. NEVER include lettering.

#### 透明背景修订

ONLY REMOVE THE ENTIRE BACKGROUND and any drop shadows of the existing six sprites, make it a true TRANSPARENT PNG sprite sheet for a mobile game. In the original PNG all of the negative space is hazy, light gray, partially opaque. Replace that light gray haze everywhere with clean fully transparent alpha zero. Keep the six ink-and-gold sprites in exactly the same costumes colors poses and species order. Unchanged. Only six cutouts, no ground, no haze, no soft shadow, no outlines outside the black ink, no letters, no frame. Use the SAME wide landscape 3:2 aspect ratio, THREE columns and TWO rows of identical square tiles, every monster must fit fully inside its own tile and fully transparent gutters between the six tiles.

### 第 16 至 21 关

[透明图集 3](../../../assets/resources/inkOriginals/shanhai3.png) 收录赤鱬、巴蛇、相柳、狌狌、鹿蜀、天狗。

#### 最终提示词

Edit and expand the existing original Chinese RPG shadow-puppet idle boss sprite sheet in the FIRST image. Completely REPLACE the creatures by new species listed below, while faithfully preserving the fierce art style of this series. Secondary references for line and flat pigments. All full-body characters face LEFT in 3/4 profile, weight grounded, in tense battle-ready IDLE stance. Fierce, malicious and ancient, angular faces, snarling mouths, tiny searing eyes in dark sockets, aggressive jagged silhouettes, claws, ancient dark gold trim, small areas of taotie ornamentation. 邪神，狰狞暴戾，凶神恶煞，上古凶兽. Same irregular thick to thin brush ink contours, limited flat 2-tone cel shadows, faceted opaque pigments, graphic antique gold detail on dark. Very readable at only 100px. Vary each silhouette, dominant color, posture and body proportions. NOT cute, NOT baby proportions, NO realism, NO 3D, no gradient shading, no fine texturing, no effects, no shadow, no ground, no scenery, no frame, no text or cell borders, no white outline. Transparent background. No human clothes except ancient armor on hybrid deities.
LANDSCAPE 3:2 sheet, SIX distinct separate sprites in THREE columns TWO rows. Each character MUST be completely isolated and centered inside its own square tile with VERY CLEAR TRANSPARENT SPACING across rows and columns. Each tile has a generous 10 percent empty transparent margin on all four sides inside tile. No clipping, keep all spikes and tails in their own tile! 
TOP LEFT: Chiru, a menacing deep red koi carp body with a fierce white humanoid demon mask face and black hair, whiskers, long jagged dorsal fins and a high arching forked tail. No legs.
TOP CENTER: Ba She, gigantic wicked coiled python, midnight-black body with ochre underbelly and a dark turquoise viper head, huge open maw, long ivory venom fangs and forked tongue. No limbs or horns.
TOP RIGHT: Xiangliu, a fan of NINE menacing small white snake monster heads on long sinuous necks with blue-green spines fused to a single coiled body, crowned center head. Spooky and majestic.
BOTTOM LEFT: Xingxing a cunning green-black long-armed mandrill demon, long WHITE ears, malicious red face and open maw, ivory lower canines, golden collar, crouching ready to spring.
BOTTOM CENTER: Lushu, striking tiger-striped equine horse beast, WHITE horse head, a single long SCARLET tail, lashing crimson mane, tarnished gold and black face armor, sharp black hooves. 
BOTTOM RIGHT: Heavenly Hound, a huge furious black wolf-dog with pale ivory face marking, white fangs, gleaming red eyes, crescent moon gold crest and mane of smoke-blue flame-like locks.
Strict regular grid on transparent canvas. NEVER include lettering.

### 第 22 至 30 关

[透明图集 4](../../../assets/resources/inkOriginals/shanhai4.png) 收录讙、肥遗、长右、酸与、狍鸮、帝江、陆吾、开明兽、应龙。

#### 最终提示词

Edit and expand the existing original Chinese RPG shadow-puppet idle boss sprite sheet in the FIRST image. Completely REPLACE the creatures by new species listed below, while faithfully preserving the fierce art style of this series. Secondary references for line and flat pigments. All full-body characters face LEFT in 3/4 profile, weight grounded, in tense battle-ready IDLE stance. Fierce, malicious and ancient, angular faces, snarling mouths, tiny searing eyes in dark sockets, aggressive jagged silhouettes, claws, ancient dark gold trim, small areas of taotie ornamentation. 邪神，狰狞暴戾，凶神恶煞，上古凶兽. Same irregular thick to thin brush ink contours, limited flat 2-tone cel shadows, faceted opaque pigments, graphic antique gold detail on dark. Very readable at only 100px. Vary each silhouette, dominant color, posture and body proportions. NOT cute, NOT baby proportions, NO realism, NO 3D, no gradient shading, no fine texturing, no effects, no shadow, no ground, no scenery, no frame, no text or cell borders, no white outline. Transparent background. No human clothes except ancient armor on hybrid deities.
SQUARE 3x3 sheet, nine distinct separate sprites in THREE columns THREE rows. Each character MUST be completely isolated and centered inside its own square tile with VERY CLEAR TRANSPARENT SPACING across rows and columns. Each tile has a generous 10 percent empty transparent margin on all four sides inside tile. No clipping, keep all spikes and tails in their own tile! 
TOP LEFT: Huan, a snarling lean mountain wildcat with a single central glowing eye, THREE distinct curling tails, deep purple-black fur with pale silver stripes and gold earrings. 
TOP CENTER: Feiyi, a vermilion reptilian flying serpent, FOUR distinct pale gold wings and SIX small clawed legs arranged on its coiled red body. 
TOP RIGHT: Changyou, fierce lean shaggy deep navy blue gibbon beast with FOUR very long pointy ears, topknot and broken shackles, long arms splayed, small sharp eyes. 
MIDDLE LEFT: Suanyu, eerie vulture-owl with four jagged raven wings, six red eyes in gold crested face, horn-like ear tufts, ochre and charcoal feathers and hooked claws. 
MIDDLE CENTER: Paoxiao, gluttonous black GOAT demon on all fours with enormous gold rams horns, a greedy fanged pale humanoid face and extra gleaming red eyes at shoulders, oversized clawed hands. 
MIDDLE RIGHT: Dijiang, a unique terrifying faceless crimson ovoid chaos god, NO FACE OR HEAD, gold spiral glyphs on body, four large red and orange swept wings, six sharp hooked bird legs. 
BOTTOM LEFT: Lu Wu, guardian deity with a roaring stern human warrior head wearing a black-gold crown, black mane and beard on an ochre tiger body with many striped tiger tails fanned upwards.
BOTTOM CENTER: Kaiming, a massive ivory white tiger beast, a cluster of nine small golden demonic guardian faces like masks around its neck with the largest fanged gold face in center. 
BOTTOM RIGHT: Yinglong, regal imperial yellow gold winged Chinese dragon, bright teal-blue edged eagle wings raised, coiled yellow serpentine body with clawed feet, jade antlers and whiskers.
Strict regular grid on transparent canvas. NEVER include lettering.

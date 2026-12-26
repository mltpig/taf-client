# 墨渡 · 写意手绘原画

> 旧版演示视频和 ZIP 已清理。下文保留制作记录，部分回看页面需要原始录像。

[三版同看](http://127.0.0.1:19928/plates.html#altar)　·　28 招离线短片　·　[卷焰与雷云动图](../three-preview.gif)

本页介绍对照页第三栏的原画。写意版现已接入主工程，包括普通攻击。[实战回放](../../hand-runtime/index.html) · [制作手册](../../hand-runtime/README.md)。左、中两栏仍能逐像素核对原始透明度。右栏按独立的手绘风原画和动作编排播放，统一使用原招式的总时长。第三栏无需与原包的轮廓、支点或爆发时间一一对应。按“看爆发帧”可停到右栏的主要重击。选择“只看手绘”或点任一画面放大，再点一次恢复三栏。

## 原画与动作

用内置 image_gen 生成原创透明分帧。手绘描述画面风格。新画的剑光、流火、冰锥和护焰保留了明确的粗细变化和颜料断口。未取用参考动画的镜头、人物或美术资源。共 16 张图集，其中 14 张放在本目录，另两张复用此前墨渡火雷试映原画。每招使用 8 张不同的原画，火与雷各 16 张，总计 240 张。edge 和 pearl 各选用后 8 格。实战普攻另用 edge 上半部的次元斩蓄势和 pearl 上半部的法球。

[动作程序](score.js)按蓄势、发力、爆发和消散的时段选择关键姿态，每组使用统一的缩放与落点。双层画笔根据进度实时绘制分叉笔锋、弧形飞白、破裂纹、独立雷枝、雁羽尾痕和有重力的碎墨。粒子的初速与方向由稳定序列决定，暂停和逐帧回看可重现同一瞬间。对照页按招式单独适配尺幅，游戏另按事件落点和实际动作范围排布。

| 原画图集 | 上八格 | 下八格 |
|---|---|---|
| [duel](duel.png) | 一剑穿云 | 疾风快刀 |
| [rank](rank.png) | 升级金光 | 拔刀横光 |
| [pearl](pearl.png) | 普攻法球 | 飞白干刷斩 |
| [gale](gale.png) | 追踪秘箭 | 五更潮 |
| [edge](edge.png) | 普攻次元斩蓄势 | 月波剑气 |
| [frost](frost.png) | 风卷千重 | 寒梅十落 |
| [sigils](sigils.png) | 百川同印 | 朱砂破 |
| [arrows](arrows.png) | 六雁齐飞 | 白驹过隙 |
| [dusk](dusk.png) | 藏锋式 | 八影同行 |
| [temple](temple.png) | 金甲镇渡 | 千丝照夜 |
| [abyss](abyss.png) | 四叠瘴 | 放灯愿 |
| [ribbon](ribbon.png) | 十面回声 | 灵剑齐发 |
| [ward](ward.png) | 刃障 | 沐水 |
| [bloom](bloom.png) | 护魂 | 生花 |
| [fire](../../ink-duet/art/fire.png) | 三轮流火 | 后续 8 帧 |
| [thunder](../../ink-duet/art/thunder.png) | 惊蛰 | 后续 8 帧 |

内置生成提示词按批次保存在[锋刃](gestures-prompts.json)、[寒梅与旋风](normals-prompts.json)、[法术与空间斩](magic-prompts.json)、[护持和莲花](ward-prompts.json)、[试映版火雷](../../ink-duet/art/prompts.json)。[分格配准表](grid.json)列出原图哈希和每格裁取区域。刃障和月波使用独立分割点，避免笔锋沾入邻格。

## 检查与再现

[检查报告](checks.json)覆盖 28 招在 1,355 个原始采样时间上的可见性和重新定位、一键爆发、三栏与独看、连播换招、背景切换、窄屏布局。原包和彩墨的透明度差异仍为 0。该项对比只适用于前两栏。短片为静音 H.264，30 fps，1,856 帧。短招放慢至至少两秒，以便辨认。[放映顺序和各段时长](film.json)。

在上级 ink-ensemble 目录执行下列命令。服务仅监听本机，重新生成分格表时用到 sharp，自动检查和录制用到 playwright-core、Chrome，录制另需 FFmpeg。

```sh
node src/register.cjs
node src/serve.cjs
```

在第二个终端运行 `node src/check-three.cjs`。需要重录时运行 `node src/reel.cjs`。

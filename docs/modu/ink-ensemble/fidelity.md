# 墨渡 · 原包与彩墨图集逐帧核验

> 旧版演示视频和 ZIP 已清理。下文保留制作记录，部分回看页面需要原始录像。

28 / 28 组通过，1355 / 1355 帧的透明度逐字节相同。

按 [ZIP 清单](../vfxsmith/sources.json) 核对 SHA-256，取[原始映射](../vfxsmith/atlas.json)的前 28 个完整片段。读取彩墨归档的[帧表](colour-proof/SmithFrames.ts)和两张纹理 [riverArts](colour-proof/riverArts.png)、[current](colour-proof/current.png)。按[图集框](colour-proof/atlas.json)与每帧偏移还原到原包画布，核对支点和帧时长，保留空白帧。

| 检查项 | 结果 |
| --- | ---: |
| 完成逐帧比较 | 1355 |
| 透明度不同的像素 | 0 |
| 最大透明度差（0–255） | 0 |
| 缺失 / 新增非透明像素 | 0 / 0 |
| 非透明像素交集 / 并集 | 8267876 / 8267876 |
| 合并 IoU / 最低单帧 IoU | 1 / 1 |
| 两边均透明的空帧 | 122 |
| 边界 / 质心不同的帧 | 0 / 0 |
| 有质心可比较的帧中最大偏移（像素） | 0 |
| 单帧 / 累计时长不同的帧 | 0 / 0 |
| 交集中 RGB 改变的像素 | 8144775 |

IoU 以透明度大于 0 的像素为准，排除双方都透明的空帧。边界取最小外接矩形，质心按像素中心与透明度加权，用整数交叉相乘核对。每个帧尾的时间按帧号与帧率计算，四舍五入至原包使用的整数毫秒。顺序核对按下标逐帧比较，并对整段透明度字节流计算 SHA-256。透明度完全相同的两帧互换无法靠此检查辨别。

本报告只覆盖原包的完整片段与图集数据。RGB 允许改变。以上指标无法衡量主观相似度，也不验证实战中的锚点、播放速度、运行时缩放或混合效果。

| 片段 | 原包 | FPS | 原包时长（毫秒） | 透明度一致帧 | 最低 IoU | RGB 改变像素 | 结果 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| taiji | bagua-taiji-seal | 30 | 3233 | 97 / 97 | 1 | 423280 | 通过 |
| barrage | spectral-sword-barrage | 30 | 1100 | 33 / 33 | 1 | 70724 | 通过 |
| cyclone | cyclone-launch-slash | 24 | 1542 | 37 / 37 | 1 | 153973 | 通过 |
| voidCut | void-rift-slash | 60 | 1100 | 66 / 66 | 1 | 294621 | 通过 |
| delayCut | dimension-cut-delay | 30 | 1200 | 36 / 36 | 1 | 168803 | 通过 |
| arc | homing-arcane-arrows | 30 | 1900 | 57 / 57 | 1 | 112268 | 通过 |
| moon | crescent-sword-wave | 30 | 733 | 22 / 22 | 1 | 44392 | 通过 |
| cut | iai-line | 60 | 617 | 37 / 37 | 1 | 56443 | 通过 |
| snow | blizzard-storm-zone | 30 | 2000 | 60 / 60 | 1 | 966297 | 通过 |
| brush | calligraphy-dry-brush-slash | 30 | 600 | 18 / 18 | 1 | 34235 | 通过 |
| scroll | calligraphy-scroll-spin | 30 | 600 | 18 / 18 | 1 | 46615 | 通过 |
| altar | crimson-eclipse-blood-altar | 24 | 2792 | 67 / 67 | 1 | 864026 | 通过 |
| roar | feral-roar-howl | 60 | 1200 | 72 / 72 | 1 | 409401 | 通过 |
| cross | katana-sheathe-cross | 60 | 867 | 52 / 52 | 1 | 316668 | 通过 |
| lance | lance-pierce-spiral | 60 | 517 | 31 / 31 | 1 | 137254 | 通过 |
| fan | multishot-fan-volley | 60 | 1100 | 66 / 66 | 1 | 341985 | 通过 |
| sickle | scythe-reap-crescent | 30 | 700 | 21 / 21 | 1 | 96241 | 通过 |
| grasp | shadow-crush-hand | 30 | 1800 | 54 / 54 | 1 | 274528 | 通过 |
| rain | sword-rain | 60 | 1717 | 103 / 103 | 1 | 231201 | 通过 |
| dash | td-katana-iai-dash | 30 | 867 | 26 / 26 | 1 | 44839 | 通过 |
| laser | td-laser-beam-sweep | 30 | 967 | 29 / 29 | 1 | 61646 | 通过 |
| storm | tempest-thunder-matrix | 24 | 2792 | 67 / 67 | 1 | 877578 | 通过 |
| rift | void-rift-collapse | 24 | 2792 | 67 / 67 | 1 | 680536 | 通过 |
| razor | razor-blade-barrier | 30 | 1200 | 36 / 36 | 1 | 138345 | 通过 |
| water | sacred-water-baptism | 30 | 1933 | 58 / 58 | 1 | 537491 | 通过 |
| ward | soul-lantern-ward | 24 | 2000 | 48 / 48 | 1 | 388596 | 通过 |
| bloom | heal-single-bloom | 30 | 1133 | 34 / 34 | 1 | 114168 | 通过 |
| rank | level-up-gold-pillar | 30 | 1433 | 43 / 43 | 1 | 258621 | 通过 |

## 复核

在工程根目录使用 Node.js 18 及以上版本，确保系统有 unzip，Node.js 可加载 sharp。

```sh
node docs/modu/ink-ensemble/src/audit.cjs --check
```

默认校验彩墨归档。去掉 `--check` 可重建本页和 [JSON 明细](fidelity.json)。[校验脚本](src/audit.cjs)支持指定工程根目录、`--atlas` 元数据路径和 `--out` 报告目录。JSON 含输入哈希、逐组时间与透明度序列哈希，出现差异时记录从 0 开始的帧号及首个变化像素的横坐标、纵坐标、源透明度、图集透明度。

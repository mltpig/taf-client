# 墨渡 · 九卷水墨战场制作与验证

> 本页记录旧版本。当前玩法和实测见[守灯版](../../watch/README.md)。

九卷按章从[原画目录](../../../scroll/paintings)的 01.png 至 09.png 裁出画面，保留原图 1536 像素宽度。首卷与第六卷裁去下缘的船只，避免与玩家要守的渡船混淆。场景按章加载 passage1 至 passage9。旧版[像素图集](landscapes.png)与[提示词](prompts.txt)仅供对照。

- [fittings.png](fittings.png) 包含乌篷船、灯笼、水门和破封的漩涡。[bank.png](bank.png) 提供门下的岩岸。每侧第一个临岸出怪口使用水门，其余入口使用墨涡。夜灯浦的信匣水道单独标记。六狼练习使用原教学路线。
- 水门按每条路线的首个格点定位。布阵时只裁去画框外侧，不移动门洞中心。渡船按 BrushHarbor 的锚点放置，寄书滩朝右，其他卷朝左。水中倒影、灯晕和金色波光使用静态纹理或网格，随战斗时钟摆动。
- 山水模式不创建素纸格子。首次切至素纸后加载格子图集，重新切回时隐藏并复用。经典关始终保留原阵位和淡色路格。

## 复现

在项目根目录运行 `node docs/modu/brush/pixel/passages/pack.cjs`，需可用的 sharp。画面使用 JPEG，独立透明部件使用 PNG 并沿用 pixel 开头的资源名。脚本保留现有 .meta 中的纹理和精灵帧 UUID，并同步尺寸与双线性采样设置。

构建 Web Mobile 后，使用 Chrome 和 playwright-core 运行以下检查。可选环境变量 BRUSH_OUT 指向截图目录，BRUSH_RUNS 可传逗号分隔的卷号。

```sh
export BRUSH_URL=http://127.0.0.1:18473/
node docs/modu/brush/pixel/passages/check.cjs
node docs/modu/brush/pixel/passages/check.cjs --fixed
```

两次检查覆盖九卷、九个试炼、两种阵位共 36 个组合。脚本核对导入配置和运行时贴图尺寸，通过 Cocos 的世界坐标检查路口与船位，并检查素纸切换与画幅宽度。

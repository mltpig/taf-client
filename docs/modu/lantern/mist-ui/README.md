# 《墨渡》界面选稿

这是独立预览。未覆盖客户端的资源、界面脚本、配置或已部署构建。选择外观后再按 Creator 的九宫格、遮罩及横屏布局接入。

在本目录运行 `python3 -m http.server 18371 --bind 127.0.0.1`，打开 [对比页](http://127.0.0.1:18371/)。左右键换样式，上下键换场景。开始守渡和选卡仅作预览页跳转，其他游戏内操作只展示外观。

| 方向 | 主页 | 战斗 | 三选一 |
| --- | --- | --- | --- |
| A 青岚留白 | [墨青山色](a-home.jpg) | [浮动头像](a-battle.jpg) | [松云白笺](a-reward.jpg) |
| B 朱墨破阵 | [朱日飞白](b-home.jpg) | [深色侧栏](b-battle.jpg) | [玄墨红日](b-reward.jpg) |
| C 靛夜灯影 | [戏台灯幕](c-home.jpg) | [两侧灯牌](c-battle.jpg) | [莲灯金边](c-reward.jpg) |

## 画面来源

- 本轮 imagegen 原创无字主视觉为 `img/a.png`、`img/b.png`、`img/c.png`。三版均保留长翎武将与龙影。原图编号依次为 da2fc284、f26eb40c、a7caca78。
- `img/parts.png`（55638635）包含三列按钮、状态条、头像环和分隔线。`img/cards.png`（e988bb62）包含三张选牌底。B、C 侧栏从该图分别按 (526,145,485,711) 和 (1032,145,485,711) 截取成 b-screen、c-screen 并按九宫格伸展。`img/icons.png`（a98e2d07）是 4 × 3 皮影菜单及战斗图标。裁切坐标、字色和文字可查 study.js 与 study.css。
- `img/field.png` 由 field.cjs 在独立 Chrome 会话里从本项目 Web Mobile 构建取景。取用执笔第一卷的青石渡台，临时摆放四侠客、九敌人并暂停，隐藏原操作栏，三版复用同一张画面。仅用于视觉比较。头像取自 assets/resources/icon/hero 目录的 10001、10010、10006、10007 四张原图。标题字、正文楷体、船灯取自 assets/resources/inkStage。正文许可见 img/OFL.txt。
- 按钮、文案与数值采用 HTML 排版。三选一取自 BrushArts 与 BrushSheets，战场信息按 BrushHud 做示例排版，数值用于版面预览。没有接管用户存档或替换战斗逻辑。

## 检查方法

在已安装 playwright-core 和 Chrome 的环境中运行 `node render.cjs`。输出 1440 × 720 九张图。再按 667 × 375、1440 × 720、844 × 390 和 390 × 844 检查选择器、切换、选卡返回与画面范围。竖屏为整张横屏稿等比缩放。只检查此选稿页。可选的 `BRUSH_URL=http://127.0.0.1:18368/ node field.cjs` 会从独立游戏构建重新取景。

# 墨渡 · 庭院与操作

![庭院主线](home.png)

联网后从左侧进入四种玩法。点左上角头像或名字打开设置。图鉴、灯市、任务、聊天放在底部，兑换、排行、说明和设置收在「更多」里。

| 玩法 | 常用操作 |
| --- | --- |
| 主线破阵 | 点阵主看机制，点阵容调整站位与守护。点「选关」翻阅各阵，每页六关。 |
| 深渊猎首 | 点阵容换人，点「魂玉」查看装备。若有未完成的战斗，直接点「继续」。 |
| 塔防守渡 | 选数字切换关卡，点「编队」换人，再点「去布阵」。试炼、固定阵位和秘籍也在这里。 |
| 渡口论剑 | 点击阵容调整侠客和守护。和朋友对战时，一人创建房间，另一人输入六位房号。 |

选择「离线塔防」会直接进入守渡。主线、深渊和论剑需要联网，离线不会发放魂玉。

## 横屏预览

[登录](login.png) · [小屏庭院](small.png) · [主线选关](stages.png) · [布阵](formation.png) · [深渊猎首](hunt.png) · [魂玉](jade.png) · [塔防守渡](tower.png) · [论剑大厅](duel.png)

截图来自 Cocos Creator 的 Web Mobile 构建。背景与按钮由 [BrushUi](../../../assets/scripts/app/module/pve/BrushUi.ts) 绘制，[HomeUi](../../../assets/scripts/app/module/main/HomeUi.ts) 统一庭院分栏、阵容和出战操作。深墨底衬托角色，青绿标记选中项，朱砂色突出下一步。

## 检查入口

启动独立本地预览后，将 `BRUSH_URL` 指向第一个客户端。运行 `node test/home-ui-web.cjs` 可逐项打开并关闭常用面板。运行 `node test/brush-icons-web.cjs` 可检查小屏图标和离线塔防。主线、深渊与双人约战分别由 `test/shanhai-web.cjs`、`test/jade-online.cjs` 和 `test/pvp-online.cjs` 覆盖。双人测试使用预览服务的 `PVP_BASE_PORT`。

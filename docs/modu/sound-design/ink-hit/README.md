# 墨渡 · 实录打击试听

[正式版开局原声](fist-live.mp4)　[分别试听](index.html)　[16 秒实战配声](foley/listen.mp4)　[纯音频](foley/listen.mp3)　[下载 WAV](foley/foley-wav.zip)　[录音来源](foley/CREDITS.md)

正式游戏选用 4 号「拳脚」。[八条实装录音](../../../../assets/resources/inkHit/)取自下方的 4 号单击素材。保留原音高，剪掉开头 84 毫秒，用 6 毫秒淡入收掉剪切噪声。命中帧即发起播放，声音峰值落在文件开头约 35–41 毫秒。前三款仅供对照。

[播放逻辑](../../../../assets/scripts/app/model/InkHitSound.ts)供守灯与经典关卡共用。同帧只取一次，普通命中间隔至少 150 毫秒，多段绝招轮换轻重。「一剑穿云」按实际命中的排数播放，第四下略重。最多同时保留三条声音，暂停、退场、切后台会停掉余响，恢复后不补响。未启用背景乐和界面音效。

[开局录像](fist-live.mp4)取自 Web Mobile 正式构建。录制第一波的两段原速战斗，剪去等怪进场的空隙。音轨直接采集自浏览器游戏输出。

## 原始试听

| 时间 | 听感 | 轻击 | 重击 | 连打 |
| --- | --- | --- | --- | --- |
| 0–4 秒 | [1 衣甲](foley/1.mp3)　皮衣一紧，带出一声闷响 | [轻击](foley/clips/1-light.wav) | [重击](foley/clips/1-heavy.wav) | [四连击](foley/clips/1-four.wav)　[10 秒](foley/long-1.mp3) |
| 4–8 秒 | [2 箭靶](foley/2.mp3)　箭扎进软靶，干脆收住 | [轻击](foley/clips/2-light.wav) | [重击](foley/clips/2-heavy.wav) | [四连击](foley/clips/2-four.wav)　[10 秒](foley/long-2.mp3) |
| 8–12 秒 | [3 斜斩](foley/3.mp3)　衣摆掠过，带一点湿响 | [轻击](foley/clips/3-light.wav) | [重击](foley/clips/3-heavy.wav) | [四连击](foley/clips/3-four.wav)　[10 秒](foley/long-3.mp3) |
| 12–16 秒 | [4 拳脚](foley/4.mp3)　隔衣吃劲，落点厚实 | [轻击](foley/clips/4-light.wav) | [重击](foley/clips/4-heavy.wav) | [四连击](foley/clips/4-four.wav)　[10 秒](foley/long-4.mp3) |

每款用同一段战斗录像配声。前两秒为「朱砂破」，七只怪同时中招只响一次。后两秒是「一剑穿云」，四排依次受击，末击稍重。试听页可按 1–4 切换，Esc 停止。

四段 MP3 综合响度在 −29.1 到 −29.0 LUFS 之间。视频的最高真峰值为 −10.1 dBTP。每款有八个不同的单次击打和一段四连击，均为 48 kHz、16 位单声道 WAV。本页下载包与试听使用原始剪辑，保留了接触前约 115 毫秒的衣料动作。

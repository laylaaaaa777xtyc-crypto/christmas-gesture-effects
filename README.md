# 🎄 圣诞手势交互特效

打开摄像头，用手势召唤圣诞魔法：头顶自动戴上会变换的圣诞帽，不同手势触发不同的光影粒子特效，特效还会跟着音乐节拍律动。

- 纯前端，无需安装任何依赖、无需构建
- 基于 MediaPipe 手势识别 + 人脸关键点，模型和运行时已内置，离线可用
- Canvas 粒子渲染，Web Audio 节拍检测

## 快速开始

浏览器只允许在 `localhost` 或 HTTPS 下访问摄像头，所以要用本地服务器打开，不能直接双击 `index.html`：

```bash
git clone https://github.com/laylaaaaa777xtyc-crypto/christmas-gesture-effects.git
cd christmas-gesture-effects
python3 -m http.server 8765
```

然后浏览器访问 <http://localhost:8765>，点击开始并允许摄像头权限。

> 推荐使用 Chrome / Edge 最新版。

## 手势一览

| 手势 | 效果 |
|---|---|
| 🖐 张开手掌 | 雪花魔法阵 |
| ✊ 握拳蓄力 → 张开 | 圣诞烟花（蓄力越久越大） |
| ☝️ 竖起食指 | 星光画笔，跟随指尖作画 |
| ✌️ 比耶 | 换一顶圣诞帽 |
| 👍 点赞 | 礼物 & 拐杖糖雨 + Merry Christmas |
| 🤟 爱你手势 | 爱心飘飘 |
| 🙌 双手张开 | 召唤圣诞树 |
| 🫶 双手比心 | 驯鹿拉着圣诞老人飞过 |

**圣诞帽**共 6 款：经典红帽、精灵帽、金色星光帽、冰雪帽、拐杖糖帽、驯鹿角。每 10 秒自动换一顶，也可以比耶手动切换。

## 更多玩法

| 功能 | 用法 |
|---|---|
| 背景音乐 | 开始页选择本地音频文件；或把音乐命名为 `santa-tell-me.mp3` 放在项目根目录，会自动加载 |
| 背景亮度 | 右下角滑块调节 |
| 没有摄像头 | 鼠标点击放烟花，键盘按 `H` 换帽子 |
| 演示模式 | 访问 `?demo`，用合成数据自动轮播所有效果 |
| 固定某个效果 | `?demo=<手势名>`，例如 `?demo=Heart` |

`?demo=` 可用的手势名：`Open_Palm`、`Closed_Fist`、`Pointing_Up`、`Victory`、`Thumb_Up`、`ILoveYou`、`TwoPalms`、`Heart`。

## 项目结构

```
├── index.html   # 页面结构与样式（开始页、画布、控件）
├── main.js      # 全部逻辑：识别、粒子系统、帽子、手势特效、音频节拍
├── models/      # MediaPipe 模型：gesture_recognizer / face_landmarker
└── vendor/      # MediaPipe Tasks Vision 运行时（JS + WASM）
```

## 说明

- 仓库**不包含任何音乐文件**（有版权），`.gitignore` 已忽略常见音频格式。
- 所有识别都在本地浏览器完成，摄像头画面不会上传。
- `models/` 与 `vendor/` 来自 [MediaPipe](https://github.com/google-ai-edge/mediapipe)，遵循 Apache-2.0 许可。

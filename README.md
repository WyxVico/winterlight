# 冬夜来信 · Winterlight

把一封信、几张照片和一份小礼物藏进一棵星河圣诞树。收信人轻点礼盒就能读信、看树、翻看照片，无需注册。

A self-hosted Christmas card studio. Write a letter, hide photos among the stars and send a private link, QR code or standalone HTML file. The editor supports Chinese and English.

![冬夜来信的拆礼盒、星河圣诞树与手势爱心演示](docs/preview.jpg)

## 本地运行 / Quick start

安装 [Node.js](https://nodejs.org/) 22 或更新版本。运行时只需 Node，无需安装 npm 依赖。

```sh
git clone https://github.com/WyxVico/winterlight.git
cd winterlight
npm start
```

打开 [中文编辑器](http://127.0.0.1:8792/?lang=zh) 或 [English editor](http://127.0.0.1:8792/?lang=en)。编辑源码后重启服务并刷新页面。

**在本机试用时，分享链接和二维码仅能在运行服务的电脑上打开。** 给朋友发送贺卡可先导出 HTML，或者将服务部署到公网 HTTPS 域名。部分聊天软件只预览 HTML 附件，手机上推荐用网页链接。

Localhost links only work on the host computer. To share remotely, deploy the Node server behind HTTPS or send an exported HTML file. Open the file in a browser that runs JavaScript.

## 做一张贺卡

1. 选择「定制我的树」，切换冰蓝或玫瑰色调，调整背景、树顶和画质。
2. 写下名字、祝福或一封信。可以放入最多 12 张照片，选一首内置音乐或上传音频，也可以在树下放一份带图的礼物。
3. 从拆礼盒开始预览。开启摄像头后张掌展开星空，捏合看照片，伸出三指聚成爱心，握拳回到圣诞树。也可以直接点击切换。
4. 选择「分享」生成链接和二维码，或「导出贺卡」保存独立的 HTML 播放页。收信页不含编辑器。

## 自行部署 / Self-hosting

- 运行 `node server.mjs`。服务监听 `127.0.0.1`，默认端口 `8792`，可通过 `PORT` 修改。前端与分享 API 使用同一域名，部署在站点根路径。GitHub Pages 无法单独运行 Node 分享服务。
- 在同机用反向代理终止 HTTPS，转发所有路径并保留原始 Host。分享请求最大 48 MiB，注意代理的请求体限制。启用摄像头需要浏览器许可。
- 将 `CARD_DATA` 指向独立的可写持久目录，默认为项目下的 `winterlight-data/`。该目录只供服务端读写，不要静态托管或提交。示例服务没有自动过期清理，公开运营前应设置保留期限、磁盘上限和请求频率限制。
- 若反向代理会覆盖客户端传来的 X-Real-IP 并写入真实来源，可设置 `TRUST_PROXY=1` 启用按 IP 计算的小时配额。默认关闭。生成链接的接口无需登录，请按部署环境补充访问控制。
- 网站在浏览器中加密分享内容。完整链接中 `#` 后的部分包含解密密钥，二维码也包含完整链接。任何拿到它的人都能看卡。撤销凭证保存在创建链接时的浏览器中。撤销不能收回已下载的副本。导出的 HTML 内含照片、信件和音乐，请妥善保管。

## 开发与验证

执行 `npm test` 会在 8793 端口启动临时服务，检查资源分段读取、跨域限制、加密分享、重启后读取和撤销。测试使用临时数据目录。

| 路径 | 用途 |
| --- | --- |
| `src/studio.html`、`src/card.html` | 编辑器和收信页模板 |
| `src/client/` | 星河渲染、开场、照片、礼物、手势与导出 |
| `pages.mjs` | 启动时组装页面，用 `studio-begin` 和 `studio-end` 标记移除收信页的编辑逻辑 |
| `server.mjs`、`server/cards.mjs` | 本地存储、音乐和模型资源、分享 API |
| `tools/music.py` | 可选的四首配乐合成脚本，需 Python、NumPy 和 FFmpeg，运行会覆盖内置音频 |

## 许可与致谢 / License and credits

Winterlight © 2026 WyxVico. Original project code is licensed under [AGPL-3.0-only](LICENSE). Third-party components retain their own licenses.

- 树枝分层与 GPU 粒子缓冲的思路参考 [JustPlayinger / starlit-christmas](https://github.com/JustPlayinger/starlit-christmas)。本项目的星河渲染实现在 `src/client/galaxy.js`。
- [Pinyon Script](https://github.com/SorkinType/Pinyon) 使用 SIL Open Font License 1.1，许可原文见 [typography.css](src/typography.css)。
- OpenCC、词典、Lucide 与 Feather 图标见 [第三方许可](vendor/notices.txt)。二维码生成器保留 [Kazuhiko Arase 的 MIT 声明](vendor/qrcode.js)。
- Google 的 TensorFlow Lite 与 MediaPipe 手部模型、fflate 见 [视觉组件声明](vendor/vision-notices.txt) 和 [Apache 2.0 原文](vendor/notices.txt)。
- 公开版不依赖原站账号、支付服务或线上数据库。请只分享自己有权使用的素材。

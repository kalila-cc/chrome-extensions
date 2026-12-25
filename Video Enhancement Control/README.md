# 视频快捷键控制（Video Enhancement Control）

用键盘调节网页视频的音量和播放进度。快进和快退各有三档时长，可以自行设置。

## 安装与启用

1. 在 Chrome 地址栏打开 `chrome://extensions/`，开启「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择仓库中的 `Video Enhancement Control` 文件夹。该文件夹内应有 `manifest.json`。
3. 打开包含视频的网页，右键点击视频，选择 **Open Video Enhancement Control** 启用快捷键。

**每个页面只控制第一个视频**，即使你右键点击的是其他视频。刷新页面后需要重新启用快捷键。

## 快捷键

| 操作 | 减小音量或快退 | 增大音量或快进 | 默认步长 |
| --- | --- | --- | --- |
| 调节音量 | `↓` | `↑` | 10 个百分点 |
| 短距离跳转 | `←` | `→` | 10 秒 |
| 中距离跳转 | `Shift` + `,`（`<`） | `Shift` + `.`（`>`） | 1 分钟 |
| 长距离跳转 | `Shift` + `[`（`{`） | `Shift` + `]`（`}`） | 5 分钟 |

## 调整跳转时长

点击 Chrome 工具栏中的扩展图标，在 **Set Skip Time** 面板中输入整数秒数，点击 **Save** 保存。

| 设置项 | 可设范围 |
| --- | --- |
| 短距离（Short Time） | 10～30 秒 |
| 中距离（Medium Time） | 60～180 秒 |
| 长距离（Long Time） | 300～600 秒 |

如果当前页面已启用快捷键，保存后请刷新页面，再右键启用快捷键，新时长即可生效。

## 反馈与联系

欢迎在 [仓库议题](https://github.com/kalila-cc/chrome-extensions/issues) 中反馈问题或提出建议。你也可以访问[我的 GitHub 主页](https://github.com/kalila-cc)查看其他项目和联系方式。

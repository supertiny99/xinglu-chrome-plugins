# 行路创作助手（Chrome / Edge 插件）

面向多平台自媒体创作者的效率工具箱，基于 **WXT + TypeScript** 构建，支持开发模式自动重载与一键打包分享。

## 当前功能

- **定时发布默认时间**：在 **抖音、微信视频号、哔哩哔哩、小红书** 创作者后台手动开启“定时发布”后，自动将发布时间设置为次日（或自定义偏移天数）的固定时间点。
  - 不自动勾选定时开关，完全由你决定是否定时；
  - 每次开启只自动填充一次，不覆盖你的后续手动微调；关闭再重新开启时会再次自动填充；
  - 支持固定时间、偏移天数、各平台独立开关、右下角轻提示及调试日志。

## 目录结构

```text
chrome-plugin/
├── wxt.config.ts               # WXT 与 Manifest 配置
├── public/icon/                # 插件图标（16 / 48 / 128）
├── entrypoints/
│   ├── popup/                  # 插件设置弹窗
│   └── content.ts              # 页面注入入口（后续新功能也在这里挂载）
└── src/
    ├── shared/config.ts        # 公共配置读写与类型定义
    └── features/
        └── scheduler/          # 功能模块：定时发布默认时间（含四大平台适配器）
```

## 开发与使用命令

```bash
# 安装依赖
npm install

# 开发模式（自动拉起浏览器，修改代码后自动热更新/重载插件，无需手动点刷新）
npm run dev

# 生产构建（输出到 .output/chrome-mv3）
npm run build

# 一键打包分发 zip（输出到 .output/xinglu-creator-assistant-1.0.0-chrome.zip）
npm run zip

# TypeScript 类型检查
npm run compile
```

## 本地安装 / 分享给别人

1. **自己日常使用**：运行 `npm run build` 后，在 Chrome 地址栏打开 `chrome://extensions/` → 开启 **开发者模式** → 点击 **加载已解压的扩展程序** → 选择 `.output/chrome-mv3` 目录。
2. **分享给别人**：运行 `npm run zip`，把 `.output/` 下生成的 `.zip` 压缩包发给对方，对方解压后按上述步骤加载即可（或直接上传到 Chrome / Edge 扩展商店）。

# 行路浏览器插件集合（Chrome / Edge Monorepo）

本仓库采用 **npm Workspaces + WXT + TypeScript** 管理多个浏览器插件，支持依赖共享、热更新开发与一键打包分发。

## 普通用户直接下载使用

1. 前往本仓库右侧的 **[Releases](https://github.com/supertiny99/xinglu-chrome-plugins/releases)** 页面，下载最新的 `xinglu-creator-assistant-*-chrome.zip` 并解压。
2. 打开 Chrome / Edge 地址栏输入 `chrome://extensions/`（Edge 为 `edge://extensions/`）。
3. 开启右上角 **开发者模式** → 点击左上角 **加载已解压的扩展程序** → 选择刚解压出来的文件夹即可使用。

## 仓库结构

```text
chrome-plugin/
├── assets/                             # 公共品牌素材（如行路原始 Logo）
├── extensions/                         # 所有浏览器插件（每个子目录为一个独立插件）
│   └── xinglu-creator-assistant/       # 行路创作助手（抖音/视频号/B站/小红书定时发布等）
├── packages/                           # （预留）多插件共享的公共工具或 UI 组件
├── package.json                        # 根 Workspace 配置与快捷脚本
└── .gitignore
```

## 插件列表

| 插件目录 | 插件名称 | 说明 |
| --- | --- | --- |
| `extensions/xinglu-creator-assistant` | 行路创作助手 | 自媒体多平台创作效率工具箱（已支持抖音、视频号、B站、小红书定时发布次日默认时间） |

## 常用命令（在仓库根目录执行）

```bash
# 安装所有插件依赖（仅需在根目录执行一次）
npm install

# 开发调试「行路创作助手」（自动拉起浏览器并热重载）
npm run dev:creator

# 生产构建「行路创作助手」（产物在 extensions/xinglu-creator-assistant/.output/chrome-mv3）
npm run build:creator

# 一键打包分发 zip（产物在 extensions/xinglu-creator-assistant/.output/）
npm run zip:creator

# 批量构建 / 打包 / 类型检查仓库内所有插件
npm run build:all
npm run zip:all
npm run compile:all
```

## 新增第 2 个插件的方式

1. 在 `extensions/` 下新建目录（例如 `extensions/xinglu-another-plugin/`），包含自己的 `package.json`、`wxt.config.ts`、`entrypoints/`；
2. 在根目录运行 `npm install` 自动链接 Workspace；
3. 在根 `package.json` 的 `scripts` 里加几行快捷命令即可。

## Git 使用建议

- 默认主分支：`main`
- 提交信息约定：`feat(creator): ...`、`fix(creator): ...`、`chore: ...`（括号内标注具体插件名，多插件提交记录一目了然）
- 发布版本时可打带插件前缀的 Tag，例如：`git tag creator-v1.0.0`

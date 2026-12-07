# Closure Compiler Desktop

[English](README.md) | **简体中文**

[Google Closure Compiler](https://developers.google.com/closure/compiler) 的桌面界面：粘贴 JavaScript，
选个压缩等级，拿到压缩后的代码。

基于 [Tauri](https://tauri.app) 构建，安装包只有几 MB，不带一整个浏览器运行时。

> **下载：** [最新版本](https://github.com/Steven-Qiang/google-closure-compiler-desktop/releases/latest)
> · **仓库：** [github.com/Steven-Qiang/google-closure-compiler-desktop](https://github.com/Steven-Qiang/google-closure-compiler-desktop)
> · **作者：** [Steven-Qiang](https://github.com/Steven-Qiang)

## 功能

| | |
|---|---|
| 压缩 | Closure Compiler，支持 `WHITESPACE_ONLY`、`SIMPLE`、`ADVANCED` |
| 警告 | `QUIET`、`DEFAULT`、`VERBOSE` |
| 语言 | 输入与输出各自的 ECMAScript 版本 |
| 包裹 | 自定义 `output_wrapper` |
| 文件 | 打开 `.js` 文件，保存输出 |
| 输出 | 复制到剪贴板、字符数、压缩比、耗时 |
| 界面 | 中英双语，按系统语言自动选择，工具栏可手动切换 |

快捷键：`Ctrl+Enter` 编译，`Ctrl+O` 打开，`Ctrl+S` 保存。

## 实现

```
┌─────────────┐   invoke    ┌──────────────┐   sidecar   ┌────────────────────────┐
│  WebView    │ ──────────> │  Rust 后端   │ ──────────> │ closure-compiler.exe   │
│ (HTML/JS)   │ <────────── │  (Tauri 2)   │ <────────── │ (GraalVM native)       │
└─────────────┘   结果      └──────────────┘   stdout    └────────────────────────┘
```

编译器是 [GraalVM 原生二进制](https://www.npmjs.com/package/google-closure-compiler-windows)，作为 Tauri
sidecar 打包，运行时不需要 Java，也不需要 Node.js。

## 开发

需要 Rust stable、Node.js 18+，Windows 上还需要 MSVC 构建工具。

```bash
pnpm install
pnpm sidecar     # 把编译器二进制复制到 src-tauri/binaries/
pnpm dev         # tauri dev
```

`pnpm dev` 会先跑 `sidecar`，只有全新检出时才需要手动执行一次。

## 构建

```bash
pnpm build       # tauri build → src-tauri/target/release/bundle/
```

Windows 上产物在 `src-tauri/target/release/bundle/nsis/`。

## 目录结构

```
src/               前端（纯 HTML / CSS / JS，无打包器）
src-tauri/         Rust 后端
├── src/lib.rs     命令：compile、open_file、save_file、copy_text、compiler_version
├── capabilities/  sidecar 与对话框的权限声明
└── binaries/      编译器 sidecar，由 pnpm sidecar 生成
scripts/           sidecar 拉取脚本
```

## 许可证

Apache-2.0 © [Steven-Qiang](https://github.com/Steven-Qiang)

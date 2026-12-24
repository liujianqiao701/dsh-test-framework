# dsh-test-framework

[![GitHub stars](https://img.shields.io/github/stars/liujianqiao701/dsh-test-framework?style=social)](https://github.com/liujianqiao701/dsh-test-framework)
[![npm version](https://img.shields.io/npm/v/dsh-test-framework?color=blue)](https://www.npmjs.com/package/dsh-test-framework)
[![license MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

**给 DeepSeek Harness 测试工程师的「测试工作框架」插件。**

一条指令把空文件夹变成产品 / 模块 / 版本 / 报告 / 归档骨架；AI 在会话里自动带上测试纪律，
开测前把需求拆分、版本、跨文档关联、环境账密逐项问清 —— **没登记，就不放行**。

中文 ｜ [English](README.en.md) ｜ [完整手册](docs/manual.zh.md)

![30 秒上手：一条命令生成测试工作框架](docs/demo.svg)

## 30 秒上手

```powershell
# 前置：Node ≥ 20，DeepSeek Harness ≥ 0.2.1-rc.1（DSH 0.2.x / 0.3.x）
dsh plugin --profile desktop add dsh-test-framework
# 重启 DSH，然后在一个空文件夹里新开会话，对 AI 说：
#   「用 test_framework_init 把这里初始化成测试工作框架，产品叫 示例产品」
```

命令行也能初始化：`npx dsh-test-framework init --product "示例产品" --root .\my-framework`
｜ 装好了吗：`npx dsh-test-framework doctor`

> **外部前置**：需要先配好 **playwright MCP**（`mcp__playwright__browser_*`）—— 插件里的真实浏览器操作 /
> 截图取证 / 接口取证只用它，没有替代路径。配置方法见[完整手册](docs/manual.zh.md)。

## 它替你解决什么

| 你以前的麻烦 | 插件怎么处理 |
| --- | --- |
| 新建文件夹要手工搭 `AGENTS.md` / skills / 模板 / 归档目录 | `test_framework_init` 一条指令生成；已存在的一律跳过、不覆盖 |
| 在子目录里开会话，框架根的约束**静默不加载** | 初始化时建 `.git` 项目根标记 + `.dsh\skills` 联接；插件再注入一段实时状态兜底 |
| 120 页需求文档，AI 自己乱拆、或者干脆不拆 | `test_framework_doc_probe` 探页数 / 章节 / 菜单命中 / 删除线；命中判据必须让你确认 |
| 跨文档关联、测试版本靠记性 | 写进 `框架登记.json`；缺字段 = 没问过，闸门拦住 |
| 环境地址、账号密码散落脚本和报告 | `test_framework_record` 统一落产品级规范；明文只进 `环境与账密.md` |
| 报告越堆越多，还写成密密麻麻一大长篇 | `test_framework_report_gc` 满 24 小时归档；模板强制结论先行 + 缺陷速览表 + 需求原文依据 |

## 装完你能得到

**7 个工具**

| 工具 | 一句话 |
| --- | --- |
| `test_framework_status` | 开工前先查：框架在哪、缺什么、能不能开测 |
| `test_framework_init` | 一条指令生成骨架（`.git` / `.dsh\skills` / 产品级规范 / 模板 / 归档） |
| `test_framework_module_add` | 加一个模块（= 一个叶子菜单）；带版本规范，一版一份互不覆盖 |
| `test_framework_link` | 跨端 / 上下游关联的双向体检：单向边、断链、端前缀、路由漂移 |
| `test_framework_record` | 登记需求文档与环境账密（机器读 JSON + 人读 Markdown 一起落） |
| `test_framework_doc_probe` | 零依赖 docx 探针：页数 / 章节树 / 表格 / 图片 / 删除线段落 / 拆分判定 |
| `test_framework_report_gc` | 报告满 N 小时自动归档（默认只预演，确认才真搬） |

**4 个自动加载的 skill**：`test-framework`（总契约）、`test-framework-onboard`（新需求强制引导）、
`test-framework-init`（初始化框架）、`test-framework-module`（新增 / 登记模块）。

**1 段系统提示词 + 2 个斜杠命令**：每次会话开头实时摆出「哪一项还没登记」；`/tf-status`、`/tf-gate` 随时查。

## 开测前的闸门

| 登记项 | 缺了会怎样 |
| --- | --- |
| `split` + `splitConfirmed` | 拆分方案没经你确认 → 拦住，不许 AI 自作主张 |
| `relatedDocs` | **缺 key** = 跨文档关联还没问过 → 拦住（`[]` 才是「问过，没有」） |
| `version` | 本次测哪版没确认 → 拦住 |
| `environments[]` | 测试环境与账密没登记 → 拦住 |

`test_framework_status` 返回 `ready: true` 之前，插件要求 AI 先把上面几项问清并登记。

## 适合谁

- 用 DeepSeek Harness 测需求、管测试资产的**测试工程师 / QA 团队**；
- 受够了「AI 不读需求就开测、报告没依据、版本口径混着写」的人；
- 想要一套可落地、可审计的测试工作流（框架契约 + 提示词闸门 + 归档）的人。

不适合：只需要在数据库或 API 上做一次性验证的场景 —— 这个框架管的是「持续的测试工作」，不是单点工具。

## 更多

- [完整手册（中文）](docs/manual.zh.md)：所有工具契约、引导流程、文件说明、边界、变更记录
- [README (English)](README.en.md)
- [npm](https://www.npmjs.com/package/dsh-test-framework) · [Issues](https://github.com/liujianqiao701/dsh-test-framework/issues) · [Releases](https://github.com/liujianqiao701/dsh-test-framework/releases)

MIT License ｜ 适配 DSH `>=0.2.1-rc.1 <0.4.0-0` ｜ Node ≥ 20

---

如果它帮你把一次需求测试从「AI 自由发挥」变成「有据可查」，点个 ⭐ 就是最好的支持：
**<https://github.com/liujianqiao701/dsh-test-framework>**

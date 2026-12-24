# dsh-test-framework · 完整手册

> 快速上手看根目录 [README](../README.md)；English: [README.en.md](../README.en.md)。
> 本文是完整手册（含安装细节、工具契约、边界与变更记录）。

---

> 面向**测试工程师**的 DSH 插件：把一个空文件夹变成你自己的「测试工作框架」，并在 AI 会话里
> **自动带上框架约束**、把「需求文档 → 子模块拆分 → 版本 / 跨文档关联 / 测试环境账密」这条链
> 做成**绕不过去的闸门**。
>
> - 宿主是 **cordis 插件**，**零第三方依赖**（只用 Node 内置模块），**无前端构建步骤**
> - 插件版本：`0.4.1` ｜ 适配：DSH **0.2.1-rc.1 ~ 0.3.x**（`dsh.engines.dsh = ">=0.2.1-rc.1 <0.4.0-0"`）｜ Node ≥ 20

---

## 〇、前置条件（**装之前先确认**）

| 外部 MCP | 必需？ | 没有会怎样 |
| --- | --- | --- |
| **playwright MCP**（`mcp__playwright__browser_*`） | ✅ **必需，且没有替代路径** | 「看着页面操作流程」这类验证**做不了**。框架铁律 10 要求「必须真实浏览器 + 真实点击/输入」，**明确不许**用只读 DOM / 只抓报文 / 离线脚本 / 旧截图冒充 —— 所以缺它**不是"降级运行"，而是"这条要求根本执行不了"**。<br>插件会在**会话开头的「测试框架状态」段落**和 **`test_framework_status` 输出**里报「**未检测到 playwright MCP（必需）**」；看到就先配好再开工 |
| `cr69_mcp`（Chromium 69） | 可选 · **默认不用** | 老内核 / 小视口**兼容性**验证做不了。⚠️ 浏览器动作**一律只用 playwright**（2026-10-22 用户裁定）；`cr69_mcp` 只在**用户明确要求验老内核**时才用 |

**配在哪**：DSH profile 的 `cordis.patch.yml` —— 加一个 `mcp-playwright` 服务（`serverName: playwright`，
命令用 `@playwright/mcp`），并且**必须有头（窗口可见）**，否则"看着"是假的。
⚠️ **改完必须重启 DSH**（profile 层不热加载）。

**自查**：

```powershell
# npm 安装的用户
npx dsh-test-framework doctor

# 在测试框架里（插件源码在 _plugin\ 下）
node _plugin\dsh-test-framework\lib\cli.js doctor
```

`doctor` 会把这三项逐个列出来（"已检测到" / "**未检测到**" / "无法判定"）。
⚠️ 口径说明：插件是靠读 profile 的 `cordis.patch.yml` 来判断的，**"未检测到"≠"一定不存在"**
（你也可能用别的方式起这个 MCP）—— 真查不到时它会说"**无法判定**"，不会硬下结论。

**契约自身的体积也要自查**（`AGENTS.md` 一路追加会把 DSH 的 **65536 字节**基线上限撑爆，超了会**静默截断**，
读到的契约缺一截而模型不知道）：

```powershell
node _plugin\dsh-test-framework\lib\cli.js budget     # 退出码 0 正常 / 2 余量告急或已超
```

正常时 `status` 也会无条件打一行数字；只有**告急/超预算**时才会在会话开头的闸门段落里提醒。

---

## 一、它解决什么问题

用 DSH 做需求测试时，反复出问题的是这几件事 —— 它们**不是能力问题，是纪律问题**：

| 痛点 | 本插件的处置 |
| --- | --- |
| 新建一个文件夹就要**手工搭一遍框架骨架**（AGENTS.md / skills / _templates / 产品级规范 / 目录联接） | `test_framework_init` 一条命令生成，**已存在即跳过、不覆盖** |
| 在 `<产品>\<模块>\` 这种**子目录**里开会话，框架根 `AGENTS.md` **静默不加载**（DSH 只认 `.git` 当项目根） | 初始化时建 `.git` 标记；并且插件**另注入一段实时状态**，没加载成也会明说 |
| 120 页的需求文档含 3 个子模块，AI **自己就拆了**或干脆不拆 | 探针给页数/章节/菜单命中 → 命中判据就**必须**用 `ask_user_question` 让用户确认，不许自作主张 |
| 某个业务逻辑其实写在**另一份需求文档**里，没人问过 | 闸门 `crossDocChecked`：**必须问过**（答"没有"要落 `relatedDocs: []`，缺 key = 没问过） |
| 需求文档路径不区分版本，测错版本全白干 | 闸门 `versionsConfirmed`，并在流程里写死"不许用文件时间判版本" |
| 每次都要重新问一遍环境地址、账号密码、数据库地址 | `test_framework_record` 落**产品级规范**（人读的 md + 机器读的 json），下次直接命中 |
| 密码散落到脚本和报告里 | 明文**只落 `_框架配置\环境与账密.md`**，`框架登记.json` 里只记指针（有测试守着） |
| 报告越堆越多，模块 `report\` 里几个月前的报告还混在最新一批里 | `test_framework_report_gc`：满 24h 的报告移进 `_archive\报告归档\<模块>\<日期>\`（**归档不是删除**，台账记着原名与日期）；agent 入口**默认只预演** |
| 报告写成"密密麻麻一大长篇"，看不出有几条、最严重的是哪条、差在需求哪一句 | `AGENTS.md` 铁律 4 + 测试报告模板**硬性要求**：结论先行 + 缺陷速览表在最前 + 一条缺陷一小节（≤20 行）+ 复现步骤可照做 + **每条写「需求原文依据」与「与需求不符点」** |
| 一个模块测了好几版，几版的口径/造数逻辑/坑**全揉在一份 `SKILL.md` 里**，用的时候不知道哪句对哪版 | 模块 `SKILL.md` 降为**索引**，每版一份 `skill\<版本>\SKILL.md`，**一版一份、多版并存、互不覆盖**；`test_framework_module_add` 传 `version` 就自动建好并回填索引 §8 版本索引 |
| **别的项目 / 别的工具的规矩渗进本框架** —— 它的"落盘必须在自己的工作区内"变成了本框架的规矩，于是模块里被建出一批**永远装不进东西的** `temps\` 空壳、模块 `SKILL.md` 里留下"照着做必然失败"的经验 | `lib\isolation.js`：① 会话开头先说清**当前会话的项目根是谁、会加载哪份 `AGENTS.md`**（嵌套仓库截断 / 找不到 `.git` 退回 cwd / 项目根跑到框架外，三种都认）；② 模块里出现**外部工具的工作目录**就报，并写明正确做法（落它自己的工作区 → 证据拷回模块 `data\`）；③ `doctor` 一并列出周边**所有**外部权威来源（别处的 `AGENTS.md`、`.trae` 规范库） |

---

## 二、装插件

### 路线 A：从 npm 装（别人用这条）

```powershell
# DSH 插件就是 npm 包 —— `dsh plugin ...` 本身就是转发给 pnpm
dsh plugin --profile desktop add dsh-test-framework

# 重启 DSH（profile 的 bundles 层与 cordis.patch.yml **不支持热加载**，不重启不生效）
```

装完看会话里有没有 `test_framework_status` 工具，或跑：

```powershell
npx dsh-test-framework doctor --profile desktop
```

### 路线 B：从源码装（改代码时用这条）

```powershell
cd <插件目录>
# ① 看计划（不写盘）
node lib\cli.js install --profile desktop

# ② 真装（链接安装：`link:` + 目录联接，不跑 pnpm）
node lib\cli.js install --profile desktop --apply

# ③ 重启 DSH
```

自检：

```powershell
node lib\cli.js doctor --profile desktop
```

`doctor` 会逐项报：插件清单 / 入口 / `cordis.patch.yml` / Node 版本 / 找不找得到 `dsh` 与 `pnpm` /
这个 profile 里**依赖与 bundles 两处是不是都有**（只有一处 = 半装 = 不会加载）。

### 可选配置

```yaml
# profile 的 cordis.patch.yml —— 把需求文档总根目录固定下来
- id: test-framework
  config:
    reqDocRoot: '<你的需求文档总根目录>'
```

不配也可以：省略时按「插件配置 → 环境变量 `DSH_REQ_DOC_ROOT` → `<用户主目录>\需求文档`」解析。
**插件里没有写死任何绝对路径**（有测试守着这一条）。

### 默认为什么**不**跑 `dsh plugin add`

默认走的是「**链接安装**」：备份 `package.json` → 给 `dependencies` 和 `dsh.profile.bundles`
各加一条 → 在 `node_modules` 里建一个**目录联接**。`link:` 依赖的本质就是这个联接，
所以这条路和 pnpm 的产出等价，但**不碰整棵 `node_modules`**。

`dsh plugin add` 会在 profile 目录里**真跑一次 `pnpm install`**。实测本机 desktop profile 的
`node_modules\@deepseek-ai` 处于**两个 dsh 版本混链**的状态（`profiles\node_modules` 下
`0.1.1-rc.2` 与 `0.1.5-rc.3` 混着指），一次 `pnpm install` 很可能把这棵树"规范化"掉、
**连带影响正在运行的 DSH**。装一个小插件不值得冒这个险。

要用官方命令（或补跑 pnpm）：

```powershell
# 官方命令：会真跑 pnpm install
node ...\cli.js install --profile desktop --apply --official
# 链接安装 + 之后再补跑一次 pnpm install
node ...\cli.js install --profile desktop --apply --pnpm
```

### 关于本机有多个 `dsh`

本机 npx 缓存里有 **4 个** dsh（`0.2.0-rc.2` / `0.1.7-rc.1` / `0.1.5-rc.3` / `0.1.1-rc.2`），
而 profile 的 `node_modules` 是混链的。所以 `doctor` / `install` 挑 dsh 的顺序是
**PATH → 这个 profile 自己链的那个 → npm 全局 → npx 缓存（版本降序）**，并把候选全列出来；
要指定就 `--dsh <dsh.cmd 路径>`。

（找 profile 自己链的那个时**要查两层**：`<profile>\node_modules` 与
`<dshHome>\profiles\node_modules` —— 本机 `@deepseek-ai\dsh` 挂在**上一层**，只查自己那层会挑错版本。）

**怎么确认真装上了**：重启后新开一个会话，看 skill 列表里有没有 `test-framework-onboard`、
工具列表里有没有 `test_framework_status`；或直接说一句"看下测试框架状态"。
（本次装到 `desktop` profile 后**无需重启就已生效**：会话的 skill 目录里已出现 4 个
`test-framework*` skill，`dsh --profile desktop --dump-config` 里能看到 `- id: test-framework`。）

### 卸载

```powershell
node lib\cli.js uninstall --profile desktop
```

只摘掉 profile 的依赖与 `dsh.profile.bundles` 条目（改前**一定先备份**成 `package.json.bak-testfw-<日期>`），
并摘掉手动建的那个目录联接（不然会留下一个指向已卸载插件的死链接）。
**不动框架工作区里的任何文件** —— 卸载插件 ≠ 删框架。

---

## 三、装完能得到什么

### 3.1 七个工具

| 工具 | 干什么 |
| --- | --- |
| `test_framework_status` | **开工前先调它**。返回框架根、产品与模块、登记到哪一步、**还缺哪些项**。`ready: false` 时不许直接开测 |
| `test_framework_init` | 把（空的）文件夹初始化成框架骨架。`dryRun: true` 只看计划 |
| `test_framework_module_add` | 新增一个模块（= 系统里的一个**叶子菜单**；父菜单不建目录、只作菜单路径）：建 `requirement/final/report/data/skill` + 渲染**模块索引** `SKILL.md` + 传 `version` 时再建 `skill\<版本>\SKILL.md`（**一版一份，互不覆盖**）并回填索引 §8 版本索引，最后**同时**回填框架根 `AGENTS.md` §三 与产品级 `模块路由.md` |
| `test_framework_link` | **跨端关联的只读体检**（**不改任何文件**）：查 关联边两端模块是否存在 / **单向边**（只有 A→B 没有 B→A）/ **链路断点** / **端前缀命名**（默认端不带前缀、非默认端必须带 `<端>-`）/ 非默认端没写逻辑业务对象 / 路由漂移 / 模块登记落点缺失。返回结论行 + 错误清单 + 摘要（模块数 / 关联边数 / 链路数 / 各端模块数）；命令行等价入口 `node lib\cli.js link` |
| `test_framework_record` | 把**需求文档登记**（版本 / 页数 / 拆分 / 跨文档关联 / 取消项核对）与**测试环境与账密**写进产品级规范：既写人能读的 md（`需求文档台账.md` / `环境与账密.md`），也写机器可读的 `框架登记.json` |
| `test_framework_doc_probe` | **零依赖**探一份 docx：页数（优先 Word 自己记的 `Pages`）、章节树、表格、图片数、**带删除线的段落数**、疑似子模块、命中的顶级菜单，以及**拆分判定** |
| `test_framework_report_gc` | **报告回收**：把满 N 小时（默认 24）的报告从模块 `report\` 移进 `_archive\报告归档\<模块>\<日期>\`。**默认 `dryRun: true` 只预演**，确认后传 `dryRun: false` 才真搬。它**不重写归档逻辑** —— 只是去找并调用框架里那份 `archive_reports.py`，所以不存在"两套规则打架" |

### 3.2 四个 runtime skill（自动加载）

| skill | 什么时候命中 |
| --- | --- |
| `test-framework` | 测试框架总契约：三层结构、目录约定、12 条铁律摘要、闸门表 |
| `test-framework-init` | 「初始化测试框架」「把空文件夹变成测试框架」 |
| **`test-framework-onboard`** | **「测这份需求文档」「新版需求」「要不要拆」「测试环境地址/账号密码」** —— 这就是那条强制引导流程 |
| `test-framework-module` | 「新增模块」「这个功能算哪个模块」 |

> ⚠️ runtime skill 的 rank 是 **250**；**项目级** skill（`<框架根>\skills\<同名>\SKILL.md`，rank 100）会覆盖它。
> 也就是说：你在自己框架里写的同名 skill 永远优先，插件不跟你抢。

### 3.3 一段系统提示词 + 两个斜杠命令

- **系统提示词段落**：每次组装提示词时求值，把「框架根有没有 `.git`」「哪个产品还缺哪几项登记」
  实时摆到模型面前。**空的时候返回空字符串**，不占上下文。
  > 这是"闸门拦得住人"的关键：产品级/模块级规范**不会被自动加载**，光靠 `AGENTS.md` 拦不住。
- **同一段里还会摆出"契约边界"**（`lib\isolation.js`）：当前会话的项目根是谁、**会加载哪份 `AGENTS.md`**、
  模块里有没有被塞进**外部工具的工作目录**。**只报要拦的**（嵌套仓库把项目根截断 / 向上没 `.git` 退回 cwd /
  项目根跑到框架外 / 模块里出现 `temps\` 这类目录），**一切正常就一个字都不说**。
  起因是**真事故**：别的项目的规矩渗进来，模块里被建出一批**永远装不进东西**的空壳。
  完整画面（含"周边有哪些外部权威来源"）在 `test_framework_status` 与 `doctor` 里。
- `/tf-status`、`/tf-gate`：等价于查状态，**不消耗模型回轮**（结果不进模型历史）。

---

## 四、引导流程长什么样（`test-framework-onboard`）

需求文档动辄 100+ 页，模型不可能整篇读进来。流程刻意设计成「先出结论 → 人确认 → 再动手」：

```
① test_framework_status            先认账，看缺什么
   定位需求文档（不许猜路径）
② test_framework_doc_probe         页数 / 章节 / 菜单命中 / 删除线段落 → 拆分判定（命中任一判据就停下来问）
     A 页数 > 100
     B 一/二级标题里有 ≥2 个独立业务功能名
     C 正文里有 ≥2 个不同的顶级菜单名   ← 最硬的判据，基本不误报
     D 用户口述里有并列词（"包含/以及/里面还有"）
   → ask_user_question 摆出「建议拆分方案 + 依据（章节号/页数区间）」等用户确认
③ 跨文档关联：问"本地还有哪些需求文档跟它有关联"（答没有要落 []）
④ 版本确认：问"本次测的是哪一版"（不许用文件时间判版本）
⑤ 环境与账密：页面地址 + 账号密码 + 数据库地址/账号密码 + 数据地址
⑥ test_framework_module_add × N（每个子模块一次）
⑦ test_framework_record（文档 + 环境）
⑧ test_framework_status 返回 ready: true 才允许开测
```

**范例**（用户自己举的例子）：需求文档写的是「**药品联动保障**」，正文里同时有 **缺药登记** +
**短缺评估** + **余缺调拨** → 必须拆成三个模块，各一个 `SKILL.md`、各一套 `requirement/final/report/data`。
需求原文只存一份，各模块 `SKILL.md` §9 用相对路径引用它。

**闸门口径**（这是判"问没问过"的唯一依据）：

| 字段 | 缺 key / 空 | 有值 |
| --- | --- | --- |
| `split` | `[]` 或没有 = **拆分未确认** | 模块名数组 + `splitConfirmed: true` |
| `relatedDocs` | **缺 key** = 跨文档关联**还没问过** | `[]` = 问过了、答"没有"；有值 = 关联文档的**本地绝对路径** |
| `version` | 空 = 版本未确认 | 如 `2606`、`2606beta3` |
| `environments[]` | 空 = 环境未登记 | 至少一个环境 + 对应库账密 |

---

## 五、文件说明

```
_plugin\dsh-test-framework\
├── package.json              清单：main / bin / exports / dsh.bundle.patch（成为 profile layer 的唯一凭据）
├── cordis.patch.yml          bundle patch：insert: [{ id: test-framework, name: 'dsh-test-framework' }]
├── README.md                 本文
├── lib\
│   ├── index.js              cordis 宿主入口：注册 4 skill + 7 工具 + 1 提示词段落 + 2 命令
│   ├── skills.js             4 个 runtime skill 的**正文**（跟着插件走，任何工作区都能用）
│   ├── tools.js              7 个工具定义（**手写 ToolDefinition**，不 import defineTool）
│   ├── framework.js          框架根识别 / 状态与闸门 / 框架登记读写 / 脚手架 / 模块登记（含**按版本建规范 + 回填 §8 版本索引**）/ 表格 upsert
│   ├── report-gc.js          **报告回收**：定位框架里那份 `archive_reports.py` 并调用它（**不重写归档逻辑**）
│   ├── budget.js             **提示词预算（64 KB）预检**：按 DSH 渲染口径复算 `AGENTS.md` 注入后的字节数（超了会被**静默截断**）
│   ├── docx.js               **零依赖** docx 探针：zip 自己解、XML 自己解
│   ├── templates.js          {{KEY}} 渲染（未替换的 key 保留 + 告警，不静默吞掉）
│   ├── install.js            安装 / 卸载 / 体检（默认链接安装，官方 `dsh plugin add` 可选，**先备份**）
│   └── cli.js                命令行入口（init、status、probe、report-gc、**budget**、install、uninstall、doctor）
├── templates\                生成到工作区的模板（AGENTS.md / README / 模块骨架 + **版本骨架** / 测试报告 / 框架级 skill / 产品级规范 / **报告回收脚本**）
└── test\
    ├── framework.test.mjs    69 条框架测试
    └── install.test.mjs      8 条装机测试（全部在临时假 DSH_HOME 上跑，绝不碰真 profile）
```

### 产出的框架工作区长这样

```
<框架根>\
├── AGENTS.md                 框架契约（DSH 自动读取，前提是根上有 .git）
├── README.md
├── skills\                   框架级 skill（DSH 自动发现）
├── .dsh\skills → ..\skills   **目录联接**，DSH 的 skill 发现入口
├── .git\                     **项目根标记**（DSH 的 findProjectRoot 只认 .git）
├── .dsh-test-framework.json  插件认框架根的标记
├── <产品>\
│   ├── _框架配置\            产品级规范：环境与账密 / 需求文档台账 / 模块路由 / 框架登记.json
│   ├── _冒泡测试\            冒泡测试规范 + archive_reports.py（报告回收脚本）
│   ├── _库结构\
│   └── <模块>\               SKILL.md（索引）+ skill\<版本>\SKILL.md（该版规范）+ requirement / final / report / data
├── _templates\
└── _archive\                 scripts / backups / outputs / **报告归档\<模块>\<日期>\**
```

---

## 六、边界（照实说，不含糊）

**做不到的 / 故意不做的**：

| 项 | 说明 |
| --- | --- |
| 解析**加密 docx** | 本机加密件是 OLE 容器，解密要 `msoffcrypto`（Python）。探针会**认出加密并给出处**（走框架级 `requirement-docs` skill），**不会假装读到了内容** |
| 解析**二进制 `.doc`** | 不是 zip，读不了；如实上报，建议另存为 `.docx` |
| 拆分方案**自动定案** | 不自动。命中判据只做一件事：**把 AI 摁住，让它去问用户** |
| 多步表单 UI | DSH 斜杠命令**只收裸文本**，且结果不进模型历史；真 UI 要 `dsh.client` + 槽位，而官方客户端构建工具链未随包发布。所以引导靠 **skill 正文 + `ask_user_question`** |
| 热加载 | 装完/改完 `cordis.patch.yml` **必须重启 DSH**（`dsh-web-app` 把 `hmr` 在 host plane 关掉了） |
| 覆盖已有内容 | 一律不覆盖。模块 `SKILL.md` 是**累积型文档**（框架铁律 9），要补内容请追加 |

**已知的实现取舍**：

- `lib/tools.js` **不 import `defineTool`** —— 插件常以 `link:` 安装（真实路径在 profile 之外），
  Node 解析不到 profile 里的 `node_modules\@deepseek-ai\*`。所以手写等价形状；
  `ToolRuntime.register()` 只强校验 `output.schema` + `output.render`，原始注册由工具自己校验参数。
- 同理，宿主入口**全部零静态 `@deepseek-ai/*` import**，服务一律用 `ctx.get(name)` 可选取 +
  方法名探测，每段注册外面包 `try/catch` —— **插件绝不能把 DSH 启动搞挂**。
- 注入的提示词正文会把 `{{` 打散成 `{ {`：`renderPrompt` 是**严格模式**，遇到未知 `{{变量}}` 会抛错。
- 登记函数（`recordDocuments` / `recordEnvironments`）**位置参数与对象参数两种都收** ——
  同模块里 `frameworkStatus` / `addModule` 用的是对象参数，两种形状并存太容易写错（开发中实际踩了两次）。

---

## 七、开发者自检

```powershell
cd <插件目录>
npm test                                                  # 72 条测试（64 框架 + 8 装机）
node lib\cli.js doctor --profile desktop                  # 环境体检
node lib\cli.js init --product "演示产品" --root .\tmp --dry-run   # 只看脚手架计划
node lib\cli.js probe "<任意 .docx 绝对路径>"              # 探一份真实需求文档
node lib\cli.js report-gc --dry-run                       # 先看会归档什么（不加 --dry-run 才真搬）
```

**框架测试 48 条**覆盖：脚手架完整性（含**版本骨架**与**报告回收脚本逐字节一致**）+
**生成物里没有没被替换的占位符** + **登记文件是合法 JSON**（Windows 反斜杠转义）
+ `框架登记.json` 被正确报成「本次新建」而不是「跳过」 + 不覆盖已有内容 + dryRun 不落盘 + 框架根识别 +
模块登记幂等且**不覆盖累积型 `SKILL.md`** + **闸门逐项拦住与放行**（含「`relatedDocs` 缺 key = 没问过」
「`[]` = 问过答没有」）+ **密码只落 md 不进 json** + 登记幂等 + **登记函数两种调用方式都行** +
表格 upsert 三种动作 + 渲染告警 + **全部模板只用已知占位符** + docx 探针（非 Office / 不存在 / OLE 加密）
+ zip 与 XML 基础件 + **skill/工具定义形状合法** + **skill 里提到的工具名都真的注册了**
（反向也查：每个工具都至少被某个 skill 提到）。

**（0.2.0 新增）版本化模块规范 4 条**：<br>
① `addModule` 带 `version` → 索引与 `skill\<版本>\SKILL.md` **两份都落**，且**索引 §8 版本索引自动补行**、§1「当前在测版本」跟着走；<br>
② **两版并存**：`2607` 新开一份，`2606` **逐字节不变**；同一版重复登记**不堆重复行**；<br>
③ 不给 `version` → **不建版本规范且必须显式告警**（不许静默少文件）；<br>
④ 模板自带「按版本分开」三件套（版本骨架含 §V1~§V6、模块骨架指向 `skill\<版本>\`、脚手架不漏搬子目录）。

**（0.2.0 新增）报告回收 5 条**：`productsWithScript` 只认**真落地了脚本**的产品 +
`planReportGc` 默认 `dryRun`、指到**落地脚本**、`--hours/--all` 透传、没脚本/没注入 `listProducts` 都**明确失败** +
`renderReportGc` 人类可读且原样带出脚本输出 + `runReportGc` **真跑一次 dry-run**（本机没 python 就明确 skip，
**不许假装通过**）+ `report_gc` 工具**描述与行为一致**（不传 `dryRun` 时规划出来必须带 `--dry-run`）。

**（0.2.0 新增）模板契约 2 条**：`AGENTS.md` / `README.md` 模板**不许再出现旧归档根 `_archive\冒泡测试\`**，
且必须写明版本化 skill 两层、报告硬要求（缺陷速览 / 需求原文依据 / 与需求不符点 / 复现步骤）。

**（0.2.8 新增）防干扰 8 条**：干净框架**一个字都不报**（空字符串、不占 token）+
**嵌套仓库截断契约**要报、且**不许误诊成"框架根没有 `.git`"** + 项目根跑到**框架外面**时要**点名**实际会加载哪份 `AGENTS.md` +
`skills\` **是辅助目录不是产品**（回归：曾把 `vision-read\engine` 误报成"外来目录"）+ 模块里的 `temps\` **算污染**、
而散落**文件**只算"没归位"且**不进闸门**（本框架自己就有个有意的生成产物）+ `.git` 缺失要报 +
**外部权威只报告、不进闸门**（兄弟目录的 `AGENTS.md` / `.trae` 扫得到）+ **有发现时闸门不许因为"登记没问题"就整段跳过**。
> "向上没 `.git` → DSH 退回 cwd"那条**没固化成用例**：它要求被测目录上游**真的没有 `.git`**，
> 而本机 `C:\.git` 是存在的（临时夹具都在 `C:` 上）—— 这条在 `D:` 上实测通过，但不写进单测免得变成环境依赖。

**装机测试 8 条**（**全部在临时假 `DSH_HOME` 上跑，绝不碰真 profile**）：
`listProfiles` 只认有 `package.json` 的目录 + 找不到 profile / 没声明 `dsh.bundle.patch` 要报错 +
link 模式**先备份**、写依赖与 bundles、**建出的联接真能解析回插件目录** + **不动别人的依赖** +
幂等不堆重复项 + 认出「半装」状态 + 卸载摘干净（依赖 / bundles / 死链接）**但不动别人的依赖、不删备份** +
装机计划里必须写明「要重启」与「默认不跑 pnpm」。

> `npm test` 刻意用 `node test/*.mjs` 直跑，**不用 `node --test test/`** ——
> 后者会给每个文件起子进程，在受限沙箱里会撞上 `spawn EPERM`。

---

## 八、变更记录

| 日期 | 版本 | 变更 |
| --- | --- | --- |
| 2026-12-24 | 0.4.1 | **让插件「更容易被看见、被收藏」：README 首屏重写 + 英文 README + 一次性 Star 时刻**。**① 文档**：原 62.5 KB 的 README 整体移为 [`docs/manual.zh.md`](manual.zh.md)（完整手册，细节未删）；新 `README.md` 约 5.4 KB：徽章 + 中英入口 + 一句话价值 + `docs/demo.svg` 终端演示（真实 CLI 输出节选）+ 30 秒上手 + 痛点对照表 + 7 工具 / 4 skill / 2 命令 + 闸门字段表 + 适合谁 + 底部 Star CTA；新增 `README.en.md`（约 6.2 KB 英文首屏）。`package.json` 的 `files` 加 `README.en.md` / `docs`，版本 0.4.0 → 0.4.1。**② 代码**：新增 `lib/star-hint.js`（`STAR_URL` / `STAR_HINT` / `claimStarHint()`）—— 只在**第一次真实建出骨架**（非 dryRun 且 `plan.created.length > 0`）之后，于 `test_framework_init` 与 CLI `init` 输出末尾追加一行 Star 提示；标记落 `$DSH_HOME/dsh-test-framework/star-hint.json`（用户级，不写项目目录；CLI 与工具共用）。红线：每台机器只提示一次；dryRun / 失败 / 空操作不出现也不消耗机会；标记读写失败静默降级、绝不影响初始化；**不自动 Star、不联网、不埋点、不与任何功能闸门挂钩**。**③ 测试 83 → 88 全绿**（80 框架 + 8 装机）：+4 Star 时刻（首现且第二次不再出现 / dryRun 与参数错误不消耗 / created=0 不消耗 / 标记写失败照常初始化）+1 文档守卫（README + 手册覆盖 7 工具、无 `dist\cli.js`、首屏不足 12 KB、demo / 英文 / 手册 / Star 链接齐全、英文 README 覆盖 7 工具）；原文档一致性用例改为同时读 README 与完整手册。 |
| 2026-12-15 | 0.4.0 | **适配 DSH 0.3.0-rc.2（同时保留 0.2.x 兼容）**。按 `docs/upgrade-guide/v0.3.0-rc.2/` 逐条比对插件用到的每个表面，结论是**插件本来就踩在稳定面上**，所以这次只改**元数据**，代码一行没动。<br>**逐项核对结果**：① `tools.register({name,description,parameters,output:{schema,render},execute})` —— 0.3.0 `dsh-tools` 的 `assertToolDefinition()` 硬校验项**与 0.2 逐字相同**（要求 `output.render` 是函数、`output.schema` 属于受支持 JSON Schema 子集、`name` 不得是保留名 `run_code`），7 个工具定义原样通过。② `skills.register({name,description,whenToUse,content,source})` —— `validateRuntimeSkill` 仍只校验 name/description/invocation，`source:'runtime'`（rank 250，被项目级 rank 100 覆盖）语义未变。③ `systemPrompt.section({name,order,text})` —— 形状未变（注意 0.3.0 的 `system-prompt/assemble` **不再携带 tools**，但本插件只贡献**提示词段落**、不贡献工具清单，不受影响）。④ `commands.register({name,description,handler})` —— 未变。⑤ `ctx.inject([服务名], cb)` —— cordis 4.2.0 仍在，`registerWhenReady()` 的时序兜底继续有效。⑥ **提示词预算常量 65536 字节** —— 0.3.0 的 `dsh-agent-instructions` README 仍写明每条链 65,536 字节，`lib\budget.js` 无需改。<br>**唯一动的地方**：`package.json` 的 `dsh.engines.dsh` 从 `"*"` 收到 **`">=0.2.1-rc.1 <0.4.0-0"`**。理由：0.3.0 起 **`engines.dsh` 单独决定兼容性**（存在 DSH peerDependencies 时忽略它们），宽到 `"*"` 等于对外承诺"任何版本都能装"，而实际只在 0.2.1-rc.1 起的 API 上验过；收窄后**装错版本会在加载时明确报不兼容**，而不是静默半死。版本 `0.3.4` → `0.4.0`（放宽支持面属于 minor）。<br>**刻意没改**：① 保持**零静态 `@deepseek-ai/*` 导入** —— 本插件是 link 安装、活在 profile 之外，一旦静态 import 宿主包就会在版本不匹配时**整个插件加载失败**，现在的 `serviceOf` / `pickMethod` / `ctx.inject` + try/catch 写法在任何版本上都只会降级、不会拖垮 DSH 启动；② 不用 0.3.0 新增的 `dsh-tool-registry-*` 那套 `register(tool,{when})` / `resolve()` / `definitions()` —— 那是给**工具注册中心**用的，`ctx.tools.register(definition)` 这层门面没变。测试 **83/83 全绿**（75 框架 + 8 装机），未新增用例：这次没有行为变化，新增断言只会重复测同一件事。 |
| 2026-11-17 | 0.3.4 | **修「7 个工具一个都没注册」—— 原因是注册竞态，不是 API 不兼容**。**症状**：DSH `0.2.2-rc.3` 桌面上 4 个 runtime skill 正常出现，但 `test_framework_*` **一个都调不到**，界面无报错、无提示。<br>**根因**：cordis 服务是**异步挂载**的。`apply()` 执行时 `skills` 往往已就位，而 `tools` / `systemPrompt` 还没挂上；原实现当场用 `serviceOf(ctx,'tools')` 探测，探测不到就 `return`，整段注册被跳过，只在 stderr 留一句 `warn()`（GUI 里看不到）。**工具定义本身是对的**（`output:{schema,render}`、`parameters` JSON Schema 齐全，`dsh-tools.register()` 的硬校验能过），所以纯粹是时序问题。<br>**修法**：新增 `registerWhenReady(ctx, 服务名, 标签, register)` —— 服务已在就**立刻**注册（不会重复）；还没到就挂到 `ctx.inject([服务名], cb)` 上等它就绪；更老的 cordis 没有 `ctx.inject` 时退化为当场注册。**没有**改成 `export const inject = [...]`：那会让整个插件在服务缺失时不激活，连 4 个 skill 一起丢掉。四段注册（skill / 工具 / 提示词段落 / 命令）各自等各自的服务，互不拖累。<br>**顺带修掉两个真 bug**：① **CLI 假红** —— `node lib\cli.js link` 在 `_plugin\dsh-test-framework\` 里跑时，插件自带的 `.git` 把"项目根"截断到插件目录，`templates\` 被当成产品，报 `E_REGISTRY_MISSING` 且退出码非 0；新增 `resolveRoot()`（`--root` → 向上找 `.dsh-test-framework.json` → 退回 cwd），现在插件目录里跑与框架根一致（exit 0 全绿）。② **文档陈旧** —— README / 安装说明共 **11 处** `dist\cli.js` 是"源码回退到 `lib\` 布局"之前的路径，照文档敲必 file not found；另外 README §3.1 工具表**漏了 `test_framework_record` 整行**（残骸还挂在 `link` 行尾），已补回。<br>**测试 77 → 83**：+1 工具名集合钉死（`REQUIRED_TOOLS` 七个，少一个就红）；+2 `apply` 时序（服务缺失时挂 `ctx.inject` 且不抛 / 服务就绪时当场注册 7 个、不重复挂）；+1 `tools` 晚到由 inject 回调补注册 7 个（**DSH 0.2 的真实时序**）；+1 文档一致性（README 覆盖全部工具名 + 两处文档不得再出现 `dist\cli.js` —— **这条在修文档前是真红**）；+1 `resolveRoot` 三层行为（`--root` 优先 / 子目录向上找到框架根 / 找不到退回 cwd）。`cli.js` 另加**入口守卫** `isEntryPoint()` —— 没有它，测试 `import` 会把测试脚本的 argv 当命令行参数、把进程 `exitCode` 设成 2。 |
| 2026-10-22 | 0.3.3 | **给 `AGENTS.md` 装上「64 KB 提示词预算」预检 —— 防止契约越写越长、尾巴被 DSH 静默砍掉**。**起因是真事故**：本框架的 `AGENTS.md` 一路追加到 **65494 字节**，被 DSH 截断到 **65143**，注入内容里多出一句 `Workspace instruction budget 65536 bytes: truncated AGENTS.md from 65494 to 65143 bytes` —— **契约尾部静默缺失，而模型不知道自己少读了什么**。<br>**口径（不是估算，是照抄 DSH 实现）**：`workspace-instructions` 把工作区指令文件渲染成**一条**基线消息，`maxBytes` 默认 **65536**；`renderInstructions` 复算 `"<system-reminder>" + "\\n" + intro + "\\n\\n" + Σ("Instructions from: <displayPath>\\n\\n" + 正文) + "\\n</system-reminder>"`，并把 `</system-reminder>` 转义成 `<\\/system-reminder>`（多出的字节也算）。单文件 `AGENTS.md` 的**固定开销实测 304 字节**。<br>**新增 `lib\\budget.js`（零依赖）**：`measurePromptBudget` 出 `used / headroom / ratio / overhead` 与三档结论 **ok / tight（余量 < 1024）/ over**；`checkPromptBudget` 把**用户级 `~/.dsh/AGENTS.md` 与框架根 `AGENTS.md` 一起算**（两份都吃同一份预算，这正是"用户级文件也会挤掉项目契约"的原因）；`renderBudgetBlock` **只在 tight/over 时非空**（正常不占提示词）。<br>**接入**：① `frameworkStatus()` 新增 `promptBudget`；② **会话开头的闸门段落**在告急/超预算时说明后果与处置（"先丢宽范围文件、再截断本文件"，处置是**按主题剪到 `_archive\\outputs\\<主题>-<日期>\\` 正文只留一行指针**，不许删铁律、也不许拆成多份"都加载"）；③ `status` 每次**无条件**打一行数字；④ 新 CLI 子命令 `budget`（`--root / --max-bytes / --reserve / --json`，退出码 **0 正常 / 2 告急或超预算 / 1 自身出错**）。<br>**框架侧同名实现**：`skills\\framework-guard\\scripts\\check_prompt_budget.py`（零依赖，同口径），并作为第 **[G1]** 项接进开工自检 `check_isolation.py`（`查七件事`）。<br>**顺带做的减法**（给这条机制让出余量）：把 `AGENTS.md` §六「报告回收」的操作细节与 §三 的口径变更沿革**按主题剪进归档与产品级规范**（`_archive\\outputs\\framework-tidy-20261015\\` + `_配置\\负责模块.md` 附「口径变更沿革」），正文只留一行指针 —— **64092 → 62504 字节，余量 1140 → 2728 字节**。<br>**验证**：`node lib\\cli.js budget` 与 `python check_prompt_budget.py` 两边数字**逐字节一致**（62808 / 65536）；`--max-bytes 60000` 正确判 over 并退出 2；测试 64 → **69 条框架**（+5：渲染口径/固定开销 304、三档判定、用户级文件计入预算、ok 时不注入、缺 `AGENTS.md` 时报错），`npm test` **77/77 全绿**。 |
| 2026-10-22 | 0.3.2 | **清掉整套外部工具链（kw / keyword_mcp）的所有推荐口径，只留 playwright MCP**（用户原话：**「关于kw的相关全部清掉，只能用 playwright mcp」**）。**改动**：① `lib\prereq.js` 的前置条件清单里**整条删掉** `keyword_mcp`（原来是 `required: false` 的「建议」项）—— 接口取证改走 playwright `browser_network_requests` / `browser_network_request`，toast 用 `browser_evaluate` 读 DOM，**不再有第二条取证通道**；② `templates\AGENTS.md` 的「点击优先 playwright、取证优先 kw」整句作废，改成「一律只用 playwright」；③ `templates\README.md`、`templates\skills\{requirement-docs,vision-read}\SKILL.md`、`templates\产品\_冒泡测试\冒泡测试规范.md`、`templates\产品\_框架配置\需求文档台账.md` 同步；④ `lib\isolation.js` 的注释不再点外部工具名。**口径**：`cr69_mcp`（老内核兼容性）**保留登记、但标为「可选 · 默认不用」** —— 浏览器动作仍一律只用 playwright，只有用户**明确要求验老内核**时才用。 |
| 2026-10-19 | 0.3.1 | **文档校正：工具数 6 → 7，并补上漏掉的 `link`**。`lib\tools.js` 注册的一直是 **7 个**工具（`status` / `init` / `module_add` / `link` / `record` / `doc_probe` / `report_gc`），README §3.1 也一直写「七个工具」，但 `安装说明.md` 里写成了 **6 个**、列举功能时还**漏了「校验跨端关联」** —— 照那段看的人根本不知道有 `link` 可用。<br>**起因**：往 DSH 插件市场提交时，维护者按代码核出这个数字对不上（顺带指出描述里**没写 playwright MCP 是硬前置**），两处一并改；框架根 `AGENTS.md` / `README.md` 的同一处错数字也已改正（**不在本仓库**）。<br>**纯文档改动，代码一行没动**；`npm test` 仍 **72/72**（64 框架 + 8 装机）。 |
| 2026-10-15 | 0.3.0 | **模块的定义改成「叶子菜单」，并给框架加上「跨端业务关联」的登记与校验**。起因：同一件事常常横跨多个端（中心端 / 成员端 / 患者端 …），模块却只按顶级菜单建 —— 于是「这个功能在另一端有没有对应实现、在哪个环节交接、共享哪张表」没人说得清，报告与需求原文之间也对不上号。<br>**① 新口径**：**模块 = 系统里的一个叶子菜单**（父菜单不建目录、只作菜单路径）；每个模块带两个新属性 —— `end`（端）与 `businessObjects`（逻辑业务对象，跨端对齐的唯一抓手）；**模块名 = `<端>-<逻辑业务对象>`，默认端不带端前缀、非默认端必须带**（默认端由 `框架登记.json` 的 `ends[].default === true` 决定）。<br>**② 登记结构**：`框架登记.json` 新增顶层 `ends[] / relations[] / flows[]`，`modules[]` 新增 `end` / `businessObjects`；`addModule` 新增 `end` / `businessObjects` / `links` 三个可选入参，按 `(from,to,businessObject,flow)` **幂等 upsert** 关联边（同键就地更新，不堆重复行），并自动重算两端的 `registeredOnBothSides`（**只写一边 = 单向**，两边都登记后自动变双向）。<br>**③ 模块 `SKILL.md` 新增「§关联模块」段**：**只追加**（表在就段内 upsert 一行、表不在就补段、新段优先插在 `## 归档索引` 之前），固定八列 `关联模块 / 方向 / 关联类型 / 业务对象 / 交接点 / 共享表 / 对端路由 / 说明`，**反复登记不堆行**。<br>**④ 新工具 `test_framework_link`（只读）** + CLI `link` 子命令：查 `E_MODULE_MISSING` / `E_ONE_WAY` / `E_FLOW_BROKEN` / `E_END_PREFIX` / `W_NO_BUSINESS_OBJECT` / `W_ROUTE_DRIFT` / `W_REGISTERED_IN` / `W_DUPLICATE_MODULE`（外加登记读不到时的 `E_REGISTRY_MISSING`）；退出码 0 = 无错误（**warning 不拦人**）。<br>**读登记时对"人手写的那套口径"做了兼容**（真机上撞出来的）：端名认 `name` 或 `key`、链路节点认 `order` 或 `nodes`、路由认 `routes{from,to}` 或扁平的 `fromRoute`/`toRoute`（后者只在**像路由**时才比对，因为那两列常装菜单路径/入口描述）、`from`/`to` 允许写**端名**（有的端整端不拆模块，如 H5 患者端）—— 不兼容就会出现"每个模块都报端前缀错、整条链路报模块缺失"的误报洪水。<br>**⑤ 闸门新增 `linksChecked`**：**纯登记就能判**的三类问题（单向边 / 链路断点 / 端前缀）为零即通过；**刻意不含**需要读磁盘的 `E_MODULE_MISSING`（它在 `missingItems` 里单独提问）；**老产品不会被这条拦住** —— 没有任何模块声明非默认端、且没有任何关联边时**视为通过**。<br>**⑥ 模板同步**：`AGENTS.md` 加「跨端业务关联」一节 + 叶子菜单口径 + 闸门表补 `linksChecked` + `_框架配置` 列 `模块关联.md`；`模块路由.md` §2 加端前缀命名规则、文末加 §6 指向；新增产品级模板 `_框架配置\模块关联.md`（§1 端清单 / §2 业务对象↔各端模块 / §3 关联边表〔固定 12 列〕/ §4 链路图 / §5 旧名↔新名 / §6 维护规则）；模块骨架 `SKILL.md` 加「§关联模块（跨端 / 上下游）」段。<br>**⑦ `relations[]` 的字段名以产品登记的规范口径为准（写规范名 + 留兼容别名）**：**写**出去的是 `tables`（字符串，多个 `<br>` 分隔）/ `fromRoute` / `toRoute` / `note`，**同时保留** `sharedTables[]` / `routes{from,to}` / `nameVariance`+`evidence`+`status` 作兼容别名（两套都写、读哪套都行，产品侧脚本与插件写出来的是同一套）；规范名**没值时不写这个键**（不留空壳字段）。**读**的时候两套都吃，`links` 入参也两套都收（`tables` / `fromRoute` / `toRoute` / `note` 可平铺传）。手写口径一并写进模板：端 = `ends[].key`、链路节点 = `flows[].nodes`。<br>**⑧ 真机复跑又修两处判据（都是"我误报、产品没错"）**：① **「整端一个模块」的例外** —— 有的端（如 H5 患者端）整端不拆模块、目录名直接用端名，原判据会拿 `<端>-` 前缀去报 `E_END_PREFIX`；现在**模块名 == 它自己声明的端名**时放行（同时留一条 `W_WHOLE_END_MODULE` 提示，要求写进 `模块关联.md` §1 交代清楚），同一端下**其它**模块照旧必须带前缀。② **路由漂移只比路径** —— 两边常写成 ``H5 `/CPR/patient/?orgCode=<机构>` `` 与 `` `/CPR/patient/?orgCode=<机构编码>` ``，整串比必然"对不上"，但**路径是同一条**；现在只比**第一个 `/` 路径段（`?` 之前）**，路径真不同才报（查询参数、散文前缀、`<占位符>` 措辞差异一律不算漂移）。<br>**⑨ 幂等更新不许毁数据（同键 upsert 的通用原则）**：同一条边重复登记时，**本次没显式给的字段一律沿用旧值** —— 先前是"无条件覆盖"，于是"只补一句 `links`"会把对端手写的 `note`、散文形态的 `fromRoute`、共享表覆盖掉，还会把 `status: 已确认` **降级成 `待核`**（与模块侧那个真机缺陷同一类，属**静默数据损坏**）。现在 12 个字段逐个走"给了才改、没给沿用"；**显式给了仍然覆盖**（不是只进不出）；本次不给 `flow` 时还会放宽键去命中已有的那条边，不再堆重复边。<br>**⑩ `note` 定为「人写的自由文本」（拍板：禁止机器拼接）**：`relations[].note` 在单一事实源里是**人确认过的散文**，插件拿 `nameVariance/evidence/status` 拼一个塞进去，会被后续会话误当成"已确认口径"。现在 **`note` 只在调用方显式给出时才落键**；**缺位时**由模块 `SKILL.md`「§关联模块」的说明列在**渲染期**拼一个带 **`[自动]`** 前缀的兜底串（`[自动] 名字差异；依据：…；状态：…`）—— 前缀就是它的身份声明，且**只进 markdown、绝不进 JSON**（有测试直接 grep 登记文件里不许出现 `[自动]`）。<br>**验证**：`npm test` **72/72 全绿**（64 框架 + 8 装机）；另在**临时目录**（`%TEMP%\tf-link-check\`，**不在框架里**）真机造一个 3 模块 / 2 条单向边的产品，`node lib\cli.js link --product 临时产品` 如实报出 **2 条 `E_ONE_WAY`**（退出码 1）；补上反向边后重跑 → `✅ 关联登记自洽`、`linksChecked = true`（退出码 0）；再插一条断链 `flows[]` → 报 `E_FLOW_BROKEN`（临时目录用完即删）。<br>**真机跑出来的三个真缺陷（已修，都有回归测试）**：① **补登记反向关联边会把已记字段抹成「（待补）」** —— `addModule` 幂等重入时无条件用本次入参覆盖 `route` / `menu` / `menuPath` / `doc` / `version`，而"在对方模块补一条 `links`"这种调用根本不会重复填这些字段，于是路由被悄悄清空（真机上就是这么踩到的）。现在改为**本次没显式给的沿用登记里已有的值**。② **占位符路由被当成真路由** —— `模块路由.md` 的"页面路由"列回填的是 `（待补）` 时，`W_ROUTE_DRIFT` 会拿它去比对，凭空报一堆"路由漂移"（**只算 warning，不拦人，但纯属噪音**）。现在该列按"填没填"判，占位符等于没填、不参与比对。③ **读不了"人手写的那套字段名"**（最严重的一类）：插件自己写的是 `ends[].name` / `flows[].order` / `relations[].routes{from,to}`，而人手写的产品登记用的是 `ends[].key` / `flows[].nodes` / `tables` / 扁平的 `fromRoute`/`toRoute`，且 `from`/`to` 里**会出现端名**（有的端整端不拆模块）—— 按插件自己的字段名去读，会把**默认端读成空串**（于是 22 个模块全被判"非默认端、缺端前缀"）、把端名判成"模块缺失"（整条链路报错洪水）。现在这些字段名**两种都吃**，端名视为合法链路节点，扁平路由只在**像路由**时才比对（那两列常装菜单路径/入口描述）。顺手加了 `W_DUPLICATE_MODULE`（`modules[]` 同名重复登记 —— 真机上确实有）。**对真机在用的那份人手写登记做只读复跑**：22 模块 / 42 边 / 5 链路 / 3 端 → **0 错误、10 条提示**（全是 `W_REGISTERED_IN`：那 10 个模块的条目里没写 `registeredIn`），工具一个字都没改那份文件。<br>**⑪ 提交前复扫：把「模块 = 顶级菜单」这个被推翻的旧口径在模板里清干净**（用户口径："先修残留，再一起提交并发布"）。0.3.0 改了契约与主要模板，但**要发出去给别人初始化新产品的 `templates\`** 里还留着 6 处旧定义：① `templates\产品\_冒泡测试\冒泡测试规范.md`（§0 标题「一个模块 = 一个顶级菜单」、模块↔菜单定义、「本次测的模块（= 顶级菜单）」）；② `templates\产品\_框架配置\需求文档台账.md` 判据 A/C（「100 页以上**不可能是一个顶级菜单**的事」「**一个模块 = 一个顶级菜单**（本框架的定义）」）；③ `templates\README.md` 两处；④ `安装说明.md` 目录树一处。<br>**处置**：统一改成「一个模块 = 一个叶子菜单」，并把**字段占位符**一并规范化 —— `<顶级菜单> / <二级菜单>` → `<父菜单> / <叶子菜单>`（遍历清单 JSON、预检结论表、缺陷记录表、复现步骤共 6 处）；**同时保留** `顶级菜单` 作为**父菜单**的字段名（`模块路由.md` 的列定义、`模块骨架 §1`、`AGENTS.md` 的 `` `<顶级菜单>` > `<叶子菜单>` `` 示例都是合法用法，不是残留）。**模块骨架 §1** 另补说清父子关系（`{{MENU}}` = 父菜单、`{{MENU_PATH}}` = 完整路径、本模块是该路径上的叶子），`description` 改以 `{{MENU_PATH}}` 打头。<br>**复扫**：全包（排除 `node_modules` / `.git`）搜「一个模块 = 一个顶级菜单 / 模块 = 顶级菜单」→ **0 处**。<br>⚠️ **一次误判已更正**：`lib\skills.js` 里 4 个 skill 的描述**本来就是新口径**（`test-framework-module` 逐字写着「**模块 = 系统里的一个叶子菜单**」，`test-framework` 正文还专门写「模块 = 叶子菜单（**不是顶级菜单**）」）。我是在 **DSH 的 skill 会话快照**里看到旧文案才一度当成源码残留 —— **快照 ≠ 当前文件**，特此更正、不上工单。 |
| 2026-10-14 | 0.2.9 | **脱敏收尾：示例文档名不再照抄真实客户文档**。`templates\产品\_框架配置\需求文档台账.md` 的「文档名」填表口径里，举的例子直接用了**真实需求文档名**（带客户文档编号前缀 + 真实模块名 + 括号版本后缀），等于把"业务方给了哪份文档"写进了公开仓库 —— 这是 0.2.1 / 0.2.6 踩过的**同一类坑的第三次**（前两次分别漏在源码模板、变更记录里）。<br>**处置**：示例改为中性形态 `16-XX功能需求方案(A).docx`（**保留"编号前缀 + 括号后缀"的形态示范**，因为这一列的填写要点正是"别把编号和后缀丢了"），反例一并改为不点名的「那个需求文档」。<br>**守卫补强**：把那个真实文档名连同它的**模块名**与**编号+名称组合**共三条补进**本机词表** `.privacy-blocklist.txt`（词表**不进仓库**、已被 `.gitignore` 忽略，公开仓库里跑测试会自动 skip）—— 此后"外传前复扫"这条测试会拦下同类泄漏。⚠️ **本条变更记录第一次提交时正是被这条守卫拦下的**（写"我脱敏了什么"的笔记本身没脱敏 —— **第三次**踩同一个坑），现已改为不点名。<br>**验证**：词表补条后 `npm test` **56/56 全绿**（48 框架 + 8 装机）。 |
| 2026-10-14 | 0.2.8 | **给框架装上「不被别的项目 / 框架干扰」的机制**（按用户口径："加上不被干扰机制，不要被其他项目的框架影响，要严格执行当前我的项目框架要求"）。**起因是真事故**：本机**另一套工具链的工作区**自带**另一份完整 `AGENTS.md`** 与 `.trae\` 规范库，它的"落盘必须在自己的工作区内"渗进了本框架 —— 模块里被建出一批**永远装不进东西**的 `temps\_P1_temps\` 空壳（工具会**拒收工作区外路径**），模块 `SKILL.md` 里还留下"照着做必然失败"的经验。根因不是谁手滑，而是**没有裁决规则**，于是"迁就外部"成了默认。<br>**① 契约层**（随框架走）：框架根 `AGENTS.md` 新增 **§零「权威、边界与冲突裁决」**，并写进铁律 1 —— 本框架是**唯一权威**；外部规则（别处的 `AGENTS.md`、`.trae\` 规范库、任何 MCP 工具自带的工作区限制与目录习惯）**只在其自身范围内有效**，**不得**改写本框架的目录结构 / 产出落点 / 命名规则 / 流程 / 铁律；**落点永远以本框架为准**（外部工具要路径 → 落它自己的工作区 → **证据拷回**模块 `data\`）；**两全不了就停手 + 报告两个来源**，不许静默选一个。附已知外部体系识别表 + 一行只读自检。<br>**② 能力层**：框架级 skill `framework-guard`（自动加载）+ 只读自检 `check_isolation.py`（契约来源 / 外部权威 / 嵌套 `.git` / 三级落点 / 两个标记 / 代码里的外部工作区路径）。<br>**③ 执行层 —— 本次插件新增 `lib\isolation.js`**（**零依赖**），把探测接进**会话开头的闸门**：① **契约来源**（项目根是谁、会加载哪份 `AGENTS.md`）；② **嵌套仓库截断**（实测：在 `_plugin\dsh-test-framework\` 里开会话，会被它自己的 `.git` 截断）；③ **向上找不到 `.git` → DSH 退回 cwd**，于是**别家的 `AGENTS.md` 反倒成了本会话的契约**（实测命中）；④ **模块落点污染**（`temps\` / `outputs\` / `node_modules\` / `.trae` 之类）；⑤ 关键标记 `.git` 与 `.dsh\skills`。<br>**刻意定下的几条纪律**：**只报要拦的**（一切正常就返回空字符串、不占 token）；**散落目录 = 污染，散落文件 = 只是没归位**（本框架自己就有一个有意的生成产物，不能拿它每会话刷噪音）；**外部权威只报告、不进闸门**（"检测到 N 个外部权威"天天刷就是噪音，完整画面放 `test_framework_status` 与 `doctor`）；**引用来源动态探测** —— 只引本框架**真有**的（没有 §零 就不引 §零），否则对别人的框架等于指向不存在的文件。<br>**顺带修掉两个真缺陷**：① 原有警示把"被嵌套仓库截断"**误诊**成"框架根不含 `.git`"（框架根的 `.git` 明明好好的，只是下面的嵌套仓库把项目根截断了）；② `skills\` **不带下划线**，被落点检查当成"产品"、于是正当的 `vision-read\engine` 被误报成"外来目录"。<br>测试 48 → **56**（40 → **48 框架** + 8 装机）；README §七 的计数一并改正（此前还写着"32 框架"）。 |
| 2026-10-14 | 0.2.7 | **把"必须用 playwright MCP"从一句铁律做成"可检查的硬性前置条件"**（按用户口径："强制要求使用 playwright MCP"）。**起因**：铁律 10 早就写着「看着页面操作流程**必须**真实浏览器真实点击、不许用只读 DOM/只抓报文冒充」，但**它只管"有没有糊弄"，不管"工具到底在不在"** —— 接收方没配这个 MCP 时，得**测到那一步**才发现工具不存在，而那时铁律又堵死了替代路径，人就卡住了。<br>**这次补的是"提前发现"**：① 新增 `lib\prereq.js`（**零依赖**，行扫描 profile 的 `cordis.patch.yml`，不用 YAML 库）检测 `serverName`/`- id:`/特征串；② **会话开头的「测试框架状态」段落**与 **`test_framework_status` 输出**都会列「前置条件（外部 MCP）」—— `playwright` 标 **必需**，`keyword_mcp` 建议、`cr69_mcp` 可选；③ **`renderGate` 的"无事可报就整段跳过"被改掉** —— 登记全对但**缺必需 MCP** 时**不再静默**（否则正好被"登记没问题"掩盖）；④ CLI `doctor` 增加三项检查，**必需项没检测到 = `doctor` 判不通过**。<br>**⚠️ 口径纪律**：插件是读 `cordis.patch.yml` 推测的，**"未检测到"≠"不存在"** —— 连配置文件都找不到时说「**无法判定**」，**不下否定结论**（措辞纪律：宁可说不确定，也不乱下结论）。<br>**"没配"的处置写死了**：**不许降级糊弄**，要**明确告诉用户先配**（给出 `cordis.patch.yml` 位置与"改完必须重启 DSH"）并**停下等**；同时**不阻塞**其它工作（读需求、连库、看报文照常）。<br>**文字同步**：模板 `AGENTS.md` 铁律 10 增补"硬性前置条件"三条、§三「看着操作」增补前置条件段落、`冒泡测试规范.md` §3 与 §12 开工清单第 0 条、`模块骨架\SKILL.md` 公共约定、插件运行时 skill `test-framework` 第 10 条；`README` 新增「〇、前置条件」；`安装说明` 顶部加醒目前置条件与自查命令。 |
| 2026-10-14 | 0.2.6 | **"描述脱敏过程的那段文字"自己成了泄漏点 —— 0.2.3 踩过的同一个坑，又踩了一次**。0.2.5 的**提交说明**里，我把被脱敏掉的那串东西**原文抄了进去**（写"我脱敏了什么"的笔记，本身没脱敏），而仓库是**公开的** —— 于是那条提交说明成了唯一的泄漏源。**处置**：`--amend` 改掉说明并强推 `main`（内容一字未动，树对象不变），`v0.2.5` 标签同步重指；⚠️ **GitHub 仍按 SHA 保留游离对象**，直链还能打开，真正的止损是**改那个密码**。<br>**同时清掉发布件里的两处**：① 测试夹具里的库**用户名**（配的是假 host `10.0.0.1`，但确实是作者环境的账号名）→ 换通用值；② README 变更记录里描述"脱敏掉了什么"时，又举了个**具体代号**当例子 → 改为不点名。<br>**教训（第二次，已进检查清单）**：脱敏的复扫范围必须包含**提交说明 / Release 说明 / 变更记录**这类"讲脱敏过程"的文字本身 —— 只扫文件内容是不够的。<br>**验证**：对 npm 发布件 + git **全部历史**（提交说明 + 每个提交的完整树）双向扫描凭据形态，零命中。 |
| 2026-10-14 | 0.2.5 | **补上模板里"列了却没发"的两个产品级文件**。`templates\AGENTS.md` 的目录树一直列着 `_冒泡测试\` 下三件套，但 `templates\产品\_冒泡测试\` 里**只有 `archive_reports.py`** —— 于是别人初始化出来的框架少了《冒泡测试规范.md》（怎么按模块测，28 KB）与 `bubble_db.py`（连库预检 / 只读核对 / 按主键清理），得自己补。<br>**脱敏后才发**：两份源文件里带作者环境的信息共 24 处，逐处替换并**断言每处命中一次**（不命中就报错，不静默漏改）—— 真实 host / 库名 / schema / 表前缀 / **库账号密码**（在 `bubble_db.py` 的 docstring 示例里）、客户名与产品示例、内部环境代号、以及**框架根绝对路径**，全部换成 `<DB_HOST>` `<SCHEMA>` `<产品A>` 这类占位符；遍历清单与缺陷示例里的模块名也一并占位化。<br>**顺带修正**：`bubble_db.py` 的 `--schema` 默认值从作者库的 schema 改为 `public`；《冒泡测试规范》里补了一句"报告归档的计划任务**插件不会自动创建**，需自行建（没建也能手动跑）"。<br>**验证**：`python -m py_compile` 通过；扫 30 个敏感词**零命中**；`framework.test.mjs` + `install.test.mjs` 全绿。 |
| 2026-10-14 | 0.2.4 | **修一个真 bug + 补上让它溜过去的守卫漏洞**。`lib\framework.js` 里**还留着一处写死的个人绝对路径**（`addModule` 渲染模块骨架时那一处 `REQ_DOC_ROOT`），于是 **0.2.0~0.2.3 四版发出去的包里都有它** —— 别人装完建模块，生成的 `SKILL.md` 里会带上**作者机器上的路径**。<br>**为什么守卫没拦住**：0.2.1 加的那条"扫源码找写死路径"的测试，正则只认**单反斜杠** `D:\Users\...`，而源码里是**双反斜杠转义** `'D:\\Users\\...'` —— 永远匹配不上，所以它一路绿着。<br>**三处修正**：① 写死路径改为 `defaultReqDocRoot()`；② 两条扫描统一**先把连续反斜杠压成一个**再比对（转义形态再也骗不过去）；③ 扫描范围从"只扫 `lib` 与 `templates`"扩到**整个包**。<br>**验证方式**：把写死路径重新注入一次，确认两道守卫都会变红，再还原。 |
| 2026-10-14 | 0.2.3 | **修正变更记录本身**：0.2.1 那条把被替换掉的产品名**原文写了出来**，等于又泄了一次（脱敏时只扫了源码与模板，没扫 README 的说明文字）。现已改为不点名。**教训**：脱敏的复扫范围必须包含「描述脱敏过程的那段文字」。 |
| 2026-10-14 | 0.2.2 | **开源到 GitHub**：[liujianqiao701/dsh-test-framework](https://github.com/liujianqiao701/dsh-test-framework)，并打上 `dsh-plugin` 等 12 个 topic（社区插件市场就是按 **GitHub topic `dsh-plugin`** 抓取的）。`package.json` 补 `repository` / `homepage` / `bugs`，npm 页面与仓库互链。 |
| 2026-10-14 | 0.2.1 | **脱敏**：清掉插件里所有**客户/项目/地域标识** —— 系统目录名与产品名示例换成 `系统A / 系统B` 与 `示例产品`，业务 schema 名换成占位，测试数据里的地名换成「某地」。**保留** `缺药登记` / `药品联动保障` / `短缺评估` / `余缺调拨` 这类**行业通用**业务词 —— 它们是"一个顶级菜单下三个子功能"的范例，不指向具体客户。<br>⚠️ `0.2.0` 因含上述标识已被 **deprecate**；npm 的 granular token（绕过 2FA）无权 `unpublish`，**删除需包主本人带 2FA 在网页端操作**。 |
| 2026-10-14 | 0.2.0 | **发布到 npm 公开仓库**：`dsh-test-framework@0.2.0`，`dsh plugin --profile <名字> add dsh-test-framework` 即可装。<br>**上架前修掉两处**：① `package.json` 的 `private: true`（这个开关会直接拒绝发布）已去掉，补 `publishConfig` / LICENSE / 关键词；② **需求文档总根目录不再写死**作者盘符 —— 解析顺序改为「显式参数 → 插件配置 `config.reqDocRoot` → 环境变量 `DSH_REQ_DOC_ROOT` → `<用户主目录>\需求文档`」，并加了一条**扫源码与模板**的测试（正则 `[A-Za-z]:\\Users\\<名字>\\需求文档`），从根上挡住"作者的个人路径被发到别人机器上"。<br>**注**：DSH 侧并**没有**插件市场 —— 全树搜 `marketplace` 零命中，"设置 → 插件"只是本地 Loader 快照；`dsh plugin ...` 本身只是转发给 pnpm，所以 npm 就是分发渠道。已有的"连接器市场"是 **MCP 连接器**货架，与本插件不是一类东西，且只能本机上下架、无法从那里上传。<br>**验证**：从 npm 下载 tarball（shasum `b0ce82ca…`，28 文件）解开后跑它自带的测试 —— **41/41 通过**（33 框架 + 8 装机）。 |
| 2026-10-13 | 0.2.0 | **报告与规范两件事**（按用户要求"报告要一目了然""报告超 24 小时自动清除""skill 规范按版本区分，不要所有 skill 融在一个版本"）。<br>**① 模块规范按版本分开**：模块 `SKILL.md` 降为**索引**（定位 / 公共约定 / §8 版本索引），每个版本一份 `skill\<版本>\SKILL.md`（§V1~§V6），**一版一份、多版并存、互不覆盖**。`addModule` 新增 `version` 参数：建 `skill\` 子目录、渲染版本规范、**自动往索引 §8 追加一行**、同步 §1「当前在测版本」；不给 `version` 会**显式告警**而不是静默少文件。模板新增 `模块骨架\skill\版本骨架\SKILL.md`。<br>**② 报告回收**：新增工具 `test_framework_report_gc` + `lib\report-gc.js`，把满 24h（可调）的报告从模块 `report\` 移进 `_archive\报告归档\<模块>\<日期>\`；范围从"只扫冒泡报告"放宽到 `report\` 下全部 `*.md`（`_` 开头与无日期的常驻文档默认跳过，`all: true` 才收）。**刻意不重写归档逻辑** —— 只是定位并调用框架里那份 `archive_reports.py`，避免"两套规则打架"；agent 入口默认 `dryRun: true`（只看不动），CLI 默认真归档。<br>**③ 报告写法硬要求**进了 `AGENTS.md` 铁律 4 与测试报告模板：结论先行 + **缺陷速览表放在最前**、一条缺陷一小节（≤20 行）、复现步骤 `1./2./3.` 可照做、**每条必须写「需求原文依据」（文档名+章节号+原文引用）与「与需求不符点」**、大段日志落 `data\` 只写路径。<br>测试 30 → **40 条**（22 → 32 框架 + 8 装机）。 |
| 2026-10-13 | 0.1.0 | 首个版本：5 工具 / 4 skill / 1 提示词段落 / 2 命令 / CLI（init、status、probe、install、uninstall、doctor）/ 30 条测试（22 框架 + 8 装机）。<br>装机默认改为**链接安装**（不跑 pnpm），绕过本机 profile `node_modules` 混版本的风险；dsh 挑选按「PATH → profile 链的那个 → npm 全局 → npx 缓存（版本降序）」—— profile 的 `@deepseek-ai` 挂在**上一层** `profiles\node_modules`，两层都要查。<br>实测已装进 `desktop` profile 并生效：会话 skill 目录出现 4 个 `test-framework*`，`dsh --dump-config` 出现 `- id: test-framework`，`test_framework_status` 可调用；空目录 → 搭框架 → 加 3 模块 → 登记文档与环境 → 闸门放行，全链路实测通过。<br>**修**：① 脚手架把「本次由模板循环写下的 `框架登记.json`」误报成「跳过（已存在）」，现在按「本次是否真写过」区分；② `recordDocuments` / `recordEnvironments` 原本是位置参数、而 `frameworkStatus` / `addModule` 是对象参数，两种形状并存极易写错（开发中实际踩了两次）—— 现在**两种调用方式都收**；③ 卸载时会摘掉手动建的目录联接，不留死链接。 |

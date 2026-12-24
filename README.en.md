# dsh-test-framework

[![GitHub stars](https://img.shields.io/github/stars/liujianqiao701/dsh-test-framework?style=social)](https://github.com/liujianqiao701/dsh-test-framework)
[![npm version](https://img.shields.io/npm/v/dsh-test-framework?color=blue)](https://www.npmjs.com/package/dsh-test-framework)
[![license MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

**A "test work framework" plugin for QA engineers on DeepSeek Harness (DSH).**

Turn an empty folder into a complete testing workspace — products, modules, versioned specs, reports and an archive —
with a single tool call. From then on the AI carries your test discipline into every session: before any test starts it
must confirm the requirement-doc split, the version under test, related documents and the test environments.
**Nothing registered, nothing starts.**

English | [中文](README.md) | [Full manual (Chinese)](docs/manual.zh.md)

![30-second demo: scaffold a test framework with one command](docs/demo.svg)

## 30-second quick start

```powershell
# Requires Node >= 20 and DeepSeek Harness >= 0.2.1-rc.1 (DSH 0.2.x / 0.3.x)
dsh plugin --profile desktop add dsh-test-framework
# Restart DSH, open a new session in an empty folder, and tell the AI:
#   "Use test_framework_init to initialize this folder as a test work framework, product name: Demo Product"
```

Prefer the CLI? `npx dsh-test-framework init --product "Demo Product" --root .\my-framework`
· Health check: `npx dsh-test-framework doctor`

> **External prerequisite**: **playwright MCP** (`mcp__playwright__browser_*`) must be configured first.
> Real browser interaction, screenshots and API evidence in this framework go through playwright only — there is no
> fallback path. See the [full manual](docs/manual.zh.md) (Chinese).

## What it fixes

| The old pain | What the plugin does |
| --- | --- |
| Building `AGENTS.md`, skills, templates and archive folders by hand for every new project | `test_framework_init` scaffolds everything in one call; existing files are skipped, never overwritten |
| Opening a session in a subfolder silently drops the framework contract | Initialization creates the `.git` project-root marker and the `.dsh\skills` link; the plugin also injects a live status section as a safety net |
| A 120-page requirement doc — the AI splits it on its own, or not at all | `test_framework_doc_probe` inspects page count, headings, menu matches and struck-through paragraphs; on any split signal the AI must ask you to confirm |
| Remembering which document relates to which, and which version is under test | Recorded in `框架登记.json`; a missing field means "never asked" and the gate stops the run |
| Environment URLs and credentials scattered across scripts and reports | `test_framework_record` writes them to product-level specs; plaintext passwords go to one `环境与账密.md` only |
| Reports pile up and turn into walls of text | `test_framework_report_gc` archives reports older than 24 h; templates enforce a conclusion-first layout with a defect overview table and verbatim requirement citations |

## What you get after installing

**7 tools**

| Tool | In one line |
| --- | --- |
| `test_framework_status` | Call it before starting: where the framework is, what is missing, whether testing may start |
| `test_framework_init` | Scaffold the whole tree (`.git`, `.dsh\skills`, product specs, templates, archive) in one call |
| `test_framework_module_add` | Add a module (= one leaf menu), with a per-version spec — one file per version, never merged |
| `test_framework_link` | Read-only cross-end / upstream-downstream link check: one-way edges, broken flows, end prefixes, route drift |
| `test_framework_record` | Record requirement documents and environments (machine-readable JSON + human-readable Markdown) |
| `test_framework_doc_probe` | Zero-dependency `.docx` probe: pages, heading tree, tables, images, struck-through paragraphs, split verdict |
| `test_framework_report_gc` | Archive reports older than N hours (dry-run by default; moves only when you confirm) |

**4 auto-loaded skills**: `test-framework` (the contract), `test-framework-onboard` (mandatory onboarding for a new
requirement doc), `test-framework-init` (scaffolding), `test-framework-module` (adding / registering modules).

**1 dynamic prompt section + 2 slash commands**: every session starts with the live list of what is still unregistered;
`/tf-status` and `/tf-gate` let you check at any time.

## The gate before testing

| Registered field | What happens if it is missing |
| --- | --- |
| `split` + `splitConfirmed` | The split was never confirmed by you → blocked; the AI may not decide on its own |
| `relatedDocs` | A **missing key** means "cross-doc relations were never asked about" → blocked (`[]` means "asked, none") |
| `version` | The version under test is unconfirmed → blocked |
| `environments[]` | Test environments and credentials are unregistered → blocked |

Until `test_framework_status` returns `ready: true`, the plugin tells the AI to ask you and record those items first.

## Who it is for

- QA / test engineers and test teams using DeepSeek Harness to test requirements and manage test assets;
- anyone tired of an AI that starts testing without reading the requirement, writes reports without evidence, or mixes
  version conventions;
- teams that want a practical, auditable testing workflow: a written contract, a prompt-level gate, and archiving.

Not for one-off checks against a database or an API — this framework is about ongoing test work, not a single tool.

## Learn more

- [Full manual (Chinese)](docs/manual.zh.md): tool contracts, onboarding flow, file layout, boundaries and changelog
- [README (中文)](README.md)
- [npm](https://www.npmjs.com/package/dsh-test-framework) · [Issues](https://github.com/liujianqiao701/dsh-test-framework/issues) · [Releases](https://github.com/liujianqiao701/dsh-test-framework/releases)

MIT License · DSH `>=0.2.1-rc.1 <0.4.0-0` · Node ≥ 20

---

If it turned a requirement test from "the AI improvises" into "everything has evidence", a ⭐ is the best way to
support it: **<https://github.com/liujianqiao701/dsh-test-framework>**

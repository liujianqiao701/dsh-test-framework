/**
 * 一次性的 Star 提示（「值时刻」才出现，每个 DSH_HOME 只出现一次）。
 *
 * 设计红线（改这里之前先读）：
 * - 只在**第一次真正建出骨架**（非 dryRun 且 plan.created.length > 0）之后出现一行，不弹窗、不阻塞。
 * - 每个 DSH_HOME 只提示一次：标记落在 `$DSH_HOME/dsh-test-framework/star-hint.json`，**不写用户的项目目录**。
 * - 任何读写失败都当成「不显示」处理：一句 Star 提示绝不能让初始化失败，也不能变成每次会话的骚扰。
 * - 不自动 star、不埋点、不联网、不把 Star 与任何功能闸门挂钩。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** 仓库地址（Star 只能由用户自己在 GitHub 上点；这里只是把链接给他）。 */
export const STAR_URL = 'https://github.com/liujianqiao701/dsh-test-framework'

/** 值时刻追加的那一行（README / 手册 / 测试文案保持这一处为准）。 */
export const STAR_HINT = `如果这个框架帮你省了事，给个 ⭐ 让更多测试同行看到：${STAR_URL}`

/** DSH_HOME（默认 `%USERPROFILE%\.dsh`），与 install.js / prereq.js 同一口径。 */
export function starHintHome() {
  return process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
}

/** 一次性标记文件（用户级，不在任何框架/产品/模块目录里）。 */
export function starHintFile() {
  return path.join(starHintHome(), 'dsh-test-framework', 'star-hint.json')
}

/**
 * 领取「这一次可以显示 Star 提示」的资格。
 * @returns {boolean} true = 本次输出提示（并已记下标记）；false = 已提示过 / 写不了标记 → 不显示。
 */
export function claimStarHint() {
  const file = starHintFile()
  try {
    if (fs.existsSync(file)) return false
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, `${JSON.stringify({ shownAt: new Date().toISOString() }, null, 2)}\n`, 'utf8')
    return true
  } catch {
    return false
  }
}

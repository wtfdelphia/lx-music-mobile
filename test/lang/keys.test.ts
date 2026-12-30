import { describe, expect, it } from 'vitest'

import zhCn from '@/lang/zh-cn.json'
import zhTw from '@/lang/zh-tw.json'
import enUs from '@/lang/en-us.json'

/**
 * 三语文案键集一致（issue #9）：keyof Message 只作编辑期提示、tsc 无 CI
 * 门禁，缺一语运行时会兜底 zh_cn 甚至空串，靠此用例在 npm test 兜底。
 */

const langs = {
  'zh-cn': Object.keys(zhCn),
  'zh-tw': Object.keys(zhTw),
  'en-us': Object.keys(enUs),
} as const

describe('lang keys', () => {
  it('三语键集完全一致', () => {
    const all = new Set([...langs['zh-cn'], ...langs['zh-tw'], ...langs['en-us']])
    const problems: string[] = []
    for (const [name, keys] of Object.entries(langs)) {
      const keySet = new Set(keys)
      for (const key of all) {
        if (!keySet.has(key)) problems.push(`${name} 缺失键: ${key}`)
      }
      if (keys.length !== keySet.size) problems.push(`${name} 存在重复键`)
    }
    expect(problems).toEqual([])
  })
})

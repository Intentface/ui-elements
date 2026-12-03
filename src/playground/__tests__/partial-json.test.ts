import { describe, expect, it } from 'vitest'
import { parsePartialJson } from '../lib/partial-json'

describe('parsePartialJson', () => {
  const whole = { root: 'page', elements: { page: { type: 'Card', props: { title: 'Pipeline' }, children: ['a', 'b'] } }, n: -12.5, ok: true }
  const text = JSON.stringify(whole)

  it('reads the whole text as JSON does', () => {
    expect(parsePartialJson(text)).toEqual(whole)
  })

  it('reads every prefix without throwing, and ends at the whole', () => {
    let last: unknown
    for (let i = 1; i <= text.length; i += 1) last = parsePartialJson(text.slice(0, i))
    expect(last).toEqual(whole)
  })

  it('grows a string value as it is written', () => {
    const cut = text.indexOf('Pipeline') + 4
    expect(parsePartialJson(text.slice(0, cut))).toMatchObject({
      elements: { page: { props: { title: 'Pipe' } } },
    })
  })

  it('drops a key that has no value yet', () => {
    expect(parsePartialJson('{"root":"page","elem')).toEqual({ root: 'page' })
    expect(parsePartialJson('{"root":"page","elements":')).toEqual({ root: 'page' })
  })

  it('keeps the items of an array written so far', () => {
    expect(parsePartialJson('{"children":["a","b')).toEqual({ children: ['a', 'b'] })
  })
})

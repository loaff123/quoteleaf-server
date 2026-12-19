import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate, sample, customer, money} from '../web/quote.js'

test('separate roundings, including $68.875 in sample tax', () => {
  const q = sample()
  const v = calculate(q)
  assert.deepEqual(v.lines.map(l => l.amount), [25500,19500,18000,9500])
  assert.deepEqual([v.subtotal,v.discount,v.net,v.tax,v.costs,v.total,v.profit],
    [72500,3625,68875,6888,39700,75763,29175])
  assert.equal(money(v.total), 'A$757.63')
  assert.equal(v.margin, 29175 / 68875)
})

test('only the merchant sees the effect of an extra $10 per hour', () => {
  const q = sample()
  const initial = customer(q, calculate(q))
  q.items[0].cost = '55'
  q.items[0].extra = 'canary'
  q.extra = 'canary'
  const v = calculate(q)
  assert.equal(v.profit, 26175)
  assert.equal(v.total, 75763)
  assert.deepEqual(customer(q, {...v,extra:'canary'}), initial)
  assert.doesNotMatch(JSON.stringify(initial), /cost|margin|profit|internal|equipment/i)
})

test('four hours changes the customer document too', () => {
  const q = sample()
  q.items[0].qty = '4'
  const {profit, total} = calculate(q)
  assert.deepEqual([profit, total], [32750,84645])
})

test('fractional quantities and per-line half cents can yield a loss', () => {
  const line = {qty:'.5',rate:'0.01',cost:'0.03'}
  const q = {...sample(), items:[line,line], discount:'0', useTax:false}
  const {profit,total,costs} = calculate(q)
  assert.deepEqual([profit,total,costs], [-2,2,4])
  assert.equal(money(profit),'−A$0.02')
})

test('discount and tax ties on same quote, and a zero denominator', () => {
  const q = {...sample(), items:[{qty:'1',rate:'0.10',cost:'0.04'}], discount:'45'}
  const {discount,tax,total} = calculate(q)
  assert.deepEqual([discount,tax,total],[5,1,6])
  q.discount = '100'
  assert.equal(calculate(q).margin, null)
  assert.equal(calculate(q).profit, -4)
})

test('cost-only counterexample to a blanket $30 drop, and bounds', () => {
  const q = sample()
  q.items[0].qty = '1.25'
  const before = calculate(q)
  q.items[0].cost = '55'
  const after = calculate(q)
  assert.equal(before.profit - after.profit, 1250)
  assert.equal(before.total, after.total)
  for (const qty of ['0','1.233', '1e1', '10000',-1,'2\n']) {
    q.items[0].qty = qty
    assert.throws(() => calculate(q))
  }
  q.items = Array(50).fill({qty:'9999.99', rate:'999999.99',cost:'0'})
  q.tax = '100'
  q.discount = '0'
  assert.equal(calculate(q).total, 99999899000000)
})

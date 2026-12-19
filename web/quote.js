// Fictional inputs, matched independently to the four lines of the CLI example.
export function sample() {
  const row = (label, qty, unit, rate, cost) => ({label, qty, unit, rate, cost})
  return {
    version: 1, business: 'Fern & Field', number: 'FF-024',
    tagline: 'Garden care · Melbourne', contact: 'hello@fernfield.example',
    client: 'Alex Morgan', site: 'Courtyard garden, Carlton VIC',
    issued: '2027-02-16', valid: '2027-03-02',
    discount: '5', useTax: true, tax: '10',
    items: [
      row('Hedge trimming', '3', 'hr', '85', '45'),
      row('Garden bed preparation', '2.5', 'hr', '78', '42'),
      row('Eucalyptus mulch', '1.5', 'm³', '120', '68'),
      row('Green waste removal', '1', 'load', '95', '55'),
    ],
    notes: 'Delivery and courtyard clean-up included.',
    internal_notes: 'Allow time for equipment pickup.',
  }
}

export function baseline() {
  const last = sample()
  const second = {...sample(), discount: '0'}
  const first = {...sample(), discount: '0'}
  first.items[0].qty = '2'
  return [first, second, last]
}

// Keep hundredths as integers even for quantities and percentage points.
// Intermediate products may exceed Number.MAX_SAFE_INTEGER.
export function fixed(text, kind) {
  const max = {qty: 999999, cost: 99999999, rate: 99999999, tax: 10000, discount: 10000}[kind]
  if (!max || typeof text !== 'string' || !/^(?:\d{1,8}(?:\.\d{0,2})?|\.\d{1,2})$/.test(text))
    throw new RangeError(kind)
  const [major, minor = ''] = text.split('.')
  const value = Number(major) * 100 + Number(minor.padEnd(2, '0'))
  if (value > max || (kind === 'qty' && !value)) throw new RangeError(kind)
  return value
}

function multiply(value, units, scale) {
  return Number((BigInt(value) * BigInt(units) + scale / 2n) / scale)
}

export function calculate(q) {
  if (!q.items.length || q.items.length > 50 || typeof q.useTax !== 'boolean')
    throw new RangeError('quote')
  let subtotal = 0, costs = 0
  const lines = q.items.map(item => {
    const qty = fixed(item.qty, 'qty')
    const rate = fixed(item.rate, 'rate')
    const amount = multiply(rate, qty, 100n)
    const cost = multiply(fixed(item.cost, 'cost'), qty, 100n)
    subtotal += amount
    costs += cost
    return {amount, rate, cost}
  })
  const discount = multiply(subtotal, fixed(q.discount, 'discount'), 10000n)
  const net = subtotal - discount
  const taxRate = fixed(q.tax, 'tax')
  const tax = q.useTax ? multiply(net, taxRate, 10000n) : 0
  const profit = net - costs
  return {lines, subtotal, discount, net, tax, total: net + tax,
    costs, profit, margin: net ? profit / net : null}
}

// A new plain object at every level. No spreading of a private input.
export function customer(q, a) {
  const {version, business, number, tagline, contact, client, site, issued,
    valid, discount, useTax, tax, notes} = q
  const items = q.items.map(({label, unit, qty, rate}) => ({label, unit, qty, rate}))
  const lines = a.lines.map(({amount, rate}) => ({amount, rate}))
  return {
    quote: {version, business, number, tagline, contact, client, site, issued,
      valid, discount, useTax, tax, notes, items},
    amounts: {subtotal: a.subtotal, discount: a.discount, net: a.net,
      tax: a.tax, total: a.total, lines},
  }
}

export function money(cents) {
  return (cents < 0 ? '−' : '') + 'A$' + (Math.abs(cents) / 100)
    .toLocaleString('en-AU', {minimumFractionDigits:2, maximumFractionDigits:2})
}

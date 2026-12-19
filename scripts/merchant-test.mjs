// Real browser + two tabs + a local Uvicorn process. No reusable test passwords.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

const python = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python'
assert.ok(existsSync(python), 'Prepare the project .venv first')
await mkdir('artifacts', { recursive: true })
const data = await mkdtemp(resolve('artifacts/merchant-'))
const server = spawn(python, [
  '-m', 'uvicorn', 'server.app:app', '--host', '127.0.0.1', '--port', '0', '--no-access-log'
], {
  env: { ...process.env, QUOTELEAF_HTTP: '1', QUOTELEAF_DB: resolve(data, 'test.db') },
  stdio: ['ignore', 'ignore', 'pipe']
})

async function startServer() {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('Server startup timeout')), 20000)
    let log = ''
    server.stderr.on('data', chunk => {
      log += chunk
      const url = log.match(/Uvicorn running on (http:\/\/127\.0\.0\.1:\d+)/)?.[1]
      if (url) {
        clearTimeout(timeout)
        resolve(url)
      }
    })
    server.once('exit', () => {
      clearTimeout(timeout)
      reject(Error(log))
    })
  })
}

const errors = []
const password = randomBytes(24).toString('hex')
const login = async (page, create) => {
  if (create) await page.click('#register')
  await page.fill('#username', 'fern-field')
  await page.fill('#password', password)
  await page.click('#authenticate')
  await page.waitForSelector('#qty-0')
}

async function send(page, button, method, path, status) {
  const [reply] = await Promise.all([
    page.waitForResponse(r => r.request().method() === method && new URL(r.url()).pathname === path),
    page.click(button),
  ])
  assert.equal(reply.status(), status)
  if (reply.ok()) return reply.json()
}

let browser
try {
  const url = await startServer()
  const local = '/usr/bin/chromium'
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || (existsSync(local) ? local : undefined)
  })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  context.setDefaultTimeout(8000)
  context.on('page', tab => tab.on('pageerror', e => errors.push(e.message)))
  const page = await context.newPage()
  await page.goto(url)
  await page.click('#account-language')
  assert.equal(await page.getAttribute('html', 'lang'), 'zh-CN')
  await page.click('#account-language')
  await login(page, true)
  assert.equal(await page.inputValue('#qty-0'), '3')
  await page.click('#details')
  await page.fill('[name=internal_notes]', 'QUOTECANARY')
  await page.click('dialog[open] button[type=submit]')
  const initial = await send(page, '#save', 'POST', '/api/quotes', 201)
  assert.equal(initial.quote.internal_notes, 'QUOTECANARY')
  assert.equal(initial.amounts.total, 75763)
  await page.waitForSelector('[data-revision="1"]')
  const path = '/api/quotes/' + initial.id

  const other = await context.newPage()
  await other.goto(url)
  await other.waitForSelector('[data-revision="1"]')
  await other.fill('#qty-0', '4')
  await page.fill('#cost-0', '55')
  const after = await send(page, '#save', 'PUT', path, 200)
  assert.equal(after.amounts.profit, 26175)
  assert.equal(after.amounts.total, initial.amounts.total)
  await page.waitForSelector('[data-revision="2"]')
  await send(other, '#save', 'PUT', path, 409)
  await other.waitForSelector('#error')
  assert.match(await other.innerText('#error'), /Reload before saving/i)
  other.once('dialog', dialog => dialog.accept())
  await other.click('#reload')
  await other.waitForSelector('[data-revision="2"]')
  assert.equal(await other.inputValue('#cost-0'), '55')
  assert.equal(await other.inputValue('#qty-0'), '3')
  console.log('PASS two authenticated tabs, saved cost, rejected stale edit (409), reloaded winner')

  await page.bringToFront()
  await page.reload()
  await page.waitForSelector('[data-revision="2"]')
  assert.equal(await page.inputValue('#cost-0'), '55')
  const customer = await send(page, '#customer-view', 'GET', path + '/customer', 200)
  assert.equal(customer.amounts.total, 75763)
  assert.doesNotMatch(JSON.stringify(customer), /QUOTECANARY|cost|profit|margin|internal_notes/i)
  await page.waitForSelector('#customer[open]')
  assert.doesNotMatch(await page.innerHTML('#customer'), /QUOTECANARY|internal_notes|291\.75|261\.75|427\.00/)
  await page.evaluate(() => document.fonts.ready)
  await page.pdf({ path: 'artifacts/merchant.pdf', printBackground: true, preferCSSPageSize: true })
  await page.click('#close-customer')
  console.log('PASS customer endpoint, modal and print export to artifacts/merchant.pdf')

  await page.click('[data-revision="1"]')
  const restored = await send(page, '#restore', 'POST', path + '/restore', 200)
  assert.deepEqual(restored.quote, initial.quote)
  assert.equal(restored.revision, 3)
  await page.waitForSelector('[data-revision="3"]')
  await page.click('#new-quote')
  await page.fill('#qty-0', '4')
  await page.click('#details')
  const client = 'Oak & Co <Courtyard>'
  await page.fill('[name=client]', client)
  await page.click('dialog[open] button[type=submit]')
  const second = await send(page, '#save', 'POST', '/api/quotes', 201)
  assert.equal(second.amounts.total, 84645)
  await page.waitForSelector(`#quote-select option[value="${second.id}"]`, { state: 'attached' })
  assert.ok((await page.innerText('#quote-select option:checked')).includes(client))
  await page.selectOption('#quote-select', String(initial.id))
  await page.waitForSelector('[data-revision="3"]')
  assert.equal(await page.inputValue('#cost-0'), '45')
  assert.equal(await page.inputValue('#qty-0'), '3')

  await page.click('#logout')
  await page.waitForSelector('#auth')
  await other.waitForSelector('#auth')
  assert.equal((await context.request.get(url + path)).status(), 401)
  await other.close()
  await page.setViewportSize({ width: 390, height: 844 })
  await login(page, false)
  assert.equal(await page.locator('#quote-select option').count(), 3)
  assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
  assert.deepEqual(errors, [])
  console.log('PASS restore as v3, list and select, logout in both tabs, mobile login, no page exceptions')
} finally {
  await browser?.close()
  if (server.exitCode === null && server.signalCode === null) {
    const stopped = once(server, 'exit')
    server.kill()
    await stopped
  }
  await rm(data, { recursive: true })
}

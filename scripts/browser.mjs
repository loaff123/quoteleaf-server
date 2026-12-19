import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {serve} from './serve.mjs'

const live = process.argv.includes('--live')
const offline = process.argv.includes('--offline')
const save = process.argv.includes('--screenshots')
const published = 'https://loaff123.github.io/quoteleaf-server/'
const repo = 'https://github.com/loaff123/quoteleaf-server'
const local = live ? null : await serve()
const url = live ? published : local.url
const folder = save ? 'docs/screenshots' : 'artifacts'
await mkdir(folder, {recursive:true})
await mkdir('artifacts', {recursive:true})
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
})
console.log('Chromium',browser.version(),url)
try {
  for (const [name,width,height] of [['desktop',1440,900],['mobile',390,844]]) {
    // No storage state or authentication. Use a fresh browser context for each device.
    const mobile = name === 'mobile'
    const context = await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,locale:'en-AU'})
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    const errors = [], assets = new Set()
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', msg => { if (msg.type()==='error') errors.push(msg.text()) })
    page.on('requestfailed', request => errors.push(request.url()+' '+request.failure().errorText))
    page.on('response', response => {
      const target = response.url()
      if (!target.startsWith(new URL('./',url).href) || !response.ok()) errors.push(target+' '+response.status())
      assets.add(new URL(target).pathname.split('/').pop())
    })
    const response = await page.goto(url,{waitUntil:'load',timeout:45000})
    assert.ok(response.status()===200, 'HTTP '+response?.status())
    assert.equal(page.url(),url)
    const at = selector => page.locator(selector)
    const content = selector => at(selector).innerText()
    const click = selector => at(selector).click()
    const shot = async (suffix='',fullPage=false) => {
      await page.evaluate(()=>document.fonts.ready)
      await page.screenshot({path:`${folder}/${name}${suffix}.png`, fullPage, animations:'disabled'})
    }
    const layout = async () => {
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'horizontal overflow')
      assert.equal(await page.evaluate(()=>[...document.images].every(img=>img.complete && img.naturalWidth>0)),true)
    }
    const totals = async (profit,total) => {
      assert.equal(await content('#profit'),profit)
      assert.equal(await content('#paper [data-total]'),total)
      if (mobile) assert.ok((await content('#mobile-view')).includes(total))
    }
    const fill = async (id,value) => {
      await at(id).fill(value)
      await at(id).press('Enter')
    }
    await at('#qty-0').waitFor()
    await page.evaluate(()=>document.fonts.ready)
    await layout()
    await totals('A$291.75','A$757.63')
    assert.equal(await at('[type=password]').count(),0)
    assert.equal(await at('#source').getAttribute('href'),repo)
    for (const expected of ['sandbox.js','styles.css','garden.png','logo.svg','fronds.svg','dm-sans.woff2','fraunces.woff2'])
      assert.ok(assets.has(expected),'missing '+expected)
    if (!mobile) assert.ok((await at('#paper [data-total]').boundingBox()).y<height-30)
    await shot()
    if (mobile) await shot('-full',true)
    if (offline) await context.setOffline(true)
    const original = await at('#paper').innerHTML()
    await click('#raise')
    assert.equal(await at('#qty-0').inputValue(),'3')
    assert.equal(await at('#cost-0').inputValue(),'55')
    await totals('A$261.75','A$757.63')
    assert.match(await content('.outcome'),/unchanged/)
    assert.equal(await content('.delta'),'−A$30.00')
    assert.equal(await at('#paper').innerHTML(),original)
    assert.match(await content('.history-body'),/A\$45 → A\$55/)
    await shot('-raised')
    await click(mobile ? '#mobile-view':'#customer-view')
    assert.equal(await at('#customer .paper').innerHTML(),await at('#paper .paper').innerHTML())
    assert.doesNotMatch(await at('#customer').innerHTML(),/margin|profit|private|cost|equipment|427\.00|261\.75/i)
    await page.evaluate(()=>document.fonts.ready)
    if (!mobile) {
      await page.pdf({path:'artifacts/customer.pdf',printBackground:true,preferCSSPageSize:true})
      await page.keyboard.press('Escape')
    } else await click('#close-customer')
    await click('#language')
    assert.equal(await at('html').getAttribute('lang'),'zh-CN')
    assert.match(await content('#paper'),/修剪树篱/)
    assert.equal(await at('#cost-0').inputValue(),'55')
    await totals('A$261.75','A$757.63')
    await layout()
    await click('#reset')
    assert.equal(await at('#cost-0').inputValue(),'45')
    await totals('A$291.75','A$757.63')
    await fill('#qty-0','4')
    await totals('A$327.50','A$846.45')
    await click('#language')
    assert.equal(await at('#qty-0').inputValue(),'4')
    assert.match(await content('.history-body'),/Quantity 3 → 4/)
    await click('[data-revision="3"]')
    await totals('A$291.75','A$757.63')
    await click('#restore')
    assert.equal(await at('[data-revision="5"]').getAttribute('aria-pressed'),'true')
    assert.match(await content('.history-body'),/Quantity 4 → 3/)
    await click('#reset')
    await fill('#qty-0','1.25')
    await click('#raise')
    assert.equal(await content('.delta'),'−A$12.50')
    await click('#reset')
    await at('#qty-0').fill('4')
    if (mobile) await at('#rev-1').tap()
    else await click('#rev-1')
    assert.equal(await at('#rev-1').getAttribute('aria-pressed'),'true')
    assert.equal(await at('#qty-0').inputValue(),'2')
    await click('#rev-4')
    assert.equal(await at('#qty-0').inputValue(),'4')
    await click('#reset')
    await fill('#qty-0','0')
    await click('#language')
    assert.equal(await at('#qty-0').inputValue(),'0')
    await click('#language')
    assert.equal(await at('#raise').isDisabled(),true)
    await fill('#qty-0','3')
    await click('#details')
    await at('[name=internal_notes]').fill('QUOTECANARY')
    await at('[name=discount]').fill('100')
    await click('#edit-dialog button[type=submit]')
    await totals('−A$397.00','A$0.00')
    assert.match(await content('.margin'),/—/)
    await click('#reset')
    await click('#motion')
    assert.match(await content('#motion'),/Resume/)
    await at('#raise').press('Enter')
    await totals('A$261.75','A$757.63')
    if (!mobile) await page.pdf({path:'artifacts/direct.pdf',printBackground:true,preferCSSPageSize:true})
    await click('#reset')
    await totals('A$291.75','A$757.63')
    assert.deepEqual(errors,[])
    console.log('PASS',name,width,height,'layout, assets, cost, customer document, 中文, reset, hours, revision restore, loss, keyboard, no browser errors')
    if (offline) {
      await context.setOffline(false)
      console.log('PASS',name,'no network required after loading')
    }
    if (live) {
      const opened = context.waitForEvent('page',{timeout:30000})
      await click('#source')
      const source = await opened
      await source.waitForLoadState('domcontentloaded',{timeout:45000})
      assert.equal(source.url(),repo)
      assert.match(await source.title(),/quoteleaf-server/i)
      const link = source.locator('article a[href="'+published+'"]').first()
      await link.waitFor({timeout:30000})
      const next = await context.newPage()
      const back = await next.goto(await link.getAttribute('href'),{timeout:45000})
      assert.equal(back.status(),200)
      await next.locator('#profit').waitFor()
      assert.equal(await next.locator('#profit').innerText(),'A$291.75')
      console.log('PASS',name,'signed-out Pages → GitHub → README demo link')
    }
    await context.close()
  }
} finally {
  await browser.close()
  local?.server.close()
}

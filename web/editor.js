import {baseline, calculate, customer, fixed, money, sample} from './quote.js'
import {documentHtml, esc, translate} from './document.js'
import {changes, detailsDialog, fields} from './details.js'
import {icon} from './icons.js'

const byId = key => document.getElementById(key)
const source = 'https://github.com/loaff123/quoteleaf-server'
const record = (quote, revision) => ({quote, revision, amounts:calculate(quote)})
const sandboxHistory = () => baseline().map((q,i) => record(q,i+1))

export function start({api, records=[], zh=false, onLanguage, onSave} = {}) {
  const root = byId('root')
  const connected = typeof STATIC_DEMO === 'undefined' && !!api
  const t = (en,cn) => zh ? cn : en
  let history = connected ? records : sandboxHistory()
  let selected = history.length - 1
  let q = structuredClone(history.at(-1)?.quote ?? sample())
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
  let comparison = null
  let invalid = false
  const previous = () => history[selected]?.quote ?? sample()
  const dirty = () => invalid || changes(previous(),q,zh).length > 0
  const historical = () => selected < history.length - 1

  function showHelp() {
    const dialog = byId('guide')
    dialog.innerHTML = `<div class="dialogbar"><h2>${t('How it works','使用说明')}</h2>
      <button data-close aria-label="${t('Close','关闭')}">${icon('close')}</button></div>
      <div class="guide-body">
        <h3>${t('Can the customer see your costs?','客户能看到您的成本吗？')}</h3>
        <p>${t('The customer document shows quantities, rates and totals. Unit costs, profit, margin and private notes stay out of that document.','客户文件只显示数量、单价和报价金额。单位成本、毛利、毛利率和内部备注不会写入文件。')}</p>
        <p>${connected ? t('Save a revision to preview the server’s customer response. Restore an older version to make a new revision.','保存版本后可预览服务器返回的客户报价。恢复旧版本会创建新版本。') :
          t('This browser sandbox simulates a quote with fictional figures. Anyone inspecting the page can read the sample costs. Only the separate server checks account access. Edits disappear on reload.','此浏览器沙盒使用虚构数据。检查网页即可看到示例成本。只有独立服务端会验证账户权限。刷新后更改将消失。')}</p>
        <h3>${t('Try it','试一试')}</h3>
        <p>${t('Raise the hourly cost from A$45 to A$55. Reset, then change hedge trimming from 3 to 4 hours. Check the customer total after each change.','把每小时成本从 A$45 提高到 A$55，重置后将修剪树篱从 3 小时改为 4 小时，分别对比客户总价。')}</p>
        <details><summary>${t('Calculation & data','计算与数据')}</summary>
        <p>${t('The example assumes a 5% discount and 10% tax. Each line price and cost, the discount and then the tax round separately to cents, half up. Profit equals discounted sales before tax less costs. Margin is undefined at zero net sales.','示例假设折扣为 5%，税率为 10%。逐项售价、成本、折扣和税额依次独立四舍五入至分。毛利为折后税前收入减成本。净销售额为零时毛利率无定义。')}</p>
        <p>${t('Amounts are calculated from the current inputs. No measured or cached business results are used. Reproducible software checks are in the source repository.','金额由当前输入计算，没有使用实测或缓存的经营数据。软件测试结果见源代码仓库。')}</p></details>
        <details><summary>${t('Keyboard & printing','键盘和打印')}</summary>
        <p>${t('Tab to controls, press Enter to commit a field and Esc to close a dialog. Choose A4 and turn off browser headers and footers when printing.','使用 Tab 移动焦点，按 Enter 提交，按 Esc 关闭弹窗。打印请选择 A4，并关闭浏览器页眉和页脚。')}</p></details>
      </div>`
    dialog.querySelector('[data-close]').onclick = () => dialog.close()
    dialog.showModal()
  }

  function itemMarkup(item,i) {
    const name = translate(item.label,zh)
    const unit = translate(item.unit,zh)
    const control = key => `<input id="${key}-${i}" value="${esc(item[key])}" data-field="${key}" data-i="${i}"
      aria-label="${name} · ${t(...fields[key])}" inputmode="decimal" autocomplete="off"
      maxlength="11" ${historical()?'readonly':''}>`
    return `<div class="item">
      <span class="service"><span class="service-icon">${icon(['shears','sprout','leaf','truck'][i] || 'leaf',20)}</span>${name}</span>
      <label class="num quantity">${control('qty')}<span>${unit}</span></label>
      <label class="num"><span>$</span>${control('rate')}</label>
      <label class="num"><span>$</span>${control('cost')}</label>
    </div>`
  }

  function render(focus) {
    const priorWidth = byId('earnings')?.querySelector('.bar div')?.style.width
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    document.documentElement.classList.toggle('paused',paused)
    const pauseLabel = paused ? t('Resume motion','恢复动效') : t('Pause motion','暂停动效')
    const unfinished = ['language','motion'].includes(focus)
      ? Array.from(root.querySelectorAll('[aria-invalid=true]'), el=>[el.id,el.value]) : []
    const old = historical()
    root.innerHTML = `
      <header class="top"><div class="wrap">
        <div class="identity"><img src="./art/logo.svg" width="34" height="34" alt="">Quoteleaf</div>
        <span class="sandbox">${connected ? t('Merchant','商家') : t('Browser sandbox','浏览器沙盒')}</span>
        <nav>
          <button id="help" aria-label="${t('How it works','使用说明')}">${icon('help')}<span>${t('How it works','使用说明')}</span></button>
          <span class="divide"></span>
          <button id="language" aria-label="${t('简体中文','English')}">${icon('globe')}${t('中文','EN')}</button>
          <a href="${source}" id="source" target="_blank" rel="noopener noreferrer" aria-label="GitHub">${icon('github',20)}<span>GitHub</span>${icon('up',15)}</a>
        </nav>
      </div></header>
      <main class="wrap">
        <section class="heading">
          <div><div class="title"><h1>${t('Garden services quote','园艺服务报价')}</h1><span class="ref">${esc(q.number)}</span></div>
            <p>${esc(q.business)} ${icon('arrow',16)} ${esc(q.client)} ${connected?'':`<i></i> ${t('Fictional example','虚构示例')}`}</p></div>
          <div class="actions">
            <button class="outline" id="reset">${icon('reset',17)}${t('Reset','重置')}</button>
            ${connected ? `<button class="primary" id="save" ${old?'disabled':''}>${icon('check')}${t('Save revision','保存版本')}</button>` :
              `<button class="primary" id="raise" ${old?'disabled':''}></button>`}
          </div>
        </section>
        <div id="error" role="alert"></div>
        <div class="workspace">
          <section class="card editor">
            <div class="cardhead">
              <h2>${t('Quote editor','编辑报价')}<span class="private">${icon('lock',13)}${t('Private','内部')}</span></h2>
              <button id="details" ${old?'disabled':''}>${icon('controls',17)}${t('Edit details','编辑详情')}</button>
            </div>
            <div class="items">
              <div class="item headings">
                <span>${t('Service','服务项目')}</span><span>${t('Quantity','数量')}</span>
                <span>${t('Rate','单价')}</span><span>${t('Unit cost','单位成本')}</span>
              </div>
              ${q.items.map(itemMarkup).join('')}
            </div>
            <div id="validation" role="alert"></div>
          </section>
          <section id="earnings" aria-live="polite"></section>
          <section id="revisions" class="card"></section>
          <section class="preview card">
            <div class="cardhead">
              <h2>${icon('doc',19)}${t('Customer quote','客户报价单')}</h2>
              <button class="outline" id="customer-view">${icon('eye',17)}${t('Customer view','客户视图')}</button>
            </div>
            <div id="paper"></div>
          </section>
        </div>
        <footer><span>${connected ? t('Saved revisions use the local server.','已保存版本存储于本地服务器。') : t('Fictional data · Changes stay in this tab','虚构数据 · 更改仅保留在本标签页')}</span>
          <button id="motion">${icon(paused?'play':'pause',14)}${pauseLabel}</button></footer>
      </main>
      <dialog id="guide"></dialog><dialog id="customer"></dialog><dialog id="edit-dialog"></dialog>`
    byId('language').onclick = () => { zh=!zh; onLanguage?.(zh); render('language') }
    byId('motion').onclick = () => { paused=!paused; render('motion') }
    byId('help').onclick = showHelp
    byId('customer-view').onclick = customerView
    byId('reset').onclick = () => {
      if (!connected) history = sandboxHistory()
      select(history.length-1, 'reset')
    }
    if (connected) byId('save').onclick = () => write(false)
    else byId('raise').onclick = () => {
      const next = structuredClone(q)
      next.items[0].cost = '55'
      change(next,'raise')
      byId('cost-0').parentElement.classList.add('changed')
    }
    byId('details').onclick = () => detailsDialog(q,zh,next => change(next,'details'))
    root.querySelectorAll('[data-field]').forEach(input => {
      input.oninput = () => edit(input)
      input.onchange = commit
      input.onkeydown = event => {
        if (event.key === 'Enter') input.blur()
        if (event.key === 'Escape') {
          input.value = previous().items[input.dataset.i][input.dataset.field]
          edit(input)
          input.blur()
        }
      }
    })
    invalid = false
    update(true,priorWidth)
    for (const [id,value] of unfinished) {
      byId(id).value = value
      edit(byId(id))
    }
    if (focus) byId(focus)?.focus({preventScroll:true})
  }

  function edit(input) {
    const {field,i} = input.dataset
    try {
      fixed(input.value,field)
      input.removeAttribute('aria-invalid')
      q.items[i][field] = input.value
    } catch {
      input.setAttribute('aria-invalid','true')
    }
    invalid = !!root.querySelector('[aria-invalid=true]')
    byId('validation').textContent = invalid ? t('Use up to two decimal places. Quantity must be positive. The last valid amounts are shown.','请使用最多两位小数，数量须大于零。当前显示上次有效金额。') : ''
    const original = previous()
    comparison = changes(original,q,zh).length ? calculate(original) : null
    update(false)
  }

  function commit() {
    if (connected || invalid || !dirty()) return
    history.push(record(structuredClone(q),history.length+1))
    selected = history.length-1
    timeline()
  }

  function change(next,focus) {
    comparison = calculate(connected ? previous() : q)
    q = next
    commit()
    render(focus)
  }

  function select(index,focus) {
    selected = index
    comparison = null
    q = structuredClone(previous())
    render(focus)
  }

  function timeline() {
    const current = history[selected]
    const diff = selected > 0 ? changes(history[selected-1].quote,current.quote,zh) : []
    const title = t('Revision history','版本历史')
    byId('revisions').innerHTML = `<div class="history-head">
      <h2>${icon('history',18)}${title}</h2>
      <div class="timeline" aria-label="${title}">${history.map(({revision},i) =>
        `<button id="rev-${revision}" data-revision="${revision}" aria-pressed="${selected===i}">v${revision}</button>`).join('')}</div>
      </div>
      <div class="history-body">
        <div>${diff.length ? diff.map(s=>`<p>${s}</p>`).join('') :
          (!current ? t('Save to start a revision history.','保存后生成版本历史。') : selected ? t('No fields changed.','字段未变更。') : t('Original quote','初始报价'))}</div>
        ${historical() ? `<button id="restore" class="outline">${icon('reset',15)}${t('Restore','恢复')}</button>` : ''}
      </div>`
    const line = root.querySelector('.timeline')
    const active = line.querySelector('[aria-pressed=true]')
    if (active) line.scrollLeft = active.offsetLeft - (line.clientWidth-active.clientWidth)/2
    // A blur can replace the timeline between pointerdown and click.
    // Commit in the click handler when moving directly from a numeric field.
    line.onpointerdown = e => {
      if (document.activeElement.matches('[data-field]') && e.target.closest('button'))
        e.preventDefault()
    }
    line.querySelectorAll('button').forEach((button,i) => button.onclick = () => {
      if (!connected) commit()
      if (connected && dirty() && !confirm(t('Discard unsaved changes?','放弃未保存的更改？'))) return
      select(i, button.id)
    })
    if (historical()) byId('restore').onclick = () => {
      if (connected) return write(true)
      comparison = history.at(-1).amounts
      history.push(record(structuredClone(q),history.length+1))
      selected=history.length-1
      render('rev-'+history.length)
    }
  }

  function update(includeHistory=true,oldWidth) {
    const a = calculate(q)
    const ratio = Math.max(0, Math.min(100,(a.margin ?? 0)*100))
    const margin = a.margin === null ? '—' : (a.margin*100).toFixed(1)+'%'
    const delta = comparison ? a.profit-comparison.profit : 0
    const totalDelta = comparison ? a.total-comparison.total : 0
    const sign = value => (value>0?'+':'')+money(value)
    const difference = comparison && (delta || totalDelta)
    const raised = !connected && fixed(q.items[0].cost,'cost') === 5500
    if (!connected) {
      const raise = byId('raise')
      raise.innerHTML = raised ? icon('check')+t('Labour cost raised','已提高人工成本') : icon('trend')+t('Raise labour cost','提高人工成本')
      raise.disabled = invalid || historical() || fixed(q.items[0].cost,'cost') >= 5500
    }
    if (connected) byId('save').disabled = invalid || historical() || (!!history.length && !dirty())
    byId('customer-view').disabled = invalid
    byId('details').disabled = invalid || historical()
    const priorWidth = oldWidth || byId('earnings').querySelector('.bar div')?.style.width
    byId('earnings').innerHTML = `
      <div class="profit-title"><span>${t('Gross profit','毛利')}</span>
        <span class="margin">${margin} ${t('margin','毛利率')}</span></div>
      <div class="profit-value">
        <strong id="profit">${money(a.profit)}</strong>
        ${difference ? `<span class="delta">${sign(delta)}</span>` : ''}</div>
      <div class="bar" role="img" aria-label="${t('Gross margin','毛利率')} ${margin}">
        <div style="width:${ratio}%"></div></div>
      <div class="split"><span>${t('Total cost','总成本')} <b>${money(a.costs)}</b></span>
        <span>${t('Net sales','净销售额')} <b>${money(a.net)}</b></span></div>
      ${difference ? `<div class="outcome">${icon('check',16)}${t('Customer total','客户总价')} <span class="extra-total">${money(a.total)} ·</span> ${totalDelta ? sign(totalDelta) : t('unchanged','不变')}</div>` : ''}
      <button id="mobile-view">${t('Customer view','客户视图')} <span>${money(a.total)} ${icon('up',16)}</span></button>`
    if (priorWidth && !paused) {
      const bar = byId('earnings').querySelector('.bar div')
      bar.animate([{width:priorWidth},{width:bar.style.width}], {duration:240, easing:'ease-out'})
    }
    byId('mobile-view').onclick = customerView
    byId('mobile-view').disabled = invalid
    byId('paper').innerHTML = documentHtml(customer(q,a),zh)
    if (includeHistory) timeline()
  }

  function failure(error) {
    byId('error').textContent = error.status === 409 ?
      t('This quote changed in another tab. Reload before saving.','其他标签页已更改此报价。请重新加载后再保存。') :
      t('The request failed. Check your connection and try again.','请求失败，请检查连接并重试。')
  }

  async function write(restore) {
    if (typeof STATIC_DEMO !== 'undefined') return
    const head = history.at(-1)
    const expected_revision = head?.revision
    const account = byId('account-bar')
    root.inert = account.inert = true
    try {
      const result = restore
        ? await api(`/quotes/${head.id}/restore`, {expected_revision,revision:history[selected].revision})
        : head ? await api(`/quotes/${head.id}`, {expected_revision, quote:q},'PUT') : await api('/quotes',q)
      history.push(result)
      select(history.length-1)
      await onSave(result.id)
    } catch (error) {
      failure(error)
    } finally {
      root.inert = account.inert = false
    }
  }

  async function customerView() {
    const saved = connected && selected >= 0 && !dirty()
    const dialog = byId('customer')
    const title = document.title
    try {
      const current = history[selected]
      const view = typeof STATIC_DEMO === 'undefined' && saved ? await api(`/quotes/${current.id}/customer?revision=${current.revision}`) : customer(q,calculate(q))
      if (!dialog.isConnected || dialog.open) return
      document.title = t('Customer quote','客户报价单')
      dialog.onclose = () => { document.title = title; dialog.replaceChildren() }
      dialog.innerHTML = `<div class="dialogbar">
        <h2>${connected && !saved ? t('Unsaved preview','未保存预览') : t('Customer view','客户视图')}</h2>
        <button id="print" class="primary">${icon('print')}${t('Print / PDF','打印 / PDF')}</button>
        <button id="close-customer" aria-label="${t('Close','关闭')}">${icon('close')}</button>
        </div>${documentHtml(view,zh)}`
      byId('print').onclick = () => window.print()
      byId('close-customer').onclick = () => dialog.close()
      dialog.showModal()
    } catch (error) {
      document.title = title
      failure(error)
    }
  }

  render()
  return {dirty}
}

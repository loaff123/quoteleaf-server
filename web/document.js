import {money} from './quote.js'

export const esc = text => String(text).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[char])

export function dateText(iso, zh) {
  return new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en-AU', {
    day:'numeric', month:'short', year:'numeric', timeZone:'UTC',
  }).format(new Date(iso+'T00:00:00Z'))
}

const translations = new Map([
  ['Garden care · Melbourne','墨尔本园艺服务'],
  ['Courtyard garden, Carlton VIC','维多利亚州卡尔顿庭院'],
  ['Hedge trimming','修剪树篱'], ['Garden bed preparation','花坛整备'],
  ['Eucalyptus mulch','桉树覆盖物'], ['Green waste removal','园林废料清运'],
  ['Delivery and courtyard clean-up included.','包含配送及庭院清理。'],
  ['hr','小时'], ['m³','立方米'], ['load','车'], ['day','天'], ['each','件'],
  ['m','米'], ['m²','平方米'], ['kg','千克'], ['bag','袋'], ['job','次'],
])
export const translate = (value, zh) => esc(zh ? (translations.get(value) ?? value) : value)

// Both preview and A4 document consume exactly the customer contract.
export function documentHtml({quote:q, amounts:a}, zh) {
  const t = (en, cn) => zh ? cn : en
  const local = s => translate(s, zh)
  const price = n => money(n).replace('A$', '$')
  const row = (label, amount) => `<div><dt>${label}</dt><dd>${price(amount)}</dd></div>`
  return `<article class="paper">
    <header class="letterhead">
      <img src="./art/garden.png" width="1983" height="793" alt="">
      <div><h2>${esc(q.business)}</h2><p>${local(q.tagline)}</p><p>${esc(q.contact)}</p></div>
    </header>
    <div class="recipient">
      <div><div class="kicker">${t('Prepared for','客户')}</div>
        <strong>${esc(q.client)}</strong><p>${local(q.site)}</p></div>
      <dl>
        <div><dt>${t('Quote','报价单号')}</dt><dd>${esc(q.number)}</dd></div>
        <div><dt>${t('Issued','开具日期')}</dt><dd>${dateText(q.issued,zh)}</dd></div>
        <div><dt>${t('Valid until','有效期至')}</dt><dd>${dateText(q.valid,zh)}</dd></div>
      </dl>
    </div>
    <table>
      <thead><tr><th>${t('Service','服务项目')}</th><th>${t('Qty','数量')}</th><th>${t('Rate','单价')}</th><th>${t('Amount','金额')}</th></tr></thead>
      <tbody>${q.items.map((item,i) => `<tr>
        <td>${local(item.label)}</td>
        <td>${esc(item.qty)} ${local(item.unit)}</td>
        <td>${price(a.lines[i].rate)}</td><td>${price(a.lines[i].amount)}</td>
      </tr>`).join('')}</tbody>
    </table>
    <div class="summary">
      <dl>
        ${row(t('Subtotal','小计'), a.subtotal)}
        ${row(t('Discount','折扣')+` (${esc(q.discount)}%)`, -a.discount)}
        ${q.useTax ? row(t('Tax','税费')+` (${esc(q.tax)}%)`, a.tax) : ''}
      </dl>
      <div class="grand"><strong>${t('Total','合计')} <small>AUD</small></strong>
        <strong data-total>${money(a.total)}</strong></div>
    </div>
    ${q.notes ? `<p class="note">${local(q.notes)}</p>` : ''}
  </article>`
}

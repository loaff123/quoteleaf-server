import {esc, translate} from './document.js'
import {fixed} from './quote.js'
import {icon} from './icons.js'

export const fields = {
  business:['Business','商家',60], number:['Quote number','报价单号',32],
  tagline:['Tagline','标语',80], contact:['Contact','联系方式',120],
  client:['Customer','客户',80], site:['Site','地点',160],
  issued:['Issued','开具日期'], valid:['Valid until','有效期至'],
  discount:['Discount (%)','折扣 (%)'], tax:['Tax (%)','税率 (%)'], useTax:['Apply tax','计税'],
  notes:['Customer note','客户备注',1000], internal_notes:['Private note','内部备注',1000],
  qty:['Quantity','数量'], cost:['Unit cost','单位成本'], rate:['Selling rate','单价'],
  unit:['Unit','单位'], label:['Service','服务项目'],
}

export function changes(before, after, zh) {
  const result = []
  const which = zh ? 1 : 0
  function record(key,a,b,item='') {
    if (a === b) return
    function format(v) {
      if (['cost','rate'].includes(key)) return 'A$'+esc(v)
      if (typeof v === 'boolean') return v ? (zh?'是':'Yes') : (zh?'否':'No')
      return esc(v || '—')
    }
    result.push(`${item}${fields[key][which]} <b>${format(a)} → ${format(b)}</b>`)
  }
  for (const key of Object.keys(fields)) {
    if (key in after) record(key,before[key],after[key])
  }
  for (let i=0; i<Math.max(before.items.length, after.items.length); i++) {
    const a = before.items[i], b = after.items[i]
    if (!a || !b) {
      result.push((a ? (zh?'移除 ':'Removed ') : (zh?'添加 ':'Added ')) + translate((a||b).label,zh))
      continue
    }
    for (const key of ['label','qty','unit','rate','cost']) {
      record(key, a[key], b[key], translate(b.label,zh)+' · ')
    }
  }
  return result
}

export function detailsDialog(q,zh,apply) {
  const dialog = document.querySelector('#edit-dialog')
  const t = (en,cn) => zh ? cn : en
  const field = key => {
    const [name,cn,max] = fields[key]
    const label = t(name,cn)
    const attrs = `name="${key}" ${max ? `maxlength="${max}"` : ''}`
    if (key === 'notes' || key === 'internal_notes') return `<label class="wide">${label}<textarea rows="2" ${attrs}>${esc(q[key])}</textarea></label>`
    const date = ['issued','valid'].includes(key)
    const numeric = ['tax','discount'].includes(key)
    const required = date || numeric || ['business','client','number'].includes(key)
    return `<label>${label}<input ${attrs} type="${date?'date':'text'}" value="${esc(q[key])}"
      ${required ? 'required' : ''} ${numeric?'inputmode="decimal"':''}></label>`
  }
  dialog.innerHTML = `<form>
    <div class="dialogbar"><h2>${t('Quote details','报价详情')}</h2>
    <button type="button" data-close aria-label="${t('Close','关闭')}">${icon('close')}</button></div>
    <div class="fields">
      ${Object.keys(fields).slice(0,10).map(field).join('')}
      <label class="wide toggle"><input type="checkbox" name="useTax" ${q.useTax?'checked':''}>${t(...fields.useTax)}</label>
      ${field('notes')}${field('internal_notes')}
    </div>
    <div class="dialogbar bottom"><button type="button" data-close>${t('Cancel','取消')}</button>
      <button type="submit" class="primary">${t('Apply changes','应用更改')}</button></div>
  </form>`
  const form = dialog.querySelector('form')
  dialog.querySelectorAll('[data-close]').forEach(b => b.onclick = () => dialog.close())
  form.oninput = () => { for (const el of form.elements) el.setCustomValidity('') }
  form.onsubmit = e => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(form))
    data.useTax = form.elements.useTax.checked
    const invalid = (key, reason) => {
      form.elements[key].setCustomValidity(reason)
      form.reportValidity()
    }
    for (const key of ['business','client','number']) {
      if (!data[key].trim()) return invalid(key,t('Enter a value','请填写内容'))
    }
    for (const key of ['discount','tax']) {
      try { fixed(data[key],key) } catch { return invalid(key,t('Enter 0–100 with up to two decimals','请输入 0–100，最多两位小数')) }
    }
    for (const key of ['valid','issued']) {
      if (!/^[1-9]\d{3}-/.test(data[key])) return invalid(key, t('Use a four-digit year','请输入四位年份'))
    }
    if (data.valid < data.issued) return invalid('valid',t('Date must follow the issue date','日期不得早于开具日'))
    dialog.close()
    apply({...q,...data})
  }
  dialog.showModal()
}

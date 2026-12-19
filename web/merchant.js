import { start } from './editor.js'

const el = id => document.getElementById(id)
const root = el('root')
const auth = el('auth')
const toolbar = el('account-bar')
const picker = el('quote-select')
const channel = new BroadcastChannel('quoteleaf-session')
const storageKey = 'quoteleaf-selection'
let zh = false
let register = false
let selected = ''
let editor
const t = (en, cn) => zh ? cn : en

// A fresh page discards private editor state, including open dialogs, on
// logout, account switches in other tabs and navigation from the page cache.
function resetSession() {
  sessionStorage.removeItem(storageKey)
  root.replaceChildren()
  location.reload()
}
channel.onmessage = resetSession
window.addEventListener('pageshow', event => { if (event.persisted) resetSession() })

async function api(path, body, method = body ? 'POST' : 'GET') {
  const response = await fetch('/api' + path, {
    method,
    headers: { 'X-Quoteleaf': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    mode: 'same-origin',
    cache: 'no-store'
  })
  if (!response.ok) {
    if (response.status === 401 && !toolbar.hidden) resetSession()
    throw Object.assign(new Error('HTTP ' + response.status), { status: response.status })
  }
  return response.status === 204 ? null : response.json()
}

function setLanguage(chinese) {
  zh = chinese
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  document.querySelectorAll('#auth [data-en], #account-bar [data-en]').forEach(item => {
    item.textContent = t(item.dataset.en, item.dataset.zh)
  })
  el('account-language').textContent = t('简体中文', 'English')
  if (picker.options.length) picker.options[0].textContent = t('New draft', '新草稿')
  setMode(register)
}

function setMode(create) {
  register = create
  el('login').setAttribute('aria-pressed', String(!register))
  el('register').setAttribute('aria-pressed', String(register))
  el('password').autocomplete = register ? 'new-password' : 'current-password'
  el('authenticate').textContent = el(register ? 'register' : 'login').textContent
  el('auth-error').textContent = ''
}

function describeError(error) {
  if (error.status === 401) return t('Check your username and password.', '请检查用户名和密码。')
  if (error.status === 409) return t('That username is taken.', '用户名已被占用。')
  if (error.status === 422) return t('Check the requirements for both fields.', '请检查用户名及密码的格式。')
  return t('Could not reach the quote service. Try again.', '无法连接报价服务，请重试。')
}

function remember(id) {
  selected = String(id)
  picker.value = selected
  // Keep just the selected ID in this tab. Authorization always comes from the server.
  sessionStorage.setItem(storageKey, selected)
}

async function list() {
  const quotes = await api('/quotes')
  picker.replaceChildren(new Option(t('New draft', '新草稿'), ''))
  for (const { id, number, client, revision } of quotes) {
    picker.add(new Option(`#${id} · ${number} · ${client} · v${revision}`, id))
  }
  return quotes
}

async function onSave(id) {
  el('account-error').textContent = ''
  remember(id)
  toolbar.inert = true
  try {
    await list()
    picker.value = selected
  } catch {
    el('account-error').textContent = t('Saved. Reload to refresh your list.', '已保存。请重新加载报价列表。')
  } finally {
    toolbar.inert = false
  }
}

async function openQuote(id, refresh = false) {
  picker.value = selected
  if (editor?.dirty() && !confirm(t('Discard unsaved changes?', '放弃未保存的更改？'))) return
  toolbar.inert = root.inert = true
  el('account-error').textContent = ''
  try {
    if (refresh) {
      const quotes = await list()
      if (!quotes.some(quote => String(quote.id) === id)) {
        id = id === '' ? '' : String(quotes[0]?.id ?? '')
      }
    }
    const records = id ? await api('/quotes/' + id + '/revisions') : []
    editor = start({ api, records, zh, onLanguage: setLanguage, onSave })
    remember(id)
  } catch (err) {
    picker.value = selected
    el('account-error').textContent = describeError(err)
  } finally {
    toolbar.inert = root.inert = false
  }
}

function workspace(user) {
  auth.reset()
  el('account').hidden = true
  toolbar.hidden = false
  el('signed-in').textContent = user.username
  openQuote(sessionStorage.getItem(storageKey), true)
}

el('account-language').onclick = () => setLanguage(!zh)
el('login').onclick = () => setMode(false)
el('register').onclick = () => setMode(true)
auth.onsubmit = async event => {
  event.preventDefault()
  const credentials = Object.fromEntries(new FormData(auth))
  auth.inert = true
  try {
    const user = await api(register ? '/register' : '/login', credentials)
    channel.postMessage('changed')
    workspace(user)
  } catch (error) {
    el('auth-error').textContent = describeError(error)
  } finally {
    auth.inert = false
  }
}

picker.onchange = () => openQuote(picker.value)
el('new-quote').onclick = () => openQuote('')
el('reload').onclick = () => openQuote(selected, true)
el('logout').onclick = async () => {
  try {
    await api('/logout', {})
    channel.postMessage('changed')
    resetSession()
  } catch (err) {
    el('account-error').textContent = describeError(err)
  }
}

setLanguage(false)
api('/me').then(workspace).catch(error => {
  el('account').hidden = false
  if (error.status !== 401) el('auth-error').textContent = describeError(error)
})

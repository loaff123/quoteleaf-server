(()=>{function L(){let e=(n,a,c,h,d)=>({label:n,qty:a,unit:c,rate:h,cost:d});return{version:1,business:"Fern & Field",number:"FF-024",tagline:"Garden care · Melbourne",contact:"hello@fernfield.example",client:"Alex Morgan",site:"Courtyard garden, Carlton VIC",issued:"2027-02-16",valid:"2027-03-02",discount:"5",useTax:!0,tax:"10",items:[e("Hedge trimming","3","hr","85","45"),e("Garden bed preparation","2.5","hr","78","42"),e("Eucalyptus mulch","1.5","m³","120","68"),e("Green waste removal","1","load","95","55")],notes:"Delivery and courtyard clean-up included.",internal_notes:"Allow time for equipment pickup."}}function tt(){let e=L(),n={...L(),discount:"0"},a={...L(),discount:"0"};return a.items[0].qty="2",[a,n,e]}function C(e,n){let a={qty:999999,cost:99999999,rate:99999999,tax:1e4,discount:1e4}[n];if(!a||typeof e!="string"||!/^(?:\d{1,8}(?:\.\d{0,2})?|\.\d{1,2})$/.test(e))throw new RangeError(n);let[c,h=""]=e.split("."),d=Number(c)*100+Number(h.padEnd(2,"0"));if(d>a||n==="qty"&&!d)throw new RangeError(n);return d}function Q(e,n,a){return Number((BigInt(e)*BigInt(n)+a/2n)/a)}function R(e){if(!e.items.length||e.items.length>50||typeof e.useTax!="boolean")throw new RangeError("quote");let n=0,a=0,c=e.items.map(m=>{let i=C(m.qty,"qty"),f=C(m.rate,"rate"),x=Q(f,i,100n),y=Q(C(m.cost,"cost"),i,100n);return n+=x,a+=y,{amount:x,rate:f,cost:y}}),h=Q(n,C(e.discount,"discount"),10000n),d=n-h,o=C(e.tax,"tax"),t=e.useTax?Q(d,o,10000n):0,s=d-a;return{lines:c,subtotal:n,discount:h,net:d,tax:t,total:d+t,costs:a,profit:s,margin:d?s/d:null}}function N(e,n){let{version:a,business:c,number:h,tagline:d,contact:o,client:t,site:s,issued:m,valid:i,discount:f,useTax:x,tax:y,notes:T}=e,q=e.items.map(({label:V,unit:F,qty:E,rate:I})=>({label:V,unit:F,qty:E,rate:I})),A=n.lines.map(({amount:V,rate:F})=>({amount:V,rate:F}));return{quote:{version:a,business:c,number:h,tagline:d,contact:o,client:t,site:s,issued:m,valid:i,discount:f,useTax:x,tax:y,notes:T,items:q},amounts:{subtotal:n.subtotal,discount:n.discount,net:n.net,tax:n.tax,total:n.total,lines:A}}}function k(e){return(e<0?"−":"")+"A$"+(Math.abs(e)/100).toLocaleString("en-AU",{minimumFractionDigits:2,maximumFractionDigits:2})}var w=e=>String(e).replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]);function et(e,n){return new Intl.DateTimeFormat(n?"zh-CN":"en-AU",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(e+"T00:00:00Z"))}var it=new Map([["Garden care · Melbourne","墨尔本园艺服务"],["Courtyard garden, Carlton VIC","维多利亚州卡尔顿庭院"],["Hedge trimming","修剪树篱"],["Garden bed preparation","花坛整备"],["Eucalyptus mulch","桉树覆盖物"],["Green waste removal","园林废料清运"],["Delivery and courtyard clean-up included.","包含配送及庭院清理。"],["hr","小时"],["m³","立方米"],["load","车"],["day","天"],["each","件"],["m","米"],["m²","平方米"],["kg","千克"],["bag","袋"],["job","次"]]),H=(e,n)=>w(n?it.get(e)??e:e);function P({quote:e,amounts:n},a){let c=(t,s)=>a?s:t,h=t=>H(t,a),d=t=>k(t).replace("A$","$"),o=(t,s)=>`<div><dt>${t}</dt><dd>${d(s)}</dd></div>`;return`<article class="paper">
    <header class="letterhead">
      <img src="./art/garden.png" width="1983" height="793" alt="">
      <div><h2>${w(e.business)}</h2><p>${h(e.tagline)}</p><p>${w(e.contact)}</p></div>
    </header>
    <div class="recipient">
      <div><div class="kicker">${c("Prepared for","客户")}</div>
        <strong>${w(e.client)}</strong><p>${h(e.site)}</p></div>
      <dl>
        <div><dt>${c("Quote","报价单号")}</dt><dd>${w(e.number)}</dd></div>
        <div><dt>${c("Issued","开具日期")}</dt><dd>${et(e.issued,a)}</dd></div>
        <div><dt>${c("Valid until","有效期至")}</dt><dd>${et(e.valid,a)}</dd></div>
      </dl>
    </div>
    <table>
      <thead><tr><th>${c("Service","服务项目")}</th><th>${c("Qty","数量")}</th><th>${c("Rate","单价")}</th><th>${c("Amount","金额")}</th></tr></thead>
      <tbody>${e.items.map((t,s)=>`<tr>
        <td>${h(t.label)}</td>
        <td>${w(t.qty)} ${h(t.unit)}</td>
        <td>${d(n.lines[s].rate)}</td><td>${d(n.lines[s].amount)}</td>
      </tr>`).join("")}</tbody>
    </table>
    <div class="summary">
      <dl>
        ${o(c("Subtotal","小计"),n.subtotal)}
        ${o(c("Discount","折扣")+` (${w(e.discount)}%)`,-n.discount)}
        ${e.useTax?o(c("Tax","税费")+` (${w(e.tax)}%)`,n.tax):""}
      </dl>
      <div class="grand"><strong>${c("Total","合计")} <small>AUD</small></strong>
        <strong data-total>${k(n.total)}</strong></div>
    </div>
    ${e.notes?`<p class="note">${h(e.notes)}</p>`:""}
  </article>`}var rt={arrow:"M5 12h14m-5-5 5 5-5 5",up:"M6 18 18 6M7 6h11v11",trend:"M2 18 10 10l4 4 8-9M15 5h7v7",reset:"M3 10a9 9 0 1 1 1 7M3 4v6h6",history:"M3 10a9 9 0 1 1 1 7M3 4v6h6m3-3v5l3 2",lock:"M7 10V7a5 5 0 1 1 10 0v3M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2Zm6 5v2",eye:"M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",globe:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18Z",close:"M5 5l14 14M19 5 5 19",check:"M4 12l5 5L20 6",help:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9.5 9a2.5 2.5 0 1 1 3.8 2.1Q12 12 12 13.5m0 3v.1",pause:"M8 5v14M16 5v14",play:"M6 4v16l13-8Z",plus:"M5 12h14m-7 7V5",minus:"M5 12h14",print:"M6 9V3h12v6M6 17H3V9h18v8h-3m-12-3h12v7H6zM6 12h.5",pencil:"M4 16 17 3l4 4L8 20l-5 1 1-5Zm10-10 4 4",controls:"M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",shears:"M11 12 5 3q-1 5 3 9l7 4m-6 0 8-7q2-3 2-6L8 17m1 1a3 3 0 1 1-6 0 3 3 0 1 1 6 0m12 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0",sprout:"M4 21q8-4 16 0M12 19v-5C6 15 3 12 2 7q8-1 10 7m0 3v-6q0-9 10-9c0 6-3 9-10 9m0 0 5-4",leaf:"M4 21 16 9m-9 9Q1 4 21 3q0 21-14 15Zm4-4V9m0 5h5",truck:"M3 17V5h12v12H9m6-9h4l3 5v4h-2M3 14h12m-9 5a2 2 0 1 1 0-4 2 2 0 1 1 0 4m12 0a2 2 0 1 1 0-4 2 2 0 1 1 0 4M3 17h1m11-5h6",doc:"M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6",github:"M12 2a10 10 0 0 0-3.16 19.49c.5.1.67-.22.67-.48v-1.87c-2.8.6-3.38-1.18-3.38-1.18-.45-1.16-1.12-1.47-1.12-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.04 1.53 1.04.9 1.53 2.34 1.09 2.93.83.09-.65.35-1.09.64-1.34-2.23-.25-4.57-1.11-4.57-4.95 0-1.1.39-1.99 1.03-2.68-.1-.26-.44-1.28.1-2.65 0 0 .84-.27 2.75 1.03a9.6 9.6 0 0 1 5.02 0c1.91-1.3 2.75-1.03 2.75-1.03.54 1.37.2 2.39.1 2.65.64.69 1.03 1.58 1.03 2.68 0 3.85-2.34 4.69-4.58 4.94.36.32.68.93.68 1.87V21c0 .27.18.59.68.49A10 10 0 0 0 12 2Z"};function $(e,n=18){return`<svg width="${n}" height="${n}" viewBox="0 0 24 24" ${e==="github"?'fill="currentColor"':'fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"'} aria-hidden="true"><path d="${rt[e]}"/></svg>`}var D={business:["Business","商家",60],number:["Quote number","报价单号",32],tagline:["Tagline","标语",80],contact:["Contact","联系方式",120],client:["Customer","客户",80],site:["Site","地点",160],issued:["Issued","开具日期"],valid:["Valid until","有效期至"],discount:["Discount (%)","折扣 (%)"],tax:["Tax (%)","税率 (%)"],useTax:["Apply tax","计税"],notes:["Customer note","客户备注",1e3],internal_notes:["Private note","内部备注",1e3],qty:["Quantity","数量"],cost:["Unit cost","单位成本"],rate:["Selling rate","单价"],unit:["Unit","单位"],label:["Service","服务项目"]};function U(e,n,a){let c=[],h=a?1:0;function d(o,t,s,m=""){if(t===s)return;function i(f){return["cost","rate"].includes(o)?"A$"+w(f):typeof f=="boolean"?f?a?"是":"Yes":a?"否":"No":w(f||"—")}c.push(`${m}${D[o][h]} <b>${i(t)} → ${i(s)}</b>`)}for(let o of Object.keys(D))o in n&&d(o,e[o],n[o]);for(let o=0;o<Math.max(e.items.length,n.items.length);o++){let t=e.items[o],s=n.items[o];if(!t||!s){c.push((t?a?"移除 ":"Removed ":a?"添加 ":"Added ")+H((t||s).label,a));continue}for(let m of["label","qty","unit","rate","cost"])d(m,t[m],s[m],H(s.label,a)+" · ")}return c}function st(e,n,a){let c=document.querySelector("#edit-dialog"),h=(t,s)=>n?s:t,d=t=>{let[s,m,i]=D[t],f=h(s,m),x=`name="${t}" ${i?`maxlength="${i}"`:""}`;if(t==="notes"||t==="internal_notes")return`<label class="wide">${f}<textarea rows="2" ${x}>${w(e[t])}</textarea></label>`;let y=["issued","valid"].includes(t),T=["tax","discount"].includes(t),q=y||T||["business","client","number"].includes(t);return`<label>${f}<input ${x} type="${y?"date":"text"}" value="${w(e[t])}"
      ${q?"required":""} ${T?'inputmode="decimal"':""}></label>`};c.innerHTML=`<form>
    <div class="dialogbar"><h2>${h("Quote details","报价详情")}</h2>
    <button type="button" data-close aria-label="${h("Close","关闭")}">${$("close")}</button></div>
    <div class="fields">
      ${Object.keys(D).slice(0,10).map(d).join("")}
      <label class="wide toggle"><input type="checkbox" name="useTax" ${e.useTax?"checked":""}>${h(...D.useTax)}</label>
      ${d("notes")}${d("internal_notes")}
    </div>
    <div class="dialogbar bottom"><button type="button" data-close>${h("Cancel","取消")}</button>
      <button type="submit" class="primary">${h("Apply changes","应用更改")}</button></div>
  </form>`;let o=c.querySelector("form");c.querySelectorAll("[data-close]").forEach(t=>t.onclick=()=>c.close()),o.oninput=()=>{for(let t of o.elements)t.setCustomValidity("")},o.onsubmit=t=>{t.preventDefault();let s=Object.fromEntries(new FormData(o));s.useTax=o.elements.useTax.checked;let m=(i,f)=>{o.elements[i].setCustomValidity(f),o.reportValidity()};for(let i of["business","client","number"])if(!s[i].trim())return m(i,h("Enter a value","请填写内容"));for(let i of["discount","tax"])try{C(s[i],i)}catch{return m(i,h("Enter 0–100 with up to two decimals","请输入 0–100，最多两位小数"))}for(let i of["valid","issued"])if(!/^[1-9]\d{3}-/.test(s[i]))return m(i,h("Use a four-digit year","请输入四位年份"));if(s.valid<s.issued)return m("valid",h("Date must follow the issue date","日期不得早于开具日"));c.close(),a({...e,...s})},c.showModal()}var u=e=>document.getElementById(e),lt="https://github.com/loaff123/quoteleaf-server",Z=(e,n)=>({quote:e,revision:n,amounts:R(e)}),nt=()=>tt().map((e,n)=>Z(e,n+1));function ot({api:e,records:n=[],zh:a=!1,onLanguage:c,onSave:h}={}){let d=u("root"),o=!1,t=(l,p)=>a?p:l,s=o?n:nt(),m=s.length-1,i=structuredClone(s.at(-1)?.quote??L()),f=matchMedia("(prefers-reduced-motion: reduce)").matches,x=null,y=!1,T=()=>s[m]?.quote??L(),q=()=>y||U(T(),i,a).length>0,A=()=>m<s.length-1;function V(){let l=u("guide");l.innerHTML=`<div class="dialogbar"><h2>${t("How it works","使用说明")}</h2>
      <button data-close aria-label="${t("Close","关闭")}">${$("close")}</button></div>
      <div class="guide-body">
        <h3>${t("Can the customer see your costs?","客户能看到您的成本吗？")}</h3>
        <p>${t("The customer document shows quantities, rates and totals. Unit costs, profit, margin and private notes stay out of that document.","客户文件只显示数量、单价和报价金额。单位成本、毛利、毛利率和内部备注不会写入文件。")}</p>
        <p>${o?t("Save a revision to preview the server’s customer response. Restore an older version to make a new revision.","保存版本后可预览服务器返回的客户报价。恢复旧版本会创建新版本。"):t("This browser sandbox simulates a quote with fictional figures. Anyone inspecting the page can read the sample costs. Only the separate server checks account access. Edits disappear on reload.","此浏览器沙盒使用虚构数据。检查网页即可看到示例成本。只有独立服务端会验证账户权限。刷新后更改将消失。")}</p>
        <h3>${t("Try it","试一试")}</h3>
        <p>${t("Raise the hourly cost from A$45 to A$55. Reset, then change hedge trimming from 3 to 4 hours. Check the customer total after each change.","把每小时成本从 A$45 提高到 A$55，重置后将修剪树篱从 3 小时改为 4 小时，分别对比客户总价。")}</p>
        <details><summary>${t("Calculation & data","计算与数据")}</summary>
        <p>${t("The example assumes a 5% discount and 10% tax. Each line price and cost, the discount and then the tax round separately to cents, half up. Profit equals discounted sales before tax less costs. Margin is undefined at zero net sales.","示例假设折扣为 5%，税率为 10%。逐项售价、成本、折扣和税额依次独立四舍五入至分。毛利为折后税前收入减成本。净销售额为零时毛利率无定义。")}</p>
        <p>${t("Amounts are calculated from the current inputs. No measured or cached business results are used. Reproducible software checks are in the source repository.","金额由当前输入计算，没有使用实测或缓存的经营数据。软件测试结果见源代码仓库。")}</p></details>
        <details><summary>${t("Keyboard & printing","键盘和打印")}</summary>
        <p>${t("Tab to controls, press Enter to commit a field and Esc to close a dialog. Choose A4 and turn off browser headers and footers when printing.","使用 Tab 移动焦点，按 Enter 提交，按 Esc 关闭弹窗。打印请选择 A4，并关闭浏览器页眉和页脚。")}</p></details>
      </div>`,l.querySelector("[data-close]").onclick=()=>l.close(),l.showModal()}function F(l,p){let v=H(l.label,a),g=H(l.unit,a),b=r=>`<input id="${r}-${p}" value="${w(l[r])}" data-field="${r}" data-i="${p}"
      aria-label="${v} · ${t(...D[r])}" inputmode="decimal" autocomplete="off"
      maxlength="11" ${A()?"readonly":""}>`;return`<div class="item">
      <span class="service"><span class="service-icon">${$(["shears","sprout","leaf","truck"][p]||"leaf",20)}</span>${v}</span>
      <label class="num quantity">${b("qty")}<span>${g}</span></label>
      <label class="num"><span>$</span>${b("rate")}</label>
      <label class="num"><span>$</span>${b("cost")}</label>
    </div>`}function E(l){let p=u("earnings")?.querySelector(".bar div")?.style.width;document.documentElement.lang=a?"zh-CN":"en",document.documentElement.classList.toggle("paused",f);let v=f?t("Resume motion","恢复动效"):t("Pause motion","暂停动效"),g=["language","motion"].includes(l)?Array.from(d.querySelectorAll("[aria-invalid=true]"),r=>[r.id,r.value]):[],b=A();d.innerHTML=`
      <header class="top"><div class="wrap">
        <div class="identity"><img src="./art/logo.svg" width="34" height="34" alt="">Quoteleaf</div>
        <span class="sandbox">${o?t("Merchant","商家"):t("Browser sandbox","浏览器沙盒")}</span>
        <nav>
          <button id="help" aria-label="${t("How it works","使用说明")}">${$("help")}<span>${t("How it works","使用说明")}</span></button>
          <span class="divide"></span>
          <button id="language" aria-label="${t("简体中文","English")}">${$("globe")}${t("中文","EN")}</button>
          <a href="${lt}" id="source" target="_blank" rel="noopener noreferrer" aria-label="GitHub">${$("github",20)}<span>GitHub</span>${$("up",15)}</a>
        </nav>
      </div></header>
      <main class="wrap">
        <section class="heading">
          <div><div class="title"><h1>${t("Garden services quote","园艺服务报价")}</h1><span class="ref">${w(i.number)}</span></div>
            <p>${w(i.business)} ${$("arrow",16)} ${w(i.client)} ${o?"":`<i></i> ${t("Fictional example","虚构示例")}`}</p></div>
          <div class="actions">
            <button class="outline" id="reset">${$("reset",17)}${t("Reset","重置")}</button>
            ${o?`<button class="primary" id="save" ${b?"disabled":""}>${$("check")}${t("Save revision","保存版本")}</button>`:`<button class="primary" id="raise" ${b?"disabled":""}></button>`}
          </div>
        </section>
        <div id="error" role="alert"></div>
        <div class="workspace">
          <section class="card editor">
            <div class="cardhead">
              <h2>${t("Quote editor","编辑报价")}<span class="private">${$("lock",13)}${t("Private","内部")}</span></h2>
              <button id="details" ${b?"disabled":""}>${$("controls",17)}${t("Edit details","编辑详情")}</button>
            </div>
            <div class="items">
              <div class="item headings">
                <span>${t("Service","服务项目")}</span><span>${t("Quantity","数量")}</span>
                <span>${t("Rate","单价")}</span><span>${t("Unit cost","单位成本")}</span>
              </div>
              ${i.items.map(F).join("")}
            </div>
            <div id="validation" role="alert"></div>
          </section>
          <section id="earnings" aria-live="polite"></section>
          <section id="revisions" class="card"></section>
          <section class="preview card">
            <div class="cardhead">
              <h2>${$("doc",19)}${t("Customer quote","客户报价单")}</h2>
              <button class="outline" id="customer-view">${$("eye",17)}${t("Customer view","客户视图")}</button>
            </div>
            <div id="paper"></div>
          </section>
        </div>
        <footer><span>${o?t("Saved revisions use the local server.","已保存版本存储于本地服务器。"):t("Fictional data · Changes stay in this tab","虚构数据 · 更改仅保留在本标签页")}</span>
          <button id="motion">${$(f?"play":"pause",14)}${v}</button></footer>
      </main>
      <dialog id="guide"></dialog><dialog id="customer"></dialog><dialog id="edit-dialog"></dialog>`,u("language").onclick=()=>{a=!a,c?.(a),E("language")},u("motion").onclick=()=>{f=!f,E("motion")},u("help").onclick=V,u("customer-view").onclick=Y,u("reset").onclick=()=>{o||(s=nt()),G(s.length-1,"reset")},o?u("save").onclick=()=>K(!1):u("raise").onclick=()=>{let r=structuredClone(i);r.items[0].cost="55",_(r,"raise"),u("cost-0").parentElement.classList.add("changed")},u("details").onclick=()=>st(i,a,r=>_(r,"details")),d.querySelectorAll("[data-field]").forEach(r=>{r.oninput=()=>I(r),r.onchange=j,r.onkeydown=M=>{M.key==="Enter"&&r.blur(),M.key==="Escape"&&(r.value=T().items[r.dataset.i][r.dataset.field],I(r),r.blur())}}),y=!1,B(!0,p);for(let[r,M]of g)u(r).value=M,I(u(r));l&&u(l)?.focus({preventScroll:!0})}function I(l){let{field:p,i:v}=l.dataset;try{C(l.value,p),l.removeAttribute("aria-invalid"),i.items[v][p]=l.value}catch{l.setAttribute("aria-invalid","true")}y=!!d.querySelector("[aria-invalid=true]"),u("validation").textContent=y?t("Use up to two decimal places. Quantity must be positive. The last valid amounts are shown.","请使用最多两位小数，数量须大于零。当前显示上次有效金额。"):"";let g=T();x=U(g,i,a).length?R(g):null,B(!1)}function j(){o||y||!q()||(s.push(Z(structuredClone(i),s.length+1)),m=s.length-1,O())}function _(l,p){x=R(o?T():i),i=l,j(),E(p)}function G(l,p){m=l,x=null,i=structuredClone(T()),E(p)}function O(){let l=s[m],p=m>0?U(s[m-1].quote,l.quote,a):[],v=t("Revision history","版本历史");u("revisions").innerHTML=`<div class="history-head">
      <h2>${$("history",18)}${v}</h2>
      <div class="timeline" aria-label="${v}">${s.map(({revision:r},M)=>`<button id="rev-${r}" data-revision="${r}" aria-pressed="${m===M}">v${r}</button>`).join("")}</div>
      </div>
      <div class="history-body">
        <div>${p.length?p.map(r=>`<p>${r}</p>`).join(""):l?m?t("No fields changed.","字段未变更。"):t("Original quote","初始报价"):t("Save to start a revision history.","保存后生成版本历史。")}</div>
        ${A()?`<button id="restore" class="outline">${$("reset",15)}${t("Restore","恢复")}</button>`:""}
      </div>`;let g=d.querySelector(".timeline"),b=g.querySelector("[aria-pressed=true]");b&&(g.scrollLeft=b.offsetLeft-(g.clientWidth-b.clientWidth)/2),g.onpointerdown=r=>{document.activeElement.matches("[data-field]")&&r.target.closest("button")&&r.preventDefault()},g.querySelectorAll("button").forEach((r,M)=>r.onclick=()=>{o||j(),!(o&&q()&&!confirm(t("Discard unsaved changes?","放弃未保存的更改？")))&&G(M,r.id)}),A()&&(u("restore").onclick=()=>{if(o)return K(!0);x=s.at(-1).amounts,s.push(Z(structuredClone(i),s.length+1)),m=s.length-1,E("rev-"+s.length)})}function B(l=!0,p){let v=R(i),g=Math.max(0,Math.min(100,(v.margin??0)*100)),b=v.margin===null?"—":(v.margin*100).toFixed(1)+"%",r=x?v.profit-x.profit:0,M=x?v.total-x.total:0,J=S=>(S>0?"+":"")+k(S),X=x&&(r||M),at=!o&&C(i.items[0].cost,"cost")===5500;if(!o){let S=u("raise");S.innerHTML=at?$("check")+t("Labour cost raised","已提高人工成本"):$("trend")+t("Raise labour cost","提高人工成本"),S.disabled=y||A()||C(i.items[0].cost,"cost")>=5500}o&&(u("save").disabled=y||A()||!!s.length&&!q()),u("customer-view").disabled=y,u("details").disabled=y||A();let z=p||u("earnings").querySelector(".bar div")?.style.width;if(u("earnings").innerHTML=`
      <div class="profit-title"><span>${t("Gross profit","毛利")}</span>
        <span class="margin">${b} ${t("margin","毛利率")}</span></div>
      <div class="profit-value">
        <strong id="profit">${k(v.profit)}</strong>
        ${X?`<span class="delta">${J(r)}</span>`:""}</div>
      <div class="bar" role="img" aria-label="${t("Gross margin","毛利率")} ${b}">
        <div style="width:${g}%"></div></div>
      <div class="split"><span>${t("Total cost","总成本")} <b>${k(v.costs)}</b></span>
        <span>${t("Net sales","净销售额")} <b>${k(v.net)}</b></span></div>
      ${X?`<div class="outcome">${$("check",16)}${t("Customer total","客户总价")} <span class="extra-total">${k(v.total)} ·</span> ${M?J(M):t("unchanged","不变")}</div>`:""}
      <button id="mobile-view">${t("Customer view","客户视图")} <span>${k(v.total)} ${$("up",16)}</span></button>`,z&&!f){let S=u("earnings").querySelector(".bar div");S.animate([{width:z},{width:S.style.width}],{duration:240,easing:"ease-out"})}u("mobile-view").onclick=Y,u("mobile-view").disabled=y,u("paper").innerHTML=P(N(i,v),a),l&&O()}function W(l){u("error").textContent=l.status===409?t("This quote changed in another tab. Reload before saving.","其他标签页已更改此报价。请重新加载后再保存。"):t("The request failed. Check your connection and try again.","请求失败，请检查连接并重试。")}async function K(l){}async function Y(){let l=o&&m>=0&&!q(),p=u("customer"),v=document.title;try{let g=s[m],b=N(i,R(i));if(!p.isConnected||p.open)return;document.title=t("Customer quote","客户报价单"),p.onclose=()=>{document.title=v,p.replaceChildren()},p.innerHTML=`<div class="dialogbar">
        <h2>${o&&!l?t("Unsaved preview","未保存预览"):t("Customer view","客户视图")}</h2>
        <button id="print" class="primary">${$("print")}${t("Print / PDF","打印 / PDF")}</button>
        <button id="close-customer" aria-label="${t("Close","关闭")}">${$("close")}</button>
        </div>${P(b,a)}`,u("print").onclick=()=>window.print(),u("close-customer").onclick=()=>p.close(),p.showModal()}catch(g){document.title=v,W(g)}}return E(),{dirty:q}}ot();})();

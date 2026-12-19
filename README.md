# Quoteleaf

[**Try the interactive sandbox**](https://loaff123.github.io/quoteleaf-server/) · [简体中文](#简体中文) · [Server setup](docs/server.md) · [Test evidence](docs/backend-evidence.md)

**Can the customer see your costs?** The printable quote contains selling prices and quantities. It leaves out the merchant’s unit costs, private notes, profit and margin. On the fictional Fern & Field job, raising the hedge trimming cost by A$10 per hour cuts gross profit by **A$30.00** and leaves the customer's total at **A$757.63**.

![Quoteleaf showing four editable garden services, a gross profit bar, revision history and the Fern and Field customer quote](docs/screenshots/desktop.png)

1. Choose **Raise labour cost**. Three hours stay fixed. Open **Customer view** to see the exact document used by **Print / PDF**. Select A4 and disable browser headers and footers.
2. Choose **Reset**, enter **4** in the first quantity field and press Enter. Quantity changes both sides of the quote.
3. Pick **v3** or **v4** to compare fields. **Restore** appends a revision. The first three sandbox revisions simulate the job growing from two hours to three and then receiving a discount.

[After the cost change](docs/screenshots/desktop-raised.png) · [Mobile](docs/screenshots/mobile.png) · [Mobile after](docs/screenshots/mobile-raised.png) · [Full mobile page](docs/screenshots/mobile-full.png)

| Verified case | Customer total | Gross profit |
| --- | ---: | ---: |
| 3 hours at A$45 cost | A$757.63 | A$291.75 |
| 3 hours at A$55 cost | A$757.63 | A$261.75 |
| 4 hours at A$45 cost | A$846.45 | A$327.50 |

**Scope.** The public sandbox uses fictional, inspectable browser data and forgets edits on reload. Anyone with the page can inspect those sample costs. Only the separate FastAPI app authenticates accounts and enforces ownership. Its customer endpoint is an owner-only preview. There are no sharing links, payments, CRM or email integrations. Discount and tax are illustrative assumptions. No measured or cached business figures are used. The test results below are measurements of the software.

<details>
<summary>Recompute the total and try a counterexample</summary>

From the [sample inputs](web/quote.js), multiply 3 × 85, 2.5 × 78, 1.5 × 120 and 1 × 95. In cents, 25,500 + 19,500 + 18,000 + 9,500 = 72,500. Subtract the 5% discount of 3,625 to get 68,875. Tax at 10% is 6,887.5 cents, rounded up to 6,888. Adding it back yields **75,763 cents**. The four costs total 13,500 + 10,500 + 10,200 + 5,500 = 39,700. Gross profit is 68,875 − 39,700 = **29,175 cents** before overhead.

Both implementations round every line’s price and cost independently, then the discount, then tax on net sales. Half cents round up. [Independent Decimal checks](tests/parity.py) cover the sample and 259 other cases. At 1.25 hours the same A$10 increase cuts profit by **A$12.50**. A full discount leaves a loss and an undefined margin.

</details>

## Run locally

The tested toolchain was Node 24.22.3, pnpm 11.25.0, Python 3.12.14 and SQLite 3.53.1. The UI uses JavaScript modules, CSS and local assets. From a clean checkout on Linux or macOS, use the pinned package manager and lockfile.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm preview
```

[Open the sandbox](http://127.0.0.1:4173/quoteleaf-server/). Switch between English and 简体中文 without losing edits. Tab through the controls, press Enter to commit, and use Escape to close a dialog. Pause motion in the footer. The site also respects reduced-motion preferences.

For persistent accounts, open a second terminal in the project root.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m server.db migrate
QUOTELEAF_HTTP=1 .venv/bin/python -m uvicorn server.app:app --host 127.0.0.1 --port 8765
```

[Open the merchant workspace](http://127.0.0.1:8765/app/merchant.html), create a disposable account, edit the example and save. Use **My quotes**, **New quote**, **Save revision** and **Restore** to exercise the database. The HTTP setting is for loopback development only. See [sessions, migrations, API and recovery](docs/server.md) for the default secure cookie configuration and exact backup commands.

## Reproduce the checks

Use installed Chromium at `/usr/bin/chromium` or set `CHROMIUM` to the executable. Otherwise run `pnpm exec playwright install chromium` first. Run after the install commands above.

```sh
pnpm test
.venv/bin/python -m pip check
.venv/bin/python -m pytest -q -s tests
.venv/bin/python -m tests.parity
pnpm build
pnpm test:ui
node scripts/merchant-test.mjs
.venv/bin/python scripts/check_pdf.py
```

The local run passed 6 JavaScript tests, 38 Python tests and 260 cross-implementation comparisons. Playwright exercised desktop and mobile at 1440×900 and 390×844 and two signed-in tabs against a real Uvicorn service. The PDF check scans three Chromium exports and their metadata. [Redacted integration evidence](docs/backend-evidence.md) includes the 401, 404 and 409 responses, rollback injection, restart and recovery. See [browser runs and known limitations](docs/verification.md) for failures and retests.

## Provenance and reuse

The read-only reference was [Quoteleaf at 2435410](https://github.com/loaff123/quoteleaf/tree/2435410bd59c4b70f687e22f2383afeb1432e3da). I checked its `examples/garden.json`, `src/quote.js`, all nine reference tests and the public and private CLI outputs. This project uses the same fictional job details, quantities, rates and rounding rules with new notes and simulated history. The original Windows checkout was unavailable in the cloud. The code, editor, projections, revision model, database service and tests were written for this project. No reference source files or artwork were copied.

The garden engraving was generated for this project. DM Sans 5.3.1 and Fraunces 5.3.2 are local Latin variable fonts from Fontsource under their bundled [DM Sans](web/fonts/dm-sans-LICENSE.txt) and [Fraunces](web/fonts/fraunces-LICENSE.txt) SIL Open Font Licenses. Chinese uses system fonts. GitHub’s mark identifies the source link. This repository grants no additional reuse license for project code or artwork. The original project has no declared license at the checked revision. Obtain permission before redistributing material outside the applicable terms.

## 简体中文

[打开交互演示](https://loaff123.github.io/quoteleaf-server/) · [查看手机截图](docs/screenshots/mobile-full.png) · [查看后端测试记录](docs/backend-evidence.md)

**客户能看到商家的成本吗？** 客户报价单只列服务、数量、售价和报价条款，不包含单位成本、毛利、毛利率或内部备注。点击右上角的“中文”可保留当前输入和版本。

1. 点击“提高人工成本”，修剪树篱的工时仍为 3 小时，每小时成本从 45 澳元升到 55 澳元。毛利从 **291.75 澳元** 降至 **261.75 澳元**，客户总价维持 **757.63 澳元**。打开“客户视图”可按 A4 打印。
2. 重置后，把工时改为 4 并按回车。客户总价变为 **846.45 澳元**，毛利变为 **327.50 澳元**。选择历史版本可查看具体字段变化，恢复操作会新增版本。
3. 反例是 1.25 小时的工作量。同样的成本涨幅只会减少 12.50 澳元毛利。金额按澳分计算，每项售价和成本、整单折扣、折后税额分别四舍五入。净销售额为零时不显示毛利率。

公开沙盒使用可通过浏览器检查的虚构数据，刷新后重置。5% 折扣和 10% 税率只是示例假设。真正的账户隔离由本地 FastAPI 服务执行。按上方命令运行 `pnpm build` 和 `pnpm preview` 可启动演示。要保存报价，请按上方 Python 命令创建虚拟环境、安装依赖并启动服务，进入[商家工作区](http://127.0.0.1:8765/app/merchant.html)注册测试账户。

本次使用 SQLite，通过 6 项 JavaScript 测试、38 项 Python 测试和 260 组计算比对。测试覆盖了跨账户访问、并发冲突、事务回滚、重启、备份恢复及 PDF 内容和元数据。完整命令见上方运行与测试章节。示例数据与算法规则来自只读的原版 Quoteleaf。新增了双语界面、客户数据白名单、会话认证和不可变版本历史。字体遵循随附许可证，其他代码和美术素材未授予额外的再分发许可。

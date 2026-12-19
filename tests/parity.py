"""Compare exact cents across engines. Optional read-only CLI checkout."""

import argparse
import json
import random
import subprocess
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

from server.models import Quote, calculate, customer_view

ROOT = Path(__file__).resolve().parents[1]


def cents(value):
    return int((value * 100).to_integral_value(rounding=ROUND_HALF_UP))


def oracle(quote):
    """Use Decimal dollars before rounding extended amounts into cents."""
    lines = []
    for item in quote["items"]:
        quantity = Decimal(item["qty"])
        price = Decimal(item["rate"])
        lines.append({
            "amount": cents(quantity * price),
            "rate": cents(price),
            "cost": cents(quantity * Decimal(item["cost"])),
        })
    prices = sum(line["amount"] for line in lines)
    expenses = sum(line["cost"] for line in lines)
    discount = cents(Decimal(prices) / 100 * Decimal(quote["discount"]) / 100)
    net = prices - discount
    tax = cents(Decimal(net) / 100 * Decimal(quote["tax"]) / 100) if quote["useTax"] else 0
    profit = net - expenses
    return {
        "lines": lines, "subtotal": prices, "discount": discount, "tax": tax, "net": net,
        "costs": expenses, "profit": profit, "margin": profit / net if net else None,
        "total": net + tax,
    }


def scenarios(sample):
    rng = random.Random(75763)

    def draw(limit, minimum=0):
        return str(Decimal(rng.randint(minimum, limit)) / 100)

    yield sample
    for edit in [{"qty": "4"}, {"cost": "55"}]:
        first, *rest = sample["items"]
        yield dict(sample, items=[{**first, **edit}, *rest])
    yield dict(sample, discount="100")
    for _ in range(256):
        items = [
            dict(item, qty=draw(999999, 1), rate=draw(99999999), cost=draw(99999999))
            for item in sample["items"]
        ]
        yield dict(sample, items=items, discount=draw(10000), tax=draw(10000),
                   useTax=rng.choice([True, False]))


def node(script, *args, inputs=None):
    data = subprocess.check_output(
        ["node", "--input-type=module", "-e", script, *args],
        cwd=ROOT, input=json.dumps(inputs).encode()
    )
    return json.loads(data)


def check_reference(reference, cases, expected):
    results = node("""
        import {readFileSync} from 'node:fs'
        const {calculate} = (await import(process.argv[1])).default
        const cases = JSON.parse(readFileSync(0, "utf8"))
        console.log(JSON.stringify(cases.map(q => calculate(q))))
    """, (reference / "src/quote.js").as_uri(), inputs=cases)
    for i, (found, target) in enumerate(zip(results, expected, strict=True)):
        assert found == target, f"Reference calculator mismatch in case {i}"

    command = ["node", "cli.js", "examples/garden.json"]
    public = json.loads(subprocess.check_output(command, cwd=reference))
    private = json.loads(subprocess.check_output([*command, "--private"], cwd=reference))
    fields = ("subtotal", "discount", "net", "tax", "total")
    assert public == {"currency": "AUD", "unit": "cents",
                      **{k: expected[0][k] for k in fields}}
    assert private == dict(public, profit=expected[0]["profit"], costs=expected[0]["costs"],
                           marginRatio=expected[0]["margin"])
    print("Read-only reference calculator matched all cases. Both CLI output modes matched.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reference", type=Path, help="Path to a trusted Quoteleaf CLI checkout")
    args = parser.parse_args()
    sample = node("import {sample} from './web/quote.js'; console.log(JSON.stringify(sample()))")
    cases = list(scenarios(sample))
    expected = [oracle(case) for case in cases]
    assert expected[0]["total"] == 75763
    browser = node("""
        import {readFileSync} from 'node:fs'
        import {calculate, customer} from './web/quote.js'
        const cases = JSON.parse(readFileSync(0, "utf8"))
        console.log(JSON.stringify(cases.map(q => {
            const a = calculate(q)
            return [a, customer(q, a)]
        })))
    """, inputs=cases)
    for i, (raw, target, result) in enumerate(zip(cases, expected, browser, strict=True)):
        amounts, document = result
        quote = Quote.model_validate(raw)
        assert calculate(quote).model_dump() == target == amounts, f"Amount mismatch in case {i}"
        assert customer_view(quote).model_dump() == document, f"Customer mismatch in case {i}"
    print(f"{len(cases)} cases matched Decimal, Python and browser JS, including customer data.")
    if args.reference:
        check_reference(args.reference.resolve(), cases, expected)


if __name__ == "__main__":
    main()

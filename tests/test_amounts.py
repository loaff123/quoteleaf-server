"""Independent expectations in integer cents. No server arithmetic in the oracle."""

import pytest
from pydantic import ValidationError

from server.models import Quote, calculate


def amounts(raw):
    return calculate(Quote.model_validate(raw)).model_dump()


def test_reference_amounts_and_two_edits(garden):
    base = amounts(garden)
    assert base["lines"] == [
        {"rate": 8500, "amount": 25500, "cost": 13500},
        {"rate": 7800, "amount": 19500, "cost": 10500},
        {"rate": 12000, "amount": 18000, "cost": 10200},
        {"rate": 9500, "amount": 9500, "cost": 5500},
    ]
    assert {k: v for k, v in base.items() if k != "lines"} == {
        "subtotal": 72500, "discount": 3625, "net": 68875,
        "tax": 6888, "total": 75763, "costs": 39700,
        "profit": 29175, "margin": 29175 / 68875,
    }
    garden["items"][0]["cost"] = "55"
    raised = amounts(garden)
    assert (raised["total"], raised["profit"]) == (75763, 26175)
    garden["items"][0].update(cost="45", qty="4")
    longer = amounts(garden)
    assert (longer["total"], longer["profit"]) == (84645, 32750)


@pytest.mark.parametrize(
    "qty, sales, expenses",
    [("0.49", 0, 2), ("0.50", 2, 4), ("0.51", 2, 4)],
)
def test_round_each_extended_amount_before_summing(garden, qty, sales, expenses):
    # Two half-cent sales would total 1 cent under aggregate rounding.
    row = dict(garden["items"][0], qty=qty, rate="0.01", cost=".03")
    result = amounts(dict(garden, items=[row, row], discount="0", useTax=False))
    assert (result["total"], result["costs"]) == (sales, expenses)
    assert result["profit"] == sales - expenses
    assert result["margin"] == ((sales - expenses) / sales if sales else None)


def test_discount_tie_then_tax_tie(garden):
    row = dict(garden["items"][0], qty="1", rate=".10", cost=".04")
    result = amounts(dict(garden, items=[row], discount="45", tax="10"))
    # 10c less 4.5c rounded to 5c, plus 0.5c tax rounded to 1c.
    assert (result["discount"], result["net"], result["tax"], result["total"]) == (5, 5, 1, 6)
    assert result["profit"] == 1


def test_full_discount_keeps_loss_and_undefined_margin(garden):
    result = amounts(dict(garden, discount="100"))
    assert (result["total"], result["profit"], result["margin"]) == (0, -39700, None)


def test_fractional_percentages_and_optional_tax(garden):
    result = amounts(dict(garden, discount="12.25", tax="7.75"))
    assert (result["discount"], result["tax"], result["total"]) == (8881, 4930, 68549)
    untaxed = amounts(dict(garden, useTax=False))
    assert (untaxed["tax"], untaxed["total"], untaxed["profit"]) == (0, 68875, 29175)


def test_largest_quote(garden):
    row = dict(garden["items"][0], qty="9999.99", rate="999999.99", cost="0")
    result = amounts(dict(garden, items=[row] * 50, discount="0", tax="100"))
    assert result["total"] == 99_999_899_000_000


@pytest.mark.parametrize("bad", [
    {"version": True}, {"version": 2}, {"useTax": "true"}, {"items": []},
    {"client": "  "}, {"issued": "2027-02-29"}, {"valid": "2027-02-15"},
    {"discount": "-1"}, {"tax": "100.01"}, {"tax": 5},
])
def test_invalid_quote(garden, bad):
    with pytest.raises(ValidationError):
        Quote.model_validate({**garden, **bad})


@pytest.mark.parametrize("bad", [
    {"qty": "0"}, {"qty": "10000"}, {"qty": 1.0}, {"cost": "-0.01"},
    {"rate": "1.005"}, {"rate": "1e3"}, {"cost": ""}, {"unit": "unknown"},
])
def test_invalid_item(garden, bad):
    garden["items"][0].update(bad)
    with pytest.raises(ValidationError):
        Quote.model_validate(garden)

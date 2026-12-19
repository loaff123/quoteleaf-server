"""Version 1 quote inputs and the two independent output contracts."""

from datetime import date
from typing import Annotated, Literal, Self

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator


class Schema(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


def hundredths(text: str) -> int:
    """Convert previously validated decimal text without going through a float."""
    whole, _, fraction = text.partition(".")
    return 100 * int(whole or 0) + int(fraction.ljust(2, "0"))


def decimal_field(lo: int, hi: int):
    def in_range(text: str) -> str:
        if not lo <= hundredths(text) <= hi:
            raise ValueError("Decimal out of range")
        return text

    return Annotated[
        str,
        Field(pattern=r"^(?:[0-9]{1,8}(?:\.[0-9]{0,2})?|\.[0-9]{1,2})$"),
        AfterValidator(in_range),
    ]


Quantity = decimal_field(1, 999_999)
Money = decimal_field(0, 99_999_999)
Percentage = decimal_field(0, 10_000)
Day = Annotated[str, Field(pattern=r"^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$")]
Revision = Annotated[int, Field(ge=1, le=2**31 - 1)]


class PublicItem(Schema):
    label: str = Field(max_length=100, pattern=r"\S")
    unit: Literal["hr", "day", "each", "load", "job", "m", "m²", "m³", "kg", "bag"]
    qty: Quantity
    rate: Money


class Item(PublicItem):
    cost: Money


class PublicHeader(Schema):
    version: int = Field(ge=1, le=1)
    business: str = Field(max_length=60, pattern=r"\S")
    tagline: str = Field(max_length=80)
    contact: str = Field(max_length=120)
    number: str = Field(max_length=32, pattern=r"\S")
    issued: Day
    valid: Day
    client: str = Field(max_length=80, pattern=r"\S")
    site: str = Field(max_length=160)
    discount: Percentage
    useTax: bool
    tax: Percentage
    notes: str = Field(max_length=1000)

    @model_validator(mode="after")
    def date_range(self) -> Self:
        if date.fromisoformat(self.issued) > date.fromisoformat(self.valid):
            raise ValueError("Expiry precedes issue date")
        return self


class CustomerQuote(PublicHeader):
    items: list[PublicItem]


class Quote(PublicHeader):
    items: list[Item] = Field(min_length=1, max_length=50)
    internal_notes: str = Field(default="", max_length=1000)


class Edit(Schema):
    expected_revision: Revision
    quote: Quote


class Restore(Schema):
    expected_revision: Revision
    revision: Revision


class PublicLine(Schema):
    rate: int
    amount: int


class Line(PublicLine):
    cost: int


class PublicTotals(Schema):
    subtotal: int
    discount: int
    net: int
    tax: int
    total: int


class CustomerAmounts(PublicTotals):
    lines: list[PublicLine]


class Amounts(PublicTotals):
    lines: list[Line]
    costs: int
    profit: int
    margin: float | None


class Summary(Schema):
    id: int
    revision: int
    number: str
    business: str
    client: str
    total: int


class Merchant(Schema):
    id: int
    revision: int
    quote: Quote
    amounts: Amounts


class Customer(Schema):
    quote: CustomerQuote
    amounts: CustomerAmounts


def customer_view(quote: Quote) -> Customer:
    # Copy only allowlisted fields, down to the individual line. The document
    # renderer never needs to receive a merchant object or strip fields itself.
    amounts = calculate(quote)
    return Customer(
        quote=CustomerQuote(
            **quote.model_dump(include=set(PublicHeader.model_fields)),
            items=[
                PublicItem(label=i.label, unit=i.unit, qty=i.qty, rate=i.rate)
                for i in quote.items
            ],
        ),
        amounts=CustomerAmounts(
            **amounts.model_dump(include=set(PublicTotals.model_fields)),
            lines=[PublicLine(rate=x.rate, amount=x.amount) for x in amounts.lines],
        ),
    )


def product(left: int, right: int, scale: int) -> int:
    """Both factors are nonnegative. Round each result halfway up."""
    return (left * right + scale // 2) // scale


def calculate(quote: Quote) -> Amounts:
    lines = []
    for item in quote.items:
        quantity, price = hundredths(item.qty), hundredths(item.rate)
        lines.append(
            Line(
                rate=price,
                amount=product(quantity, price, 100),
                cost=product(quantity, hundredths(item.cost), 100),
            )
        )
    subtotal = sum(row.amount for row in lines)
    costs = sum(row.cost for row in lines)
    discount = product(subtotal, hundredths(quote.discount), 10_000)
    net = subtotal - discount
    tax = product(net, hundredths(quote.tax), 10_000) if quote.useTax else 0
    profit = net - costs
    return Amounts(
        lines=lines,
        subtotal=subtotal,
        discount=discount,
        net=net,
        tax=tax,
        total=net + tax,
        costs=costs,
        profit=profit,
        margin=profit / net if net else None,
    )

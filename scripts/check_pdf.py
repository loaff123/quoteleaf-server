"""Check actual browser printouts, including document properties and page size."""
import re
import sys
from pathlib import Path

from pypdf import PdfReader

private = re.compile(
    r"profit|margin|unit cost|total cost|internal[_ ]notes?|private|QUOTECANARY"
    r"|equipment pickup|291\.75|261\.75|397\.00|427\.00|38\.0%|42\.4%|\$(?:45|55)\.00"
    r"|毛利|成本|内部备注", re.I
)
for file in sys.argv[1:] or ["artifacts/customer.pdf", "artifacts/direct.pdf", "artifacts/merchant.pdf"]:
    pdf = PdfReader(file, strict=True)
    assert len(pdf.pages) == 1
    page = pdf.pages[0]
    assert abs(float(page.mediabox.width)-595) < 1
    assert abs(float(page.mediabox.height)-842) < 1
    body = page.extract_text()
    properties = str(dict(pdf.metadata or {}))
    assert "/Metadata" not in pdf.root_object, "Unexpected XMP metadata stream"
    assert not pdf.attachments
    assert not pdf.get_fields()
    for part in (body,properties):
        assert not private.search(part), f"Private marker in {file}"
    for expected in ("Alex Morgan", "FF-024", "Hedge trimming", "$255.00", "$68.88", "A$757.63"):
        assert expected in body, (expected,body)
    print(Path(file).name, "PASS A4, one page, expected fields, no private marker, metadata keys", sorted(pdf.metadata.keys()))

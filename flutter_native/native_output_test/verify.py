import sys
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree
from docx import Document
from openpyxl import load_workbook

root = Path(sys.argv[1])
for name in ("sample.docx", "sample.xlsx"):
    with ZipFile(root / name) as archive:
        assert archive.testzip() is None
        for file in archive.namelist():
            ElementTree.fromstring(archive.read(file))
doc = Document(root / "sample.docx")
assert [p.text for p in doc.paragraphs] == ["إيرادات & expenses � 📈", "Net income <bank>"]
assert 'w:bidi' in doc.paragraphs[0]._p.xml and 'w:bidi' not in doc.paragraphs[1]._p.xml
sheet = load_workbook(root / "sample.xlsx").active
assert sheet.sheet_view.rightToLeft
assert sheet["AA1"].value == "  إيرادات & مصروفات 27  "
assert sheet["A2"].value == "=1+2" and sheet["A2"].data_type == "s"
assert sheet["B2"].value == "مجموع� 📈"
assert sheet["C2"].value == "<حساب>"
print("Word and Excel packages reopened successfully; Arabic, RTL, formula text and column AA verified.")

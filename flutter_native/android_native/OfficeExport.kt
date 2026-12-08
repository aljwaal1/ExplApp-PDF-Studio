package com.explapp.explapp_pdf_studio

import java.io.File
import java.io.FileOutputStream
import java.nio.charset.StandardCharsets
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

internal object OfficeExport {
    private fun escape(value: String): String = buildString {
        var i = 0
        while (i < value.length) {
            val cp = value.codePointAt(i)
            i += Character.charCount(cp)
            when {
                cp == 38 -> append("&amp;")
                cp == 60 -> append("&lt;")
                cp == 62 -> append("&gt;")
                cp == 13 -> append("&#13;")
                cp == 9 || cp == 10 || cp in 0x20..0xD7FF ||
                    cp in 0xE000..0xFFFD || cp in 0x10000..0x10FFFF -> appendCodePoint(cp)
                else -> append('�')
            }
        }
    }

    private fun isRTL(text: String): Boolean {
        val firstStrong = text.firstOrNull {
            val direction = Character.getDirectionality(it)
            direction == Character.DIRECTIONALITY_LEFT_TO_RIGHT ||
                direction == Character.DIRECTIONALITY_RIGHT_TO_LEFT ||
                direction == Character.DIRECTIONALITY_RIGHT_TO_LEFT_ARABIC
        } ?: return false
        return Character.getDirectionality(firstStrong) != Character.DIRECTIONALITY_LEFT_TO_RIGHT
    }

    private fun column(index: Int): String {
        var n = index + 1
        return buildString {
            while (n > 0) {
                n--
                append(('A'.code + n % 26).toChar())
                n /= 26
            }
        }.reversed()
    }

    fun docx(target: File, text: String) {
        val paras = text.lines().filter { it.isNotBlank() }.joinToString("") { line ->
            "<w:p>" + (if (isRTL(line)) "<w:pPr><w:bidi/></w:pPr>" else "") + "<w:r><w:t xml:space=\"preserve\">" + escape(line) + "</w:t></w:r></w:p>"
        }
        ZipOutputStream(FileOutputStream(target)).use { zip ->
            fun entry(name: String, content: String) {
                zip.putNextEntry(ZipEntry(name))
                zip.write(content.toByteArray(StandardCharsets.UTF_8))
                zip.closeEntry()
            }
            entry("[Content_Types].xml", "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/></Types>")
            entry("_rels/.rels", "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/></Relationships>")
            entry("word/document.xml", "<?xml version=\"1.0\" encoding=\"UTF-8\"?><w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body>" + paras + "<w:sectPr/></w:body></w:document>")
        }
    }

    fun xlsx(target: File, parsed: List<List<String>>) {
        require(parsed.size <= 1_048_576 && parsed.all { row ->
            row.size <= 16_384 && row.all { it.length <= 32_767 }
        }) { "تجاوز الجدول حدود ملف Excel" }
        val xml = buildString {
            append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>")
            append("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetViews><sheetView workbookViewId=\"0\" rightToLeft=\"${if (parsed.any { row -> row.any(::isRTL) }) 1 else 0}\"/></sheetViews><sheetData>")
            parsed.forEachIndexed { index, cells ->
                append("<row r=\"${index + 1}\">")
                cells.forEachIndexed { col, cell ->
                    append("<c r=\"${column(col)}${index + 1}\" t=\"inlineStr\"><is><t xml:space=\"preserve\">")
                    append(escape(cell))
                    append("</t></is></c>")
                }
                append("</row>")
            }
            append("</sheetData></worksheet>")
        }
        ZipOutputStream(FileOutputStream(target)).use { zip ->
            fun entry(name: String, content: String) {
                zip.putNextEntry(ZipEntry(name))
                zip.write(content.toByteArray(StandardCharsets.UTF_8))
                zip.closeEntry()
            }
            entry("[Content_Types].xml", "<?xml version=\"1.0\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/></Types>")
            entry("_rels/.rels", "<?xml version=\"1.0\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>")
            entry("xl/workbook.xml", "<?xml version=\"1.0\"?><workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets><sheet name=\"Export\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>")
            entry("xl/_rels/workbook.xml.rels", "<?xml version=\"1.0\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/></Relationships>")
            entry("xl/worksheets/sheet1.xml", xml)
        }
    }
}

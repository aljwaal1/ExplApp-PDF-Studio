package com.explapp.explapp_pdf_studio

import java.io.File

fun main(args: Array<String>) {
    check(OcrPageRange.parse("", 9) == 1..9)
    check(OcrPageRange.parse(" ۳ – ٥ ", 9) == 3..5)
    check(OcrPageRange.parse("٢", 9) == 2..2)
    for (bad in listOf("0", "7-2", "1-10", "1, 3", "abc", "١٢٣٤٥٦٧٨٩٠١٢")) {
        check(runCatching { OcrPageRange.parse(bad, 9) }.isFailure) { "Accepted invalid range: $bad" }
    }
    check(ocrDpi(595f, 842f) == 180f)
    val dpi = ocrDpi(14000f, 4000f)
    check(dpi in 0f..180f && 14000 * dpi / 72 <= 3000.01)
    check(ocrDpi(4000f, 14000f) == dpi)
    check(runCatching { ocrDpi(Float.NaN, 842f) }.isFailure)

    check(previewDpi(595f, 842f) == 105f)
    val largePreview = previewDpi(14000f, 4000f)
    check(largePreview > 0f && 14000f * largePreview / 72f <= 1600.01f)
    check(previewDpi(4000f, 14000f) == largePreview)
    check(runCatching { previewDpi(Float.POSITIVE_INFINITY, 842f) }.isFailure)
    check(runCatching { previewDpi(0f, 842f) }.isFailure)

    val work = File(args.single())
    val output = File(work, "نماذج OCR.txt")
    val seen = mutableListOf<Int>()
    writeOcrResult(output, 3..5) {
        seen += it
        when (it) {
            3 -> "رصيد 00237"
            4 -> "  \n"
            else -> "English & 41"
        }
    }
    check(seen == listOf(3, 4, 5))
    check(output.readText() == "===== صفحة 3 =====\nرصيد 00237\n\n===== صفحة 4 =====\n[لم يُتعرف على نص في هذه الصفحة]\n\n===== صفحة 5 =====\nEnglish & 41\n")
    val notCreated = File(work, "blank.txt")
    check(runCatching { writeOcrResult(notCreated, 1..6) { " \n" } }.isFailure)
    check(!notCreated.exists())
    val existing = File(work, "original.txt").apply { writeText("keep intact") }
    check(runCatching { writeOcrResult(existing, 1..2) { "new" } }.isFailure)
    check(existing.readText() == "keep intact")
    val failed = File(work, "failed.txt")
    check(runCatching { writeOcrResult(failed, 1..2) { if (it == 2) error("test") else "page one" } }.isFailure)
    check(!failed.exists())
    check(work.listFiles()!!.none { it.name.endsWith(".part") })

    check(outputMimeType("output.XLSX") == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    check(outputMimeType("result.docx") == "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    check(outputMimeType("http.md") == "text/markdown")
    check(outputMimeType("invoice.txt") == "text/plain")
    check(outputMimeType("other.abc") == "application/octet-stream")
    println("OCR range, render bounds, real UTF-8 output, failure cleanup, and SAF MIME verified")
}

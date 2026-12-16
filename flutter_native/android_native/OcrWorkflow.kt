package com.explapp.explapp_pdf_studio

import java.io.File
import java.util.Locale

internal object OcrPageRange {
    private val format = Regex("""([0-9]+)(?:\s*[-–—]\s*([0-9]+))?""")

    fun parse(input: String, total: Int): IntRange {
        require(total > 0) { "ملف PDF لا يحتوي على صفحات" }
        val value = input.trim().map {
            when (it) {
                in '٠'..'٩' -> '0' + (it - '٠')
                in '۰'..'۹' -> '0' + (it - '۰')
                else -> it
            }
        }.joinToString("")
        if (value.isEmpty()) return 1..total
        val match = format.matchEntire(value)
            ?: throw IllegalArgumentException("أدخل صفحة واحدة أو نطاقًا مثل 3-8")
        val first = match.groupValues[1].toIntOrNull() ?: 0
        val last = match.groups[2]?.value?.let { it.toIntOrNull() ?: 0 } ?: first
        require(first in 1..total && last in first..total) { "أدخل نطاقًا بالترتيب ضمن صفحات الملف (1-$total)" }
        return first..last
    }
}

/** Cap both raster dimensions while keeping 180 DPI on standard-sized pages. */
internal fun ocrDpi(widthPoints: Float, heightPoints: Float): Float =
    boundedPdfRasterDpi(widthPoints, heightPoints, 180f, 3000f)

internal fun previewDpi(widthPoints: Float, heightPoints: Float): Float =
    boundedPdfRasterDpi(widthPoints, heightPoints, 105f, 1600f)

private fun boundedPdfRasterDpi(widthPoints: Float, heightPoints: Float, preferred: Float, maxPixels: Float): Float {
    require(widthPoints.isFinite() && heightPoints.isFinite() &&
        widthPoints > 0f && heightPoints > 0f) { "أبعاد صفحة PDF غير صالحة" }
    return minOf(preferred, maxPixels * 72f / maxOf(widthPoints, heightPoints))
}

/** Stream pages into a private sibling file; publish only a non-empty, complete OCR result. */
internal fun writeOcrResult(target: File, pages: IntRange, recognize: (Int) -> String) {
    require(!target.exists()) { "ملف النتيجة موجود بالفعل" }
    val temporary = File.createTempFile("ocr-", ".part", target.absoluteFile.parentFile)
    try {
        var recognizedAny = false
        temporary.bufferedWriter(Charsets.UTF_8).use { writer ->
            pages.forEach { page ->
                val recognized = recognize(page).trimEnd()
                if (page != pages.first) writer.append('\n')
                writer.append("===== صفحة $page =====\n")
                if (recognized.isBlank()) {
                    writer.append("[لم يُتعرف على نص في هذه الصفحة]\n")
                } else {
                    recognizedAny = true
                    writer.append(recognized).append('\n')
                }
            }
        }
        require(recognizedAny) { "لم يُتعرف على نص في الصفحات المحددة. جرّب لغة أخرى أو نسخة أوضح." }
        check(!target.exists() && temporary.renameTo(target)) { "تعذر إنشاء ملف نتيجة OCR" }
    } finally {
        if (temporary.exists()) temporary.delete()
    }
}

internal fun outputMimeType(name: String): String = when (name.substringAfterLast('.', "").lowercase(Locale.ROOT)) {
    "pdf" -> "application/pdf"
    "txt" -> "text/plain"
    "csv" -> "text/csv"
    "md" -> "text/markdown"
    "html" -> "text/html"
    "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    "zip" -> "application/zip"
    else -> "application/octet-stream"
}

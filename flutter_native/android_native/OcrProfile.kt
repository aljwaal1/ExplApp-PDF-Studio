package com.explapp.explapp_pdf_studio

import java.io.File
import java.io.IOException
import java.io.InputStream

internal enum class OcrProfile(val tesseractLanguage: String, val modelNames: List<String>) {
    ARABIC("ara", listOf("ara")),
    ENGLISH("eng", listOf("eng")),
    MIXED("ara+eng", listOf("ara", "eng"));

    companion object {
        fun fromArgument(argument: Any?): OcrProfile = when (argument) {
            null, "ara+eng" -> MIXED
            "ara" -> ARABIC
            "eng" -> ENGLISH
            else -> throw IllegalArgumentException("لغة OCR غير مدعومة. اختر العربية أو الإنجليزية أو اللغتين.")
        }
    }
}

internal fun installOcrModels(directory: File, profile: OcrProfile, openBundled: (String) -> InputStream) {
    require(directory.isDirectory || directory.mkdirs()) { "تعذر تجهيز مجلد OCR المحلي." }
    for (name in profile.modelNames) {
        val model = File(directory, "$name.traineddata")
        if (model.isFile && model.length() > 0) continue
        val temporary = File.createTempFile("ocr-$name-", ".tmp", directory)
        try {
            val bytes = openBundled(name).use { input ->
                temporary.outputStream().use { output -> input.copyTo(output) }
            }
            if (bytes == 0L || !temporary.renameTo(model)) throw IOException("Invalid or unavailable OCR model")
        } catch (failure: IOException) {
            throw IOException("تعذر تجهيز نموذج OCR المحلي ($name). تأكد من توفر مساحة أو أعد تثبيت التطبيق.", failure)
        } finally {
            temporary.delete()
        }
    }
}

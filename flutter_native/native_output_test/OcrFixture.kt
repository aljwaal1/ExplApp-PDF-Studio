package com.explapp.explapp_pdf_studio

import java.io.File
import java.io.IOException
import java.io.InputStream

fun main(args: Array<String>) {
    val directory = File(args.single(), "models")
    check(OcrProfile.fromArgument(null).tesseractLanguage == "ara+eng")
    check(OcrProfile.fromArgument("ara").modelNames == listOf("ara"))
    check(OcrProfile.fromArgument("eng").modelNames == listOf("eng"))
    check(OcrProfile.fromArgument("ara+eng").modelNames == listOf("ara", "eng"))
    for (invalid in listOf("", "ENG", "eng+ara", "../ara", "deu", 42)) {
        check(runCatching { OcrProfile.fromArgument(invalid) }.exceptionOrNull() is IllegalArgumentException)
    }
    val opened = mutableListOf<String>()
    fun install(profile: OcrProfile) = installOcrModels(directory, profile) {
        opened.add(it)
        "bundled-$it".byteInputStream()
    }
    install(OcrProfile.fromArgument("ara"))
    check(opened == listOf("ara") && !File(directory, "eng.traineddata").exists())
    check(File(directory, "ara.traineddata").readText() == "bundled-ara")
    check(runCatching {
        installOcrModels(directory, OcrProfile.fromArgument("eng")) {
            object : InputStream() {
                private var readOnce = false
                override fun read(): Int {
                    if (readOnce) throw IOException("unexpected read failure")
                    readOnce = true
                    return 65
                }
            }
        }
    }.exceptionOrNull()?.message?.contains("eng") == true)
    check(directory.listFiles()?.map { it.name } == listOf("ara.traineddata"))
    File(directory, "eng.traineddata").createNewFile()
    install(OcrProfile.fromArgument("ara+eng"))
    check(opened == listOf("ara", "eng"))
    check(File(directory, "eng.traineddata").readText() == "bundled-eng")
    println("OCR mode validation, requested models, offline cache and retry verified.")
}

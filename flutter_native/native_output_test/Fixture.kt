package com.explapp.explapp_pdf_studio

import java.io.File

fun main(args: Array<String>) {
    val directory = File(args.single()).apply { mkdirs() }
    OfficeExport.docx(File(directory, "sample.docx"), "إيرادات & expenses \u0000 📈\nNet income <bank>")
    OfficeExport.xlsx(File(directory, "sample.xlsx"), listOf(
        List(27) { "  إيرادات & مصروفات ${it + 1}  " },
        listOf("=1+2", "مجموع\u0001 📈", "<حساب>")
    ))
}

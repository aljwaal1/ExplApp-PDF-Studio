package com.explapp.explapp_pdf_studio

import java.io.File
import org.apache.pdfbox.cos.COSDictionary
import org.apache.pdfbox.cos.COSName
import org.apache.pdfbox.pdmodel.PDDocument
import org.apache.pdfbox.pdmodel.PDPage
import org.apache.pdfbox.pdmodel.PDPageContentStream
import org.apache.pdfbox.pdmodel.PDResources
import org.apache.pdfbox.pdmodel.common.PDRectangle
import org.apache.pdfbox.pdmodel.font.PDType1Font
import org.apache.pdfbox.text.PDFTextStripper

// Runs with upstream desktop PDFBox 2.0.27; the test launcher remaps only the Android fork's package name.
fun main(args: Array<String>) {
    val directory = File(args[0])
    val input = File(directory, "صفحات أصلية.pdf")
    PDDocument().use { document ->
        val shared = PDResources().apply { put(COSName.getPDFName("F1"), PDType1Font.HELVETICA) }
        repeat(4) { i ->
            val page = PDPage(PDRectangle(320f, 450f)).apply {
                cropBox = PDRectangle(5f, 10f, 300f, 420f)
                rotation = if (i == 3) 90 else 0
            }
            document.addPage(page)
            PDPageContentStream(document, page).use { cs ->
                cs.beginText()
                cs.setFont(PDType1Font.HELVETICA, 18f)
                cs.newLineAtOffset(75f, 140f)
                cs.showText("PAGE " + (i + 1) + " - 00237")
                cs.endText()
            }
            page.cosObject.removeItem(COSName.RESOURCES)
        }
        (document.getPage(0).cosObject.getDictionaryObject(COSName.PARENT) as COSDictionary)
            .setItem(COSName.RESOURCES, shared)
        document.save(input)
    }
    val fixtures = mapOf("extract" to listOf(3, 1), "reorder" to listOf(2, 0, 3, 1), "reverse" to listOf(3, 2, 1, 0))
    for ((name, order) in fixtures) {
        val result = File(directory, "$name.pdf")
        PDDocument.load(input).use { src ->
            check(!src.getPage(0).cosObject.containsKey(COSName.RESOURCES))
            check(PDFTextStripper().getText(src).contains("PAGE 1 - 00237"))
            PDDocument().use { out ->
                importSelectedPages(src, out, order)
                out.save(result)
            }
        }
        PDDocument.load(result).use { out ->
            check(out.numberOfPages == order.size)
            order.forEachIndexed { index, original ->
                val page = out.getPage(index)
                val stripper = PDFTextStripper().apply { startPage = index + 1; endPage = index + 1 }
                val content = stripper.getText(out).filterNot(Char::isWhitespace)
                check(page.resources?.getFont(COSName.getPDFName("F1")) != null) { "$name: the inherited font disappeared" }
                check(content == "PAGE" + (original + 1) + "-00237") { "$name: unexpected extracted text: $content" }
                check(page.rotation == if (original == 3) 90 else 0)
                check(page.cropBox.lowerLeftX == 5f && page.cropBox.lowerLeftY == 10f)
                check(page.cropBox.width == 300f && page.cropBox.height == 420f)
            }
        }
    }
    println("Synthetic PDF: re-opened extract/reorder/reverse and verified inherited fonts, text, order, rotation and crop")
}

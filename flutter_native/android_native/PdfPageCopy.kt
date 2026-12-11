package com.explapp.explapp_pdf_studio

import com.tom_roush.pdfbox.cos.COSDictionary
import com.tom_roush.pdfbox.cos.COSName
import com.tom_roush.pdfbox.multipdf.PDFCloneUtility
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.PDResources

internal fun importSelectedPages(source: PDDocument, output: PDDocument, pageIndices: Iterable<Int>) {
    // Use one cloner so pages sharing inherited fonts or images reuse the same cloned objects.
    val cloner = PDFCloneUtility(output)
    for (index in pageIndices) {
        val original = source.getPage(index)
        // Android PDFBox materializes rotation and boxes, but drops inherited Resources on import.
        val imported = output.importPage(original)
        if (!original.cosObject.containsKey(COSName.RESOURCES)) {
            original.resources?.let { resources ->
                imported.resources = PDResources(cloner.cloneForNewDocument(resources) as COSDictionary)
            }
        }
    }
}

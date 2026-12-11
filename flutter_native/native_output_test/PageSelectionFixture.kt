package com.explapp.explapp_pdf_studio

fun main() {
    check(parseOrderedPages("4,2", 4) == listOf(3, 1))
    check(parseOrderedPages(" ۴ ، ٢ ", 4) == listOf(3, 1))
    check(parseOrderedPages(" ۴–۲,١ ", 4, requireAll = true) == listOf(3, 2, 1, 0))
    check(parseOrderedPages("3-4,1,2", 4, requireAll = true) == listOf(2, 3, 0, 1))
    check(parseOrderedPages("1", 1, requireAll = true) == listOf(0))
    for (bad in listOf("", " ", "0", "5", "1--2", "1,2,", "1,,2", "1.2", "3,3", "1-3,3", "٤-٢،٣", "123456789012")) {
        check(runCatching { parseOrderedPages(bad, 4) }.isFailure) { "Accepted invalid selection: $bad" }
    }
    for (bad in listOf("1,2", "1,1,2,3,4", "1-4,2")) {
        check(runCatching { parseOrderedPages(bad, 4, requireAll = true) }.isFailure) { "Accepted invalid full order: $bad" }
    }
    check(runCatching { parseOrderedPages("1", 0) }.isFailure)
    println("PDF page editor: preserved requested order, multilingual input, strict selection validated")
}

package com.explapp.explapp_pdf_studio

fun main() {
    check(parseOrderedPages("4,2", 4) == listOf(3, 1))
    check(parseOrderedPages(" ۴ ، ٢ ", 4) == listOf(3, 1))
    check(parseOrderedPages(" ۴–۲,١ ", 4, requireAll = true) == listOf(3, 2, 1, 0))
    check(parseOrderedPages("3-4,1,2", 4, requireAll = true) == listOf(2, 3, 0, 1))
    check(parseOrderedPages("1", 1, requireAll = true) == listOf(0))
    check(parseOrderedPages("زوجي؛ فردي", 5, requireAll = true) == listOf(1, 3, 0, 2, 4))
    check(parseOrderedPages("٦−٤; ٢", 6) == listOf(5, 4, 3, 1))
    check(parseOrderedPages("\u2067٤\u200f–\u061c٢\u2069، \u200e١", 4, requireAll = true) == listOf(3, 2, 1, 0))
    check(runCatching { parseOrderedPages("1\u200f2", 20) }.isFailure)
    check(runCatching { parseOrderedPages("odd\u200b", 5) }.isFailure)
    check(parseOrderedPages("odd", 5) == listOf(0, 2, 4))
    check(runCatching { parseOrderedPages("even", 1) }.isFailure)
    check(runCatching { parseOrderedPages("odd,3", 5) }.isFailure)
    for (bad in listOf("", " ", "0", "5", "1--2", "1,2,", "1,,2", "1.2", "3,3", "1-3,3", "٤-٢،٣", "123456789012")) {
        check(runCatching { parseOrderedPages(bad, 4) }.isFailure) { "Accepted invalid selection: $bad" }
    }
    for (bad in listOf("1,2", "1,1,2,3,4", "1-4,2")) {
        check(runCatching { parseOrderedPages(bad, 4, requireAll = true) }.isFailure) { "Accepted invalid full order: $bad" }
    }
    check(runCatching { parseOrderedPages("1", 0) }.isFailure)
    println("PDF page editor: preserved requested order, multilingual input, strict selection validated")
}

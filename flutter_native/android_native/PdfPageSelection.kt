package com.explapp.explapp_pdf_studio

private val pageToken = Regex("""([0-9]+)(?:\s*[-–—]\s*([0-9]+))?""")

/** One-based user notation; zero-based output in precisely the order entered. */
internal fun parseOrderedPages(text: String, total: Int, requireAll: Boolean = false): List<Int> {
    require(total > 0) { "ملف PDF لا يحتوي على صفحات" }
    require(text.isNotBlank()) { "اختر صفحة واحدة على الأقل" }
    val normalized = text.map { character ->
        when (character) {
            in '٠'..'٩' -> '0' + (character - '٠')
            in '۰'..'۹' -> '0' + (character - '۰')
            '،', ';', '؛' -> ','
            '−' -> '-'
            // Unicode bidi formatting can arrive via copy/paste from RTL text.
            // Treat controls as whitespace; never join digits across them.
            '\u061C', '\u200E', '\u200F', in '\u202A'..'\u202E', in '\u2066'..'\u2069' -> ' '
            else -> character
        }
    }.joinToString("")
    val selected = linkedSetOf<Int>()
    for (segment in normalized.split(',')) {
        val part = segment.trim()
        val parityStart = when (part.lowercase()) {
            "odd", "فردي", "فردية" -> 1
            "even", "زوجي", "زوجية" -> 2
            else -> 0
        }
        if (parityStart != 0) {
            require(parityStart <= total) { "لا توجد صفحات مطابقة لهذا الاختيار" }
            for (page in parityStart..total step 2) {
                require(selected.add(page - 1)) { "رقم الصفحة $page مكرر. أدخل كل صفحة مرة واحدة." }
            }
            continue
        }
        val token = pageToken.matchEntire(part)
            ?: throw IllegalArgumentException("أدخل صفحات أو نطاقات مفصولة بفاصلة، مثل 1-3,5، أو اكتب فردي أو زوجي")
        val first = token.groupValues[1].toIntOrNull() ?: 0
        val last = token.groups[2]?.value?.let { it.toIntOrNull() ?: 0 } ?: first
        require(first in 1..total && last in 1..total) { "اختر أرقام صفحات بين 1 و$total" }
        val range = if (first <= last) first..last else first downTo last
        for (page in range) {
            require(selected.add(page - 1)) { "رقم الصفحة $page مكرر. أدخل كل صفحة مرة واحدة." }
        }
    }
    require(!requireAll || selected.size == total) { "يجب تحديد جميع الصفحات مرة واحدة دون تكرار" }
    return selected.toList()
}

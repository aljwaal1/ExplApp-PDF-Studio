import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:explapp_pdf_studio/main.dart';

void main() {
  testWidgets('OCR language selector starts mixed and offers local alternatives', (tester) async {
    await tester.pumpWidget(const PdfStudioApp());
    final tool = find.text('OCR عربي وإنجليزي (دون إنترنت)');
    await tester.scrollUntilVisible(tool, 240, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(tool);
    await tester.tap(tool);
    await tester.pumpAndSettle();
    final selector = find.byKey(const ValueKey('ocr-language'));
    await tester.scrollUntilVisible(selector, 240, scrollable: find.byType(Scrollable).first);
    expect(tester.widget<DropdownButton<String>>(selector).value, 'ara+eng');
    await tester.tap(selector);
    await tester.pumpAndSettle();
    await tester.tap(find.text('العربية فقط').last);
    await tester.pumpAndSettle();
    expect(tester.widget<DropdownButton<String>>(selector).value, 'ara');
    await tester.tap(selector);
    await tester.pumpAndSettle();
    await tester.tap(find.text('الإنجليزية فقط').last);
    await tester.pumpAndSettle();
    expect(tester.widget<DropdownButton<String>>(selector).value, 'eng');
  });
  testWidgets('Native PDF Studio renders tool choices', (tester) async {
    await tester.pumpWidget(const PdfStudioApp());
    expect(find.text('ExplApp PDF Studio'), findsOneWidget);
    expect(find.text('أدوات PDF أصلية'), findsOneWidget);
    expect(find.text('دمج ملفات PDF'), findsOneWidget);
    expect(find.text('حذف صفحات محددة'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('بحث نصي داخل PDF'), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('بحث نصي داخل PDF'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('حذف الصفحات البيضاء'), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('حذف الصفحات البيضاء'), findsOneWidget);
    for (final label in ['PDF إلى Markdown', 'PDF إلى HTML', 'PDF إلى Word DOCX']) {
      await tester.scrollUntilVisible(find.text(label), 200, scrollable: find.byType(Scrollable).first);
      expect(find.text(label), findsOneWidget);
    }
    for (final label in ['مقارنة نصية لملفين', 'فهرسة عناوين الفصول CSV', 'استخراج صفوف CSV مبدئي', 'استخراج نصوص جماعي ZIP']) {
      await tester.scrollUntilVisible(find.text(label), 200, scrollable: find.byType(Scrollable).first);
      expect(find.text(label), findsOneWidget);
    }
    for (final label in ['تقسيم فصول الكتاب PDF ZIP', 'دمج جماعي لملفات PDF']) {
      await tester.scrollUntilVisible(find.text(label), 200, scrollable: find.byType(Scrollable).first);
      expect(find.text(label), findsOneWidget);
    }
    for (final label in ['ترقيم صفحات PDF', 'علامة مائية عربية وإنجليزية']) {
      await tester.scrollUntilVisible(find.text(label), 200, scrollable: find.byType(Scrollable).first);
      expect(find.text(label), findsOneWidget);
    }
    await tester.scrollUntilVisible(find.text('استخراج صفوف إلى Excel XLSX'), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('استخراج صفوف إلى Excel XLSX'), findsOneWidget);
    expect(find.byType(ListView), findsOneWidget);
  });
}

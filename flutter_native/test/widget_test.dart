import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:explapp_pdf_studio/main.dart';

void main() {
  testWidgets('discover Excel and return to tools on a narrow Arabic screen', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 700);
    tester.binding.platformDispatcher.textScaleFactorTestValue = 1.5;
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(
      tester.binding.platformDispatcher.clearTextScaleFactorTestValue,
    );

    await tester.pumpWidget(const PdfStudioApp());
    final search = find.byKey(const ValueKey('tool-search'));
    expect(Directionality.of(tester.element(search)), TextDirection.rtl);
    await tester.enterText(search, 'لا توجد نتيجة');
    await tester.pump();
    expect(find.text('لا توجد أدوات مطابقة'), findsOneWidget);
    await tester.enterText(search, 'اكسل');
    await tester.pumpAndSettle();
    final excel = find.widgetWithText(
      RadioListTile<String>,
      'استخراج صفوف إلى Excel XLSX',
    );
    await tester.ensureVisible(excel);
    await tester.tap(excel);
    await tester.pumpAndSettle();

    expect(search, findsNothing);
    expect(find.text('الأداة المختارة'), findsOneWidget);
    expect(find.text('استخراج صفوف إلى Excel XLSX'), findsOneWidget);
    final choose = find.byKey(const ValueKey('pick-files'));
    await tester.ensureVisible(choose);
    expect(choose.hitTestable(), findsOneWidget);
    final run = find.byKey(const ValueKey('execute-tool'));
    await tester.ensureVisible(run);
    await tester.tap(run);
    await tester.pump();
    expect(find.text('اختر ملف PDF أولًا'), findsOneWidget);
    expect(tester.takeException(), isNull);

    final change = find.widgetWithText(TextButton, 'تغيير الأداة');
    await tester.ensureVisible(change);
    await tester.tap(change);
    await tester.pumpAndSettle();
    expect(search, findsOneWidget);
  });

  testWidgets(
    'OCR language selector starts mixed and offers local alternatives',
    (tester) async {
      await tester.pumpWidget(const PdfStudioApp());
      final tool = find.text('OCR عربي وإنجليزي (دون إنترنت)');
      await tester.scrollUntilVisible(
        tool,
        240,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(tool);
      await tester.tap(tool);
      await tester.pumpAndSettle();
      final selector = find.byKey(const ValueKey('ocr-language'));
      await tester.scrollUntilVisible(
        selector,
        240,
        scrollable: find.byType(Scrollable).first,
      );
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
    },
  );
  testWidgets('Native PDF Studio renders tool choices', (tester) async {
    await tester.pumpWidget(const PdfStudioApp());
    expect(find.text('ExplApp PDF Studio'), findsOneWidget);
    expect(find.text('أدوات PDF أصلية'), findsOneWidget);
    expect(find.text('دمج ملفات PDF'), findsOneWidget);
    expect(find.text('حذف صفحات محددة'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('بحث نصي داخل PDF'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('بحث نصي داخل PDF'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('حذف الصفحات البيضاء'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('حذف الصفحات البيضاء'), findsOneWidget);
    for (final label in [
      'PDF إلى Markdown',
      'PDF إلى HTML',
      'PDF إلى Word DOCX',
    ]) {
      await tester.scrollUntilVisible(
        find.text(label),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text(label), findsOneWidget);
    }
    for (final label in [
      'مقارنة نصية لملفين',
      'فهرسة عناوين الفصول CSV',
      'استخراج صفوف CSV مبدئي',
      'استخراج نصوص جماعي ZIP',
    ]) {
      await tester.scrollUntilVisible(
        find.text(label),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text(label), findsOneWidget);
    }
    for (final label in ['تقسيم فصول الكتاب PDF ZIP', 'دمج جماعي لملفات PDF']) {
      await tester.scrollUntilVisible(
        find.text(label),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text(label), findsOneWidget);
    }
    for (final label in ['ترقيم صفحات PDF', 'علامة مائية عربية وإنجليزية']) {
      await tester.scrollUntilVisible(
        find.text(label),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text(label), findsOneWidget);
    }
    await tester.scrollUntilVisible(
      find.text('استخراج صفوف إلى Excel XLSX'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('استخراج صفوف إلى Excel XLSX'), findsOneWidget);
    expect(find.byType(ListView), findsOneWidget);
  });
}

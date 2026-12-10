import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:explapp_pdf_studio/main.dart';

final _search = find.byKey(const ValueKey('tool-search'));

Future<void> _reveal(WidgetTester tester, Finder finder) async {
  final scrollable = find
      .descendant(
        of: find.byKey(const ValueKey('studio-scroll')),
        matching: find.byType(Scrollable),
      )
      .first;
  if (finder.evaluate().isEmpty) {
    await tester.scrollUntilVisible(finder, 150, scrollable: scrollable);
  }
  await Scrollable.ensureVisible(tester.element(finder), alignment: 0.5);
  await tester.pumpAndSettle();
  expect(finder.hitTestable(), findsOneWidget);
}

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
    final search = _search;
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
    await _reveal(tester, excel);
    await tester.tap(excel);
    await tester.pumpAndSettle();

    expect(search, findsNothing);
    expect(find.text('الأداة المختارة'), findsOneWidget);
    expect(find.text('استخراج صفوف إلى Excel XLSX'), findsOneWidget);
    final choose = find.byKey(const ValueKey('pick-files'));
    await _reveal(tester, choose);
    final run = find.byKey(const ValueKey('execute-tool'));
    await _reveal(tester, run);
    await tester.tap(run);
    await tester.pump();
    expect(find.text('اختر ملف PDF أولًا'), findsOneWidget);
    expect(tester.takeException(), isNull);

    final change = find.widgetWithText(TextButton, 'تغيير الأداة');
    await _reveal(tester, change);
    await tester.tap(change);
    await tester.pumpAndSettle();
    expect(search, findsOneWidget);
  });

  testWidgets(
    'OCR language selector starts mixed and offers local alternatives',
    (tester) async {
      await tester.pumpWidget(const PdfStudioApp());
      await tester.enterText(_search, 'OCR');
      await tester.pumpAndSettle();
      final tool = find.widgetWithText(
        RadioListTile<String>,
        'OCR عربي وإنجليزي (دون إنترنت)',
      );
      await _reveal(tester, tool);
      await tester.tap(tool);
      await tester.pumpAndSettle();
      final range = find.byKey(const ValueKey('ocr-pages'));
      await _reveal(tester, range);
      final field = tester.widget<TextField>(range);
      expect(field.controller!.text, isEmpty);
      expect(field.textDirection, TextDirection.ltr);
      await tester.enterText(range, '٢-۴');
      expect(field.controller!.text, '٢-۴');
      final selector = find.byKey(const ValueKey('ocr-language'));
      await _reveal(tester, selector);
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
  testWidgets('Native PDF Studio search reaches all 24 original tools', (
    tester,
  ) async {
    await tester.pumpWidget(const PdfStudioApp());
    expect(find.text('ExplApp PDF Studio'), findsOneWidget);
    expect(find.text('أدوات PDF أصلية'), findsOneWidget);
    for (final label in [
      'دمج ملفات PDF',
      'استخراج صفحات',
      'تدوير الصفحات',
      'حذف صفحات محددة',
      'عكس ترتيب الصفحات',
      'إعادة ترتيب الصفحات',
      'استخراج النص إلى TXT',
      'بحث نصي داخل PDF',
      'حذف الصفحات البيضاء',
      'PDF إلى صور PNG',
      'صور إلى PDF',
      'PDF إلى Markdown',
      'PDF إلى HTML',
      'PDF إلى Word DOCX',
      'مقارنة نصية لملفين',
      'فهرسة عناوين الفصول CSV',
      'استخراج صفوف CSV مبدئي',
      'استخراج صفوف إلى Excel XLSX',
      'OCR عربي وإنجليزي (دون إنترنت)',
      'استخراج نصوص جماعي ZIP',
      'تقسيم فصول الكتاب PDF ZIP',
      'دمج جماعي لملفات PDF',
      'ترقيم صفحات PDF',
      'علامة مائية عربية وإنجليزية',
    ]) {
      await tester.enterText(_search, label);
      await tester.pump();
      expect(find.widgetWithText(RadioListTile<String>, label), findsOneWidget);
    }
    expect(find.byType(ListView), findsOneWidget);
  });
}

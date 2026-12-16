import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:file_picker/file_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:open_filex/open_filex.dart';
import 'package:flutter/rendering.dart';

void main() => runApp(const PdfStudioApp());
const channel = MethodChannel('com.explapp.pdfstudio/native_pdf');

class PdfStudioApp extends StatelessWidget {
  const PdfStudioApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'ExplApp PDF Studio',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xff2859d8)),
          useMaterial3: true,
        ),
        home: const Directionality(
          textDirection: TextDirection.rtl,
          child: StudioHome(),
        ),
      );
}

class StudioHome extends StatefulWidget {
  const StudioHome({super.key});
  @override
  State<StudioHome> createState() => _StudioHomeState();
}

class _StudioHomeState extends State<StudioHome> {
  final List<String> files = [];
  String mode = 'merge';
  String ocrLanguage = 'ara+eng';
  bool busy = false;
  bool saving = false;
  bool showTools = true;
  String toolSearch = '';
  final toolSearchController = TextEditingController();
  final scrollController = ScrollController();
  String? result;
  String? error;
  String? previewPath;
  int previewPage = 1;
  int previewTotal = 0;
  final pages = TextEditingController(text: '1');
  final ocrPages = TextEditingController();
  final rotation = TextEditingController(text: '90');
  final query = TextEditingController();

  @override
  void dispose() {
    toolSearchController.dispose();
    scrollController.dispose();
    pages.dispose();
    ocrPages.dispose();
    rotation.dispose();
    query.dispose();
    super.dispose();
  }

  void resetPreview() {
    previewPath = null;
    previewPage = 1;
    previewTotal = 0;
  }

  void selectTool(String selected) {
    if (busy) return;
    FocusScope.of(context).unfocus();
    setState(() {
      if (mode != selected) {
        mode = selected;
        ocrPages.clear();
        files.clear();
        result = null;
        error = null;
        resetPreview();
      }
      showTools = false;
    });
    if (scrollController.hasClients) scrollController.jumpTo(0);
  }

  String normalizeSearch(String value) => value
      .toLowerCase()
      .replaceAll(RegExp(r'[أإآ]'), 'ا')
      .replaceAll(RegExp(r'[ً-ْـ]'), '')
      .trim();

  Future<void> pick() async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final picked = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions:
            mode == 'imagespdf' ? ['png', 'jpg', 'jpeg'] : ['pdf'],
        allowMultiple: mode == 'merge' ||
            mode == 'imagespdf' ||
            mode == 'compare' ||
            mode == 'batch' ||
            mode == 'batchmerge',
        withData: false,
      );
      if (!mounted || picked == null) return;
      final paths =
          picked.files.map((f) => f.path).whereType<String>().toList();
      if (paths.length != picked.files.length || paths.isEmpty) {
        setState(
          () => error =
              'تعذر الوصول إلى الملفات المختارة. جرّب اختيارها من ذاكرة الهاتف.',
        );
        return;
      }
      setState(() {
        if (files.isNotEmpty) ocrPages.clear();
        files
          ..clear()
          ..addAll(paths);
        result = null;
        resetPreview();
      });
    } catch (_) {
      if (mounted)
        setState(() => error = 'تعذر فتح منتقي الملفات. حاول مرة أخرى.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> preview({int page = 1}) async {
    if (files.isEmpty || busy) return;
    setState(() => busy = true);
    try {
      final response = await channel.invokeMapMethod<String, dynamic>(
        'preview',
        {'source': files.first, 'page': page},
      );
      if (!mounted) return;
      setState(() {
        previewPath = response?['path'] as String?;
        previewTotal = response?['total'] as int? ?? 0;
        previewPage = page;
        error = null;
      });
    } catch (_) {
      if (mounted) setState(() => error = 'تعذر عرض معاينة PDF. جرّب صفحة أخرى.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> saveAs() async {
    final source = result;
    if (busy || source == null) return;
    setState(() {
      busy = true;
      saving = true;
    });
    String message;
    try {
      final saved = await channel.invokeMethod<String>('saveAs', {
        'source': source,
      });
      message = saved == null
          ? 'لم يتم الحفظ. النتيجة ما زالت متاحة.'
          : 'تم الحفظ في الموقع الذي اخترته';
    } on PlatformException catch (e) {
      message = e.message ?? 'تعذر حفظ الملف';
    } catch (_) {
      message = 'تعذر فتح نافذة الحفظ. النتيجة ما زالت متاحة.';
    } finally {
      if (mounted) {
        setState(() {
          busy = false;
          saving = false;
        });
      }
    }
    if (mounted) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(message)));
    }
  }

  Future<void> execute() async {
    if (busy) return;
    if (files.isEmpty) {
      setState(
        () => error =
            mode == 'imagespdf' ? 'اختر الصور أولًا' : 'اختر ملف PDF أولًا',
      );
      return;
    }
    if (mode == 'compare' && files.length != 2) {
      setState(() => error = 'اختر ملفي PDF بالضبط للمقارنة.');
      return;
    }
    if ((mode == 'merge' || mode == 'batchmerge') && files.length < 2) {
      setState(() => error = 'اختر ملفين على الأقل للدمج.');
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      busy = true;
      result = null;
      error = null;
    });
    try {
      final folder = await getApplicationDocumentsDirectory();
      final extension = <String, String>{
            'text': 'txt',
            'search': 'txt',
            'render': 'zip',
            'markdown': 'md',
            'html': 'html',
            'docx': 'docx',
            'compare': 'txt',
            'chapters': 'csv',
            'tables': 'csv',
            'batch': 'zip',
            'ocr': 'txt',
            'chapterpdf': 'zip',
            'batchmerge': 'pdf',
            'xlsx': 'xlsx',
          }[mode] ??
          'pdf';
      final name =
          'ExplApp-${mode}-${DateTime.now().millisecondsSinceEpoch}.$extension';
      final path = '${folder.path}/$name';
      await channel.invokeMethod<void>('process', {
        'operation': mode,
        'inputs': files,
        'output': path,
        'pages': pages.text,
        'degrees': int.tryParse(rotation.text) ?? 90,
        'query': query.text,
        if (mode == 'ocr') ...{
          'ocrLanguage': ocrLanguage,
          'ocrPages': ocrPages.text,
        },
      });
      if (await File(path).length() == 0) {
        throw StateError('empty output');
      }
      if (mounted) setState(() => result = path);
    } on PlatformException catch (e) {
      if (mounted) setState(() => error = e.message ?? 'تعذر تنفيذ العملية');
    } catch (_) {
      if (mounted)
        setState(
          () => error =
              'تعذر إنشاء النتيجة. تحقّق من الملف والمساحة المتوفرة وحاول مرة أخرى.',
        );
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final actions = <(String, String, IconData)>[
      ('merge', 'دمج ملفات PDF', Icons.layers),
      ('split', 'استخراج صفحات', Icons.content_cut),
      ('rotate', 'تدوير الصفحات', Icons.rotate_right),
      ('delete', 'حذف صفحات محددة', Icons.delete_outline),
      ('reverse', 'عكس ترتيب الصفحات', Icons.swap_vert),
      ('reorder', 'إعادة ترتيب الصفحات', Icons.reorder),
      ('text', 'استخراج النص إلى TXT', Icons.text_snippet_outlined),
      ('search', 'بحث نصي داخل PDF', Icons.search),
      ('blank', 'حذف الصفحات البيضاء', Icons.layers_clear),
      ('render', 'PDF إلى صور PNG', Icons.image_outlined),
      ('imagespdf', 'صور إلى PDF', Icons.photo_library_outlined),
      ('markdown', 'PDF إلى Markdown', Icons.description_outlined),
      ('html', 'PDF إلى HTML', Icons.code),
      ('docx', 'PDF إلى Word DOCX', Icons.article_outlined),
      ('compare', 'مقارنة نصية لملفين', Icons.compare_arrows),
      ('chapters', 'فهرسة عناوين الفصول CSV', Icons.menu_book_outlined),
      ('tables', 'استخراج صفوف CSV مبدئي', Icons.table_chart_outlined),
      ('xlsx', 'استخراج صفوف إلى Excel XLSX', Icons.grid_on_outlined),
      (
        'ocr',
        'OCR عربي وإنجليزي (دون إنترنت)',
        Icons.document_scanner_outlined,
      ),
      ('batch', 'استخراج نصوص جماعي ZIP', Icons.archive_outlined),
      ('chapterpdf', 'تقسيم فصول الكتاب PDF ZIP', Icons.auto_stories_outlined),
      ('batchmerge', 'دمج جماعي لملفات PDF', Icons.library_add_outlined),
      ('number', 'ترقيم صفحات PDF', Icons.format_list_numbered),
      ('watermark', 'علامة مائية عربية وإنجليزية', Icons.branding_watermark),
    ];
    const keywords = {
      'merge': 'merge دمج جمع',
      'split': 'split extract قص فصل',
      'rotate': 'rotate',
      'render': 'png image',
      'imagespdf': 'jpg jpeg صور',
      'compare': 'compare مقارنة فرق',
      'xlsx': 'excel اكسل اكسيل جداول',
      'ocr': 'ocr scan سكانر ماسح تعرف ضوئي من صورة',
      'blank': 'blank صفحات فارغة',
      'watermark': 'watermark ختم',
    };
    final searchTerms = normalizeSearch(toolSearch).split(RegExp(r'\s+'));
    final matches = actions.where((action) {
      final key = action.$1;
      final terms = normalizeSearch('${action.$2} $key ${keywords[key] ?? ''}');
      return searchTerms.every((term) => terms.contains(term));
    }).toList();
    final selected = actions.firstWhere((action) => action.$1 == mode);
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('ExplApp PDF Studio'),
        centerTitle: true,
      ),
      body: SafeArea(
        child: ListView(
          key: const ValueKey('studio-scroll'),
          controller: scrollController,
          padding: const EdgeInsets.all(16),
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: const Color(0xff2859d8),
                borderRadius: BorderRadius.circular(22),
              ),
              child: const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'أدوات PDF أصلية',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 23,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  SizedBox(height: 8),
                  Text(
                    'معالجة محلية على الهاتف، بلا متصفح أو رفع الملفات إلى خادم.',
                    style: TextStyle(color: Colors.white),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            if (showTools) ...[
              Text(
                'اختر الوظيفة',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 8),
              TextField(
                controller: toolSearchController,
                key: const ValueKey('tool-search'),
                decoration: InputDecoration(
                  labelText: 'ابحث عن أداة',
                  hintText: 'مثال: إكسل أو OCR',
                  border: const OutlineInputBorder(),
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: toolSearch.isEmpty
                      ? null
                      : IconButton(
                          tooltip: 'مسح البحث',
                          onPressed: () {
                            toolSearchController.clear();
                            setState(() => toolSearch = '');
                          },
                          icon: const Icon(Icons.clear),
                        ),
                ),
                onChanged: (value) => setState(() => toolSearch = value),
              ),
              const SizedBox(height: 8),
              if (matches.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Text('لا توجد أدوات مطابقة'),
                ),
              ...matches.map(
                (action) => Card(
                  child: RadioListTile<String>(
                    title: Text(action.$2),
                    secondary: Icon(action.$3),
                    value: action.$1,
                    groupValue: mode,
                    toggleable: true,
                    onChanged: busy ? null : (_) => selectTool(action.$1),
                  ),
                ),
              ),
            ] else ...[
              Card(
                color: colors.primaryContainer,
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'الأداة المختارة',
                        style: TextStyle(color: colors.onPrimaryContainer),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        selected.$2,
                        style: Theme.of(context)
                            .textTheme
                            .titleLarge
                            ?.copyWith(color: colors.onPrimaryContainer),
                      ),
                      TextButton(
                        onPressed: busy
                            ? null
                            : () {
                                toolSearchController.clear();
                                setState(() {
                                  showTools = true;
                                  toolSearch = '';
                                });
                                if (scrollController.hasClients)
                                  scrollController.jumpTo(0);
                              },
                        child: const Text('تغيير الأداة'),
                      ),
                    ],
                  ),
                ),
              ),
            ],
            if (!showTools) ...[
              const SizedBox(height: 12),
              FilledButton.icon(
                key: const ValueKey('pick-files'),
                onPressed: busy ? null : pick,
                icon: const Icon(Icons.folder_open),
                label: Text(
                  mode == 'imagespdf'
                      ? 'اختيار الصور'
                      : mode == 'merge' ||
                              mode == 'compare' ||
                              mode == 'batch' ||
                              mode == 'batchmerge'
                          ? 'اختيار ملفات PDF'
                          : 'اختيار ملف PDF',
                ),
              ),
              if (files.isNotEmpty && mode != 'imagespdf')
                OutlinedButton.icon(
                  onPressed: busy ? null : () => preview(),
                  icon: const Icon(Icons.preview),
                  label: const Text('معاينة PDF'),
                ),
              if (previewPath != null)
                Card(
                  child: Column(
                    children: [
                      ListTile(
                        leading: const Icon(Icons.preview_outlined),
                        title: const Text('معاينة المستند'),
                        subtitle: Semantics(
                          liveRegion: true,
                          child: Text('صفحة $previewPage من $previewTotal'),
                        ),
                      ),
                      SizedBox(
                        height: (MediaQuery.sizeOf(context).height * 0.45)
                            .clamp(200.0, 460.0)
                            .toDouble(),
                        child: InteractiveViewer(
                          minScale: 0.8,
                          maxScale: 5,
                          child: Image.file(
                            File(previewPath!),
                            fit: BoxFit.contain,
                            semanticLabel: 'معاينة الصفحة $previewPage',
                            errorBuilder: (context, error, stackTrace) =>
                                const Center(child: Text('تعذر عرض صورة الصفحة')),
                          ),
                        ),
                      ),
                      Wrap(
                        alignment: WrapAlignment.center,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          TextButton.icon(
                            onPressed: busy || previewPage <= 1
                                ? null
                                : () => preview(page: previewPage - 1),
                            icon: const Icon(Icons.arrow_back),
                            label: const Text('السابقة'),
                          ),
                          TextButton.icon(
                            onPressed: busy || previewPage >= previewTotal
                                ? null
                                : () => preview(page: previewPage + 1),
                            icon: const Icon(Icons.arrow_forward),
                            label: const Text('التالية'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ...files.map(
                (f) => ListTile(
                  dense: true,
                  leading: const Icon(Icons.picture_as_pdf),
                  title: Text(
                    f.split('/').last,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
              if (mode == 'split' || mode == 'delete' || mode == 'reorder')
                TextField(
                  controller: pages,
                  textDirection: TextDirection.ltr,
                  decoration: InputDecoration(
                    labelText: mode == 'delete'
                        ? 'الصفحات المراد حذفها'
                        : mode == 'reorder'
                            ? 'الترتيب الجديد لكل الصفحات'
                            : 'الصفحات المراد استخراجها',
                    helperText: mode == 'reorder'
                        ? 'مثال: 3,1,4,2. استخدم كل صفحة مرة واحدة.'
                        : 'مثال: 1-3,5. النطاق 5-3 يبدأ من 5. أو اكتب فردي أو زوجي.',
                    helperMaxLines: 2,
                  ),
                  keyboardType: TextInputType.text,
                ),
              if (mode == 'markdown' ||
                  mode == 'html' ||
                  mode == 'docx' ||
                  mode == 'tables')
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 8),
                  child: Text(
                    'تحويل النصوص القابلة للاستخراج فقط؛ لا يحافظ هذا الإصدار على التخطيط والصور والجداول الأصلية.',
                  ),
                ),
              if (mode == 'ocr') ...[
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: TextField(
                    key: const ValueKey('ocr-pages'),
                    controller: ocrPages,
                    enabled: !busy,
                    textDirection: TextDirection.ltr,
                    textAlign: TextAlign.left,
                    keyboardType: TextInputType.text,
                    decoration: const InputDecoration(
                      labelText: 'صفحات التعرف الضوئي (اختياري)',
                      hintText: '3-8',
                      hintTextDirection: TextDirection.ltr,
                    ),
                  ),
                ),
                const Text(
                  'اترك الحقل فارغًا لفحص كل الصفحات، أو اكتب رقم صفحة واحدة أو نطاقًا مثل 3-8.',
                ),
                const SizedBox(height: 12),
                const Text('لغة التعرف الضوئي'),
                DropdownButton<String>(
                  key: const ValueKey('ocr-language'),
                  value: ocrLanguage,
                  isExpanded: true,
                  items: const [
                    DropdownMenuItem(
                      value: 'ara+eng',
                      child: Text('العربية والإنجليزية'),
                    ),
                    DropdownMenuItem(value: 'ara', child: Text('العربية فقط')),
                    DropdownMenuItem(
                      value: 'eng',
                      child: Text('الإنجليزية فقط'),
                    ),
                  ],
                  onChanged: busy
                      ? null
                      : (value) {
                          if (value != null)
                            setState(() => ocrLanguage = value);
                        },
                ),
                const Text(
                  'النماذج مضمّنة وتعمل دون اتصال. اختر لغة واحدة إذا كانت كل الصفحات بها، وراجع النص والأرقام بعد الاستخراج.',
                ),
              ],
              if (mode == 'watermark')
                TextField(
                  controller: query,
                  decoration: const InputDecoration(
                    labelText: 'نص العلامة المائية (عربي أو إنجليزي)',
                  ),
                ),
              if (mode == 'search')
                TextField(
                  controller: query,
                  decoration: const InputDecoration(
                    labelText: 'الكلمة أو العبارة المراد البحث عنها',
                  ),
                ),
              if (mode == 'blank')
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 8),
                  child: Text(
                    'سيُفحص محتوى الصفحات بصريًا بدقة منخفضة. تأكد من الملف الناتج قبل حذف الأصل.',
                  ),
                ),
              if (mode == 'rotate')
                DropdownButtonFormField<String>(
                  value: rotation.text,
                  items: ['90', '180', '270']
                      .map(
                        (d) =>
                            DropdownMenuItem(value: d, child: Text('$d درجة')),
                      )
                      .toList(),
                  onChanged: (v) => setState(() => rotation.text = v ?? '90'),
                  decoration: const InputDecoration(labelText: 'زاوية التدوير'),
                ),
              const SizedBox(height: 14),
              FilledButton.icon(
                key: const ValueKey('execute-tool'),
                onPressed: busy ? null : execute,
                icon: const Icon(Icons.play_arrow),
                label: Text(
                  busy && !saving ? 'جار المعالجة...' : 'تنفيذ العملية',
                ),
              ),
              if (busy) const LinearProgressIndicator(),
              if (error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 14),
                  child: Semantics(
                    liveRegion: true,
                    child: Material(
                      color: colors.errorContainer,
                      borderRadius: BorderRadius.circular(12),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Text(
                          error!,
                          style: TextStyle(color: colors.onErrorContainer),
                        ),
                      ),
                    ),
                  ),
                ),
              if (result != null)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      children: [
                        const Text(
                          'تم إنشاء الملف محليًا',
                          style: TextStyle(fontWeight: FontWeight.bold),
                        ),
                        Text(result!.split('/').last),
                        Wrap(
                          spacing: 8,
                          children: [
                            TextButton.icon(
                              onPressed:
                                  busy ? null : () => OpenFilex.open(result!),
                              icon: const Icon(Icons.open_in_new),
                              label: const Text('فتح'),
                            ),
                            TextButton.icon(
                              onPressed: busy ? null : saveAs,
                              icon: const Icon(Icons.save_alt),
                              label: Text(saving ? 'جار الحفظ...' : 'حفظ باسم'),
                            ),
                            TextButton.icon(
                              onPressed: busy
                                  ? null
                                  : () => Share.shareXFiles([XFile(result!)]),
                              icon: const Icon(Icons.share),
                              label: const Text('حفظ / مشاركة'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}

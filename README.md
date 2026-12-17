# ExplApp PDF Studio

أداة PWA عربية لإدارة وتحويل ملفات PDF، تعمل على ويندوز وأندرويد وiPhone، وتدعم العمل المحلي دون رفع الملفات.

## Offline web app

| Capability | Setup | Offline behavior |
| --- | --- | --- |
| Split, extract, merge, organize, PDF rendering/search, local PDF conversion and scanned-PDF compression | Open over HTTPS once and wait for **العمل دون اتصال** to show that the core tools are ready | Uses pinned same-origin library copies. Open the app again while offline; no document is uploaded. |
| Arabic/English OCR on scanned pages, including tools with optional OCR fallback | Select **تنزيل حزمة OCR** while online. Wait until all five files are available. | Local Tesseract engine, core and language files. An interrupted download resumes from the completed files. |
| Saving and sharing | Use the browser download or iOS share sheet where available | OS capabilities vary. Saving to a cloud provider or an online sharing destination still requires connectivity. |

First launch and new version downloads require connectivity. iOS may evict cached assets; reopen online and reinstall the optional OCR pack if needed. Some PDFs that rely on external fonts or unsupported features can still differ from desktop readers; output should be verified. Page processing uses the existing no-eval PDF.js configuration. No new external service, native app change, or Google Play rollout is required.

Web vendor versions follow the pinned versions in package.json; Tesseract core/model versions match the validated same-origin converter bundle. Upstream licenses are included under vendor.

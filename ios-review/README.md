# Web-only iPhone review

Copy the root web project into an isolated staging directory and overlay the files in this directory at the staging root. Serve it from a dedicated loopback origin/port; do not overlay the repository root or open this folder directly. The staged app reads the existing web runtime and vendor files; their tracked paths are unchanged. Do not deploy this via the production Pages workflow.

From this branch checkout, preview locally:

```sh
stage=$(mktemp -d)
git archive HEAD core modules ui vendor excel-tool.js icon.svg manifest.webmanifest ios-review | tar -x -C "$stage"
cp "$stage"/ios-review/{index.html,sw.js,explapp-base.v1.css,explapp-ios.v1.css,explapp-ui.v1.mjs} "$stage"/
cp "$stage"/ios-review/modules/offline-pdf-pack.js "$stage"/modules/offline-pdf-pack.js
rm -r -- "$stage/ios-review"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$stage"
```

Open http://127.0.0.1:8765/. Use a port not already used for production development. OCR packages remain optional and are handled by the existing application.

## Reproducible preview bundle

Run `node ios-review/stage-pages.cjs /tmp/studio-ios-preview` with a new path outside
the checkout. It exports the allowlisted browser runtime, the iOS overlay and the
optional OCR assets. It excludes Android/Flutter glue, repository workflows and tests.
Run `node --test ios-review/test-stage-pages.cjs` to verify the packaging boundary.

Serve the bundle on an independent preview **origin**, not a new directory on the
existing official site. Cache Storage, IndexedDB and local storage are shared by URL
paths on one origin. The stage command does not publish or change GitHub Pages.

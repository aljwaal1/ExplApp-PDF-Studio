#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
gradle_lib="${1:?Pass the lib directory for a Gradle distribution with bundled Kotlin}"
stdlib=("$gradle_lib"/kotlin-stdlib-*.jar)
[[ ${#stdlib[@]} -eq 1 && -f "${stdlib[0]}" ]]
output="$(mktemp -d)"
trap 'rm -rf "$output"' EXIT

java -cp "$gradle_lib/*" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler \
  -no-stdlib -no-reflect -classpath "${stdlib[0]}" \
  -d "$output/fixture.jar" android_native/OfficeExport.kt android_native/OcrProfile.kt android_native/OcrWorkflow.kt native_output_test/Fixture.kt native_output_test/OcrFixture.kt native_output_test/WorkflowFixture.kt
java -cp "$output/fixture.jar:${stdlib[0]}" com.explapp.explapp_pdf_studio.FixtureKt "$output"
"${PYTHON:-python3}" native_output_test/verify.py "$output"
java -cp "$output/fixture.jar:${stdlib[0]}" com.explapp.explapp_pdf_studio.OcrFixtureKt "$output"
java -cp "$output/fixture.jar:${stdlib[0]}" com.explapp.explapp_pdf_studio.WorkflowFixtureKt "$output"

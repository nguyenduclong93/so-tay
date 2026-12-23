#!/bin/sh
# Gộp lõi bóc tách + các file Apps Script thành một file Code.gs để dán một lần
set -e
cd "$(dirname "$0")/.."
mkdir -p dist
{ echo "// Sổ tay — file gộp tự động, đừng sửa tay. Nguồn: core/ và apps-script/"; cat core/parser.js apps-script/Main.gs apps-script/Bank.gs apps-script/Api.gs apps-script/Debt.gs; } > dist/Code.gs
cp apps-script/appsscript.json dist/appsscript.json
cp core/parser.js docs/parser.js  # web bóc tách ngay trên máy bằng đúng lõi này
echo "dist/Code.gs: $(wc -c < dist/Code.gs) bytes"

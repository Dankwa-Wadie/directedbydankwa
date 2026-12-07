#!/usr/bin/env python3
# Syntax-check the JavaScript the site ships: every inline <script> in the given .html files, and .js files as-is.
# Used as the git pre-commit hook (tools/install_hooks.sh), so a broken page can't be committed or pushed.
#   python3 tools/check_js.py [files...]   (no files: every tracked .html/.js)
import os, re, subprocess, sys, tempfile

files = sys.argv[1:] or subprocess.run(['git', 'ls-files', '*.html', '*.js'], capture_output=True, text=True).stdout.split()
bad = 0
for f in files:
    if not os.path.exists(f) or not f.endswith(('.html', '.js')): continue
    src = open(f, encoding='utf-8').read()
    blocks = [(src, 1)] if f.endswith('.js') else [
        (m.group(2), src.count('\n', 0, m.start(2)) + 1)
        for m in re.finditer(r'<script(?![^>]*\bsrc=)([^>]*)>(.*?)</script>', src, re.S)
        if 'module' not in m.group(1) and 'json' not in m.group(1)]
    for code, line0 in blocks:
        with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as t: t.write(code)
        r = subprocess.run(['node', '--check', t.name], capture_output=True, text=True); os.unlink(t.name)
        if r.returncode:
            bad += 1; m = re.search(r':(\d+)\n', r.stderr); ln = line0 + int(m.group(1)) - 1 if m else '?'
            print(f'{f}:{ln}: JavaScript syntax error\n' + '\n'.join(r.stderr.strip().splitlines()[-3:]), file=sys.stderr)
print('js syntax ok' if not bad else f'{bad} broken script block(s)', file=sys.stderr)
sys.exit(1 if bad else 0)

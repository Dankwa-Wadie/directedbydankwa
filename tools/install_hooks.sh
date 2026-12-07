#!/bin/sh
# Install the repo's git hooks: a JavaScript syntax check on every commit (tools/check_js.py).
cd "$(dirname "$0")" && cd "$(git rev-parse --show-toplevel)" || exit 1   # works from any folder
cat > .git/hooks/pre-commit <<'H'
#!/bin/sh
files=$(git diff --cached --name-only --diff-filter=ACM | grep -E '\.(html|js)$')
[ -z "$files" ] && exit 0
exec python3 tools/check_js.py $files
H
chmod +x .git/hooks/pre-commit && echo "pre-commit hook installed"

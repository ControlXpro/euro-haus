for f in src/*.js src/gl/*.js src/ui/*.js; do node --check "$f" 2>&1 | head -4 || true; done; echo syntax ok-if-empty-above

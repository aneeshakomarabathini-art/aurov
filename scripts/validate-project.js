const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');

const root = path.resolve(__dirname, '..');
const skipped = new Set(['node_modules', 'dist', '.expo', 'target', '.git']);
const files = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipped.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(js|jsx)$/.test(entry.name)) files.push(full);
  }
}

function resolveRelative(sourceFile, specifier) {
  const base = path.resolve(path.dirname(sourceFile), specifier);
  const candidates = [
    base,
    `${base}.js`,
    `${base}.jsx`,
    path.join(base, 'index.js'),
    path.join(base, 'index.jsx'),
  ];
  return candidates.some((candidate) => fs.existsSync(candidate));
}

walk(root);
const errors = [];
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  let ast;
  try {
    ast = parser.parse(source, {
      sourceType: 'module',
      plugins: ['jsx', 'classProperties', 'objectRestSpread', 'optionalChaining', 'nullishCoalescingOperator'],
    });
  } catch (error) {
    errors.push(`${path.relative(root, file)}: ${error.message}`);
    continue;
  }

  for (const node of ast.program.body) {
    if (node.type !== 'ImportDeclaration') continue;
    const specifier = node.source.value;
    if (specifier.startsWith('.') && !resolveRelative(file, specifier)) {
      errors.push(`${path.relative(root, file)}: missing import ${specifier}`);
    }
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Validated ${files.length} JavaScript/JSX files with no syntax or relative-import errors.`);

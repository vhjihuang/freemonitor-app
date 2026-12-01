#!/usr/bin/env node
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const CODE_FILE = /\.(ts|tsx|js|mjs|cjs)$/;
const SKIPPED_SEGMENTS = ['node_modules', 'dist', '.next', 'out', 'coverage', 'build'];
const ALLOWED_COMMENT =
  /eslint-disable|@ts-expect-error|@ts-ignore|@ts-nocheck|prettier-ignore|^\/\/\/\s*<reference|^#!|@generated/;
const ROOT = process.cwd();

function listCodeFiles(explicitPaths) {
  const files = explicitPaths.length
    ? explicitPaths
    : execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' })
        .split('\n')
        .filter((file) => file && CODE_FILE.test(file))
        .map((file) => path.resolve(ROOT, file));

  return files.filter((file) => {
    if (!CODE_FILE.test(file)) return false;
    const relative = path.relative(ROOT, file).split(path.sep);
    if (relative.some((segment) => SKIPPED_SEGMENTS.includes(segment))) return false;
    return fs.existsSync(file) && fs.statSync(file).isFile();
  });
}

function scriptKindOf(file) {
  if (file.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (file.endsWith('.ts')) return ts.ScriptKind.TS;
  if (file.endsWith('.mjs')) return ts.ScriptKind.JS;
  return ts.ScriptKind.JS;
}

function locate(text, position) {
  const head = text.slice(0, position);
  return {
    line: head.split('\n').length,
    column: position - head.lastIndexOf('\n'),
  };
}

function collectParserComments(text, sourceFile) {
  const found = new Map();
  const add = (ranges) => {
    if (!ranges) return;
    for (const range of ranges) found.set(`${range.pos}:${range.end}`, range);
  };
  const visit = (node) => {
    add(ts.getLeadingCommentRanges(text, node.getFullStart()));
    add(ts.getTrailingCommentRanges(text, node.getEnd()));
    ts.forEachChild(node, visit);
  };
  add(ts.getLeadingCommentRanges(text, 0));
  add(ts.getTrailingCommentRanges(text, text.length));
  visit(sourceFile);
  return [...found.values()];
}

function collectLiteralRanges(sourceFile) {
  const ranges = [];
  const visit = (node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateExpression(node) ||
      ts.isRegularExpressionLiteral(node) ||
      ts.isJsxText(node)
    ) {
      ranges.push([node.getStart(), node.getEnd()]);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return ranges;
}

function collectJsxCommentExpressions(text, sourceFile) {
  const ranges = [];
  const visit = (node) => {
    if (ts.isJsxExpression(node) && !node.expression) {
      const raw = text.slice(node.getStart(), node.getEnd());
      if (/\{\s*\/\*[\s\S]*?\*\/\s*\}/.test(raw)) {
        ranges.push({ pos: node.getStart(), end: node.getEnd() });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return ranges;
}

function collectLineStartComments(text, literalRanges) {
  const ranges = [];
  let offset = 0;
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*')) {
      const start = offset + line.indexOf(trimmed);
      const insideLiteral = literalRanges.some(([from, to]) => start >= from && start < to);
      if (!insideLiteral) ranges.push({ pos: start, end: start + trimmed.length });
    }
    offset += line.length + 1;
  }
  return ranges;
}

function analyze(text, file) {
  const sourceFile = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKindOf(file));
  const comments = [
    ...collectParserComments(text, sourceFile),
    ...collectJsxCommentExpressions(text, sourceFile),
    ...collectLineStartComments(text, collectLiteralRanges(sourceFile)),
  ];

  const results = [];
  let cursor = -1;
  for (const comment of comments.sort((a, b) => a.pos - b.pos)) {
    if (comment.pos < cursor) continue;
    cursor = comment.end;
    const raw = text.slice(comment.pos, comment.end).trim();
    if (ALLOWED_COMMENT.test(raw)) continue;
    const { line, column } = locate(text, comment.pos);
    results.push({ line, column, raw: raw.replace(/\s+/g, ' ').slice(0, 80) });
  }
  return results;
}

const explicitPaths = process.argv.slice(2).map((item) => path.resolve(item));
const files = listCodeFiles(explicitPaths);
const violations = [];

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const relative = path.relative(ROOT, file);
  const display = relative.startsWith('..') ? file : relative;
  for (const result of analyze(text, file)) {
    violations.push({ file: display, ...result });
  }
}

for (const item of violations) {
  console.error(`${item.file}:${item.line}:${item.column}  ${item.raw}`);
}

if (violations.length > 0) {
  console.error(`\n✖ ${violations.length} 处注释违反 E1，共扫描 ${files.length} 个文件`);
  process.exit(1);
}

console.log(`✔ 未发现注释，共扫描 ${files.length} 个文件`);

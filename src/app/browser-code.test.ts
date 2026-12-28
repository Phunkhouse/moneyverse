import { existsSync, globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/** Never in the browser: the database, and what only a server may load. */
const SERVER_ONLY = /^(drizzle-orm|@libsql|server-only|node:)/

const parsed = new Map<string, { source: ts.SourceFile; loads: string[] }>()

/** A project file and what it loads. Each is parsed once: screens share most of them. */
function read(file: string) {
  let known = parsed.get(file)
  if (!known) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      false,
      file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    )
    known = { source, loads: loadsOf(source) }
    parsed.set(file, known)
  }
  return known
}

const startsWith = (source: ts.SourceFile, directive: string) => {
  const [first] = source.statements
  return (
    first !== undefined &&
    ts.isExpressionStatement(first) &&
    ts.isStringLiteral(first.expression) &&
    first.expression.text === directive
  )
}

/** What a module loads when it runs: types are gone by then. */
function loadsOf(source: ts.SourceFile): string[] {
  const found: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause
      const named = clause?.namedBindings
      const onlyTypes =
        clause?.isTypeOnly ||
        (clause &&
          !clause.name &&
          named &&
          ts.isNamedImports(named) &&
          named.elements.length > 0 &&
          named.elements.every((e) => e.isTypeOnly))
      if (!onlyTypes)
        found.push((node.moduleSpecifier as ts.StringLiteral).text)
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      if (!node.isTypeOnly)
        found.push((node.moduleSpecifier as ts.StringLiteral).text)
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      ts.isStringLiteral(node.arguments[0])
    )
      found.push(node.arguments[0].text)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/** The project file an import names, or the name of a package. */
const resolve = (from: string, name: string) =>
  name === '#words'
    ? 'src/ui/use-words.client.tsx'
    : name.startsWith('@/')
      ? path.join('src', name.slice(2))
      : name.startsWith('.')
        ? path.join(path.dirname(from), name)
        : name

/** The ways from a file to something only a server may load, each as its chain of imports. */
function waysToServer(start: string): string[] {
  const chains = new Map([[start, start]])
  const ways: string[] = []
  for (const [file, chain] of chains) {
    const { source, loads } = read(file)
    // The browser gets only references to server actions, not what they import.
    if (startsWith(source, 'use server')) continue
    for (const name of loads) {
      const next = resolve(file, name)
      if (SERVER_ONLY.test(next)) ways.push(`${chain} > ${next}`)
      else if (/\.tsx?$/.test(next) && !chains.has(next)) {
        if (!existsSync(next))
          throw new Error(`${file} imports ${name}: not found`)
        chains.set(next, `${chain} > ${next}`)
      }
    }
  }
  return ways
}

describe('browser code', () => {
  it('never loads the database or another module only a server may have', () => {
    const files = globSync('src/**/*.{ts,tsx}').filter((file) =>
      startsWith(read(file).source, 'use client'),
    )
    expect(files.length).toBeGreaterThan(20)
    expect(files.flatMap(waysToServer)).toEqual([])
  })

  it('would be caught: the same search finds the database behind the app’s loaders', () => {
    expect(waysToServer('src/app/_lib/money.ts').join('\n')).toMatch(
      /src\/server\/money\/ledger\.ts > drizzle-orm/,
    )
  })
})

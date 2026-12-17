import type * as TS from "typescript"

export type IssueKind =
  | "missing"
  | "null"
  | "wrong-type"
  | "unexpected-value"
  | "extra"

export type Issue = {
  path: string
  kind: IssueKind
  detail: string
  count: number
}

type Sink = {
  issues: Map<string, Issue>
  /** How many objects were checked at each path, for "missing in N of M". */
  seen: Map<string, number>
}

type ValueKind = "null" | "array" | "object" | "string" | "number" | "boolean"

const MAX_ARRAY_ITEMS = 50

const kindOf = (value: unknown): ValueKind => {
  if (value === null) return "null"
  if (Array.isArray(value)) return "array"
  const t = typeof value
  if (t === "string" || t === "number" || t === "boolean") return t
  return "object"
}

const example = (value: unknown) => {
  const text = JSON.stringify(value)
  return text.length > 40 ? `${text.slice(0, 37)}...` : text
}

/**
 * Walks a JSON value and the TypeScript type it is supposed to have, and
 * records every place they disagree: required fields that are absent, nulls
 * the type doesn't allow, values of the wrong kind, literal values outside a
 * union, and fields the type doesn't declare.
 */
export const compareToType = (
  ts: typeof TS,
  checker: TS.TypeChecker,
  value: unknown,
  type: TS.Type,
): { issues: Issue[]; seen: Map<string, number> } => {
  const F = ts.TypeFlags
  const str = (t: TS.Type) => checker.typeToString(t)

  const isAnyLike = (t: TS.Type) => Boolean(t.flags & (F.Any | F.Unknown))
  const isArrayLike = (t: TS.Type) =>
    checker.isArrayType(t) || checker.isTupleType(t)
  const isObjectLike = (t: TS.Type) =>
    (Boolean(t.flags & F.Object) || t.isIntersection()) && !isArrayLike(t)

  const matchesKind = (t: TS.Type, kind: ValueKind) => {
    if (isAnyLike(t)) return true
    switch (kind) {
      case "string":
        return Boolean(t.flags & F.StringLike)
      case "number":
        return Boolean(t.flags & F.NumberLike)
      case "boolean":
        return Boolean(t.flags & F.BooleanLike)
      case "array":
        return isArrayLike(t)
      case "object":
        return isObjectLike(t)
      case "null":
        return Boolean(t.flags & F.Null)
    }
  }

  const add = (
    sink: Sink,
    path: string,
    kind: IssueKind,
    detail: string,
  ) => {
    const key = `${path}|${kind}|${detail}`
    const existing = sink.issues.get(key)
    if (existing) existing.count += 1
    else sink.issues.set(key, { path, kind, detail, count: 1 })
  }

  const newSink = (): Sink => ({ issues: new Map(), seen: new Map() })

  const check = (v: unknown, t: TS.Type, path: string, sink: Sink): void => {
    if (isAnyLike(t)) return
    const kind = kindOf(v)

    if (t.isUnion()) {
      if (kind === "null") {
        if (!t.types.some((m) => m.flags & F.Null))
          add(sink, path, "null", `ALA sent null; type is ${str(t)}`)
        return
      }
      const candidates = t.types.filter((m) => matchesKind(m, kind))
      if (candidates.length === 0) {
        add(sink, path, "wrong-type", `ALA sent ${kind}; type is ${str(t)}`)
        return
      }
      if (kind === "string" || kind === "number") {
        const literals = candidates.filter((m) => m.isLiteral())
        if (literals.length === candidates.length) {
          const allowed = literals.map((m) => (m as TS.LiteralType).value)
          if (!allowed.includes(v as string | number))
            add(sink, path, "unexpected-value", `ALA sent ${example(v)}; type is ${str(t)}`)
        }
        return
      }
      if (kind === "boolean") return
      if (candidates.length === 1 && candidates[0])
        return check(v, candidates[0], path, sink)
      // Several object or array members: report against the closest one.
      let best: Sink | undefined
      for (const member of candidates) {
        const trial = newSink()
        check(v, member, path, trial)
        if (!best || trial.issues.size < best.issues.size) best = trial
        if (trial.issues.size === 0) break
      }
      if (best) {
        for (const issue of best.issues.values())
          for (let i = 0; i < issue.count; i += 1)
            add(sink, issue.path, issue.kind, issue.detail)
        for (const [p, n] of best.seen)
          sink.seen.set(p, (sink.seen.get(p) ?? 0) + n)
      }
      return
    }

    if (kind === "null") {
      // A type that is exactly null accepts null.
      if (!(t.flags & F.Null))
        add(sink, path, "null", `ALA sent null; type is ${str(t)}`)
      return
    }

    if (t.flags & (F.StringLike | F.NumberLike | F.BooleanLike)) {
      if (!matchesKind(t, kind)) {
        add(sink, path, "wrong-type", `ALA sent ${kind}; type is ${str(t)}`)
        return
      }
      if (t.isLiteral() && (t as TS.LiteralType).value !== v)
        add(sink, path, "unexpected-value", `ALA sent ${example(v)}; type is ${str(t)}`)
      return
    }

    if (checker.isTupleType(t)) return

    if (checker.isArrayType(t)) {
      if (kind !== "array") {
        add(sink, path, "wrong-type", `ALA sent ${kind}; type is ${str(t)}`)
        return
      }
      const [element] = checker.getTypeArguments(t as TS.TypeReference)
      if (!element) return
      for (const item of (v as unknown[]).slice(0, MAX_ARRAY_ITEMS))
        check(item, element, `${path}[]`, sink)
      return
    }

    if (isObjectLike(t)) {
      if (kind !== "object") {
        add(sink, path, "wrong-type", `ALA sent ${kind}; type is ${str(t)}`)
        return
      }
      const record = v as Record<string, unknown>
      sink.seen.set(path, (sink.seen.get(path) ?? 0) + 1)
      const props = checker.getPropertiesOfType(t)
      const declared = new Set<string>()
      for (const prop of props) {
        const name = prop.getName()
        declared.add(name)
        const optional = Boolean(prop.flags & ts.SymbolFlags.Optional)
        if (!(name in record)) {
          if (!optional) add(sink, `${path}.${name}`, "missing", "required in the type")
          continue
        }
        check(record[name], checker.getTypeOfSymbol(prop), `${path}.${name}`, sink)
      }
      const [index] = checker.getIndexInfosOfType(t)
      for (const key of Object.keys(record)) {
        if (declared.has(key)) continue
        if (index) check(record[key], index.type, `${path}.${key}`, sink)
        else add(sink, `${path}.${key}`, "extra", kindOf(record[key]))
      }
    }
  }

  const sink = newSink()
  check(value, type, "$", sink)
  return { issues: [...sink.issues.values()], seen: sink.seen }
}

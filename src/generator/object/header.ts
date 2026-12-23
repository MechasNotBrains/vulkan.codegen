//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import { Id_none } from "@heysokam/astTF"
import {
  atf_add_expression, atf_add_expression_identifier, atf_add_expression_affix_dot, atf_add_expression_namespace,
  atf_add_identifier, atf_add_name, atf_add_alias, atf_add_statement, atf_add_pragma_key, atf_add_comment,
  atf_add_format, atf_statement, atf_comment, atf_walk, atf_type, atf_source,
  atf_statement_chain, atf_statement_next, atf_expression, atf_module, atf_add_depth, atf_statement_depth_set,
} from "@heysokam/astTF/helpers"
// @deps std
import { relative, dirname } from "node:path"
// @deps generator
import { names_type, names_Subject, names_Function } from "../names"
import { modules_path, modules_Paths, modules_Renamed, modules_declaration, type modules_Member, type modules_Key } from "../modules"


//______________________________________
// @section Header: Configuration
//____________________________
export const header_This    = "This"
export const header_Builtin = "@This"
export const header_Private = "private"
export const header_From    = "from"
export const header_Marker  = "#"
export const header_Line    = ":" + "_".repeat(59)
export const header_License = [header_Line, "  mvulkan  |  Copyright (C) Ivan Mar (sOkam!)  |  MPL-2.0  :", header_Line].join("\n")
export const header_Deps    = " @deps mvulkan"
export const header_Import  = "import"
export const header_Current = "./"
export const header_Atf     = /\.atf$/


//______________________________________
// @section Header: Statements
//____________________________
export function header_this (ast :astTF, module :Id) :Id {
  return atf_add_expression(ast, { call: { name: atf_add_expression_identifier(ast, module, header_Builtin) } })
}
//__________________
export function header_alias (ast :astTF, module :Id, name :string, target :Id, private_ :boolean) :Id {
  const alias = atf_add_alias(ast, { name: atf_add_identifier(ast, module, name), target })
  return atf_add_statement(ast, { alias: private_ ? { id: alias, private: true } : { id: alias } })
}
//__________________
export function header_path_solve (from :string, to :string) :string {
  const result = relative(dirname(from), to).replace(header_Atf, "")
  return result.startsWith(".") ? result : header_Current + result
}
//__________________
export function header_import (ast :astTF, module :Id, name :string, key :modules_Key) :Id {
  const path = atf_add_name(ast, module, header_path_solve(atf_module(ast, module).path, modules_path(key)))
  if (modules_Renamed[name] === key) return atf_add_statement(ast, { import: { keyword: atf_add_identifier(ast, module, header_Import), path, alias: atf_add_identifier(ast, module, name) } })
  if (name === key) return atf_add_statement(ast, { import: { keyword: atf_add_identifier(ast, module, header_Import), path } })
  const symbol = atf_add_alias(ast, { name: atf_add_identifier(ast, module, name) })
  return atf_add_statement(ast, { import: { keyword: atf_add_identifier(ast, module, header_From), path, symbols: symbol } })
}
//__________________
export type header_Registry = Record<string, modules_Key>
export function header_imports (ast :astTF, module :Id, registry :header_Registry, local :string[]) :{ imports :Id[], unresolved :string[], own :string[] } {
  const imports    :Id[]= []
  const unresolved :string[]= []
  const own        :string[]= []
  for (const name of header_references(ast, module)) {
    if (local.includes(name)) continue
    const key = modules_Renamed[name] ?? registry[name] ?? (name in modules_Paths ? name as modules_Key : undefined)
    if (key === undefined) { unresolved.push(name); continue }
    if (modules_path(key) === atf_module(ast, module).path) { own.push(name); continue }
    imports.push(header_import(ast, module, name, key))
  }
  return { imports, unresolved, own }
}
//__________________
export function header_comment (ast :astTF, module :Id, text :string) :Id {
  const comment = atf_add_comment(ast, { kind: atf_add_identifier(ast, module, header_Marker), text: atf_add_name(ast, module, text) })
  return atf_add_statement(ast, { comment: { id: comment } })
}
//__________________
export const header_Section   = { top: "_".repeat(39), start: " @section ", bottom: "_".repeat(29), newlines: 2 }
export const header_Separator = "_".repeat(19)
export function header_separator (ast :astTF, module :Id) :Id {
  return header_comment(ast, module, header_Separator)
}
export function header_section (ast :astTF, module :Id, name :string) :Id {
  const section = header_comment(ast, module, [header_Section.top, header_Section.start + name, header_Section.bottom].join("\n"))
  const comment = atf_statement(ast, section).comment as { id :Id }
  atf_comment(ast, comment.id).fmt = atf_add_format(ast, { newlines: header_Section.newlines })
  return section
}
//__________________
export function header_label (ast :astTF, module :Id, name :string) :Id {
  return header_comment(ast, module, " " + name)
}
//__________________
export function header_namespace (ast :astTF, module :Id, name :string, body :Id[], private_ :boolean) :Id {
  const namespace = atf_add_expression_namespace(ast, module, name, atf_statement_chain(ast, body))
  if (private_) (atf_expression(ast, namespace).keyword as { pragmas ?:Id }).pragmas = atf_add_pragma_key(ast, module, header_Private)
  return atf_add_statement(ast, { expression: { id: namespace } })
}


//______________________________________
// @section Header: Sections
//____________________________
export type module_Group = { name :string, statements :Id[] }
export const module_Sections = { submodules: "Submodules", types: "Type Declaration", functions: names_Function.namespace, constants: "Constants" }
export const module_Namespace = "namespace"
export const module_Procedures :Record<string, string>= { version: "Process" }
//__________________
export function module_namespace (ast :astTF, module :Id, id :Id) :boolean {
  const statement = atf_statement(ast, id)
  if (!("expression" in statement)) return false
  const expression = atf_expression(ast, statement.expression.id)
  if (!("keyword" in expression)) return false
  return atf_source(ast, module, (expression.keyword.keyword as Identifier).location as Location) === module_Namespace
}
//__________________
export function module_function (ast :astTF, module :Id, id :Id) :boolean {
  const name = modules_declaration(ast, id)
  return name !== undefined && atf_source(ast, module, name.location as Location) === module_Sections.functions
}
//__________________
export function module_groups (ast :astTF, module :Id) :module_Group[] {
  const others     :Id[]= []
  const submodules :Id[]= []
  const types      :Id[]= []
  const scopes     :Id[]= []
  const namespaces :Id[]= []
  const constants  :Id[]= []
  const procedures :Id[]= []
  const section    = module_Procedures[atf_module(ast, module).path.replace(header_Atf, "")]
  let current = atf_module(ast, module).body
  while (current !== undefined) {
    const statement = atf_statement(ast, current)
    if ("procedure" in statement && section !== undefined) procedures.push(current)
    else if ("type" in statement) types.push(current)
    else if ("variable" in statement) constants.push(current)
    else if ("import" in statement || "alias" in statement) submodules.push(current)
    else if (module_namespace(ast, module, current)) (module_function(ast, module, current) ? namespaces : scopes).push(current)
    else others.push(current)
    current = (Object.values(statement)[0] as { next ?:Id }).next
  }
  return [
    { name: "", statements: others },
    { name: module_Sections.submodules, statements: submodules },
    { name: module_Sections.types, statements: [...types, ...scopes] },
    { name: module_Sections.functions, statements: namespaces },
    { name: section ?? "", statements: procedures },
    { name: module_Sections.constants, statements: constants },
  ]
}
//__________________
export function module_separated (ast :astTF, id :Id) :boolean {
  const statement = atf_statement(ast, id)
  return "type" in statement && !("procedure" in atf_type(ast, statement.type.id))
}
//__________________
export function module_sections (ast :astTF, module :Id, groups :module_Group[]) :void {
  const body = groups.filter((group) => group.statements.length > 0).flatMap((group) => {
    const separated = group.statements.flatMap((id, index) => {
      const previous = group.statements[index - 1]
      const between  = previous !== undefined && module_separated(ast, previous) && module_separated(ast, id)
      return between ? [header_separator(ast, module), id] : [id]
    })
    return group.name === "" ? separated : [header_section(ast, module, group.name), ...separated]
  })
  const last = body[body.length - 1]
  if (last !== undefined) (Object.values(atf_statement(ast, last))[0] as { next ?:Id }).next = undefined
  atf_module(ast, module).body = body.length === 0 ? undefined : atf_statement_chain(ast, body)
}


//______________________________________
// @section Header: Entry Point
//____________________________
export function header_reference (ast :astTF, module :Id, id :Id) :string[] {
  const expression = atf_expression(ast, id)
  if (!("affix" in expression) || expression.affix.left === undefined || expression.affix.right === undefined) return []
  const left = atf_expression(ast, expression.affix.left)
  if ("affix" in left) return header_reference(ast, module, expression.affix.left)
  if (!("identifier" in left) || atf_source(ast, module, (left.identifier.name as Identifier).location as Location) !== names_Subject) return []
  const right = atf_expression(ast, expression.affix.right)
  if ("identifier" in right) return [atf_source(ast, module, (right.identifier.name as Identifier).location as Location)]
  if (!("type" in right)) return []
  const type = atf_type(ast, right.type.id)
  if (!("primitive" in type)) return []
  const inner = type.primitive.instantiation
  return [atf_source(ast, module, type.primitive.name.location as Location), ...(inner === undefined ? [] : header_reference(ast, module, inner))]
}
//__________________
export function header_references (ast :astTF, module :Id) :string[] {
  const result :string[]= []
  atf_walk(ast, module, { expression: (id) => {
    for (const name of header_reference(ast, module, id)) if (!result.includes(name)) result.push(name)
  }})
  return result
}
//__________________
export function header_path (ast :astTF, module :Id, id :Id) :string[] {
  const expression = atf_expression(ast, id)
  if ("identifier" in expression) return [atf_source(ast, module, (expression.identifier.name as Identifier).location as Location)]
  if ("type" in expression) {
    const type = atf_type(ast, expression.type.id)
    return "primitive" in type ? [atf_source(ast, module, type.primitive.name.location as Location)] : []
  }
  if (!("affix" in expression) || expression.affix.left === undefined || expression.affix.right === undefined) return []
  return [...header_path(ast, module, expression.affix.left), ...header_path(ast, module, expression.affix.right)]
}
//__________________
export function header_instantiation (ast :astTF, id :Id | undefined) :Id | undefined {
  if (id === undefined) return undefined
  const expression = atf_expression(ast, id)
  if (!("type" in expression)) return undefined
  const type = atf_type(ast, expression.type.id)
  return "primitive" in type ? type.primitive.instantiation : undefined
}
//__________________
export function header_paths (ast :astTF, module :Id) :string[][] {
  const found :string[][]= []
  atf_walk(ast, module, { expression: (id) => {
    const expression = atf_expression(ast, id)
    if (!("affix" in expression)) return
    const path = header_path(ast, module, id)
    if (path[0] === names_Subject) found.push(path)
    const inner = header_instantiation(ast, expression.affix.right)
    if (inner === undefined) return
    const instantiated = header_path(ast, module, inner)
    if (instantiated[0] === names_Subject) found.push(instantiated)
  }})
  const joined = found.map((path) => path.join("."))
  return found.filter((path, index) => {
    const name = joined[index] ?? ""
    if (joined.indexOf(name) !== index) return false
    return !joined.some((other) => other.startsWith(name + "."))
  })
}
//__________________
export function header_members_unresolved (ast :astTF, module :Id, members :Partial<Record<modules_Key, modules_Member[]>>) :string[] {
  const result :string[]= []
  for (const path of header_paths(ast, module)) {
    const name = path[1] ?? ""
    const key  = modules_Renamed[name] ?? (name in modules_Paths ? name as modules_Key : undefined)
    if (key === undefined || path.length < 3) continue
    const rest     = path.slice(2)
    const declared = members[key] ?? []
    const full     = rest.join(".")
    const prefixes = rest.map((segment, index) => [...rest.slice(0, index), segment].join("."))
    if (declared.some((member) => member.path === full)) continue
    if (declared.some((member) => !member.namespace && prefixes.includes(member.path))) continue
    result.push(path.join("."))
  }
  return result
}
//__________________
export function header_deps (ast :astTF, module :Id, registry :header_Registry) :{ statements :Id[], unresolved :string[] } {
  const { imports, unresolved, own } = header_imports(ast, module, registry, [])
  const aliases = own.map((name) => header_alias(ast, module, name, modules_path(name) === atf_module(ast, module).path
    ? atf_add_expression_identifier(ast, module, header_This)
    : atf_add_expression_affix_dot(ast, module, [header_This, name]), false))
  const statements :Id[]= []
  if (own.length > 0) statements.push(header_alias(ast, module, header_This, header_this(ast, module), true))
  if (imports.length + aliases.length > 0) statements.push(header_comment(ast, module, header_Deps), header_namespace(ast, module, names_Subject, [...aliases, ...imports], true))
  return { statements, unresolved }
}
//__________________
export function header_module (ast :astTF, module :Id, registry :header_Registry) :string[] {
  const { statements, unresolved } = header_deps(ast, module, registry)
  const header = [header_comment(ast, module, header_License), ...statements]
  const body   = atf_module(ast, module).body
  atf_module(ast, module).body = atf_statement_chain(ast, body === undefined ? header : [...header, body])
  return unresolved
}
//__________________
export function header_types (ast :astTF, module :Id, registry :header_Registry) :string[] {
  const { statements, unresolved } = header_deps(ast, module, registry)
  const license = atf_module(ast, module).body
  if (license === undefined || statements.length === 0) return unresolved
  const rest = atf_statement_next(ast, license)
  atf_module(ast, module).body = atf_statement_chain(ast, [license, ...statements, ...(rest === undefined ? [] : [rest])])
  return unresolved
}
//__________________
export function header_object (ast :astTF, module :Id, handle :string, tags :string[], registry :header_Registry) :string[] {
  const path       = names_type(handle, tags)
  const type       = path[path.length - 1] ?? ""
  const lower      = type.toLowerCase()
  const nested     = path.slice(1, -1)
  const namespaces = nested.length === 1 && nested[0] === lower ? [] : nested
  let   inner      = [
    header_alias(ast, module, lower, atf_add_expression_identifier(ast, module, header_This), false),
    header_alias(ast, module, type, atf_add_expression_affix_dot(ast, module, [header_This, type]), false),
  ]
  const parent  = namespaces[0]
  const symbols = parent === undefined ? [] : [...new Set(header_paths(ast, module)
    .filter((entry) => entry[1] === parent && entry.length >= 3)
    .map((entry) => entry[2] ?? "")
    .filter((name) => name !== lower && name !== type))]
  const parents = parent === undefined ? [] : symbols.map((name) => header_import(ast, module, name, parent as modules_Key))
  let level = namespaces.length
  for (const name of [...namespaces].reverse()) {
    if (level === 1) inner = [...inner, ...parents]
    const depth = atf_add_depth(ast, { line: 0, column: 0, indent: level, scope: Id_none })
    for (const id of inner) atf_statement_depth_set(ast, id, depth)
    inner = [header_namespace(ast, module, name, inner, false)]
    level -= 1
  }
  const local = namespaces.length > 0 ? [namespaces[0] ?? ""] : [lower, type]
  const { imports: import_statements, unresolved } = header_imports(ast, module, registry, local)
  const header            = [
    header_comment(ast, module, header_License),
    header_alias(ast, module, lower, header_this(ast, module), false),
    header_alias(ast, module, header_This, header_this(ast, module), true),
    header_comment(ast, module, header_Deps),
    header_namespace(ast, module, names_Subject, [...inner, ...import_statements], true),
  ]
  const body = atf_module(ast, module).body
  atf_module(ast, module).body = atf_statement_chain(ast, body === undefined ? header : [...header, body])
  return unresolved
}

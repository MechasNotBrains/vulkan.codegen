//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_add_pragma_key, atf_module, atf_statement, atf_type, atf_pragma, atf_binding,
  atf_add_link, atf_add_type_primitive,
  atf_source, atf_copy_statement, atf_statement_chain, atf_add_name, atf_expression, atf_add_statement, atf_add_expression_affix_dot,
} from "@heysokam/astTF/helpers"
// @deps generator
import { modules_path, modules_Paths, modules_Declared, modules_declaration, modules_types, modules_Submodules, modules_Separator, type modules_Key } from "../modules"
import { names_Types, names_Flags, names_Type, names_type, names_enum_value, names_enum_values, names_Enum, names_vendor, names_handles, names_member_is, names_Subject } from "../names"
import { object_Extern, object_Subtypes, object_aliases, object_next } from "../object/create"
import { header_label, header_alias, header_path_solve } from "../object/header"
import { functions_namespaces, functions_declarations } from "../functions"
import { constants_module } from "../constants"
import { flags_create, flags_Flags, flags_Bits } from "./flags"


//______________________________________
// @section Declare: Type
//____________________________
export const declare_Backing = "i32"
//__________________
export function declare_name (name :string, tags :string[]) :string {
  const path = names_Types[name] ?? names_type(name, tags)
  return path[path.length - 1] ?? name
}
//__________________
export function declare_names (key :modules_Key) :string[] {
  const [parent, child] = key.split(modules_Separator)
  const submodules = modules_Submodules[parent ?? ""] ?? []
  return Object.entries(names_Types)
    .filter(([, path]) => {
      const inner = (path[1] ?? "").toLowerCase()
      if (child !== undefined) return path.length > 1 && path[0] === parent && inner === child
      if (path.length > 1 && submodules.includes(inner)) return false
      return (modules_Declared[path[0] ?? ""] ?? path[0]) === key
    })
    .map(([name]) => name)
}
//__________________
export function declare_values (ast :astTF, module :Id, first :Id | undefined, type :string, tags :string[]) :void {
  const values :{ binding :Id, source :string, renamed :string }[]= []
  let current = first
  while (current !== undefined) {
    const statement = atf_statement(ast, current)
    current = (Object.values(statement)[0] as { next ?:Id }).next
    if (!("variable" in statement)) continue
    const binding = atf_binding(ast, statement.variable.id)
    if (binding.name === undefined) continue
    const source = atf_source(ast, module, (binding.name as Identifier).location as Location)
    values.push({ binding: statement.variable.id, source, renamed: names_enum_value(source, type, tags) })
  }
  const names = names_enum_values(values.map((value) => value.source), type, tags)
  for (const value of values) atf_binding(ast, value.binding).name = atf_add_identifier(ast, module, names.get(value.source) ?? value.renamed)
}
//__________________
export function declare_type (spec :astTF, name :string, tags :string[], result :astTF, module :Id, handles :string[] = [], declared :string | null = null) :Id | null {
  for (let source = 0; source < spec.data.modules.length; source++) {
    let current = atf_module(spec, source).body
    while (current !== undefined) {
      const statement = atf_statement(spec, current)
      const next      = (Object.values(statement)[0] as { next ?:Id }).next
      if (!("type" in statement)) { current = next; continue }
      const variant = Object.values(atf_type(spec, statement.type.id))[0] as { name ?:Identifier }
      if (variant.name === undefined || atf_source(spec, source, variant.name.location as Location) !== name) { current = next; continue }
      const copied = atf_copy_statement(spec, source, result, module, current)
      const entry  = atf_type(result, (atf_statement(result, copied).type as { id :Id }).id)
      const copy   = Object.values(entry)[0] as { name ?:Identifier, pragmas ?:Id }
      copy.name = atf_add_identifier(result, module, declared ?? declare_name(name, tags))
      if (!("object" in entry)) return copied
      const keyword = entry.object.keyword === undefined ? "" : atf_source(result, module, (entry.object.keyword as Identifier).location as Location)
      if (keyword === names_Enum) {
        if (!handles.includes(name)) declare_values(result, module, entry.object.fields, name, tags)
        if (entry.object.link !== undefined) return copied
        const link = atf_add_link(result, { type: atf_add_type_primitive(result, module, declare_Backing) })
        entry.object.link = { start: link, end: link }
        return copied
      }
      const extern = atf_add_pragma_key(result, module, object_Extern)
      atf_pragma(result, extern).next = copy.pragmas
      copy.pragmas = extern
      return copied
    }
  }
  return null
}


//______________________________________
// @section Declare: Module
//____________________________
export type declare_Derived = { name :string, path :string[], declared ?:string, handle ?:string }
export function declare_member (names :Map<string, string[]>, handles :string[], name :string) :declare_Derived | null {
  const path   = names.get(name)
  const member = path?.[path.length - 1]
  if (path === undefined || member === undefined || handles.includes(name) || !names_member_is(member, name)) return null
  const owner  = path.slice(0, -1).join(".")
  const handle = handles.find((entry) => names.get(entry)?.join(".") === owner)
  if (handle === undefined) return null
  return { name, path: [...path.slice(2, -2), (path[path.length - 2] ?? "").toLowerCase()], declared: member, handle }
}
//__________________
export function declare_alias_same (spec :astTF, source :Id, type :Id, path :string[], tags :string[]) :boolean {
  const entry = atf_type(spec, type)
  if (!("alias" in entry)) return false
  const target = atf_expression(spec, entry.alias.target)
  let   name   :Identifier | null = null
  if ("identifier" in target) name = target.identifier.name as Identifier
  if ("type" in target) {
    const type = atf_type(spec, target.type.id)
    if ("primitive" in type) name = type.primitive.name as Identifier
  }
  if (name === null) return false
  return names_type(atf_source(spec, source, name.location as Location), tags).join(".") === path.join(".")
}
//__________________
export function declare_derived (spec :astTF, key :modules_Key, tags :string[], handles :string[] = []) :declare_Derived[] {
  const result :declare_Derived[]= []
  const seen   = new Set<string>()
  const names  = names_handles(handles, tags)
  const [parent, child] = key.split(modules_Separator)
  const submodules = modules_Submodules[parent ?? ""] ?? []
  for (let source = 0; source < spec.data.modules.length; source++) {
    let current = atf_module(spec, source).body
    while (current !== undefined) {
      const statement = atf_statement(spec, current)
      current = (Object.values(statement)[0] as { next ?:Id }).next
      if (!("type" in statement)) continue
      const variant = Object.values(atf_type(spec, statement.type.id))[0] as { name ?:Identifier }
      if (variant.name === undefined) continue
      const name = atf_source(spec, source, variant.name.location as Location)
      if (!name.startsWith(names_Type) || name in names_Types) continue
      const path   = names_type(name, tags)
      if (declare_alias_same(spec, source, statement.type.id, path, tags)) continue
      const dotted = path.join(".")
      if ("alias" in atf_type(spec, statement.type.id) && seen.has(dotted)) continue
      seen.add(dotted)
      const member = declare_member(names, handles, name)
      const inner  = member === null ? (path[2] ?? "").toLowerCase() : member.path[0]
      if (child !== undefined) {
        if (path[1] !== parent || path.length < 3 || inner !== child) continue
        result.push(member === null ? { name, path: path.slice(3, -1) } : { ...member, path: member.path.slice(1) })
        continue
      }
      if (path[1] !== key || path.length < 3) continue
      if (submodules.includes(inner ?? "")) continue
      if (member === null) { result.push({ name, path: path.slice(2, -1) }); continue }
      result.push(member.path[0] === key ? { ...member, path: member.path.slice(1) } : member)
    }
  }
  return result
}
//__________________
export function declare_flags (spec :astTF, name :string, tags :string[], result :astTF, module :Id, path :string[] | null = null, prefix :string = "") :Id[] {
  for (let source = 0; source < spec.data.modules.length; source++) {
    let current = atf_module(spec, source).body
    while (current !== undefined) {
      const statement = atf_statement(spec, current)
      current = (Object.values(statement)[0] as { next ?:Id }).next
      if (!("type" in statement)) continue
      const entry = atf_type(spec, statement.type.id)
      if (!("alias" in entry) || atf_source(spec, source, entry.alias.name.location as Location) !== name) continue
      return flags_create(spec, source, statement.type.id, tags, result, module, path, prefix)
    }
  }
  return []
}
//__________________
export function declare_derived_type (spec :astTF, key :modules_Key, entry :declare_Derived, tags :string[], result :astTF, module :Id, handles :string[]) :{ path :string[], id :Id }[] {
  const last   = entry.declared ?? declare_name(entry.name, tags)
  const vendor = names_vendor(entry.name, tags) ?? ""
  if (entry.name.slice(0, entry.name.length - vendor.length).endsWith(flags_Bits)) return []
  const prefix = last.endsWith(flags_Flags) ? last.slice(0, last.length - flags_Flags.length) : entry.name in names_Flags ? "" : null
  const flags  = prefix === null ? [] : declare_flags(spec, entry.name, tags, result, module, [names_Subject, ...key.split(modules_Separator), ...entry.path], prefix)
  if (flags.length > 0) return flags.map((id) => ({ path: entry.path, id }))
  const id = declare_type(spec, entry.name, tags, result, module, handles, entry.declared ?? null)
  return id === null ? [] : [{ path: entry.path, id }]
}
//__________________
export function declare_declared (ast :astTF, module :Id, id :Id) :string {
  const name = modules_declaration(ast, id)
  return name === undefined ? "" : atf_source(ast, module, name.location as Location)
}
//__________________
export function declare_aliases (ast :astTF, module :Id, handle :Id, targets :string[][]) :void {
  const entry = atf_type(ast, (atf_statement(ast, handle).type as { id :Id }).id)
  if (!("object" in entry) || targets.length === 0) return
  const added = atf_statement_chain(ast, [
    header_label(ast, module, object_Subtypes),
    ...object_aliases(ast, module, targets.map((target) => ({ name: target.slice(-1), target })), 1),
  ])
  let last = entry.object.fields
  while (last !== undefined && object_next(ast, last) !== undefined) last = object_next(ast, last)
  if (last === undefined) entry.object.fields = added
  else (Object.values(atf_statement(ast, last))[0] as { next ?:Id }).next = added
}
//__________________
export const declare_Import = "import"
export function declare_submodules (ast :astTF, key :modules_Key, children :Partial<Record<modules_Key, astTF>>) :void {
  const statements :Id[]= []
  for (const [child, module] of Object.entries(children)) {
    if (module === undefined || !child.startsWith(key + modules_Separator)) continue
    const name = child.slice(key.length + modules_Separator.length)
    const path = atf_add_name(ast, 0, header_path_solve(atf_module(ast, 0).path, modules_path(child)))
    statements.push(atf_add_statement(ast, { import: { keyword: atf_add_identifier(ast, 0, declare_Import), path } }))
    const own = name.charAt(0).toUpperCase() + name.slice(1)
    if (modules_types(module).includes(own)) statements.push(header_alias(ast, 0, own, atf_add_expression_affix_dot(ast, 0, [name, own]), false))
  }
  if (statements.length === 0) return
  const body = atf_module(ast, 0).body
  atf_module(ast, 0).body = atf_statement_chain(ast, [...statements, ...(body === undefined ? [] : declare_chain(ast, body))])
}
//__________________
export function declare_chain (ast :astTF, first :Id) :Id[] {
  const result :Id[]= []
  let current :Id | undefined = first
  while (current !== undefined) {
    result.push(current)
    current = object_next(ast, current)
  }
  return result
}
//__________________
export type declare_Listed = { name :string, path :string[], id :Id }
export function declare_listed (spec :astTF, names :string[], tags :string[], result :astTF, module :Id, handles :string[] = []) :declare_Listed[] {
  const owners = new Set(Object.values(names_Types).map((path) => path.at(-1) ?? ""))
  return names.flatMap((name) => {
    const id         = declare_type(spec, name, tags, result, module, handles)
    const path       = names_Types[name] ?? []
    const namespaced = path.length > 1 && !((path[0] ?? "") in modules_Paths)
    const submodules = modules_Submodules[path[0] ?? ""] ?? []
    const inner      = path.slice(1, -1)
    const nested     = inner.some((segment) => owners.has(segment)) || (inner.length > 0 && submodules.includes(inner[0] ?? ""))
    return id === null ? [] : [{ name, path: namespaced ? path.slice(0, -1) : nested ? [] : inner, id }]
  })
}
//__________________
export function declare_nested (result :astTF, module :Id, listed :declare_Listed[]) :declare_Listed[] {
  const owners = new Map(listed.map((entry) => [(names_Types[entry.name] ?? []).at(-1) ?? "", entry]))
  return listed.filter((entry) => {
    const path  = names_Types[entry.name] ?? []
    const owner = path.length > 2 ? owners.get(path.at(-2) ?? "") : undefined
    if (owner === undefined) return true
    const object = atf_type(result, (atf_statement(result, owner.id).type as { id :Id }).id)
    if (!("object" in object)) return true
    const fields = object.object.fields as Id | undefined
    object.object.fields = atf_statement_chain(result, [...(fields === undefined ? [] : declare_chain(result, fields)), entry.id])
    return false
  })
}
//__________________
export function declare_module (spec :astTF, names :string[], key :modules_Key, tags :string[], owners :Map<string, string[]> = new Map(), handles :string[] = [], constants :boolean = false) :astTF {
  const result  = atf_create()
  const module  = atf_add_module(result, { path: modules_path(key), source: "" })
  const listed  = declare_nested(result, module, declare_listed(spec, names, tags, result, module, handles))
  const derived = declare_derived(spec, key, tags, handles).map((entry) => ({ entry, types: declare_derived_type(spec, key, entry, tags, result, module, handles) }))
  const declared = constants ? constants_module(spec, tags, key, result, module) : []
  for (const handle of new Set(derived.flatMap(({ entry }) => entry.handle === undefined ? [] : [entry.handle]))) {
    const statement = derived.find((other) => other.entry.name === handle)?.types[0] ?? listed.find((other) => other.name === handle)
    if (statement === undefined) continue
    const members = derived.filter(({ entry }) => entry.handle === handle)
    declare_aliases(result, module, statement.id, members.flatMap(({ entry, types }) => types.map((type) => [names_Subject, ...key.split(modules_Separator), ...entry.path, declare_declared(result, module, type.id)])))
  }
  const types    = [...listed, ...derived.flatMap((entry) => entry.types), ...declared]
  const pointers   = functions_declarations(spec, tags, owners, key, result, module)
  const statements = functions_namespaces(result, module, [...types, ...pointers], 0)
  if (statements.length > 0) atf_module(result, module).body = atf_statement_chain(result, statements)
  return result
}

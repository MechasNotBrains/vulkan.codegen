//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import { Id_none } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_add_alias, atf_add_statement, atf_add_expression_affix_dot,
  atf_add_expression_namespace, atf_add_pragma_key, atf_pragma, atf_pragma_find, atf_add_depth, atf_statement_depth_set,
  atf_statement_chain, atf_copy_statement, atf_source, atf_statement, atf_type, atf_procedure, atf_module,
  atf_binding, atf_expression_type, atf_statement_next, atf_walk,
} from "@heysokam/astTF/helpers"
// @deps generator
import { names_path, names_words, names_member, names_Type, names_Subject, names_Function, names_Number, names_Platform, names_vendor, names_handle_member, names_Types, names_Extending, names_type, names_Owned } from "../names"
import { header_label, module_sections, module_Sections, type module_Group } from "./header"
import { flags_create, flags_Flags } from "../types/flags"
import { modules_declaration, modules_body, modules_Owners, modules_Submodules, modules_Separator, modules_Extension } from "../modules"


//______________________________________
// @section Object: Configuration
//____________________________
export type object_Config = {
  path   :string
  handle :string
  type   :string
  object :string[]
}
//__________________
export const object_Namespace = "C"
export const object_Extern    = "extern"
export const object_Aliased   = "alias"
export const object_Tag       = "_"
export const object_Pragmas   = [object_Extern, "nullable", "many", "inline", "sentinel", "opaque", "packed"]
//__________________
export const object_Sections  = { functions: "C Functions", aliases: "Aliases" }
export const object_Subtypes  = "Subtypes"
export const object_Process   = "Process"
export const object_Categories :Record<string, string>= {
  create    : "Create/Destroy",
  destroy   : "Create/Destroy",
  get       : "Access Helpers",
  enumerate : "Access Helpers",
  supported : "Access Helpers",
}
//__________________
export function object_category (member :string[]) :string {
  const verb = (member[member.length - 1] ?? "").split(object_Tag)[0] ?? ""
  return object_Categories[verb.replace(names_Number, "")] ?? object_Process
}
//__________________
export function object_category_function (name :string) :string {
  return object_Categories[names_words(name)[0] ?? ""] ?? object_Process
}
//__________________
export type object_Member = { name :string[], target :string }
export function object_categories (members :object_Member[]) :Map<object_Member, string> {
  const order      = [...new Set([...Object.values(object_Categories), object_Process])]
  const namespaces = new Map<string, string>()
  for (const member of members) {
    if (member.name.length < 2) continue
    const first    = member.name[0] ?? ""
    const category = object_category_function(member.target)
    const existing = namespaces.get(first)
    if (existing === undefined || order.indexOf(category) < order.indexOf(existing)) namespaces.set(first, category)
  }
  return new Map(members.map((member) => [member, member.name.length < 2 ? object_category_function(member.target) : namespaces.get(member.name[0] ?? "") ?? object_Process]))
}


//______________________________________
// @section Object: Helpers
//____________________________
export function object_next (ast :astTF, id :Id) :Id | undefined {
  return (Object.values(atf_statement(ast, id))[0] as { next ?:Id } | undefined)?.next
}
//__________________
export function object_name (ast :astTF, module :Id, identifier :unknown) :string {
  return atf_source(ast, module, (identifier as Identifier).location as Location)
}
//__________________
export function object_namespace (ast :astTF, id :Id) :string | null {
  const label = modules_declaration(ast, id)
  if (label === undefined || modules_body(ast, id) === undefined) return null
  return atf_source(ast, 0, label.location as Location)
}
//__________________
export function object_declaration (ast :astTF, id :Id) :string | null {
  if (!("type" in atf_statement(ast, id))) return null
  const name = modules_declaration(ast, id)
  return name === undefined ? null : atf_source(ast, 0, name.location as Location)
}
//__________________
export function object_declare (target :astTF, declared :astTF) :void {
  const statements :Id[]= []
  const namespaces = new Map<string, Id>()
  const types      = new Set<string>()
  for (let current = atf_module(target, 0).body; current !== undefined; current = atf_statement_next(target, current)) {
    statements.push(current)
    const name = object_namespace(target, current)
    if (name !== null) namespaces.set(name, current)
    const type = object_declaration(target, current)
    if (type !== null) types.add(type)
  }
  for (let current = atf_module(declared, 0).body; current !== undefined; current = atf_statement_next(declared, current)) {
    const type = object_declaration(declared, current)
    if (type !== null && types.has(type)) continue
    const name     = object_namespace(declared, current)
    const existing = name === null ? undefined : namespaces.get(name)
    if (existing !== undefined && name === names_Function.namespace) continue
    const copied = atf_copy_statement(declared, 0, target, 0, current)
    if (existing === undefined) { statements.push(copied); continue }
    object_namespace_merge(target, existing, copied)
  }
  if (statements.length > 0) atf_module(target, 0).body = atf_statement_chain(target, statements)
}
//__________________
export function object_next_set (ast :astTF, id :Id, next :Id | undefined) :void {
  (Object.values(atf_statement(ast, id))[0] as { next ?:Id }).next = next
}
//__________________
export function object_namespace_merge (ast :astTF, existing :Id, added :Id) :void {
  const namespaces = new Map<string, Id>()
  let last :Id | undefined = undefined
  for (let current = modules_body(ast, existing); current !== undefined; current = atf_statement_next(ast, current)) {
    const name = object_namespace(ast, current)
    if (name !== null) namespaces.set(name, current)
    last = current
  }
  let current = modules_body(ast, added)
  while (current !== undefined && last !== undefined) {
    const next  = atf_statement_next(ast, current)
    const name  = object_namespace(ast, current)
    const inner = name === null ? undefined : namespaces.get(name)
    if (inner !== undefined) object_namespace_merge(ast, inner, current)
    else {
      object_next_set(ast, last, current)
      object_next_set(ast, current, undefined)
      last = current
    }
    current = next
  }
}
//__________________
export function object_handle (ast :astTF, module :Id, procedure :Id) :string | null {
  const first = atf_procedure(ast, procedure).arguments as Id | undefined
  if (first === undefined) return null
  const dataType = atf_binding(ast, first).dataType
  if (dataType === undefined) return null
  const entry = atf_expression_type(ast, dataType)
  if (!("primitive" in entry)) return null
  return object_name(ast, module, entry.primitive.name)
}
//__________________
export function object_type_name (ast :astTF, module :Id, dataType :Id | undefined) :string | null {
  let current = dataType
  while (current !== undefined) {
    const entry = atf_expression_type(ast, current)
    if ("ptr" in entry) { current = entry.ptr.target; continue }
    if ("primitive" in entry) return object_name(ast, module, entry.primitive.name)
    if (!("array" in entry)) return null
    const element = atf_type(ast, entry.array.element as Id)
    return "primitive" in element ? object_name(ast, module, element.primitive.name) : null
  }
  return null
}
//__________________
export function object_arguments (ast :astTF, module :Id, procedure :Id) :string[] {
  const result :string[]= []
  for (let argument = atf_procedure(ast, procedure).arguments as Id | undefined; argument !== undefined; argument = atf_binding(ast, argument).next as Id | undefined) {
    const name = object_type_name(ast, module, atf_binding(ast, argument).dataType)
    if (name !== null) result.push(name)
  }
  return result
}
//__________________
export function object_structs (ast :astTF) :Map<string, string[]> {
  const result = new Map<string, string[]>()
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, { type: (id) => {
      const entry = atf_type(ast, id)
      if (!("object" in entry) || entry.object.name === undefined) return
      const fields :string[]= []
      for (let current = entry.object.fields as Id | undefined; current !== undefined; current = atf_statement_next(ast, current)) {
        const statement = atf_statement(ast, current)
        if (!("variable" in statement)) continue
        const name = object_type_name(ast, module, atf_binding(ast, statement.variable.id).dataType)
        if (name !== null) fields.push(name)
      }
      result.set(object_name(ast, module, entry.object.name), fields)
    }})
  }
  return result
}
//__________________
export function object_isMember (config :object_Config, args :string[], tags :string[], handles :string[] = []) :boolean {
  const owner = names_type(config.handle, tags).join(".")
  const known = handles.includes(config.handle) ? handles : [...handles, config.handle]
  return args.some((type) => {
    if (type === config.handle) return true
    const member = names_handle_member(type, known, tags)
    return member !== null && member.slice(0, -1).join(".") === owner
  })
}
//__________________
export function object_module_path (config :object_Config) :string[] {
  return config.path.slice(0, -modules_Extension.length).split(modules_Separator)
}
//__________________
export function object_member (config :object_Config, path :{ object :string[], verb :string[] }, first :string | null = null) :string[] | null {
  const parent  = config.object.slice(0, -1)
  const owned   = config.object.every((word, index) => word === path.object[index])
  const handled = first === config.handle && parent.length > 0 && parent.every((word, index) => word === path.object[index])
  if (!owned && !handled) return null
  const rest = path.object.slice(owned ? config.object.length : parent.length)
  if (!owned && (modules_Submodules[parent[0] ?? ""] ?? []).includes(rest[0] ?? "")) return null
  if (owned && (modules_Submodules[config.object.join(modules_Separator)] ?? []).includes(rest[0] ?? "")) return null
  if (Object.values(modules_Owners).includes(rest[0] ?? "")) return null
  const result = [...rest, ...path.verb]
  return result.length === 0 ? null : result
}
//__________________
export function object_member_unique (members :{ name :string[] }[], member :string[], vendor :string | null) :string[] {
  const taken = members.some((other) => other.name.join(".") === member.join("."))
  if (!taken || vendor === null) return member
  return [...member.slice(0, -1), member[member.length - 1] + object_Tag + vendor.toLowerCase()]
}
//__________________
export function object_platform (path :string) :string | null {
  if (!path.startsWith(names_Platform.prefix) || !path.endsWith(names_Platform.extension)) return null
  return path.slice(names_Platform.prefix.length, path.length - names_Platform.extension.length)
}
//__________________
export function object_pointer_name (member :string[]) :string {
  return member.flatMap((word) => word.split(object_Tag)).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("")
}
//__________________
export function object_pointer (spec :astTF, module :Id, type :Id, tags :string[], config :object_Config) :{ name :string, target :string } | null {
  const entry = atf_type(spec, type)
  if (!("procedure" in entry)) return null
  const name = object_name(spec, module, atf_procedure(spec, entry.procedure.id).name)
  if (!name.startsWith(names_Function.prefix)) return null
  const target  = names_Subject + name.slice(names_Function.prefix.length)
  const member  = object_member(config, names_path(target, tags), object_handle(spec, module, entry.procedure.id))
  if (member === null) return null
  return { name: member.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(""), target }
}
//__________________
export type object_Alias = { name :string[], target :string[] }
export function object_aliases (ast :astTF, module :Id, members :object_Alias[], indent :number, nested :boolean = false) :Id[] {
  const result :Id[]= []
  const groups = new Map<string, object_Alias[]>()
  for (const member of members) {
    const first = member.name[0] ?? ""
    if (member.name.length === 1) {
      result.push(atf_add_statement(ast, { alias: { id: atf_add_alias(ast, {
        name   : atf_add_identifier(ast, module, first),
        target : atf_add_expression_affix_dot(ast, module, member.target),
      })}}))
      continue
    }
    const group = groups.get(first) ?? []
    group.push({ name: member.name.slice(1), target: member.target })
    groups.set(first, group)
  }
  for (const [name, group] of groups) {
    const namespace = atf_add_expression_namespace(ast, module, name, atf_statement_chain(ast, object_aliases(ast, module, group, indent + 1, true)))
    result.push(atf_add_statement(ast, { expression: { id: namespace } }))
  }
  if (!nested) return result
  const depth = atf_add_depth(ast, { line: 0, column: 0, indent: indent - 1, scope: Id_none })
  for (const id of result) atf_statement_depth_set(ast, id, depth)
  return result
}
//__________________
export function object_type (config :object_Config, name :string, tags :string[], handles :string[] = []) :string | null {
  const owned = names_Owned[name]
  if (owned !== undefined) return owned.handle === config.handle ? owned.member : null
  if (name === config.handle || names_Types[name] !== undefined) return null
  const vendor = names_vendor(config.handle, tags) ?? ""
  const handle = config.handle.slice(0, config.handle.length - vendor.length)
  const member = name.endsWith(vendor) ? name.slice(0, name.length - vendor.length) : name
  const object = names_Type + config.object.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("")
  const prefix = [handle, object].find((entry) => member.startsWith(entry) && member !== entry)
  if (prefix === undefined) return null
  const longer = handles.some((other) => other.length > prefix.length && other !== config.handle && member.startsWith(other.slice(0, other.length - (names_vendor(other, tags) ?? "").length)))
  if (longer) return null
  return names_member(member.slice(prefix.length), names_Extending.has(name))
}


//______________________________________
// @section Object: Create
//____________________________
export function object_create (spec :astTF, tags :string[], config :object_Config, handles :string[] = []) :astTF {
  const result     = atf_create()
  const module     = atf_add_module(result, { path: config.path, source: "" })
  const groups     :module_Group[]= []
  const functions  :Id[]= []
  const types      :Id[]= []
  const pointers   :{ id :Id, target :string }[]= []
  const members    :{ name :string[], target :string }[]= []
  let   handle     :Id | null = null
  const structs    = object_structs(spec)
  for (let source = 0; source < spec.data.modules.length; source++) {
    let current = atf_module(spec, source).body
    while (current !== undefined) {
      const statement = atf_statement(spec, current)
      if ("procedure" in statement) {
        const id      = (statement.procedure as { id :Id }).id
        const name    = object_name(spec, source, atf_procedure(spec, id).name)
        const first   = object_handle(spec, source, id)
        const args    = object_arguments(spec, source, id)
        const fields  = args.flatMap((arg) => structs.get(arg) ?? [])
        const other   = args.some((arg) => handles.includes(arg) && arg !== first && arg !== config.handle)
        const foreign = other && !object_isMember(config, args, tags, handles) && !fields.includes(config.handle)
        const member  = foreign ? null : object_member(config, names_path(name, tags), first)
        if (member !== null) {
          const copied    = atf_copy_statement(spec, source, result, module, current)
          const procedure = atf_procedure(result, (atf_statement(result, copied).procedure as { id :Id }).id)
          const extern    = atf_add_pragma_key(result, module, object_Extern)
          atf_pragma(result, extern).next = procedure.pragmas
          procedure.pragmas = extern
          functions.push(copied)
          const aliased  = atf_pragma_find(spec, source, atf_procedure(spec, (statement.procedure as { id :Id }).id).pragmas, object_Aliased) !== null
          const platform = object_platform(atf_module(spec, source).path)
          const path     = platform === null ? member : [platform, ...member]
          if (!aliased) members.push({ name: object_member_unique(members, path, names_path(name, tags).vendor), target: name })
        }
      }
      if ("type" in statement) {
        const pointer = object_pointer(spec, source, statement.type.id, tags, config)
        if (pointer !== null) {
          const copied = atf_copy_statement(spec, source, result, module, current)
          const copy   = atf_type(result, (atf_statement(result, copied).type as { id :Id }).id)
          if ("procedure" in copy) atf_procedure(result, copy.procedure.id).name = atf_add_identifier(result, module, pointer.name)
          pointers.push({ id: copied, target: pointer.target })
        }
        const entry = Object.values(atf_type(spec, (statement.type as { id :Id }).id))[0] as { name ?:Identifier }
        const name  = entry.name === undefined ? "" : object_name(spec, source, entry.name)
        const type  = object_type(config, name, tags, handles)
        if (name === config.handle) handle = atf_copy_statement(spec, source, result, module, current)
        else if (type === flags_Flags) types.push(...flags_create(spec, source, (statement.type as { id :Id }).id, tags, result, module))
        else if (type !== null) {
          const copied = atf_copy_statement(spec, source, result, module, current)
          const entry   = atf_type(result, (atf_statement(result, copied).type as { id :Id }).id)
          const variant = Object.values(entry)[0] as { name ?:Identifier, pragmas ?:Id }
          variant.name  = atf_add_identifier(result, module, type)
          if ("object" in entry) {
            const extern = atf_add_pragma_key(result, module, object_Extern)
            atf_pragma(result, extern).next = variant.pragmas
            variant.pragmas = extern
          }
          types.push(copied)
        }
      }
      current = object_next(spec, current)
    }
  }
  const declared = pointers.filter((pointer) => members.some((member) => member.target === pointer.target)).map((pointer) => pointer.id)
  for (const pointer of pointers) {
    const member = members.find((entry) => entry.target === pointer.target)
    const copy   = atf_type(result, (atf_statement(result, pointer.id).type as { id :Id }).id)
    if (member !== undefined && "procedure" in copy) atf_procedure(result, copy.procedure.id).name = atf_add_identifier(result, module, object_pointer_name(member.name))
  }
  if (handle !== null) {
    const object = atf_type(result, (atf_statement(result, handle).type as { id :Id }).id).object as { name :Identifier, fields ?:Id }
    object.name  = atf_add_identifier(result, module, config.type)
    const subtypes = types.map((id) => {
      const subtype = object_name(result, module, (Object.values(atf_type(result, (atf_statement(result, id).type as { id :Id }).id))[0] as { name :Identifier }).name)
      return { name: [subtype], target: [names_Subject, ...object_module_path(config), subtype] }
    })
    if (declared.length > 0) subtypes.push({ name: [names_Function.namespace], target: [names_Subject, ...object_module_path(config), names_Function.namespace] })
    const fields :Id[]= subtypes.length === 0 ? [] : [header_label(result, module, object_Subtypes), ...object_aliases(result, module, subtypes, 1)]
    const categories = object_categories(members)
    for (const category of new Set([...Object.values(object_Categories), object_Process])) {
      const group = members.filter((member) => categories.get(member) === category)
      if (group.length === 0) continue
      fields.push(header_label(result, module, category))
      fields.push(...object_aliases(result, module, group.map((member) => ({ name: member.name, target: [object_Namespace, member.target] })), 1))
    }
    const added = atf_statement_chain(result, fields)
    let last = object.fields
    while (last !== undefined && object_next(result, last) !== undefined) last = object_next(result, last)
    if (last === undefined) object.fields = added
    else (Object.values(atf_statement(result, last))[0] as { next ?:Id }).next = added
    groups.push(
      { name: module_Sections.types, statements: [handle] },
      { name: object_Subtypes, statements: types },
      { name: names_Function.namespace, statements: declared.length === 0 ? [] : [atf_add_statement(result, { expression: { id: atf_add_expression_namespace(result, module, names_Function.namespace, atf_statement_chain(result, declared)) } })] },
      { name: object_Sections.aliases, statements: object_aliases(result, module, members.map((member) => ({ name: member.name, target: [config.type, ...member.name] })), 0) },
    )
  }
  if (functions.length > 0) groups.unshift({ name: object_Sections.functions, statements: [
    atf_add_statement(result, { expression: { id: atf_add_expression_namespace(result, module, object_Namespace, atf_statement_chain(result, functions)) } }),
  ] })
  module_sections(result, module, groups)
  return result
}


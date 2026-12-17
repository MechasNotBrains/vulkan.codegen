//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_add_pragma_key, atf_module, atf_statement, atf_type, atf_pragma, atf_binding,
  atf_add_link, atf_add_type_primitive,
  atf_source, atf_copy_statement, atf_statement_chain,
} from "@heysokam/astTF/helpers"
// @deps generator
import { modules_Paths, modules_Declared } from "../modules"
import { names_Types, names_Type, names_type, names_enum_value, names_enum_suffixed, names_Enum, names_vendor } from "../names"
import { object_Extern } from "../object/create"
import { functions_namespaces, functions_declarations } from "../functions"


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
export function declare_names (key :keyof typeof modules_Paths) :string[] {
  return Object.entries(names_Types)
    .filter(([, path]) => (path.length > 1 ? path[0] : modules_Declared[path[0] ?? ""]) === key)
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
  const tagged = values.map((value) => {
    const collides = values.some((other) => other !== value && other.renamed === value.renamed)
    const vendor   = names_vendor(value.source, tags)
    return collides && vendor !== null ? "_" + vendor.toLowerCase() : ""
  })
  const names = values.map((value, index) => value.renamed + (tagged[index] ?? ""))
  values.forEach((value, index) => {
    const name     = names[index] ?? value.renamed
    const collides = names.some((other, position) => position !== index && other === name)
    const kept     = names_enum_suffixed(value.source, type, tags).toLowerCase() + (tagged[index] ?? "")
    atf_binding(ast, value.binding).name = atf_add_identifier(ast, module, collides ? kept : name)
  })
}
//__________________
export function declare_type (spec :astTF, name :string, tags :string[], result :astTF, module :Id, handles :string[] = []) :Id | null {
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
      copy.name = atf_add_identifier(result, module, declare_name(name, tags))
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
export type declare_Derived = { name :string, path :string[] }
export function declare_derived (spec :astTF, key :keyof typeof modules_Paths, tags :string[]) :declare_Derived[] {
  const result :declare_Derived[]= []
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
      const path = names_type(name, tags)
      if (path[1] !== key || path.length < 3) continue
      result.push({ name, path: path.slice(2, -1) })
    }
  }
  return result
}
//__________________
export function declare_module (spec :astTF, names :string[], key :keyof typeof modules_Paths, tags :string[], owners :Map<string, string[]> = new Map(), handles :string[] = []) :astTF {
  const result  = atf_create()
  const module  = atf_add_module(result, { path: modules_Paths[key], source: "" })
  const entries = [...names.map((name) => ({ name, path: [] as string[] })), ...declare_derived(spec, key, tags)]
  const types   = entries.flatMap((entry) => {
    const id = declare_type(spec, entry.name, tags, result, module, handles)
    return id === null ? [] : [{ path: entry.path, id }]
  })
  const statements = functions_namespaces(result, module, [...types, ...functions_declarations(spec, tags, owners, key, result, module)], 0)
  if (statements.length > 0) atf_module(result, module).body = atf_statement_chain(result, statements)
  return result
}

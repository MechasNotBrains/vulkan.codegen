//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import { Id_none } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_module, atf_statement, atf_type, atf_procedure, atf_source, atf_pragma_find,
  atf_copy_statement, atf_statement_chain, atf_add_statement, atf_add_expression_namespace, atf_add_depth, atf_statement_depth_set,
  atf_add_pragma, atf_add_type, atf_add_expression_type, atf_add_expression_identifier,
} from "@heysokam/astTF/helpers"
// @deps generator
import { modules_Paths, modules_body, modules_Submodules, modules_Separator } from "./modules"
import { names_function, names_Commands } from "./names"
import { object_Aliased } from "./object/create"


//______________________________________
// @section Functions: Configuration
//____________________________
export const functions_Module = modules_Paths.functions
export const functions_Spec   = "vulkan/funcpointers.atf"


//______________________________________
// @section Functions: Module
//____________________________
export function functions_module (spec :astTF, tags :string[], owners :Map<string, string[]> = new Map()) :astTF {
  const result  = atf_create()
  const module  = atf_add_module(result, { path: functions_Module, source: "" })
  const source  = spec.data.modules.findIndex((entry) => entry.path === functions_Spec)
  const pointers :Id[]= []
  let current = source < 0 ? undefined : atf_module(spec, source).body
  while (current !== undefined) {
    const statement = atf_statement(spec, current)
    const next      = (Object.values(statement)[0] as { next ?:Id }).next
    if (!("type" in statement)) { current = next; continue }
    const entry = atf_type(spec, statement.type.id)
    if (!("procedure" in entry)) { current = next; continue }
    const original = atf_source(spec, source, (atf_procedure(spec, entry.procedure.id).name as Identifier).location as Location)
    if (owners.has(original)) { current = next; continue }
    const name    = names_function(original, tags)
    const copied  = atf_copy_statement(spec, source, result, module, current)
    const pointer = atf_type(result, (atf_statement(result, copied).type as { id :Id }).id)
    if (name !== null && "procedure" in pointer) atf_procedure(result, pointer.procedure.id).name = atf_add_identifier(result, module, name[name.length - 1] ?? "")
    pointers.push(copied)
    current = next
  }
  if (pointers.length > 0) atf_module(result, module).body = atf_statement_chain(result, pointers)
  return result
}


//______________________________________
// @section Functions: Pointer
//____________________________
export const functions_Callconv = { key: "callconv", value: "c" }
//__________________
export function functions_pointer (ast :astTF, module :Id, statement :Id) :void {
  const entry = atf_statement(ast, statement)
  if (!("type" in entry)) return
  const type = atf_type(ast, entry.type.id)
  if (!("procedure" in type)) return
  const procedure = atf_procedure(ast, type.procedure.id)
  const name      = procedure.name as Identifier | undefined
  if (name === undefined) return
  procedure.pragmas = atf_add_pragma(ast, {
    key   : atf_add_expression_identifier(ast, module, functions_Callconv.key),
    value : atf_add_expression_identifier(ast, module, functions_Callconv.value),
    next  : procedure.pragmas,
  })
  const pointer = atf_add_type(ast, { ptr: { target: atf_add_expression_type(ast, entry.type.id), reference: false, mutable: false, optional: false } })
  entry.type.id = atf_add_type(ast, { alias: { name, target: atf_add_expression_type(ast, pointer), mutable: false, optional: false } })
}
//__________________
export function functions_convert_chain (ast :astTF, module :Id, first :Id | undefined) :void {
  let current = first
  while (current !== undefined) {
    functions_pointer(ast, module, current)
    functions_convert_chain(ast, module, modules_body(ast, current))
    current = (Object.values(atf_statement(ast, current))[0] as { next ?:Id }).next
  }
}
//__________________
export function functions_convert (ast :astTF) :void {
  functions_convert_chain(ast, 0, atf_module(ast, 0).body)
}


//______________________________________
// @section Functions: Namespace
//____________________________
export type functions_Declaration = { path :string[], id :Id }
export function functions_namespaces (ast :astTF, module :Id, declarations :functions_Declaration[], indent :number) :Id[] {
  const result :Id[]= []
  const groups = new Map<string, functions_Declaration[]>()
  for (const declaration of declarations) {
    const first = declaration.path[0]
    if (first === undefined) { result.push(declaration.id); continue }
    const group = groups.get(first) ?? []
    group.push({ path: declaration.path.slice(1), id: declaration.id })
    groups.set(first, group)
  }
  for (const [name, group] of groups) {
    const namespace = atf_add_expression_namespace(ast, module, name, atf_statement_chain(ast, functions_namespaces(ast, module, group, indent + 1)))
    result.push(atf_add_statement(ast, { expression: { id: namespace } }))
  }
  if (indent === 0) return result
  const depth = atf_add_depth(ast, { line: 0, column: 0, indent: indent - 1, scope: Id_none })
  for (const id of result) atf_statement_depth_set(ast, id, depth)
  return result
}
//__________________
export function functions_namespace (spec :astTF, tags :string[], owners :Map<string, string[]>, key :string, result :astTF, module :Id) :Id[] {
  return functions_namespaces(result, module, functions_declarations(spec, tags, owners, key, result, module), 0)
}
//__________________
export const functions_Sources = [functions_Spec, names_Commands]
export function functions_owned (owner :string[], key :string) :boolean {
  const [parent, child] = key.split(modules_Separator)
  if (owner[1] !== parent) return false
  const inner = (owner[2] ?? "").toLowerCase()
  if (child !== undefined) return inner === child
  return !(modules_Submodules[parent ?? ""] ?? []).includes(inner)
}
export function functions_declarations (spec :astTF, tags :string[], owners :Map<string, string[]>, key :string, ast :astTF, module :Id) :functions_Declaration[] {
  return functions_Sources.flatMap((path) => functions_declarations_from(spec, spec.data.modules.findIndex((entry) => entry.path === path), tags, owners, key, ast, module))
}
//__________________
export function functions_declarations_from (spec :astTF, source :Id, tags :string[], owners :Map<string, string[]>, key :string, ast :astTF, module :Id) :functions_Declaration[] {
  const result :functions_Declaration[]= []
  let current = source < 0 ? undefined : atf_module(spec, source).body
  while (current !== undefined) {
    const id        = current
    const statement = atf_statement(spec, id)
    current = (Object.values(statement)[0] as { next ?:Id }).next
    if (!("type" in statement)) continue
    const entry = atf_type(spec, statement.type.id)
    if (!("procedure" in entry)) continue
    if (atf_pragma_find(spec, source, atf_procedure(spec, entry.procedure.id).pragmas, object_Aliased) !== null) continue
    const original = atf_source(spec, source, (atf_procedure(spec, entry.procedure.id).name as Identifier).location as Location)
    const owner    = owners.get(original)
    if (owner === undefined || !functions_owned(owner, key)) continue
    const name = names_function(original, tags, owner)
    if (name === null) continue
    const copied  = atf_copy_statement(spec, source, ast, module, id)
    const pointer = atf_type(ast, (atf_statement(ast, copied).type as { id :Id }).id)
    if ("procedure" in pointer) atf_procedure(ast, pointer.procedure.id).name = atf_add_identifier(ast, module, name[name.length - 1] ?? "")
    result.push({ path: name.slice(1 + key.split(modules_Separator).length, -1), id: copied })
  }
  return result
}

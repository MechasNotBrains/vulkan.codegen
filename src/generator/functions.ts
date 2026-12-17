//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_module, atf_statement, atf_type, atf_procedure, atf_source,
  atf_copy_statement, atf_statement_chain, atf_add_statement, atf_add_expression_namespace, atf_add_depth, atf_statement_depth_set,
} from "@heysokam/astTF/helpers"
// @deps generator
import { modules_Paths } from "./modules"
import { names_function } from "./names"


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
  const depth = atf_add_depth(ast, { line: 0, column: 0, indent: indent - 1, scope: Number.MAX_SAFE_INTEGER })
  for (const id of result) atf_statement_depth_set(ast, id, depth)
  return result
}
//__________________
export function functions_namespace (spec :astTF, tags :string[], owners :Map<string, string[]>, key :string, result :astTF, module :Id) :Id[] {
  return functions_namespaces(result, module, functions_declarations(spec, tags, owners, key, result, module), 0)
}
//__________________
export function functions_declarations (spec :astTF, tags :string[], owners :Map<string, string[]>, key :string, ast :astTF, module :Id) :functions_Declaration[] {
  const source = spec.data.modules.findIndex((entry) => entry.path === functions_Spec)
  const result :functions_Declaration[]= []
  let current = source < 0 ? undefined : atf_module(spec, source).body
  while (current !== undefined) {
    const id        = current
    const statement = atf_statement(spec, id)
    current = (Object.values(statement)[0] as { next ?:Id }).next
    if (!("type" in statement)) continue
    const entry = atf_type(spec, statement.type.id)
    if (!("procedure" in entry)) continue
    const original = atf_source(spec, source, (atf_procedure(spec, entry.procedure.id).name as Identifier).location as Location)
    const owner    = owners.get(original)
    if (owner === undefined || owner.slice(1).join(".") !== key) continue
    const name = names_function(original, tags, owner)
    if (name === null) continue
    const copied  = atf_copy_statement(spec, source, ast, module, id)
    const pointer = atf_type(ast, (atf_statement(ast, copied).type as { id :Id }).id)
    if ("procedure" in pointer) atf_procedure(ast, pointer.procedure.id).name = atf_add_identifier(ast, module, name[name.length - 1] ?? "")
    result.push({ path: name.slice(owner.length, -1), id: copied })
  }
  return result
}

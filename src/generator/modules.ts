//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import { atf_module, atf_statement, atf_type, atf_alias, atf_procedure, atf_expression, atf_source, atf_binding } from "@heysokam/astTF/helpers"


//______________________________________
// @section Modules: Paths
//____________________________
export const modules_Paths = {
  types       : "types.atf",
  instance    : "instance.atf",
  surface     : "surface.atf",
  swapchain   : "swapchain.atf",
  device      : "device.atf",
  command     : "command.atf",
  image       : "image.atf",
  memory      : "memory.atf",
  pipeline    : "pipeline.atf",
  shader      : "shader.atf",
  descriptor  : "descriptor.atf",
  buffer      : "buffer.atf",
  attachment  : "attachment.atf",
  rendering   : "rendering.atf",
  query       : "query.atf",
  sync        : "sync.atf",
  result      : "result.atf",
  allocator   : "allocator.atf",
  application : "application.atf",
  validation  : "validation.atf",
  extensions  : "extensions.atf",
  functions   : "functions.atf",
  base        : "base.atf",
}
//__________________
export const modules_Submodules :Record<string, string[]>= {
  device     : ["physical", "logical", "queue"],
  sync       : ["semaphore", "fence", "event"],
  command    : ["pool", "buffer"],
  image      : ["view", "sampler"],
  pipeline   : ["layout", "state"],
  descriptor : ["layout", "pool", "set"],
  rendering  : ["pass"],
  query      : ["pool"],
}
export const modules_Separator = "/"
//__________________
export type modules_Key = string
export const modules_Extension = ".atf"
export function modules_path (key :modules_Key) :string {
  return (modules_Paths as Record<string, string>)[key] ?? key + modules_Extension
}
//__________________
export const modules_Base = "base"
export const modules_Owners :Record<string, modules_Key>= {
  extension : "extensions",
  layer     : "validation",
}
//__________________
export const modules_Declared :Record<string, modules_Key>= {
  Flags32     : "types",
  Flags64     : "types",
  Structure   : "types",
  Bool        : "types",
  Object      : "types",
  Size        : "types",
  Size3       : "types",
  ISize       : "types",
  ISize3      : "types",
  Area        : "types",
  clear       : "types",
  Result      : "result",
  Allocator   : "allocator",
  Application : "application",
  validation  : "validation",
  extensions  : "extensions",
}
//__________________
export const modules_Renamed :Record<string, modules_Key>= {
  Fn : "functions",
}


//______________________________________
// @section Modules: Declarations
//____________________________
export function modules_declaration (ast :astTF, id :Id) :Identifier | undefined {
  const statement = atf_statement(ast, id)
  if ("type" in statement) {
    const type = atf_type(ast, statement.type.id)
    if ("procedure" in type) return atf_procedure(ast, type.procedure.id).name as Identifier | undefined
    return (Object.values(type)[0] as { name ?:Identifier }).name
  }
  if ("alias" in statement) return atf_alias(ast, statement.alias.id).name
  if ("procedure" in statement) return atf_procedure(ast, statement.procedure.id).name as Identifier | undefined
  if ("variable" in statement) return atf_binding(ast, statement.variable.id).name as Identifier | undefined
  if (!("expression" in statement)) return undefined
  const expression = atf_expression(ast, statement.expression.id)
  return "keyword" in expression ? expression.keyword.label : undefined
}
//__________________
export function modules_body (ast :astTF, id :Id) :Id | undefined {
  const statement = atf_statement(ast, id)
  if (!("expression" in statement)) return undefined
  const expression = atf_expression(ast, statement.expression.id)
  if (!("keyword" in expression) || expression.keyword.value === undefined) return undefined
  const value = atf_expression(ast, expression.keyword.value)
  return "block" in value ? value.block.body : undefined
}
//__________________
export type modules_Member = { path :string, namespace :boolean }
export function modules_members_chain (ast :astTF, first :Id | undefined, prefix :string[]) :modules_Member[] {
  const result :modules_Member[]= []
  let current = first
  while (current !== undefined) {
    const name = modules_declaration(ast, current)
    if (name !== undefined) {
      const path = [...prefix, atf_source(ast, 0, name.location as Location)]
      result.push({ path: path.join("."), namespace: "expression" in atf_statement(ast, current) })
      result.push(...modules_members_chain(ast, modules_body(ast, current), path))
    }
    current = (Object.values(atf_statement(ast, current))[0] as { next ?:Id }).next
  }
  return result
}
//__________________
export function modules_members (ast :astTF) :modules_Member[] {
  return modules_members_chain(ast, atf_module(ast, 0).body, [])
}
//__________________
export function modules_members_submodules (members :Partial<Record<modules_Key, modules_Member[]>>) :Partial<Record<modules_Key, modules_Member[]>> {
  const result = { ...members }
  for (const [key, list] of Object.entries(members)) {
    const [parent, child] = key.split(modules_Separator)
    if (parent === undefined || child === undefined || list === undefined) continue
    result[parent] = [
      ...(result[parent] ?? []),
      { path: child, namespace: true },
      ...list.map((member) => ({ path: child + "." + member.path, namespace: member.namespace })),
    ]
  }
  return result
}
//__________________
export function modules_declarations (ast :astTF) :string[] {
  const result :string[]= []
  let current = atf_module(ast, 0).body
  while (current !== undefined) {
    const name = modules_declaration(ast, current)
    if (name !== undefined) result.push(atf_source(ast, 0, name.location as Location))
    current = (Object.values(atf_statement(ast, current))[0] as { next ?:Id }).next
  }
  return result
}


//__________________
export function modules_types (ast :astTF) :string[] {
  const result :string[]= []
  let current = atf_module(ast, 0).body
  while (current !== undefined) {
    const statement = atf_statement(ast, current)
    const name      = modules_declaration(ast, current)
    if (name !== undefined && !("expression" in statement)) result.push(atf_source(ast, 0, name.location as Location))
    current = (Object.values(statement)[0] as { next ?:Id }).next
  }
  return result
}


//______________________________________
// @section Modules: Registry
//____________________________
export function modules_registry (generated :Partial<Record<modules_Key, astTF>>) :Record<string, modules_Key> {
  const result :Record<string, modules_Key>= {}
  for (const [key, ast] of Object.entries(generated) as [modules_Key, astTF][]) {
    for (const name of modules_types(ast)) result[name] = key
  }
  for (const key of Object.keys(generated)) result[key] = key
  return { ...result, ...modules_Declared }
}

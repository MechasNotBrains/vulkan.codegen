//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_module, atf_statement, atf_binding, atf_source, atf_expression, atf_type,
  atf_copy_statement, atf_statement_chain,
} from "@heysokam/astTF/helpers"
// @deps generator
import { modules_path, type modules_Key } from "./modules"
import { names_constant } from "./names"


//______________________________________
// @section Constants: Configuration
//____________________________
export const constants_Spec = "vulkan/constants.atf"
//__________________
export function constants_each (spec :astTF, callback :(name :string, statement :Id, module :Id) => void) :void {
  const module = spec.data.modules.findIndex((entry) => entry.path === constants_Spec)
  if (module < 0) return
  let current = atf_module(spec, module).body
  while (current !== undefined) {
    const statement = atf_statement(spec, current)
    const next      = (Object.values(statement)[0] as { next ?:Id }).next
    if ("variable" in statement) {
      const name = atf_binding(spec, statement.variable.id).name as Identifier | undefined
      if (name !== undefined) callback(atf_source(spec, module, name.location as Location), current, module)
    }
    current = next
  }
}


//______________________________________
// @section Constants: Names
//____________________________
export function constants_names (spec :astTF) :Set<string> {
  const result = new Set<string>()
  constants_each(spec, (name) => result.add(name))
  return result
}


//______________________________________
// @section Constants: Declare
//____________________________
export function constants_alias (spec :astTF, module :Id, statement :Id) :string | null {
  const entry = atf_statement(spec, statement)
  if (!("variable" in entry)) return null
  const value = atf_binding(spec, entry.variable.id).value
  if (value === undefined) return null
  const expression = atf_expression(spec, value)
  if ("identifier" in expression) return atf_source(spec, module, (expression.identifier.name as Identifier).location as Location)
  if (!("type" in expression)) return null
  const type = atf_type(spec, expression.type.id)
  return "primitive" in type ? atf_source(spec, module, type.primitive.name.location as Location) : null
}
//__________________
export const constants_Omitted = ["VK_TRUE", "VK_FALSE"]
export function constants_same (spec :astTF, tags :string[], name :string, statement :Id, source :Id) :boolean {
  const alias = constants_alias(spec, source, statement)
  if (alias === null) return false
  const constant = names_constant(name, tags)
  const target   = names_constant(alias, tags)
  return target.module === constant.module && target.name === constant.name
}
//__________________
export function constants_module (spec :astTF, tags :string[], key :modules_Key, result :astTF, module :Id) :{ path :string[], id :Id }[] {
  const listed :{ path :string[], id :Id }[]= []
  constants_each(spec, (name, statement, source) => {
    if (constants_Omitted.includes(name) || constants_same(spec, tags, name, statement, source)) return
    const constant = names_constant(name, tags)
    if (constant.module !== key) return
    const copied = atf_copy_statement(spec, source, result, module, statement)
    atf_binding(result, (atf_statement(result, copied).variable as { id :Id }).id).name = atf_add_identifier(result, module, constant.name)
    listed.push({ path: constant.path ?? [], id: copied })
  })
  return listed
}
//__________________
export function constants_declare (spec :astTF, tags :string[], modules :Partial<Record<modules_Key, astTF>>, skipped :modules_Key[] = []) :Partial<Record<modules_Key, astTF>> {
  const added = new Map<modules_Key, Id[]>()
  constants_each(spec, (name, statement, source) => {
    if (constants_Omitted.includes(name) || constants_same(spec, tags, name, statement, source)) return
    const constant = names_constant(name, tags)
    if (skipped.includes(constant.module)) return
    let target = modules[constant.module]
    if (target === undefined) {
      target = atf_create()
      atf_add_module(target, { path: modules_path(constant.module), source: "" })
      modules[constant.module] = target
    }
    const copied = atf_copy_statement(spec, source, target, 0, statement)
    atf_binding(target, (atf_statement(target, copied).variable as { id :Id }).id).name = atf_add_identifier(target, 0, constant.name)
    added.set(constant.module, [...(added.get(constant.module) ?? []), copied])
  })
  for (const [key, statements] of added) {
    const target = modules[key] as astTF
    const body   = atf_module(target, 0).body
    atf_module(target, 0).body = atf_statement_chain(target, body === undefined ? statements : [...constants_chain(target, body), ...statements])
  }
  return modules
}
//__________________
export function constants_chain (ast :astTF, first :Id) :Id[] {
  const result :Id[]= []
  let current :Id | undefined = first
  while (current !== undefined) {
    result.push(current)
    current = (Object.values(atf_statement(ast, current))[0] as { next ?:Id }).next
  }
  return result
}

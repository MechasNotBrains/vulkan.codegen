//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_module, atf_statement, atf_statement_next, atf_binding, atf_procedure, atf_source,
  atf_copy_statement, atf_add_identifier, atf_statement_chain,
} from "@heysokam/astTF/helpers"
// @deps generator
import { names_define } from "../names"
import { modules_path, type modules_Key } from "../modules"
import { constants_chain } from "../constants"


//______________________________________
// @section Defines: Configuration
//____________________________
export const defines_Spec = "vulkan/defines.atf"


//______________________________________
// @section Defines: Each
//____________________________
export function defines_each (spec :astTF, callback :(name :string, statement :Id, module :Id) => void) :void {
  const module = spec.data.modules.findIndex((entry) => entry.path === defines_Spec)
  if (module < 0) return
  for (let current = atf_module(spec, module).body; current !== undefined; current = atf_statement_next(spec, current)) {
    const statement = atf_statement(spec, current)
    const name = "procedure" in statement ? atf_procedure(spec, statement.procedure.id).name : "variable" in statement ? atf_binding(spec, statement.variable.id).name : undefined
    if (name === undefined) continue
    callback(atf_source(spec, module, (name as Identifier).location as Location), current, module)
  }
}


//______________________________________
// @section Defines: Names
//____________________________
export function defines_names (spec :astTF) :Set<string> {
  const result = new Set<string>()
  defines_each(spec, (name) => result.add(name))
  return result
}


//______________________________________
// @section Defines: Declare
//____________________________
export function defines_declare (spec :astTF, tags :string[], modules :Partial<Record<modules_Key, astTF>>) :Partial<Record<modules_Key, astTF>> {
  const added = new Map<modules_Key, Id[]>()
  defines_each(spec, (name, statement, source) => {
    const define = names_define(name, tags)
    let target = modules[define.module]
    if (target === undefined) {
      target = atf_create()
      atf_add_module(target, { path: modules_path(define.module), source: "" })
      modules[define.module] = target
    }
    const copied   = atf_copy_statement(spec, source, target, 0, statement)
    const renamed  = atf_add_identifier(target, 0, define.name)
    const declared = atf_statement(target, copied)
    if ("procedure" in declared) atf_procedure(target, declared.procedure.id).name = renamed
    if ("variable" in declared) atf_binding(target, declared.variable.id).name = renamed
    added.set(define.module, [...(added.get(define.module) ?? []), copied])
  })
  for (const [key, statements] of added) {
    const target = modules[key] as astTF
    const body   = atf_module(target, 0).body
    atf_module(target, 0).body = atf_statement_chain(target, body === undefined ? statements : [...constants_chain(target, body), ...statements])
  }
  return modules
}

//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_module, atf_statement, atf_binding, atf_source,
  atf_copy_statement, atf_statement_chain,
} from "@heysokam/astTF/helpers"
// @deps generator
import { modules_Paths } from "./modules"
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
export function constants_declare (spec :astTF, tags :string[], modules :Partial<Record<keyof typeof modules_Paths, astTF>>) :Partial<Record<keyof typeof modules_Paths, astTF>> {
  const added = new Map<keyof typeof modules_Paths, Id[]>()
  constants_each(spec, (name, statement, source) => {
    const constant = names_constant(name, tags)
    let target = modules[constant.module]
    if (target === undefined) {
      target = atf_create()
      atf_add_module(target, { path: modules_Paths[constant.module], source: "" })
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

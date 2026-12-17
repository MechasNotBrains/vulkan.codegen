//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id } from "@heysokam/astTF"
import {
  atf_source, atf_type, atf_pragma, atf_expression, atf_statement, atf_module,
  atf_add_identifier, atf_add_type_primitive, atf_add_link,
  atf_add_expression_literal, atf_add_binding, atf_add_statement, atf_pragma_find,
} from "@heysokam/astTF/helpers"


//______________________________________
// @section Handles: Configuration
//____________________________
export const handles_Backing = { dispatchable: "usize", other: "u64" }
export const handles_Integer = 0


//______________________________________
// @section Handles: Helpers
//____________________________
export function handles_dispatchable (ast :astTF, module :Id, pragma :Id) :boolean {
  const value = atf_pragma(ast, pragma).value
  if (value === undefined) return false
  const entry = atf_expression(ast, value)
  return "literal" in entry && atf_source(ast, module, entry.literal.value) === "true"
}
//__________________
export function handles_field (ast :astTF, module :Id, name :string, value :Id | undefined, next :Id | undefined) :Id {
  const binding = atf_add_binding(ast, { name: atf_add_identifier(ast, module, name), value, field: true })
  return atf_add_statement(ast, { variable: { id: binding, next } })
}
//__________________
export function handles_next (ast :astTF, id :Id) :Id | undefined {
  return (Object.values(atf_statement(ast, id))[0] as { next ?:Id } | undefined)?.next
}


//______________________________________
// @section Handles: Convert
//____________________________
export function handles_enum (ast :astTF, module :Id, id :Id, dispatchable :boolean) :void {
  const entry = atf_type(ast, id)
  if (!("alias" in entry)) return
  const backing = atf_add_type_primitive(ast, module, dispatchable ? handles_Backing.dispatchable : handles_Backing.other)
  const link    = atf_add_link(ast, { type: backing })
  const open    = handles_field(ast, module, "_", undefined, undefined)
  const first   = handles_field(ast, module, "Null", atf_add_expression_literal(ast, module, handles_Integer, "0"), open)
  ast.data.types[id] = { object: {
    name    : entry.alias.name,
    keyword : atf_add_identifier(ast, module, "enum"),
    link    : { start: link, end: link },
    fields  : first,
    pragmas : entry.alias.pragmas,
  }}
}
//__________________
export function handles_convert (ast :astTF) :string[] {
  const result :string[]= []
  for (let module = 0; module < ast.data.modules.length; module++) {
    let previous :Id | null = null
    let current  = atf_module(ast, module).body
    while (current !== undefined) {
      const statement = atf_statement(ast, current)
      const next      = handles_next(ast, current)
      if ("type" in statement) {
        const entry = atf_type(ast, statement.type.id)
        if ("object" in entry && atf_pragma_find(ast, module, entry.object.pragmas, "opaque") !== null) {
          if (previous === null) atf_module(ast, module).body = next
          else (Object.values(atf_statement(ast, previous))[0] as { next ?:Id }).next = next
          current = next
          continue
        }
        if ("alias" in entry) {
          const pragma = atf_pragma_find(ast, module, entry.alias.pragmas, "dispatchable")
          if (pragma !== null) {
            result.push(atf_source(ast, module, entry.alias.name.location))
            handles_enum(ast, module, statement.type.id, handles_dispatchable(ast, module, pragma))
          }
        }
      }
      previous = current
      current  = next
    }
  }
  return result
}

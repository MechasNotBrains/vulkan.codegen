//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_module, atf_statement, atf_binding, atf_expression, atf_type, atf_pragma, atf_pragma_find, atf_source,
  atf_add_identifier, atf_add_binding, atf_add_statement, atf_add_type, atf_add_expression, atf_add_expression_identifier,
  atf_add_expression_type, atf_add_expression_literal, atf_statement_chain, atf_add_link, atf_add_type_primitive,
} from "@heysokam/astTF/helpers"
// @deps generator
import { names_Subject, names_enum_value } from "../names"
import { declare_Backing } from "./declare"


//______________________________________
// @section Flags: Configuration
//____________________________
export const flags_Flag     = "Flag"
export const flags_Flags    = "Flags"
export const flags_Bits     = "FlagBits"
export const flags_Bitpos   = "bitpos"
export const flags_Bitwidth = "bitwidth"
export const flags_Width    = { 32: "Flags32", 64: "Flags64" }
export const flags_Integer  = 0



//______________________________________
// @section Flags: Values
//____________________________
type flags_Entry = { name :string, bitpos :string }
//__________________
export function flags_values (spec :astTF, bits :string, tags :string[]) :flags_Entry[] {
  const result :flags_Entry[]= []
  for (let module = 0; module < spec.data.modules.length; module++) {
    let current = atf_module(spec, module).body
    while (current !== undefined) {
      const statement = atf_statement(spec, current)
      current = (Object.values(statement)[0] as { next ?:Id } | undefined)?.next
      if (!("variable" in statement)) continue
      const binding = atf_binding(spec, statement.variable.id)
      if (binding.dataType === undefined || binding.name === undefined || binding.pragmas === undefined) continue
      const expression = atf_expression(spec, binding.dataType)
      if (!("type" in expression)) continue
      const entry = atf_type(spec, expression.type.id)
      if (!("primitive" in entry) || atf_source(spec, module, entry.primitive.name.location as Location) !== bits) continue
      const bitpos = atf_pragma_find(spec, module, binding.pragmas, flags_Bitpos)
      const value  = bitpos === null ? undefined : atf_pragma(spec, bitpos).value
      if (value === undefined) continue
      const literal = atf_expression(spec, value)
      if (!("literal" in literal)) continue
      result.push({
        name   : names_enum_value(atf_source(spec, module, (binding.name as Identifier).location as Location), bits, tags),
        bitpos : atf_source(spec, module, literal.literal.value as Location),
      })
    }
  }
  return result
}


//______________________________________
// @section Flags: Declarations
//____________________________
export function flags_enum (ast :astTF, module :Id, entries :flags_Entry[]) :Id {
  const fields = entries.map((entry) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
    name  : atf_add_identifier(ast, module, entry.name),
    value : atf_add_expression_literal(ast, module, flags_Integer, entry.bitpos),
    field : true,
  }) } }))
  const link = atf_add_link(ast, { type: atf_add_type_primitive(ast, module, declare_Backing) })
  return atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: {
    name    : atf_add_identifier(ast, module, flags_Flag),
    keyword : atf_add_identifier(ast, module, "enum"),
    fields  : fields.length === 0 ? undefined : atf_statement_chain(ast, fields),
    link    : { start: link, end: link },
  } }) } })
}
//__________________
export function flags_set (ast :astTF, module :Id, generic :string) :Id {
  const flag    = atf_add_expression_identifier(ast, module, flags_Flag)
  const set     = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, generic), instantiation: flag } })
  const target  = atf_add_expression(ast, { affix: {
    left     : atf_add_expression_identifier(ast, module, names_Subject),
    operator : { name: atf_add_identifier(ast, module, ".") },
    right    : atf_add_expression_type(ast, set),
  } })
  return atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, flags_Flags), target } }) } })
}


//______________________________________
// @section Flags: Entry Point
//____________________________
export function flags_create (spec :astTF, specModule :Id, flagsType :Id, tags :string[], result :astTF, module :Id) :Id[] {
  const alias   = atf_type(spec, flagsType)
  const name    = "alias" in alias ? atf_source(spec, specModule, alias.alias.name.location as Location) : ""
  const pragmas = "alias" in alias ? alias.alias.pragmas : undefined
  const wide    = pragmas !== undefined && atf_pragma_find(spec, specModule, pragmas, flags_Bitwidth) !== null
  const bits    = name.replace(/Flags$/, flags_Bits)
  return [
    flags_enum(result, module, flags_values(spec, bits, tags)),
    flags_set(result, module, wide ? flags_Width[64] : flags_Width[32]),
  ]
}

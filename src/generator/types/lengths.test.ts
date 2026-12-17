//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_add_type, atf_add_expression_type, atf_add_expression,
  atf_add_expression_identifier, atf_add_binding, atf_add_statement, atf_add_pragma, atf_statement_chain,
  atf_module, atf_type, atf_pragma_find, atf_expression,
} from "@heysokam/astTF/helpers"
// @deps generator
import { lengths_convert } from "./lengths"


//______________________________________
// @section Helpers
//____________________________
function ast_create (length :boolean, optional :boolean) :{ ast :astTF, pointer :Id, binding :Id } {
  const ast     = atf_create()
  const module  = atf_add_module(ast, { path: "test.atf", source: "" })
  const count   = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "u32"), optional } })
  const counter = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "count"), dataType: atf_add_expression_type(ast, count), field: true })
  const target  = atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "u8") } }))
  const pointer = atf_add_type(ast, { ptr: { target } })
  const entry   = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "name"), value: atf_add_expression_identifier(ast, module, "count") })
  const value   = atf_add_expression(ast, { object: { fields: entry } })
  const binding = atf_add_binding(ast, {
    name     : atf_add_identifier(ast, module, "values"),
    dataType : atf_add_expression_type(ast, pointer),
    field    : true,
    pragmas  : length ? atf_add_pragma(ast, { key: atf_add_expression_identifier(ast, module, "length"), value }) : undefined,
  })
  const fields  = atf_statement_chain(ast, [atf_add_statement(ast, { variable: { id: counter } }), atf_add_statement(ast, { variable: { id: binding } })])
  const object  = atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "Thing"), keyword: atf_add_identifier(ast, module, "struct"), fields } })
  atf_module(ast, module).body = atf_add_statement(ast, { type: { id: object } })
  return { ast, pointer, binding }
}
//__________________
function many (ast :astTF, pointer :Id) :boolean {
  const pragmas = (atf_type(ast, pointer).ptr as { pragmas ?:Id }).pragmas
  return pragmas !== undefined && atf_pragma_find(ast, 0, pragmas, "many") !== null
}
//__________________
function optional (ast :astTF, pointer :Id) :boolean {
  return (atf_type(ast, pointer).ptr as { optional ?:boolean }).optional === true
}


//______________________________________
// @section Lengths: Convert
//____________________________
describe("mvulkan.generator.types.lengths | convert", () => {
  it("must mark the pointer of a binding with a length as pointing to many", () => {
    const { ast, pointer } = ast_create(true, false)
    lengths_convert(ast)
    expect(many(ast, pointer)).toBe(true)
  })

  it("must not mark the pointer of a binding without a length", () => {
    const { ast, pointer } = ast_create(false, false)
    lengths_convert(ast)
    expect(many(ast, pointer)).toBe(false)
  })

  it("must make the pointer optional when its length is a sibling with an optional type", () => {
    const { ast, pointer } = ast_create(true, true)
    lengths_convert(ast)
    expect(optional(ast, pointer)).toBe(true)
  })

  it("must give a field with an optional pointer the nil default value", () => {
    const { ast, binding } = ast_create(true, true)
    lengths_convert(ast)
    const value = ast.data.bindings[binding]?.value
    expect(value === undefined ? null : (atf_expression(ast, value).literal as { kind :number }).kind).toBe(5)
  })

  it("must not make the pointer optional when its length is a sibling with a required type", () => {
    const { ast, pointer } = ast_create(true, false)
    lengths_convert(ast)
    expect(optional(ast, pointer)).toBe(false)
  })
})

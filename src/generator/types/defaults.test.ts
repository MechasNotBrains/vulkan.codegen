//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_add_type, atf_add_expression_type, atf_add_expression_identifier,
  atf_add_binding, atf_add_statement, atf_add_link, atf_statement_chain, atf_module, atf_expression, atf_source,
} from "@heysokam/astTF/helpers"
// @deps generator
import { defaults_convert } from "./defaults"


//______________________________________
// @section Helpers
//____________________________
function ast_create (typename :string, field :boolean) :astTF {
  const ast     = atf_create()
  const module  = atf_add_module(ast, { path: "test.atf", source: "" })
  const u32     = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "u32") } })
  const flags   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "VkFlags"), target: atf_add_expression_type(ast, u32) } }) } })
  const create  = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "VkCreateFlags"), target: atf_add_expression_identifier(ast, module, "VkFlags") } }) } })
  const like    = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "VkFlagsLike"), target: atf_add_expression_type(ast, u32) } }) } })
  const backing = atf_add_link(ast, { type: atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "usize") } }) })
  const handle  = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkThing"), keyword: atf_add_identifier(ast, module, "enum"), link: { start: backing, end: backing } } }) } })
  const used    = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, typename), optional: true } })
  const binding = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "value"), dataType: atf_add_expression_type(ast, used), field })
  const user    = atf_add_statement(ast, { variable: { id: binding } })
  atf_module(ast, module).body = atf_statement_chain(ast, [flags, create, like, handle, user])
  return ast
}
//__________________
function value (ast :astTF) :string | null {
  const binding = ast.data.bindings[ast.data.bindings.length - 1]
  if (binding?.value === undefined) return null
  const entry = atf_expression(ast, binding.value)
  if ("literal" in entry) return atf_source(ast, 0, entry.literal.value as Location)
  const affix = entry.affix as { operator :{ name :{ location :Location } }, right :Id }
  const right = atf_expression(ast, affix.right).identifier as { name :{ location :Location } }
  return atf_source(ast, 0, affix.operator.name.location) + atf_source(ast, 0, right.name.location)
}


//______________________________________
// @section Defaults: Convert
//____________________________
describe("mvulkan.generator.types.defaults | convert", () => {
  it("must give a nullable integer field the default value 0", () => {
    const ast = ast_create("u32", true)
    defaults_convert(ast)
    expect(value(ast)).toBe("0")
  })

  it("must give a nullable field of an alias that resolves to an integer the default value 0", () => {
    const ast = ast_create("VkFlagsLike", true)
    defaults_convert(ast)
    expect(value(ast)).toBe("0")
  })

  it("must give a nullable flags field the default value .none", () => {
    const ast = ast_create("VkCreateFlags", true)
    defaults_convert(ast)
    expect(value(ast)).toBe(".none")
  })

  it("must give a nullable handle field the default value .Null", () => {
    const ast = ast_create("VkThing", true)
    defaults_convert(ast)
    expect(value(ast)).toBe(".Null")
  })

  it("must not give a default value to a binding that is not a field", () => {
    const ast = ast_create("u32", false)
    defaults_convert(ast)
    expect(value(ast)).toBeNull()
  })
})

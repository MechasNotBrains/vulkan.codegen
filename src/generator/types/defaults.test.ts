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
import { defaults_convert, defaults_unions } from "./defaults"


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

  it("must not give a default value to the fields of a union", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const used   = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "u32"), optional: true } })
    const field  = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "value"), dataType: atf_add_expression_type(ast, used), field: true }) } })
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkData"), keyword: atf_add_identifier(ast, module, "union"), fields: field } }) } })
    defaults_convert(ast)
    expect(value(ast)).toBeNull()
  })

  it("must remove the default value of a union field that the spec gives one", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const used   = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "u32"), optional: true } })
    const field  = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "value"), dataType: atf_add_expression_type(ast, used), field: true, value: atf_add_expression_identifier(ast, module, "nil") }) } })
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkData"), keyword: atf_add_identifier(ast, module, "union"), fields: field } }) } })
    defaults_convert(ast)
    expect(value(ast)).toBeNull()
  })

  it("must list the field bindings of every union", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const inner  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "value"), field: true })
    const other  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "other"), field: true })
    const union  = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkData"), keyword: atf_add_identifier(ast, module, "union"), fields: atf_add_statement(ast, { variable: { id: inner } }) } }) } })
    const struct = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkInfo"), keyword: atf_add_identifier(ast, module, "struct"), fields: atf_add_statement(ast, { variable: { id: other } }) } }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, [union, struct])
    expect([...defaults_unions(ast)]).toEqual([inner])
  })

  it("must give 0 to a nullable alias of an integer", () => {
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

  it("must give a nullable Bool field the empty object", () => {
    const ast = ast_create("VkBool32", true)
    defaults_convert(ast)
    const binding = ast.data.bindings[ast.data.bindings.length - 1]
    const entry   = atf_expression(ast, binding?.value as Id) as { call ?:{ name :Id, arguments ?:Id } }
    expect(entry.call?.arguments).toBeUndefined()
    expect(atf_source(ast, 0, (atf_expression(ast, entry.call?.name as Id).identifier as { name :{ location :Location } }).name.location)).toBe("_")
  })

  it("must give the Bool and listed struct fields of a listed struct the empty object as their default", () => {
    const ast      = atf_create()
    const module   = atf_add_module(ast, { path: "test.atf", source: "" })
    const enabled  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "enabled"), dataType: atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "VkBool32") } })), field: true })
    const features = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkPhysicalDeviceFeatures"), fields: atf_add_statement(ast, { variable: { id: enabled } }) } }) } })
    const nested   = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "features"), dataType: atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "VkPhysicalDeviceFeatures") } })), field: true })
    const chain    = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkPhysicalDeviceFeatures2"), fields: atf_add_statement(ast, { variable: { id: nested } }) } }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, [features, chain])
    defaults_convert(ast)
    for (const id of [enabled, nested]) {
      const entry = atf_expression(ast, ast.data.bindings[id]?.value as Id)
      expect("call" in entry).toBe(true)
      expect((entry as { call :{ arguments ?:Id } }).call.arguments).toBeUndefined()
    }
  })

  it("must not give a default value to the Bool fields of a struct that is not listed", () => {
    const ast     = atf_create()
    const module  = atf_add_module(ast, { path: "test.atf", source: "" })
    const enabled = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "enabled"), dataType: atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "VkBool32") } })), field: true })
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkGizmoInfo"), fields: atf_add_statement(ast, { variable: { id: enabled } }) } }) } })
    defaults_convert(ast)
    expect(ast.data.bindings[enabled]?.value).toBeUndefined()
  })

  it("must not give a default value to a binding that is not a field", () => {
    const ast = ast_create("u32", false)
    defaults_convert(ast)
    expect(value(ast)).toBeNull()
  })
})

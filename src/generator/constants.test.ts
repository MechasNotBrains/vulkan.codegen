//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_binding, atf_add_identifier, atf_add_expression_literal, atf_add_expression_identifier,
  atf_statement_chain, atf_module,
} from "@heysokam/astTF/helpers"
// @deps generator
import { constants_names, constants_declare, constants_module, constants_alias, constants_Spec } from "./constants"
import { modules_declarations, modules_Paths } from "./modules"


//______________________________________
// @section Helpers
//____________________________
const Tags = ["EXT"]
//__________________
function spec_create () :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: constants_Spec, source: "" })
  const value  = (name :string, literal :string) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
    name  : atf_add_identifier(ast, module, name),
    value : atf_add_expression_literal(ast, module, 0, literal),
  }) } })
  atf_module(ast, module).body = atf_statement_chain(ast, [value("VK_WOBBLE_SIZE_EXT", "4"), value("VK_RESULT_SPIN_COUNT", "2")])
  return ast
}


//______________________________________
// @section Constants
//____________________________
describe("mvulkan.generator | constants", () => {
  it("must list every constant name", () => {
    expect([...constants_names(spec_create())]).toEqual(["VK_WOBBLE_SIZE_EXT", "VK_RESULT_SPIN_COUNT"])
  })

  it("must send each constant to its module with its new name", () => {
    const modules = constants_declare(spec_create(), Tags, {})
    expect(modules_declarations(modules.base as astTF)).toEqual(["wobble_size"])
    expect(modules_declarations(modules.result as astTF)).toEqual(["spin_count"])
  })

  it("must give the constant that an alias points to", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: constants_Spec, source: "" })
    const statement = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE_EXT"), value: atf_add_expression_identifier(ast, module, "VK_WOBBLE_SIZE") }) } })
    expect(constants_alias(ast, module, statement)).toBe("VK_WOBBLE_SIZE")
  })

  it("must give no alias for a literal value", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: constants_Spec, source: "" })
    const statement = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE"), value: atf_add_expression_literal(ast, module, 0, "4") }) } })
    expect(constants_alias(ast, module, statement)).toBeNull()
  })

  it("must skip an alias that gets the same new name", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: constants_Spec, source: "" })
    atf_module(ast, module).body = atf_statement_chain(ast, [
      atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE"), value: atf_add_expression_literal(ast, module, 0, "4") }) } }),
      atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE_EXT"), value: atf_add_expression_identifier(ast, module, "VK_WOBBLE_SIZE") }) } }),
    ])
    expect(modules_declarations(constants_declare(ast, Tags, {}).base as astTF)).toEqual(["wobble_size"])
  })

  it("must keep two different constants that get the same new name", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: constants_Spec, source: "" })
    atf_module(ast, module).body = atf_statement_chain(ast, [
      atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE"), value: atf_add_expression_literal(ast, module, 0, "4") }) } }),
      atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE_EXT"), value: atf_add_expression_literal(ast, module, 0, "8") }) } }),
    ])
    expect(modules_declarations(constants_declare(ast, Tags, {}).base as astTF)).toEqual(["wobble_size", "wobble_size"])
  })

  it("must leave the constants of a skipped module out", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: constants_Spec, source: "" })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_QUEUE_FAMILY_IGNORED"), value: atf_add_expression_literal(ast, module, 0, "4294967295") }) } })
    expect(constants_declare(ast, Tags, {}, ["device/queue"])["device/queue"]).toBeUndefined()
  })

  it("must give the constants of a module with their namespace path", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: constants_Spec, source: "" })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_QUEUE_FAMILY_IGNORED"), value: atf_add_expression_literal(ast, module, 0, "4294967295") }) } })
    const result = atf_create()
    const target = atf_add_module(result, { path: "device/queue.atf", source: "" })
    const listed = constants_module(ast, Tags, "device/queue", result, target)
    expect(listed.map((entry) => entry.path)).toEqual([["family"]])
    atf_module(result, target).body = listed[0]?.id
    expect(modules_declarations(result)).toEqual(["Ignored"])
  })

  it("must create a missing module and add to an existing one", () => {
    const existing = atf_create()
    atf_add_module(existing, { path: modules_Paths.result, source: "" })
    const modules = constants_declare(spec_create(), Tags, { result: existing })
    expect(modules.result).toBe(existing)
    expect(atf_module(modules.base as astTF, 0).path).toBe(modules_Paths.base)
  })
})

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
import { constants_names, constants_declare, constants_alias, constants_Spec } from "./constants"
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
  it("must list the name of every constant of the spec", () => {
    expect([...constants_names(spec_create())]).toEqual(["VK_WOBBLE_SIZE_EXT", "VK_RESULT_SPIN_COUNT"])
  })

  it("must declare every constant in the module it belongs to, under its new name", () => {
    const modules = constants_declare(spec_create(), Tags, {})
    expect(modules_declarations(modules.base as astTF)).toEqual(["wobble_size"])
    expect(modules_declarations(modules.result as astTF)).toEqual(["spin_count"])
  })

  it("must give the name of the constant that the value of a constant aliases", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: constants_Spec, source: "" })
    const statement = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE_EXT"), value: atf_add_expression_identifier(ast, module, "VK_WOBBLE_SIZE") }) } })
    expect(constants_alias(ast, module, statement)).toBe("VK_WOBBLE_SIZE")
  })

  it("must give no alias for a constant with a literal value", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: constants_Spec, source: "" })
    const statement = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE"), value: atf_add_expression_literal(ast, module, 0, "4") }) } })
    expect(constants_alias(ast, module, statement)).toBeNull()
  })

  it("must leave out a constant that aliases another constant with the same new name", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: constants_Spec, source: "" })
    atf_module(ast, module).body = atf_statement_chain(ast, [
      atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE"), value: atf_add_expression_literal(ast, module, 0, "4") }) } }),
      atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE_EXT"), value: atf_add_expression_identifier(ast, module, "VK_WOBBLE_SIZE") }) } }),
    ])
    expect(modules_declarations(constants_declare(ast, Tags, {}).base as astTF)).toEqual(["wobble_size"])
  })

  it("must keep a constant that gets the same new name as another constant without aliasing it", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: constants_Spec, source: "" })
    atf_module(ast, module).body = atf_statement_chain(ast, [
      atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE"), value: atf_add_expression_literal(ast, module, 0, "4") }) } }),
      atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "VK_WOBBLE_SIZE_EXT"), value: atf_add_expression_literal(ast, module, 0, "8") }) } }),
    ])
    expect(modules_declarations(constants_declare(ast, Tags, {}).base as astTF)).toEqual(["wobble_size", "wobble_size"])
  })

  it("must create a module that does not exist yet at its path, and add to one that exists", () => {
    const existing = atf_create()
    atf_add_module(existing, { path: modules_Paths.result, source: "" })
    const modules = constants_declare(spec_create(), Tags, { result: existing })
    expect(modules.result).toBe(existing)
    expect(atf_module(modules.base as astTF, 0).path).toBe(modules_Paths.base)
  })
})

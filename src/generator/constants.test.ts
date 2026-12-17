//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_binding, atf_add_identifier, atf_add_expression_literal,
  atf_statement_chain, atf_module,
} from "@heysokam/astTF/helpers"
// @deps generator
import { constants_names, constants_declare, constants_Spec } from "./constants"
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

  it("must create a module that does not exist yet at its path, and add to one that exists", () => {
    const existing = atf_create()
    atf_add_module(existing, { path: modules_Paths.result, source: "" })
    const modules = constants_declare(spec_create(), Tags, { result: existing })
    expect(modules.result).toBe(existing)
    expect(atf_module(modules.base as astTF, 0).path).toBe(modules_Paths.base)
  })
})

//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_binding, atf_add_identifier, atf_add_procedure, atf_add_type,
  atf_add_expression_type, atf_add_expression_type_primitive, atf_module, atf_add_pragma, atf_add_expression_identifier,
} from "@heysokam/astTF/helpers"
// @deps generator
import { nullable_convert, nullable_Symbols, nullable_Return } from "./nullable"
import { tests_rendered } from "../tests"


//______________________________________
// @section Helpers
//____________________________
function module_create () :astTF {
  const ast      = atf_create()
  const module   = atf_add_module(ast, { path: "test.atf", source: "" })
  const pointer  = atf_add_expression_type(ast, atf_add_type(ast, { ptr: { target: atf_add_expression_type_primitive(ast, module, "Spin") } }))
  const argument = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "pSpin"), dataType: pointer })
  atf_module(ast, module).body = atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, {
    name       : atf_add_identifier(ast, module, "vkGizmo"),
    arguments  : argument,
    returnType : atf_add_expression_type_primitive(ast, module, "Turn"),
    impure     : true,
  }) } })
  return ast
}


//______________________________________
// @section Nullable: Convert
//____________________________
describe("mvulkan.generator.types | nullable convert", () => {
  it("must make a listed argument nullable", () => {
    nullable_Symbols.vkGizmo = ["pSpin"]
    const ast = module_create()
    nullable_convert(ast)
    delete nullable_Symbols.vkGizmo
    expect(tests_rendered(ast)).toContain("pSpin :?ptr Spin")
  })

  it("must make a listed return nullable", () => {
    nullable_Symbols.vkGizmo = [nullable_Return]
    const ast = module_create()
    nullable_convert(ast)
    delete nullable_Symbols.vkGizmo
    expect(tests_rendered(ast)).toContain(":?Turn")
  })

  it("must leave symbols that are not listed as they are", () => {
    const ast = module_create()
    nullable_convert(ast)
    const code = tests_rendered(ast)
    expect(code).toContain("pSpin :ptr Spin")
    expect(code).not.toContain("?Turn")
  })

  it("must make a noautovalidity pointer field nullable with the default nil", () => {
    const ast     = atf_create()
    const module  = atf_add_module(ast, { path: "test.atf", source: "" })
    const target  = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "Spin") } })
    const pointer = atf_add_type(ast, { ptr: { target: atf_add_expression_type(ast, target) } })
    const pragma  = atf_add_pragma(ast, { key: atf_add_expression_identifier(ast, module, "noautovalidity"), value: atf_add_expression_identifier(ast, module, "true") })
    const field   = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "pSpin"), dataType: atf_add_expression_type(ast, pointer), field: true, pragmas: pragma }) } })
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "Gizmo"), keyword: atf_add_identifier(ast, module, "struct"), fields: field } }) } })
    nullable_convert(ast)
    expect(tests_rendered(ast)).toContain(":?ptr Spin= nil\n")
  })

  it("must leave a noautovalidity field that is not a pointer as it is", () => {
    const ast     = atf_create()
    const module  = atf_add_module(ast, { path: "test.atf", source: "" })
    const pragma  = atf_add_pragma(ast, { key: atf_add_expression_identifier(ast, module, "noautovalidity"), value: atf_add_expression_identifier(ast, module, "true") })
    const field   = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "count"), dataType: atf_add_expression_type_primitive(ast, module, "u32"), field: true, pragmas: pragma }) } })
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "Gizmo"), keyword: atf_add_identifier(ast, module, "struct"), fields: field } }) } })
    nullable_convert(ast)
    const code = tests_rendered(ast)
    expect(code).toContain(":u32\n")
    expect(code).not.toContain("?u32")
  })

  it("must make the user data of the debug callback and the return of vkGetInstanceProcAddr nullable", () => {
    expect(nullable_Symbols.PFN_vkDebugUtilsMessengerCallbackEXT).toEqual(["pUserData"])
    expect(nullable_Symbols.vkGetInstanceProcAddr).toEqual([nullable_Return])
  })
})

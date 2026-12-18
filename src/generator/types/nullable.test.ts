//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_binding, atf_add_identifier, atf_add_procedure, atf_add_type,
  atf_add_expression_type, atf_add_expression_type_primitive, atf_module,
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

  it("must make the user data of the debug callback and the return of vkGetInstanceProcAddr nullable", () => {
    expect(nullable_Symbols.PFN_vkDebugUtilsMessengerCallbackEXT).toEqual(["pUserData"])
    expect(nullable_Symbols.vkGetInstanceProcAddr).toEqual([nullable_Return])
  })
})

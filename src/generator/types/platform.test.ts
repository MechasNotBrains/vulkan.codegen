//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_binding, atf_add_identifier,
  atf_add_expression_type_primitive, atf_statement_chain, atf_module,
} from "@heysokam/astTF/helpers"
// @deps generator
import { platform_used, platform_declare, platform_Types, platform_Pointer } from "./platform"
import { tests_rendered } from "../tests"


//______________________________________
// @section Helpers
//____________________________
function module_create (types :string[]) :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
  atf_module(ast, module).body = atf_statement_chain(ast, types.map((type, index) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
    name     : atf_add_identifier(ast, module, `value${index}`),
    dataType : atf_add_expression_type_primitive(ast, module, type),
  }) } })))
  return ast
}


//______________________________________
// @section Platform: Used
//____________________________
describe("mvulkan.generator.types | platform used", () => {
  it("lists each platform type a module uses once", () => {
    expect(platform_used(module_create(["Display", "u32", "VisualID", "Display"]), 0)).toEqual(["Display", "VisualID"])
  })

  it("lists nothing for a module that uses no platform types", () => {
    expect(platform_used(module_create(["u32"]), 0)).toEqual([])
  })
})


//______________________________________
// @section Platform: Declare
//____________________________
describe("mvulkan.generator.types | platform declare", () => {
  it("declares an opaque platform type as an opaque object", () => {
    const ast = module_create(["Display"])
    platform_declare(ast, 0)
    expect(tests_rendered(ast)).toContain("type Display {.opaque.}= object")
  })

  it("declares a sized platform type as an alias of its type", () => {
    const ast = module_create(["VisualID"])
    platform_declare(ast, 0)
    expect(tests_rendered(ast)).toContain("type VisualID = c_uint")
  })

  it("declares the win32 HANDLE as a pointer to any", () => {
    const ast = module_create(["HANDLE"])
    platform_declare(ast, 0)
    expect(tests_rendered(ast)).toContain("type HANDLE = ptr any")
  })

  it("declares a pointer platform type as a pointer to any", () => {
    const ast = module_create(["HMONITOR"])
    platform_declare(ast, 0)
    expect(tests_rendered(ast)).toContain("type HMONITOR = ptr any")
  })

  it("declares only the platform types the module uses", () => {
    const ast = module_create(["Display"])
    platform_declare(ast, 0)
    expect(tests_rendered(ast)).not.toContain("wl_display")
  })

  it("has the platform types of vulkan-zig", () => {
    expect(platform_Types.Display).toBeNull()
    expect(platform_Types.VisualID).toBe("c_uint")
    expect(platform_Types.xcb_visualid_t).toBe("u32")
    expect(platform_Types.HMONITOR).toBe(platform_Pointer)
    expect(platform_Types.OHNativeWindow).toBeNull()
  })

  it("has the platform buffer types as opaque types", () => {
    expect(platform_Types.AHardwareBuffer).toBeNull()
    expect(platform_Types.OH_NativeBuffer).toBeNull()
  })
})

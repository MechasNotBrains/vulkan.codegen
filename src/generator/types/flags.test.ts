//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import { atf_create, atf_add_module, atf_module } from "@heysokam/astTF/helpers"
// @deps generator
import { flags_bits, flags_set, flags_enum } from "./flags"
import { tests_rendered } from "../tests"


//______________________________________
// @section Helpers
//____________________________
const Tags = ["KHR", "EXT"]


//______________________________________
// @section Flags: Bits
//____________________________
describe("mvulkan.generator.types | flags enum", () => {
  it("must declare a Flag enum with every given bit as its value", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = flags_enum(ast, module, [{ name: "spin", bitpos: "0" }])
    expect(tests_rendered(ast)).toContain("type Flag {.backing:i32.}= enum\n  spin = 0\n")
  })

  it("must declare a Flag enum without bits as an open enum", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = flags_enum(ast, module, [])
    expect(tests_rendered(ast)).toContain("type Flag {.backing:i32.}= enum\n  _\n")
  })
})


describe("mvulkan.generator.types | flags set", () => {
  it("must use the local Flag enum when there is no path", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = flags_set(ast, module, "Flags32")
    expect(tests_rendered(ast)).toContain("type Flags = vk.Flags32[Flag]\n")
  })

  it("must use the Flag enum at the given path", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = flags_set(ast, module, "Flags32", ["vk", "gizmo", "spin"])
    expect(tests_rendered(ast)).toContain("type Flags = vk.Flags32[vk.gizmo.spin.Flag]\n")
  })
})


describe("mvulkan.generator.types | flags bits", () => {
  it("must name the bits type of a flags type", () => {
    expect(flags_bits("VkGizmoSpinFlags", Tags)).toBe("VkGizmoSpinFlagBits")
  })

  it("must put the vendor tag after Bits", () => {
    expect(flags_bits("VkGizmoSpinFlagsEXT", Tags)).toBe("VkGizmoSpinFlagBitsEXT")
  })
})

//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import {
  atf_create, atf_add_module, atf_module, atf_add_statement, atf_add_binding, atf_add_identifier, atf_add_type, atf_add_expression_type,
  atf_add_pragma, atf_add_expression_identifier, atf_add_expression_literal, atf_statement_chain,
} from "@heysokam/astTF/helpers"
// @deps generator
import { flags_bits, flags_set, flags_enum, flags_masks, flags_mask_bits, flags_member } from "./flags"
import { names_enum_value } from "../names"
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


describe("mvulkan.generator.types | flags masks", () => {
  it("must declare the masks inside the Flag enum, after its bits", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = flags_enum(ast, module, [{ name: "spin", bitpos: "0" }, { name: "wobble", bitpos: "1" }], "", "Flag", [{ name: "all", value: "0x00000003" }], "Flags")
    expect(tests_rendered(ast)).toContain("type Flag {.backing:i32.}= enum\n  spin = 0,\n  wobble = 1\n  const all :Flags= .create([.spin, .wobble])\n")
  })

  it("must declare a zero mask as the empty set", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = flags_enum(ast, module, [{ name: "spin", bitpos: "0" }], "", "Flag", [{ name: "none", value: "0" }], "Flags")
    expect(tests_rendered(ast)).toContain("  const none :Flags= .none\n")
  })

  it("must split a mask into the names of its bits", () => {
    const entries = [{ name: "spin", bitpos: "0" }, { name: "wobble", bitpos: "1" }, { name: "turn", bitpos: "4" }]
    expect(flags_mask_bits({ name: "all", value: "0x00000013" }, entries)).toEqual(["spin", "wobble", "turn"])
    expect(flags_mask_bits({ name: "some", value: "0x00000002" }, entries)).toEqual(["wobble"])
  })

  it("must write a member as a dot and its name", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = atf_add_statement(ast, { expression: { id: flags_member(ast, module, "spin") } })
    expect(tests_rendered(ast)).toContain(".spin")
  })

  it("must list the values of a bits type without a bit position as its masks", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "VkGizmoFlagBitsVK_GIZMO_SPIN_BITVK_GIZMO_ALL0x000000030bitpos" })
    const type   = () => atf_add_expression_type(spec, atf_add_type(spec, { primitive: { name: atf_add_identifier(spec, module, "VkGizmoFlagBits") } }))
    const bitpos = atf_add_pragma(spec, { key: atf_add_expression_identifier(spec, module, "bitpos"), value: atf_add_expression_literal(spec, module, 0, "0") })
    const spin   = atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, "VK_GIZMO_SPIN_BIT"), dataType: type(), value: atf_add_expression_literal(spec, module, 0, "0x00000001"), pragmas: bitpos }) } })
    const empty  = atf_add_pragma(spec, { key: atf_add_expression_identifier(spec, module, "comment"), value: atf_add_expression_literal(spec, module, 0, "0") })
    const all    = atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, "VK_GIZMO_ALL"), dataType: type(), value: atf_add_expression_literal(spec, module, 0, "0x00000003"), pragmas: empty }) } })
    atf_module(spec, module).body = atf_statement_chain(spec, [spin, all])
    expect(flags_masks(spec, "VkGizmoFlagBits", Tags)).toEqual([{ name: names_enum_value("VK_GIZMO_ALL", "VkGizmoFlagBits", Tags), value: "0x00000003" }])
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

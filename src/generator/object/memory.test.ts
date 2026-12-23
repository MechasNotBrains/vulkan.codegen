//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF } from "@heysokam/astTF"
import { atf_create, atf_add_module, atf_add_statement, atf_add_type, atf_add_identifier, atf_module } from "@heysokam/astTF/helpers"
// @deps generator
import { memory_module } from "./memory"
import { tests_rendered } from "../tests"


//______________________________________
// @section Helpers
//____________________________
function module_create () :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: "memory.atf", source: "" })
  atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: {
    name    : atf_add_identifier(ast, module, "Requirements"),
    keyword : atf_add_identifier(ast, module, "object"),
  } }) } })
  return ast
}


//______________________________________
// @section Memory
//____________________________
describe("mvulkan.generator.object | memory", () => {
  it("must add supports to the memory requirements", () => {
    const ast = module_create()
    memory_module(ast)
    expect(tests_rendered(ast)).toContain("  proc supports (R :ptr Requirements; id :usize) :bool=\n    return std.bit_set.IntegerBitSet(32).isSet((mask: R.memory_type_bits), id)\n")
  })

  it("must import std into the memory module", () => {
    const ast = module_create()
    memory_module(ast)
    expect(tests_rendered(ast)).toStartWith("import @std {.private.}\n")
  })
})

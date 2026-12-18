//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_binding, atf_add_identifier, atf_add_procedure,
  atf_add_expression_identifier, atf_binding_chain, atf_module,
} from "@heysokam/astTF/helpers"
// @deps generator
import { templates_convert } from "./templates"
import { tests_rendered } from "./tests"


//______________________________________
// @section Helpers
//____________________________
function procedure_create (ast :astTF, module :Id, name :string, callable :string | null) :Id {
  return atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, {
    name      : atf_add_identifier(ast, module, name),
    callable  : callable === null ? undefined : atf_add_identifier(ast, module, callable),
    impure    : callable === null ? true : undefined,
    arguments : atf_binding_chain(ast, [atf_add_binding(ast, { name: atf_add_identifier(ast, module, "spin") }), atf_add_binding(ast, { name: atf_add_identifier(ast, module, "turn") })]),
    body      : atf_add_statement(ast, { expression: { id: atf_add_expression_identifier(ast, module, "spin") } }),
  }) } })
}
//__________________
function module_create (callable :string | null) :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: "base.atf", source: "" })
  atf_module(ast, module).body = procedure_create(ast, module, "spin_make", callable)
  return ast
}


//______________________________________
// @section Templates: Convert
//____________________________
describe("mvulkan.generator | templates convert", () => {
  it("must turn a template into an inline proc", () => {
    const ast = module_create("template")
    templates_convert(ast)
    expect(tests_rendered(ast)).toContain("proc spin_make (spin :any; turn :@TypeOf(spin)) {.inline.} :@TypeOf(spin)=\n")
  })

  it("must return the template body", () => {
    const ast = module_create("template")
    templates_convert(ast)
    expect(tests_rendered(ast)).toContain("=\n  return spin\n")
  })

  it("must leave other procs alone", () => {
    const ast = module_create(null)
    templates_convert(ast)
    const code = tests_rendered(ast)
    expect(code).not.toContain("{.inline.}")
    expect(code).not.toContain(":any")
    expect(code).not.toContain("return")
  })
})

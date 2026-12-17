//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_type, atf_add_binding, atf_add_identifier, atf_module, atf_statement,
} from "@heysokam/astTF/helpers"
// @deps generator
import { result_helpers, result_ok, result_check, result_module } from "./result"
import { tests_rendered } from "../tests"


//______________________________________
// @section Helpers
//____________________________
function enum_create () :{ ast :astTF, module :Id, statement :Id } {
  const ast       = atf_create()
  const module    = atf_add_module(ast, { path: "result.atf", source: "" })
  const value     = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "success"), field: true }) } })
  const statement = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "Result"), keyword: atf_add_identifier(ast, module, "enum"), fields: value } }) } })
  atf_module(ast, module).body = statement
  return { ast, module, statement }
}
//__________________
function module_create (statement :(ast :astTF, module :Id) => Id) :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: "result.atf", source: "" })
  atf_module(ast, module).body = statement(ast, module)
  return ast
}


//______________________________________
// @section Result: Helpers
//____________________________
describe("mvulkan.generator.object | result", () => {
  it("must create the ok procedure that compares the result with success", () => {
    const code = tests_rendered(module_create((ast, module) => result_ok(ast, module, "Result", 0)))
    expect(code).toContain("proc ok (R :ptr Result) :bool=")
    expect(code).toContain("return R[] == .success")
  })

  it("must create the check procedure that returns the given error when the result is not ok", () => {
    const code = tests_rendered(module_create((ast, module) => result_check(ast, module, "Result", 0)))
    expect(code).toContain("proc check (R :Result; E :anyerror) :!void=")
    expect(code).toContain("if not R.ok():")
    expect(code).toContain("return E")
  })

  it("must add the helpers to the result type of a module, and to no other type", () => {
    const { ast, module } = enum_create()
    const other = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "Gizmo"), keyword: atf_add_identifier(ast, module, "enum") } }) } })
    ;(atf_statement(ast, atf_module(ast, module).body as Id).type as { next ?:Id }).next = other
    result_module(ast)
    const code = tests_rendered(ast) ?? ""
    expect(code.split("proc ok").length).toBe(2)
    expect(code.indexOf("proc ok")).toBeLessThan(code.indexOf("type Gizmo"))
  })

  it("must add the ok and check procedures to the enum of the result after its values", () => {
    const { ast, module, statement } = enum_create()
    result_helpers(ast, module, statement)
    const code = tests_rendered(ast) ?? ""
    expect(code.indexOf("  success")).toBeLessThan(code.indexOf("  proc ok"))
    expect(code.indexOf("  proc ok")).toBeLessThan(code.indexOf("  proc check"))
  })
})

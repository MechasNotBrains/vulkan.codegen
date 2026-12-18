//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_binding, atf_add_identifier, atf_add_procedure,
  atf_add_expression_literal, atf_binding_chain, atf_statement_chain, atf_module,
} from "@heysokam/astTF/helpers"
// @deps generator
import { defines_Spec, defines_each, defines_names, defines_declare } from "./defines"
import { tests_rendered } from "../tests"


//______________________________________
// @section Helpers
//____________________________
const Tags = ["KHR"]
//__________________
function template_create (ast :astTF, module :Id, name :string) :Id {
  return atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, {
    name      : atf_add_identifier(ast, module, name),
    callable  : atf_add_identifier(ast, module, "template"),
    arguments : atf_binding_chain(ast, [atf_add_binding(ast, { name: atf_add_identifier(ast, module, "spin") })]),
  }) } })
}
//__________________
function variable_create (ast :astTF, module :Id, name :string) :Id {
  return atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, name), value: atf_add_expression_literal(ast, module, 0, "42") }) } })
}
//__________________
function spec_create () :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: defines_Spec, source: "" })
  atf_module(ast, module).body = atf_statement_chain(ast, [
    template_create(ast, module, "VK_GIZMO_SPIN"),
    variable_create(ast, module, "VK_GIZMO_SIZE"),
    variable_create(ast, module, "VK_INSTANCE_WOBBLE"),
  ])
  return ast
}


//______________________________________
// @section Defines: Each
//____________________________
describe("mvulkan.generator.types | defines each", () => {
  it("must give each define name in order", () => {
    const names :string[]= []
    defines_each(spec_create(), (name) => names.push(name))
    expect(names).toEqual(["VK_GIZMO_SPIN", "VK_GIZMO_SIZE", "VK_INSTANCE_WOBBLE"])
  })

  it("must give nothing when there are no defines", () => {
    const names :string[]= []
    defines_each(atf_create(), (name) => names.push(name))
    expect(names).toEqual([])
  })
})


//______________________________________
// @section Defines: Names
//____________________________
describe("mvulkan.generator.types | defines names", () => {
  it("must list every define name", () => {
    expect([...defines_names(spec_create())]).toEqual(["VK_GIZMO_SPIN", "VK_GIZMO_SIZE", "VK_INSTANCE_WOBBLE"])
  })

  it("must list nothing when there are no defines", () => {
    expect(defines_names(atf_create()).size).toBe(0)
  })
})


//______________________________________
// @section Defines: Declare
//____________________________
describe("mvulkan.generator.types | defines declare", () => {
  it("must send a template to its module with its new name", () => {
    expect(tests_rendered(defines_declare(spec_create(), Tags, {}).base as astTF)).toContain("template gizmo_spin ")
  })

  it("must send a constant to its module with its new name", () => {
    const modules = defines_declare(spec_create(), Tags, {})
    expect(tests_rendered(modules.base as astTF)).toContain("const gizmo_size = 42\n")
    expect(tests_rendered(modules.instance as astTF)).toContain("const wobble = 42\n")
  })

  it("must send a version define to the version module", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: defines_Spec, source: "" })
    atf_module(spec, module).body = template_create(spec, module, "VK_MAKE_GIZMO_VERSION")
    expect(tests_rendered(defines_declare(spec, Tags, {}).version as astTF)).toContain("template create_gizmo ")
  })

  it("must not send a define to any other module", () => {
    const modules = defines_declare(spec_create(), Tags, {})
    expect(tests_rendered(modules.base as astTF)).not.toContain("wobble")
    expect(tests_rendered(modules.instance as astTF)).not.toContain("gizmo")
  })

  it("must add the defines after the existing code", () => {
    const base = atf_create()
    atf_add_module(base, { path: "base.atf", source: "" })
    atf_module(base, 0).body = variable_create(base, 0, "thing")
    const code = tests_rendered(defines_declare(spec_create(), Tags, { base }).base as astTF)
    expect(code.indexOf("thing")).toBeLessThan(code.indexOf("gizmo_size"))
  })
})

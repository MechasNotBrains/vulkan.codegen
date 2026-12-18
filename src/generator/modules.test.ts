//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_type, atf_add_alias, atf_add_identifier, atf_add_procedure,
  atf_add_expression_identifier, atf_add_expression_namespace, atf_statement_chain, atf_module, atf_add_binding,
} from "@heysokam/astTF/helpers"
// @deps generator
import { modules_declarations, modules_members, modules_members_chain, modules_body, modules_registry, modules_Declared, modules_path, modules_Paths, modules_members_submodules, modules_types } from "./modules"
import { header_comment } from "./object/header"


//______________________________________
// @section Helpers
//____________________________
function module_create (path :string) :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path, source: "" })
  const target = () => atf_add_expression_identifier(ast, module, "target")
  atf_module(ast, module).body = atf_statement_chain(ast, [
    header_comment(ast, module, " comment"),
    atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "Thing"), target: target() } }) } }),
    atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "Stuff"), keyword: atf_add_identifier(ast, module, "object") } }) } }),
    atf_add_statement(ast, { alias: { id: atf_add_alias(ast, { name: atf_add_identifier(ast, module, "make"), target: target() }) } }),
    atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "run") }) } }),
    atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "count"), value: target() }) } }),
    atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "group", atf_add_statement(ast, { alias: { id: atf_add_alias(ast, { name: atf_add_identifier(ast, module, "inner"), target: target() }) } })) } }),
  ])
  return ast
}


//______________________________________
// @section Modules: Declarations
//____________________________
describe("mvulkan.generator.modules | path", () => {
  it("must give a listed module its table path", () => {
    expect(modules_path("instance")).toBe(modules_Paths.instance)
  })

  it("must give an unlisted module its key plus .atf", () => {
    expect(modules_path("gizmo")).toBe("gizmo.atf")
  })
})


describe("mvulkan.generator.modules | declarations", () => {
  it("must list top level names only", () => {
    expect(modules_declarations(module_create("thing.atf"))).toEqual(["Thing", "Stuff", "make", "run", "count", "group"])
  })

  it("must list procedure type names", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "thing.atf", source: "" })
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: {
      id       : atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "Spin"), impure: true }),
      mutable  : false,
      optional : false,
    } }) } })
    expect(modules_declarations(ast)).toEqual(["Spin"])
  })
})


//______________________________________
// @section Modules: Members
//____________________________
describe("mvulkan.generator.modules | members", () => {
  it("must list nested names as dotted paths", () => {
    expect(modules_members(module_create("thing.atf")).map((member) => member.path)).toEqual(["Thing", "Stuff", "make", "run", "count", "group", "group.inner"])
  })

  it("must mark which names are namespaces", () => {
    expect(modules_members(module_create("thing.atf")).filter((member) => member.namespace).map((member) => member.path)).toEqual(["group"])
  })

  it("must list names in nested namespaces with their full path", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "thing.atf", source: "" })
    const inner  = atf_add_statement(ast, { alias: { id: atf_add_alias(ast, { name: atf_add_identifier(ast, module, "spin"), target: atf_add_expression_identifier(ast, module, "target") }) } })
    const nested = atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "widget", inner) } })
    atf_module(ast, module).body = atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "gizmo", nested) } })
    expect(modules_members(ast).map((member) => member.path)).toEqual(["gizmo", "gizmo.widget", "gizmo.widget.spin"])
  })
})


describe("mvulkan.generator.modules | types", () => {
  it("must list top level names without namespaces", () => {
    expect(modules_types(module_create("types.atf"))).toEqual(["Thing", "Stuff", "make", "run", "count"])
  })
})


describe("mvulkan.generator.modules | members of submodules", () => {
  it("must add each submodule's names to its parent under the submodule name", () => {
    const members = modules_members_submodules({
      gizmo        : [{ path: "Gizmo", namespace: false }],
      "gizmo/spin" : [{ path: "Spin", namespace: false }, { path: "turn.Kind", namespace: false }],
    })
    expect(members.gizmo).toEqual([
      { path: "Gizmo", namespace: false },
      { path: "spin", namespace: true },
      { path: "spin.Spin", namespace: false },
      { path: "spin.turn.Kind", namespace: false },
    ])
  })
})


describe("mvulkan.generator.modules | members chain", () => {
  it("must list the chain names under the prefix", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "thing.atf", source: "" })
    const first  = atf_add_statement(ast, { alias: { id: atf_add_alias(ast, { name: atf_add_identifier(ast, module, "spin"), target: atf_add_expression_identifier(ast, module, "target") }) } })
    expect(modules_members_chain(ast, first, ["gizmo"])).toEqual([{ path: "gizmo.spin", namespace: false }])
  })

  it("must list nothing for an empty chain", () => {
    expect(modules_members_chain(module_create("thing.atf"), undefined, ["gizmo"])).toEqual([])
  })
})


describe("mvulkan.generator.modules | body", () => {
  it("must give the first statement inside a namespace", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "thing.atf", source: "" })
    const inner  = atf_add_statement(ast, { alias: { id: atf_add_alias(ast, { name: atf_add_identifier(ast, module, "spin"), target: atf_add_expression_identifier(ast, module, "target") }) } })
    const id     = atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "gizmo", inner) } })
    expect(modules_body(ast, id)).toBe(inner)
  })

  it("must give nothing for anything other than a namespace", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "thing.atf", source: "" })
    const id     = atf_add_statement(ast, { alias: { id: atf_add_alias(ast, { name: atf_add_identifier(ast, module, "spin"), target: atf_add_expression_identifier(ast, module, "target") }) } })
    expect(modules_body(ast, id)).toBeUndefined()
  })
})


//______________________________________
// @section Modules: Registry
//____________________________
describe("mvulkan.generator.modules | registry", () => {
  it("must map each name to the module that declares it", () => {
    expect(modules_registry({ types: module_create("types.atf") }).Thing).toBe("types")
  })

  it("must not map namespaces", () => {
    expect(modules_registry({ types: module_create("types.atf") }).group).toBeUndefined()
  })

  it("must map each module key to itself", () => {
    expect(modules_registry({ gizmo: module_create("gizmo.atf") }).gizmo).toBe("gizmo")
  })

  it("must map a module key to itself even when another module declares that name", () => {
    expect(modules_registry({ group: module_create("group.atf"), types: module_create("types.atf") }).group).toBe("group")
  })

  it("must use the declared table for names that no module declares", () => {
    const registry = modules_registry({})
    for (const [name, key] of Object.entries(modules_Declared)) expect(registry[name]).toBe(key)
  })
})

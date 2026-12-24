//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_type, atf_add_procedure, atf_add_identifier, atf_add_binding,
  atf_statement_chain, atf_module, atf_source, atf_add_expression_identifier, atf_add_pragma,
} from "@heysokam/astTF/helpers"
// @deps generator
import { functions_module, functions_namespace, functions_namespaces, functions_declarations, functions_declarations_from, functions_owned, functions_pointer, functions_convert, functions_convert_chain, functions_Module, functions_Spec } from "./functions"
import { tests_rendered } from "./tests"
import { names_Commands } from "./names"
import { modules_Submodules } from "./modules"


//______________________________________
// @section Helpers
//____________________________
const Tags = ["KHR", "EXT"]
//__________________
function spec_create () :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: functions_Spec, source: "" })
  const pointer = (name :string) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: {
    id       : atf_add_procedure(ast, { name: atf_add_identifier(ast, module, name), impure: true }),
    mutable  : false,
    optional : false,
  } }) } })
  atf_module(ast, module).body = atf_statement_chain(ast, [pointer("PFN_vkVoidFunction"), pointer("PFN_vkAllocationFunction"), pointer("PFN_vkGizmoSpinCallbackEXT")])
  return ast
}


//______________________________________
// @section Functions: Module
//____________________________
describe("mvulkan.generator | functions", () => {
  it("must create the functions module in a new ast", () => {
    const ast = functions_module(spec_create(), Tags)
    expect(ast.data.modules.length).toBe(1)
    expect(atf_module(ast, 0).path).toBe(functions_Module)
  })

  it("must put every function pointer in the Fn namespace", () => {
    const ast = functions_module(spec_create(), Tags)
    expect(ast.data.procedures.map((procedure) => atf_source(ast, 0, (procedure.name as Identifier).location as Location))).toEqual(["Void", "Alloc", "GizmoSpinCallback"])
  })

  it("must skip function pointers that have an owner", () => {
    const ast = functions_module(spec_create(), Tags, new Map([["PFN_vkAllocationFunction", ["vk", "gizmo"]]]))
    expect(ast.data.procedures.map((procedure) => atf_source(ast, 0, (procedure.name as Identifier).location as Location))).toEqual(["Void", "GizmoSpinCallback"])
  })

  it("must leave the body empty when every function pointer has an owner", () => {
    const owner = ["vk", "gizmo"]
    const ast   = functions_module(spec_create(), Tags, new Map([["PFN_vkVoidFunction", owner], ["PFN_vkAllocationFunction", owner], ["PFN_vkGizmoSpinCallbackEXT", owner]]))
    expect(atf_module(ast, 0).body).toBeUndefined()
  })

  it("must write function pointers one after another", () => {
    expect(tests_rendered(functions_module(spec_create(), Tags))).toContain("type Void = proc () :void\ntype Alloc = proc () :void\n")
  })})


//______________________________________
// @section Functions: Pointer
//____________________________
describe("mvulkan.generator | functions pointer", () => {
  it("must turn a function pointer into a C procedure pointer", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const statement = atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "Spin"), impure: true }), mutable: false, optional: false } }) } })
    functions_pointer(ast, module, statement)
    atf_module(ast, module).body = statement
    expect(tests_rendered(ast)).toBe("type Spin = ptr proc () {.callconv:c.} :void\n")
  })

  it("must convert every function pointer of a module, including inside namespaces", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const type   = (name :string) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, name), impure: true }), mutable: false, optional: false } }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, functions_namespaces(ast, module, [{ path: [], id: type("Spin") }, { path: ["Fn"], id: type("Turn") }], 0))
    functions_convert(ast)
    expect(tests_rendered(ast)).toBe("type Spin = ptr proc () {.callconv:c.} :void\nnamespace Fn:\n  type Turn = ptr proc () {.callconv:c.} :void\n")
  })

  it("must convert every function pointer in a chain", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const type   = (name :string) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, name), impure: true }), mutable: false, optional: false } }) } })
    const first  = atf_statement_chain(ast, [type("Spin"), type("Turn")])
    functions_convert_chain(ast, module, first)
    atf_module(ast, module).body = first
    expect(tests_rendered(ast)).toBe("type Spin = ptr proc () {.callconv:c.} :void\ntype Turn = ptr proc () {.callconv:c.} :void\n")
  })

  it("must leave other types alone", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const statement = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "Gizmo"), target: atf_add_expression_identifier(ast, module, "target") } }) } })
    functions_pointer(ast, module, statement)
    atf_module(ast, module).body = statement
    expect(tests_rendered(ast)).toBe("type Gizmo = target\n")
  })
})


//______________________________________
// @section Functions: Namespace
//____________________________
function pointers_spec_create (names :string[], path :string = functions_Spec) :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path, source: "" })
  atf_module(ast, module).body = atf_statement_chain(ast, names.map((name) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: {
    id       : atf_add_procedure(ast, { name: atf_add_identifier(ast, module, name), impure: true }),
    mutable  : false,
    optional : false,
  } }) } })))
  return ast
}
//__________________
function namespace_module_create (spec :astTF, owners :Map<string, string[]>, key :string) :astTF {
  const result     = atf_create()
  const module     = atf_add_module(result, { path: "gizmo.atf", source: "" })
  const statements = functions_namespace(spec, Tags, owners, key, result, module)
  if (statements.length > 0) atf_module(result, module).body = atf_statement_chain(result, statements)
  return result
}
//__________________
describe("mvulkan.generator | functions namespaces", () => {
  it("must keep declarations without a path as they are", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const spin   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "Spin"), impure: true }), mutable: false, optional: false } }) } })
    expect(functions_namespaces(ast, module, [{ path: [], id: spin }], 0)).toEqual([spin])
  })

  it("must indent type fields inside a namespace", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const field  = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "fast"), field: true }) } })
    const kind   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "Kind"), keyword: atf_add_identifier(ast, module, "enum"), fields: field } }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, functions_namespaces(ast, module, [{ path: ["spin"], id: kind }], 0))
    expect(tests_rendered(ast)).toContain("namespace spin:\n  type Kind = enum\n    fast\n")
  })

  it("must make one namespace per first word", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const type   = (name :string) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, name), impure: true }), mutable: false, optional: false } }) } })
    expect(functions_namespaces(ast, module, [{ path: ["Fn"], id: type("Spin") }, { path: ["Fn"], id: type("Turn") }, { path: ["widget", "Fn"], id: type("Roll") }], 0).length).toBe(2)
  })
})
//__________________
describe("mvulkan.generator | functions declarations", () => {
  it("must list the function pointers that the module types use", () => {
    const spec   = pointers_spec_create(["PFN_vkAllocatorSpinFunction", "PFN_vkInternalWidgetFunction", "PFN_vkGizmoTurnFunction"])
    const result = atf_create()
    const module = atf_add_module(result, { path: "allocator.atf", source: "" })
    const owners = new Map([["PFN_vkAllocatorSpinFunction", ["vk", "allocator"]], ["PFN_vkInternalWidgetFunction", ["vk", "allocator"]], ["PFN_vkGizmoTurnFunction", ["vk", "gizmo"]]])
    expect(functions_declarations(spec, Tags, owners, "allocator", result, module).map((declaration) => declaration.path)).toEqual([["Fn"], ["internal", "Fn"]])
  })

  it("must tell if an owner belongs to a module or a submodule", () => {
    modules_Submodules.gizmo = ["spin"]
    const results = [
      functions_owned(["vk", "gizmo", "spin"], "gizmo/spin"),
      functions_owned(["vk", "gizmo", "spin"], "gizmo"),
      functions_owned(["vk", "gizmo", "turn"], "gizmo"),
      functions_owned(["vk", "widget"], "gizmo"),
    ]
    delete modules_Submodules.gizmo
    expect(results).toEqual([true, false, true, false])
  })

  it("must put a submodule's function pointers in the submodule", () => {
    const spec   = pointers_spec_create(["PFN_vkGizmoSpinTurnFunction"])
    const result = atf_create()
    const module = atf_add_module(result, { path: "gizmo.atf", source: "" })
    const owners = new Map([["PFN_vkGizmoSpinTurnFunction", ["vk", "gizmo", "spin"]]])
    modules_Submodules.gizmo = ["spin"]
    const child  = functions_declarations(spec, Tags, owners, "gizmo/spin", result, module).map((declaration) => declaration.path)
    const parent = functions_declarations(spec, Tags, owners, "gizmo", result, module).map((declaration) => declaration.path)
    delete modules_Submodules.gizmo
    expect(child).toEqual([["Fn"]])
    expect(parent).toEqual([])
  })

  it("must only list function pointers from the given spec module", () => {
    const spec   = pointers_spec_create(["PFN_vkCreateGizmoSpin"], names_Commands)
    const result = atf_create()
    const module = atf_add_module(result, { path: "gizmo.atf", source: "" })
    const owners = new Map([["PFN_vkCreateGizmoSpin", ["vk", "gizmo", "spin"]]])
    expect(functions_declarations_from(spec, 0, Tags, owners, "gizmo", result, module).length).toBe(1)
    expect(functions_declarations_from(spec, -1, Tags, owners, "gizmo", result, module)).toEqual([])
  })

  it("must skip the function pointer of a function that is an alias of another function", () => {
    const spec   = pointers_spec_create(["PFN_vkCreateGizmoSpin", "PFN_vkCreateGizmoSpinKHR"], names_Commands)
    const alias  = spec.data.procedures[1]
    if (alias !== undefined) alias.pragmas = atf_add_pragma(spec, { key: atf_add_expression_identifier(spec, 0, "alias"), value: atf_add_expression_identifier(spec, 0, "PFN_vkCreateGizmoSpin") })
    const result = atf_create()
    const module = atf_add_module(result, { path: "gizmo.atf", source: "" })
    const owners = new Map([["PFN_vkCreateGizmoSpin", ["vk", "gizmo", "spin"]], ["PFN_vkCreateGizmoSpinKHR", ["vk", "gizmo", "spin"]]])
    expect(functions_declarations_from(spec, 0, Tags, owners, "gizmo", result, module).length).toBe(1)
  })

  it("must list the function pointers of the spec functions", () => {
    const spec   = pointers_spec_create(["PFN_vkCreateGizmoSpin"], names_Commands)
    const result = atf_create()
    const module = atf_add_module(result, { path: "gizmo.atf", source: "" })
    const owners = new Map([["PFN_vkCreateGizmoSpin", ["vk", "gizmo", "spin"]]])
    expect(functions_declarations(spec, Tags, owners, "gizmo", result, module).map((declaration) => declaration.path)).toEqual([["spin", "Fn"]])
  })

  it("must list function pointers owned by a namespace", () => {
    const spec   = pointers_spec_create(["PFN_vkGizmoSpinTurnFunction"])
    const result = atf_create()
    const module = atf_add_module(result, { path: "gizmo.atf", source: "" })
    const owners = new Map([["PFN_vkGizmoSpinTurnFunction", ["vk", "gizmo", "spin"]]])
    expect(functions_declarations(spec, Tags, owners, "gizmo", result, module).map((declaration) => declaration.path)).toEqual([["spin", "Fn"]])
  })
})
//__________________
describe("mvulkan.generator | functions namespace", () => {
  it("must return nothing when no type uses a function pointer", () => {
    const spec   = pointers_spec_create(["PFN_vkGizmoSpinFunction"])
    const result = atf_create()
    const module = atf_add_module(result, { path: "gizmo.atf", source: "" })
    expect(functions_namespace(spec, Tags, new Map([["PFN_vkGizmoSpinFunction", ["vk", "widget"]]]), "gizmo", result, module)).toEqual([])
  })

  it("must put the module's function pointers in its Fn namespace", () => {
    const spec = pointers_spec_create(["PFN_vkGizmoSpinFunction", "PFN_vkGizmoTurnFunction"])
    const ast  = namespace_module_create(spec, new Map([["PFN_vkGizmoSpinFunction", ["vk", "gizmo"]], ["PFN_vkGizmoTurnFunction", ["vk", "gizmo"]]]), "gizmo")
    expect(tests_rendered(ast)).toContain("namespace Fn:\n  type Spin = proc () :void\n  type Turn = proc () :void\n")
  })

  it("must skip function pointers of other modules", () => {
    const spec = pointers_spec_create(["PFN_vkGizmoSpinFunction", "PFN_vkWidgetTurnFunction"])
    const ast  = namespace_module_create(spec, new Map([["PFN_vkGizmoSpinFunction", ["vk", "gizmo"]], ["PFN_vkWidgetTurnFunction", ["vk", "widget"]]]), "gizmo")
    expect(ast.data.procedures.map((procedure) => atf_source(ast, 0, (procedure.name as Identifier).location as Location))).toEqual(["Spin"])
  })

  it("must put a qualified function pointer in the Fn namespace of its qualifier", () => {
    const spec = pointers_spec_create(["PFN_vkAllocatorSpinFunction", "PFN_vkInternalWidgetFunction"])
    const ast  = namespace_module_create(spec, new Map([["PFN_vkAllocatorSpinFunction", ["vk", "allocator"]], ["PFN_vkInternalWidgetFunction", ["vk", "allocator"]]]), "allocator")
    expect(tests_rendered(ast)).toContain("namespace Fn:\n  type Spin = proc () :void\nnamespace internal:\n  namespace Fn:\n    type Widget = proc () :void\n")
  })
})

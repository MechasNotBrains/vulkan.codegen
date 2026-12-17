//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_type, atf_add_procedure, atf_add_identifier, atf_add_binding,
  atf_statement_chain, atf_module, atf_source, atf_add_expression_identifier,
} from "@heysokam/astTF/helpers"
// @deps generator
import { functions_module, functions_namespace, functions_namespaces, functions_declarations, functions_pointer, functions_convert, functions_convert_chain, functions_Module, functions_Spec } from "./functions"
import { tests_rendered } from "./tests"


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
  atf_module(ast, module).body = atf_statement_chain(ast, [pointer("PFN_vkVoidFunction"), pointer("PFN_vkAllocationFunction"), pointer("PFN_vkDebugUtilsMessengerCallbackEXT")])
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

  it("must declare every function pointer type of the spec under its name in the Fn namespace", () => {
    const ast = functions_module(spec_create(), Tags)
    expect(ast.data.procedures.map((procedure) => atf_source(ast, 0, (procedure.name as Identifier).location as Location))).toEqual(["Void", "Alloc", "DebugUtilsMessengerCallback"])
  })

  it("must leave out every function pointer type that has an owner", () => {
    const ast = functions_module(spec_create(), Tags, new Map([["PFN_vkAllocationFunction", ["vk", "gizmo"]]]))
    expect(ast.data.procedures.map((procedure) => atf_source(ast, 0, (procedure.name as Identifier).location as Location))).toEqual(["Void", "DebugUtilsMessengerCallback"])
  })

  it("must leave the body empty when every function pointer type has an owner", () => {
    const owner = ["vk", "gizmo"]
    const ast   = functions_module(spec_create(), Tags, new Map([["PFN_vkVoidFunction", owner], ["PFN_vkAllocationFunction", owner], ["PFN_vkDebugUtilsMessengerCallbackEXT", owner]]))
    expect(atf_module(ast, 0).body).toBeUndefined()
  })

  it("must declare the function pointer types one after another, without separators", () => {
    expect(tests_rendered(functions_module(spec_create(), Tags))).toContain("type Void = proc () :void\ntype Alloc = proc () :void\n")
  })})


//______________________________________
// @section Functions: Pointer
//____________________________
describe("mvulkan.generator | functions pointer", () => {
  it("must turn a function pointer type into a pointer to a procedure with the C calling convention", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const statement = atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "Spin"), impure: true }), mutable: false, optional: false } }) } })
    functions_pointer(ast, module, statement)
    atf_module(ast, module).body = statement
    expect(tests_rendered(ast)).toBe("type Spin = ptr proc () {.callconv:c.} :void\n")
  })

  it("must turn every function pointer type of a module into a pointer, inside its namespaces too", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const type   = (name :string) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, name), impure: true }), mutable: false, optional: false } }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, functions_namespaces(ast, module, [{ path: [], id: type("Spin") }, { path: ["Fn"], id: type("Turn") }], 0))
    functions_convert(ast)
    expect(tests_rendered(ast)).toBe("type Spin = ptr proc () {.callconv:c.} :void\nnamespace Fn:\n  type Turn = ptr proc () {.callconv:c.} :void\n")
  })

  it("must turn every function pointer type of a chain into a pointer, starting at its first statement", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const type   = (name :string) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, name), impure: true }), mutable: false, optional: false } }) } })
    const first  = atf_statement_chain(ast, [type("Spin"), type("Turn")])
    functions_convert_chain(ast, module, first)
    atf_module(ast, module).body = first
    expect(tests_rendered(ast)).toBe("type Spin = ptr proc () {.callconv:c.} :void\ntype Turn = ptr proc () {.callconv:c.} :void\n")
  })

  it("must leave a type that is not a function pointer type as it is", () => {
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
function pointers_spec_create (names :string[]) :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: functions_Spec, source: "" })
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
  it("must return the statements of the declarations with an empty path as they are", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const spin   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "Spin"), impure: true }), mutable: false, optional: false } }) } })
    expect(functions_namespaces(ast, module, [{ path: [], id: spin }], 0)).toEqual([spin])
  })

  it("must indent the fields of a type declared inside a namespace with the type", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const field  = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "fast"), field: true }) } })
    const kind   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "Kind"), keyword: atf_add_identifier(ast, module, "enum"), fields: field } }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, functions_namespaces(ast, module, [{ path: ["spin"], id: kind }], 0))
    expect(tests_rendered(ast)).toContain("namespace spin:\n  type Kind = enum\n    fast\n")
  })

  it("must return one namespace for each first word of the paths", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const type   = (name :string) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, name), impure: true }), mutable: false, optional: false } }) } })
    expect(functions_namespaces(ast, module, [{ path: ["Fn"], id: type("Spin") }, { path: ["Fn"], id: type("Turn") }, { path: ["widget", "Fn"], id: type("Roll") }], 0).length).toBe(2)
  })
})
//__________________
describe("mvulkan.generator | functions declarations", () => {
  it("must list the function pointer types held by the types of the module, with their path inside the module", () => {
    const spec   = pointers_spec_create(["PFN_vkAllocatorSpinFunction", "PFN_vkInternalWidgetFunction", "PFN_vkGizmoTurnFunction"])
    const result = atf_create()
    const module = atf_add_module(result, { path: "allocator.atf", source: "" })
    const owners = new Map([["PFN_vkAllocatorSpinFunction", ["vk", "allocator"]], ["PFN_vkInternalWidgetFunction", ["vk", "allocator"]], ["PFN_vkGizmoTurnFunction", ["vk", "gizmo"]]])
    expect(functions_declarations(spec, Tags, owners, "allocator", result, module).map((declaration) => declaration.path)).toEqual([["Fn"], ["internal", "Fn"]])
  })
})
//__________________
describe("mvulkan.generator | functions namespace", () => {
  it("must return no statements when no type of the module holds a function pointer type", () => {
    const spec   = pointers_spec_create(["PFN_vkGizmoSpinFunction"])
    const result = atf_create()
    const module = atf_add_module(result, { path: "gizmo.atf", source: "" })
    expect(functions_namespace(spec, Tags, new Map([["PFN_vkGizmoSpinFunction", ["vk", "widget"]]]), "gizmo", result, module)).toEqual([])
  })

  it("must declare the function pointer types held by the types of the module inside its Fn namespace", () => {
    const spec = pointers_spec_create(["PFN_vkGizmoSpinFunction", "PFN_vkGizmoTurnFunction"])
    const ast  = namespace_module_create(spec, new Map([["PFN_vkGizmoSpinFunction", ["vk", "gizmo"]], ["PFN_vkGizmoTurnFunction", ["vk", "gizmo"]]]), "gizmo")
    expect(tests_rendered(ast)).toContain("namespace Fn:\n  type Spin = proc () :void\n  type Turn = proc () :void\n")
  })

  it("must leave out the function pointer types held by the types of other modules", () => {
    const spec = pointers_spec_create(["PFN_vkGizmoSpinFunction", "PFN_vkWidgetTurnFunction"])
    const ast  = namespace_module_create(spec, new Map([["PFN_vkGizmoSpinFunction", ["vk", "gizmo"]], ["PFN_vkWidgetTurnFunction", ["vk", "widget"]]]), "gizmo")
    expect(ast.data.procedures.map((procedure) => atf_source(ast, 0, (procedure.name as Identifier).location as Location))).toEqual(["Spin"])
  })

  it("must declare the function pointer types with a qualifier inside the Fn namespace of the qualifier namespace", () => {
    const spec = pointers_spec_create(["PFN_vkAllocatorSpinFunction", "PFN_vkInternalWidgetFunction"])
    const ast  = namespace_module_create(spec, new Map([["PFN_vkAllocatorSpinFunction", ["vk", "allocator"]], ["PFN_vkInternalWidgetFunction", ["vk", "allocator"]]]), "allocator")
    expect(tests_rendered(ast)).toContain("namespace Fn:\n  type Spin = proc () :void\nnamespace internal:\n  namespace Fn:\n    type Widget = proc () :void\n")
  })
})

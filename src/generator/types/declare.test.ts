//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_type, atf_add_binding, atf_add_identifier, atf_statement_chain,
  atf_module, atf_statement, atf_type, atf_source, atf_pragma_find, atf_add_link, atf_add_type_primitive, atf_add_procedure,
} from "@heysokam/astTF/helpers"
// @deps generator
import { declare_module, declare_names, declare_derived } from "./declare"
import { functions_Spec } from "../functions"
import { modules_Paths, modules_Declared } from "../modules"
import { names_Types, names_Values } from "../names"
import { tests_rendered } from "../tests"


//______________________________________
// @section Helpers
//____________________________
const Tags = ["KHR"]
//__________________
function spec_create () :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: "vulkan/structs.atf", source: "" })
  const field  = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "spin"), field: true }) } })
  const values = atf_statement_chain(ast, ["VK_GIZMO_KIND_SPIN", "VK_GIZMO_KIND_WOBBLE_KHR"].map((name) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, name), field: true }) } })))
  atf_module(ast, module).body = atf_statement_chain(ast, [
    atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkGizmoKind"), keyword: atf_add_identifier(ast, module, "enum"), fields: values } }) } }),
    atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkGizmoInfo"), keyword: atf_add_identifier(ast, module, "struct"), fields: field } }) } }),
    atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkWidgetInfo"), keyword: atf_add_identifier(ast, module, "struct") } }) } }),
  ])
  return ast
}
//__________________
function declared (ast :astTF) :{ name :string, pragmas ?:Id }[] {
  const result :{ name :string, pragmas ?:Id }[]= []
  let current = atf_module(ast, 0).body
  while (current !== undefined) {
    const statement = atf_statement(ast, current)
    current = (Object.values(statement)[0] as { next ?:Id }).next
    if (!("type" in statement)) continue
    const variant = Object.values(atf_type(ast, statement.type.id))[0] as { name :Identifier, pragmas ?:Id }
    result.push({ name: atf_source(ast, 0, variant.name.location as Location), pragmas: variant.pragmas })
  }
  return result
}


//______________________________________
// @section Declare: Module
//____________________________
describe("mvulkan.generator.types | declare", () => {
  it("must create the module of the given key in a new ast", () => {
    const ast = declare_module(spec_create(), ["VkGizmoInfo"], "application", Tags)
    expect(ast.data.modules.length).toBe(1)
    expect(atf_module(ast, 0).path).toBe(modules_Paths.application)
  })

  it("must declare every given type of the spec under the last word of its renamed path, and no other", () => {
    expect(declared(declare_module(spec_create(), ["VkGizmoInfo"], "application", Tags)).map((entry) => entry.name)).toEqual(["Info"])
  })

  it("must list the spec types that the tables place in the module of the given key", () => {
    names_Types.VkGizmoThing   = ["Gizmo"]
    names_Types.VkWidgetThing  = ["application", "Widget"]
    modules_Declared.Gizmo     = "application"
    expect(declare_names("application")).toContain("VkGizmoThing")
    expect(declare_names("application")).toContain("VkWidgetThing")
    expect(declare_names("result")).not.toContain("VkGizmoThing")
    delete names_Types.VkGizmoThing
    delete names_Types.VkWidgetThing
    delete modules_Declared.Gizmo
  })

  it("must rename every value of a declared enum, and not mark the enum as extern", () => {
    const code = tests_rendered(declare_module(spec_create(), ["VkGizmoKind"], "result", Tags))
    expect(code).toContain("enum\n  spin,\n  wobble\n")
    expect(code).not.toContain("extern")
  })

  it("must back a declared enum that the spec gives no backing with i32", () => {
    expect(tests_rendered(declare_module(spec_create(), ["VkGizmoKind"], "result", Tags))).toContain("type Kind {.backing:i32.}= enum\n")
  })

  it("must keep the backing the spec gives a declared enum", () => {
    const spec  = spec_create()
    const kind  = spec.data.types.find((entry) => "object" in entry && entry.object.fields !== undefined && atf_source(spec, 0, (entry.object.name as Identifier).location as Location) === "VkGizmoKind")
    const link  = atf_add_link(spec, { type: atf_add_type_primitive(spec, 0, "u8") })
    ;(kind?.object as { link ?:{ start :Id, end :Id } }).link = { start: link, end: link }
    expect(tests_rendered(declare_module(spec, ["VkGizmoKind"], "result", Tags))).toContain("type Kind {.backing:u8.}= enum\n")
  })

  it("must declare the function pointer types held by the types of the module inside its Fn namespace", () => {
    const spec    = spec_create()
    const module  = atf_add_module(spec, { path: functions_Spec, source: "" })
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { procedure: {
      id       : atf_add_procedure(spec, { name: atf_add_identifier(spec, module, "PFN_vkApplicationSpinFunction"), impure: true }),
      mutable  : false,
      optional : false,
    } }) } })
    const owners = new Map([["PFN_vkApplicationSpinFunction", ["vk", "application"]]])
    expect(tests_rendered(declare_module(spec, ["VkGizmoInfo"], "application", Tags, owners))).toContain("namespace Fn:\n  type Spin = proc () :void\n")
  })

  it("must mark every declared object as extern", () => {
    const ast   = declare_module(spec_create(), ["VkGizmoInfo"], "application", Tags)
    const entry = declared(ast)[0]
    expect(entry?.pragmas === undefined ? null : atf_pragma_find(ast, 0, entry.pragmas, "extern")).not.toBeNull()
  })

  it("must keep the vendor tag of an enum value that gets the same name as another value of its enum", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    const values = atf_statement_chain(spec, ["VK_GIZMO_KIND_SPIN", "VK_GIZMO_KIND_SPIN_EXT", "VK_GIZMO_KIND_TURN_EXT"].map((name) => atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, name), field: true }) } })))
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkGizmoKind"), keyword: atf_add_identifier(spec, module, "enum"), fields: values } }) } })
    expect(tests_rendered(declare_module(spec, ["VkGizmoKind"], "result", ["EXT"]))).toContain("= enum\n  spin,\n  spin_ext,\n  turn\n")
  })

  it("must keep the suffix of the enum values that still get the same name after their vendor tag", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    const values = atf_statement_chain(spec, ["VK_GIZMO_KIND_SPIN_CREATE_INFO", "VK_GIZMO_KIND_SPIN_INFO", "VK_GIZMO_KIND_TURN_INFO"].map((name) => atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, name), field: true }) } })))
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkGizmoKind"), keyword: atf_add_identifier(spec, module, "enum"), fields: values } }) } })
    names_Values.VK_GIZMO_KIND_ = ["_CREATE_INFO", "_INFO"]
    const code = tests_rendered(declare_module(spec, ["VkGizmoKind"], "result", ["EXT"]))
    delete names_Values.VK_GIZMO_KIND_
    expect(code).toContain("= enum\n  spin_create_info,\n  spin_info,\n  turn\n")
  })

  it("must keep the values of a declared handle as they are", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/handles.atf", source: "" })
    const values = atf_statement_chain(spec, ["Null", "_"].map((name) => atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, name), field: true }) } })))
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationGizmo"), keyword: atf_add_identifier(spec, module, "enum"), fields: values } }) } })
    expect(tests_rendered(declare_module(spec, [], "application", Tags, new Map(), ["VkApplicationGizmo"]))).toContain("= enum\n  Null,\n  _\n")
  })

  it("must list the spec types whose renamed path goes into the module, with the rest of their path", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    const type   = (name :string) => atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, name), keyword: atf_add_identifier(spec, module, "struct") } }) } })
    atf_module(spec, module).body = atf_statement_chain(spec, [type("VkApplicationSpinKind"), type("VkApplicationWidget"), type("VkGizmoKind")])
    expect(declare_derived(spec, "application", Tags)).toEqual([{ name: "VkApplicationSpinKind", path: ["spin"] }, { name: "VkApplicationWidget", path: [] }])
  })

  it("must leave out of the derived list the spec types that the tables already place", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationWidget"), keyword: atf_add_identifier(spec, module, "struct") } }) } })
    names_Types.VkApplicationWidget = ["application", "Widget"]
    expect(declare_derived(spec, "application", Tags)).toEqual([])
    delete names_Types.VkApplicationWidget
  })

  it("must declare the spec types whose renamed path goes into the module inside the namespaces of the rest of their path", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    const value  = atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, "VK_APPLICATION_SPIN_KIND_FAST"), field: true }) } })
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationSpinKind"), keyword: atf_add_identifier(spec, module, "enum"), fields: value } }) } })
    expect(tests_rendered(declare_module(spec, [], "application", Tags))).toContain("namespace spin:\n  type Kind {.backing:i32.}= enum\n")
  })

  it("must declare the spec types and the function pointer types that share a namespace inside the same namespace", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    const value  = atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, "VK_INTERNAL_ALLOCATION_GIZMO_FAST"), field: true }) } })
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkInternalAllocationGizmo"), keyword: atf_add_identifier(spec, module, "enum"), fields: value } }) } })
    const pointers = atf_add_module(spec, { path: functions_Spec, source: "" })
    atf_module(spec, pointers).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { procedure: {
      id       : atf_add_procedure(spec, { name: atf_add_identifier(spec, pointers, "PFN_vkInternalWidgetFunction"), impure: true }),
      mutable  : false,
      optional : false,
    } }) } })
    const owners = new Map([["PFN_vkInternalWidgetFunction", ["vk", "allocator"]]])
    const code   = tests_rendered(declare_module(spec, [], "allocator", Tags, owners))
    expect(code).toContain("namespace internal:\n  type Gizmo {.backing:i32.}= enum\n")
    expect(code).toContain("  namespace Fn:\n    type Widget = proc () :void\n")
    expect(code.split("namespace internal:").length).toBe(2)
  })
})

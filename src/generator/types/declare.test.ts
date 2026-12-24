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
  atf_add_expression_identifier, atf_add_expression_type, atf_add_expression_literal, atf_add_pragma, atf_add_expression_type_primitive,
} from "@heysokam/astTF/helpers"
// @deps generator
import { declare_module, declare_names, declare_listed, declare_derived, declare_flags, declare_derived_type, declare_member, declare_declared, declare_aliases, declare_submodules, declare_chain, declare_nested } from "./declare"
import { functions_Spec } from "../functions"
import { constants_Spec } from "../constants"
import { object_Subtypes } from "../object/create"
import { modules_Paths, modules_Declared, modules_Submodules } from "../modules"
import { names_Types, names_Values, names_handles, names_Namespaces } from "../names"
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

  it("must declare the given types under their new names", () => {
    expect(declared(declare_module(spec_create(), ["VkGizmoInfo"], "application", Tags)).map((entry) => entry.name)).toEqual(["GizmoInfo"])
  })

  it("must list the types the tables place in the module", () => {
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

  it("must list a namespaced type in its module", () => {
    names_Types.VkGizmoThing = ["spin", "Gizmo"]
    modules_Declared.spin    = "application"
    const listed = declare_names("application")
    delete names_Types.VkGizmoThing
    delete modules_Declared.spin
    expect(listed).toContain("VkGizmoThing")
  })

  it("must declare a namespaced type inside its namespace", () => {
    names_Types.VkGizmoInfo = ["spin", "Gizmo"]
    modules_Declared.spin   = "application"
    const code = tests_rendered(declare_module(spec_create(), ["VkGizmoInfo"], "application", Tags))
    delete names_Types.VkGizmoInfo
    delete modules_Declared.spin
    expect(code).toContain("namespace spin:\n  type Gizmo")
  })

  it("must declare a listed type inside the listed type its table path names", () => {
    names_Types.VkGizmoInfo  = ["application", "Gizmo"]
    names_Types.VkWidgetInfo = ["application", "Gizmo", "Widget"]
    const code = tests_rendered(declare_module(spec_create(), ["VkGizmoInfo", "VkWidgetInfo"], "application", Tags))
    delete names_Types.VkGizmoInfo
    delete names_Types.VkWidgetInfo
    expect(code).toContain("type Gizmo {.extern.}= object\n  spin")
    expect(code).toContain("\n  type Widget {.extern.}= object")
    expect(code).not.toContain("namespace Gizmo:")
  })

  it("must move the nested listed types into their owner and keep the rest", () => {
    names_Types.VkGizmoInfo  = ["application", "Gizmo"]
    names_Types.VkWidgetInfo = ["application", "Gizmo", "Widget"]
    const result = atf_create()
    const module = atf_add_module(result, { path: modules_Paths.application, source: "" })
    const listed = declare_listed(spec_create(), ["VkGizmoInfo", "VkWidgetInfo"], Tags, result, module)
    const kept   = declare_nested(result, module, listed)
    delete names_Types.VkGizmoInfo
    delete names_Types.VkWidgetInfo
    expect(kept.map((entry) => entry.name)).toEqual(["VkGizmoInfo"])
  })

  it("must give a listed type the path of its namespace", () => {
    names_Types.VkGizmoInfo = ["spin", "Gizmo"]
    modules_Declared.spin   = "application"
    const result = atf_create()
    const module = atf_add_module(result, { path: modules_Paths.application, source: "" })
    const listed = declare_listed(spec_create(), ["VkGizmoInfo"], Tags, result, module)
    delete names_Types.VkGizmoInfo
    delete modules_Declared.spin
    expect(listed.map((entry) => entry.path)).toEqual([["spin"]])
  })

  it("must give a listed type of a module an empty path", () => {
    names_Types.VkGizmoInfo = ["validation", "Gizmo"]
    const result = atf_create()
    const module = atf_add_module(result, { path: modules_Paths.validation, source: "" })
    const listed = declare_listed(spec_create(), ["VkGizmoInfo"], Tags, result, module)
    delete names_Types.VkGizmoInfo
    expect(listed.map((entry) => entry.path)).toEqual([[]])
  })

  it("must give a listed type of a module the path of the namespace between the module and its name", () => {
    names_Types.VkGizmoInfo = ["validation", "debug", "Gizmo"]
    const result = atf_create()
    const module = atf_add_module(result, { path: modules_Paths.validation, source: "" })
    const listed = declare_listed(spec_create(), ["VkGizmoInfo"], Tags, result, module)
    delete names_Types.VkGizmoInfo
    expect(listed.map((entry) => entry.path)).toEqual([["debug"]])
  })

  it("must not give a namespace path to a listed type nested in another listed type", () => {
    names_Types.VkGizmoInfo  = ["application", "Gizmo"]
    names_Types.VkWidgetInfo = ["application", "Gizmo", "Widget"]
    const result = atf_create()
    const module = atf_add_module(result, { path: modules_Paths.application, source: "" })
    const listed = declare_listed(spec_create(), ["VkGizmoInfo", "VkWidgetInfo"], Tags, result, module)
    delete names_Types.VkGizmoInfo
    delete names_Types.VkWidgetInfo
    expect(listed.map((entry) => entry.path)).toEqual([[], []])
  })

  it("must not give a namespace path to a listed type of a submodule", () => {
    names_Types.VkGizmoInfo = ["image", "sampler", "Gizmo"]
    const result = atf_create()
    const module = atf_add_module(result, { path: modules_Paths.image, source: "" })
    const listed = declare_listed(spec_create(), ["VkGizmoInfo"], Tags, result, module)
    delete names_Types.VkGizmoInfo
    expect(listed.map((entry) => entry.path)).toEqual([[]])
  })

  it("must give a listed type without namespace an empty path", () => {
    const result = atf_create()
    const module = atf_add_module(result, { path: modules_Paths.application, source: "" })
    expect(declare_listed(spec_create(), ["VkGizmoInfo"], Tags, result, module).map((entry) => entry.path)).toEqual([[]])
  })

  it("must declare the constants of the module inside their namespace", () => {
    const spec   = atf_create()
    const source = atf_add_module(spec, { path: constants_Spec, source: "" })
    atf_module(spec, source).body = atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, source, "VK_QUEUE_FAMILY_IGNORED"), value: atf_add_expression_literal(spec, source, 0, "4294967295") }) } })
    expect(tests_rendered(declare_module(spec, [], "device/queue", Tags, new Map(), [], true))).toContain("namespace family:\n  const Ignored")
  })

  it("must put a submodule's types in the submodule", () => {
    names_Types.VkGizmoThing   = ["application", "Spin"]
    modules_Submodules.application = ["spin"]
    const child  = declare_names("application/spin")
    const parent = declare_names("application")
    delete names_Types.VkGizmoThing
    delete modules_Submodules.application
    expect(child).toContain("VkGizmoThing")
    expect(parent).not.toContain("VkGizmoThing")
  })

  it("must rename enum values and not mark the enum extern", () => {
    const code = tests_rendered(declare_module(spec_create(), ["VkGizmoKind"], "result", Tags))
    expect(code).toContain("enum\n  spin,\n  wobble\n")
    expect(code).not.toContain("extern")
  })

  it("must back an enum with i32 when the spec gives none", () => {
    expect(tests_rendered(declare_module(spec_create(), ["VkGizmoKind"], "result", Tags))).toContain("type GizmoKind {.backing:i32.}= enum\n")
  })

  it("must keep the spec's enum backing", () => {
    const spec  = spec_create()
    const kind  = spec.data.types.find((entry) => "object" in entry && entry.object.fields !== undefined && atf_source(spec, 0, (entry.object.name as Identifier).location as Location) === "VkGizmoKind")
    const link  = atf_add_link(spec, { type: atf_add_type_primitive(spec, 0, "u8") })
    ;(kind?.object as { link ?:{ start :Id, end :Id } }).link = { start: link, end: link }
    expect(tests_rendered(declare_module(spec, ["VkGizmoKind"], "result", Tags))).toContain("type GizmoKind {.backing:u8.}= enum\n")
  })

  it("must put the module's function pointers in its Fn namespace", () => {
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

  it("must keep the vendor tag when two enum values get the same name", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    const values = atf_statement_chain(spec, ["VK_GIZMO_KIND_SPIN", "VK_GIZMO_KIND_SPIN_EXT", "VK_GIZMO_KIND_TURN_EXT"].map((name) => atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, name), field: true }) } })))
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkGizmoKind"), keyword: atf_add_identifier(spec, module, "enum"), fields: values } }) } })
    expect(tests_rendered(declare_module(spec, ["VkGizmoKind"], "result", ["EXT"]))).toContain("= enum\n  spin,\n  spin_ext,\n  turn\n")
  })

  it("must keep the suffix when two enum values still get the same name", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    const values = atf_statement_chain(spec, ["VK_GIZMO_KIND_SPIN_CREATE_INFO", "VK_GIZMO_KIND_SPIN_INFO", "VK_GIZMO_KIND_TURN_INFO"].map((name) => atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, name), field: true }) } })))
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkGizmoKind"), keyword: atf_add_identifier(spec, module, "enum"), fields: values } }) } })
    names_Values.VK_GIZMO_KIND_ = ["_CREATE_INFO", "_INFO"]
    const code = tests_rendered(declare_module(spec, ["VkGizmoKind"], "result", ["EXT"]))
    delete names_Values.VK_GIZMO_KIND_
    expect(code).toContain("= enum\n  spin_create_info,\n  spin_info,\n  turn\n")
  })

  it("must keep handle values as they are", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/handles.atf", source: "" })
    const values = atf_statement_chain(spec, ["Null", "_"].map((name) => atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, name), field: true }) } })))
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationGizmo"), keyword: atf_add_identifier(spec, module, "enum"), fields: values } }) } })
    expect(tests_rendered(declare_module(spec, [], "application", Tags, new Map(), ["VkApplicationGizmo"]))).toContain("= enum\n  Null,\n  _\n")
  })

  it("must list the types that go into the module, with the rest of their path", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    const type   = (name :string) => atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, name), keyword: atf_add_identifier(spec, module, "struct") } }) } })
    atf_module(spec, module).body = atf_statement_chain(spec, [type("VkApplicationSpinKind"), type("VkApplicationWidget"), type("VkGizmoKind")])
    names_Namespaces["vk.application"] = ["spin"]
    const derived = declare_derived(spec, "application", Tags)
    delete names_Namespaces["vk.application"]
    expect(derived).toEqual([{ name: "VkApplicationSpinKind", path: ["spin"] }, { name: "VkApplicationWidget", path: [] }])
  })

  it("must put the members of a top level handle at the top of its own module", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    const type   = (name :string) => atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, name), keyword: atf_add_identifier(spec, module, "struct") } }) } })
    atf_module(spec, module).body = atf_statement_chain(spec, [type("VkApplicationKHR"), type("VkApplicationCreateInfoKHR")])
    expect(declare_derived(spec, "application", Tags, ["VkApplicationKHR"])).toEqual([{ name: "VkApplicationCreateInfoKHR", path: [], declared: "create_args", handle: "VkApplicationKHR" }])
  })

  it("must list a type alias once when two aliases get the same name", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    const target = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationWidgets"), keyword: atf_add_identifier(spec, module, "struct") } }) } })
    const alias  = (name :string) => atf_add_statement(spec, { type: { id: atf_add_type(spec, { alias: { name: atf_add_identifier(spec, module, name), target: atf_add_expression_identifier(spec, module, "VkApplicationWidgets") } }) } })
    atf_module(spec, module).body = atf_statement_chain(spec, [target, alias("VkApplicationWidget"), alias("VkApplicationWidgetKHR")])
    expect(declare_derived(spec, "application", Tags).map((entry) => entry.name)).toEqual(["VkApplicationWidgets", "VkApplicationWidget"])
  })

  it("must list the types that go into a submodule", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    const type   = (name :string) => atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, name), keyword: atf_add_identifier(spec, module, "struct") } }) } })
    atf_module(spec, module).body = atf_statement_chain(spec, [type("VkApplicationSpin"), type("VkApplicationSpinTurnKind"), type("VkApplicationWidget")])
    modules_Submodules.application = ["spin"]
    const child  = declare_derived(spec, "application/spin", Tags)
    const parent = declare_derived(spec, "application", Tags)
    delete modules_Submodules.application
    expect(child).toEqual([{ name: "VkApplicationSpin", path: [] }, { name: "VkApplicationSpinTurnKind", path: [] }])
    expect(parent).toEqual([{ name: "VkApplicationWidget", path: [] }])
  })

  it("must list every statement of a chain", () => {
    const ast = declare_module(spec_create(), ["VkGizmoInfo", "VkGizmoKind"], "application", Tags)
    expect(declare_chain(ast, atf_module(ast, 0).body as Id).length).toBe(2)
  })

  it("must import each submodule and alias only its main type", () => {
    const parent = atf_create()
    atf_add_module(parent, { path: "application.atf", source: "" })
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    const type   = (name :string) => atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, name), keyword: atf_add_identifier(spec, module, "struct") } }) } })
    atf_module(spec, module).body = atf_statement_chain(spec, [type("VkInfo"), type("VkKind")])
    const child  = declare_module(spec, ["VkInfo", "VkKind"], "application", Tags)
    declare_submodules(parent, "application", { "application/info": child })
    const code = tests_rendered(parent)
    expect(code).toContain("import ./application/info\n")
    expect(code).toContain("alias Info = info.Info\n")
    expect(code).not.toContain("alias Kind")
  })

  it("must skip an alias whose target gets the same new name", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    atf_module(spec, module).body = atf_statement_chain(spec, [
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationSpin2"), keyword: atf_add_identifier(spec, module, "struct") } }) } }),
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { alias: { name: atf_add_identifier(spec, module, "VkApplicationSpin2KHR"), target: atf_add_expression_identifier(spec, module, "VkApplicationSpin2") } }) } }),
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { alias: { name: atf_add_identifier(spec, module, "VkApplicationTurn"), target: atf_add_expression_identifier(spec, module, "VkApplicationSpin2") } }) } }),
    ])
    expect(declare_derived(spec, "application", Tags).map((entry) => entry.name)).toEqual(["VkApplicationSpin2", "VkApplicationTurn"])
  })

  it("must skip an alias whose target type gets the same new name", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    atf_module(spec, module).body = atf_statement_chain(spec, [
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationSpin2"), keyword: atf_add_identifier(spec, module, "struct") } }) } }),
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { alias: { name: atf_add_identifier(spec, module, "VkApplicationSpin2KHR"), target: atf_add_expression_type_primitive(spec, module, "VkApplicationSpin2") } }) } }),
    ])
    expect(declare_derived(spec, "application", Tags).map((entry) => entry.name)).toEqual(["VkApplicationSpin2"])
  })

  it("must skip types the tables already place", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationWidget"), keyword: atf_add_identifier(spec, module, "struct") } }) } })
    names_Types.VkApplicationWidget = ["application", "Widget"]
    expect(declare_derived(spec, "application", Tags)).toEqual([])
    delete names_Types.VkApplicationWidget
  })

  it("must declare types inside the namespaces of their path", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    const value  = atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, "VK_APPLICATION_SPIN_KIND_FAST"), field: true }) } })
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationSpinKind"), keyword: atf_add_identifier(spec, module, "enum"), fields: value } }) } })
    names_Namespaces["vk.application"] = ["spin"]
    const code = tests_rendered(declare_module(spec, [], "application", Tags))
    delete names_Namespaces["vk.application"]
    expect(code).toContain("namespace spin:\n  type Kind {.backing:i32.}= enum\n")
  })

  it("must declare flags as a Flag enum and a Flags set", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    const flags  = atf_add_statement(spec, { type: { id: atf_add_type(spec, { alias: { name: atf_add_identifier(spec, module, "VkApplicationSpinFlags"), target: atf_add_expression_identifier(spec, module, "VkFlags") } }) } })
    const bits   = atf_add_statement(spec, { type: { id: atf_add_type(spec, { alias: { name: atf_add_identifier(spec, module, "VkApplicationSpinFlagBits"), target: atf_add_expression_identifier(spec, module, "VkApplicationSpinFlags") } }) } })
    const bit    = atf_add_statement(spec, { variable: { id: atf_add_binding(spec, {
      name     : atf_add_identifier(spec, module, "VK_APPLICATION_SPIN_FAST_BIT"),
      dataType : atf_add_expression_type(spec, atf_add_type(spec, { primitive: { name: atf_add_identifier(spec, module, "VkApplicationSpinFlagBits") } })),
      value    : atf_add_expression_literal(spec, module, 0, "0x00000001"),
      pragmas  : atf_add_pragma(spec, { key: atf_add_expression_identifier(spec, module, "bitpos"), value: atf_add_expression_literal(spec, module, 0, "0") }),
    }) } })
    atf_module(spec, module).body = atf_statement_chain(spec, [flags, bits, bit])
    const code = tests_rendered(declare_module(spec, [], "application", Tags))
    expect(code).toContain("type SpinFlag {.backing:i32.}= enum\n  fast = 0\n")
    expect(code).toContain("type SpinFlags = vk.Flags32[vk.application.SpinFlag]\n")
    expect(code).not.toContain("Bits")
  })

  it("must declare table flags as a Flag enum and a set", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    const flags  = atf_add_statement(spec, { type: { id: atf_add_type(spec, { alias: { name: atf_add_identifier(spec, module, "VkSampleCountFlags"), target: atf_add_expression_identifier(spec, module, "VkFlags") } }) } })
    const bits   = atf_add_statement(spec, { type: { id: atf_add_type(spec, { alias: { name: atf_add_identifier(spec, module, "VkSampleCountFlagBits"), target: atf_add_expression_identifier(spec, module, "VkSampleCountFlags") } }) } })
    const bit    = atf_add_statement(spec, { variable: { id: atf_add_binding(spec, {
      name     : atf_add_identifier(spec, module, "VK_SAMPLE_COUNT_1_BIT"),
      dataType : atf_add_expression_type(spec, atf_add_type(spec, { primitive: { name: atf_add_identifier(spec, module, "VkSampleCountFlagBits") } })),
      value    : atf_add_expression_literal(spec, module, 0, "0x00000001"),
      pragmas  : atf_add_pragma(spec, { key: atf_add_expression_identifier(spec, module, "bitpos"), value: atf_add_expression_literal(spec, module, 0, "0") }),
    }) } })
    atf_module(spec, module).body = atf_statement_chain(spec, [flags, bits, bit])
    const code = tests_rendered(declare_module(spec, [], "image", Tags))
    expect(code).toContain("type SampleCountFlag {.backing:i32.}= enum\n  b1 = 0\n")
    expect(code).toContain("type SampleCount = vk.Flags32[vk.image.SampleCountFlag]\n")
  })

  it("must put handle members in the handle namespace, with an alias in the handle", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/handles.atf", source: "" })
    const values = atf_statement_chain(spec, ["Null", "_"].map((name) => atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, name), field: true }) } })))
    atf_module(spec, module).body = atf_statement_chain(spec, [
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationSpinEXT"), keyword: atf_add_identifier(spec, module, "enum"), fields: values } }) } }),
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationSpinCreateInfoEXT"), keyword: atf_add_identifier(spec, module, "struct") } }) } }),
    ])
    const code = tests_rendered(declare_module(spec, [], "application", ["EXT"], new Map(), ["VkApplicationSpinEXT"]))
    expect(code).toContain("namespace spin:\n  type create_args {.extern.}= object")
    expect(code).toContain("  alias create_args = vk.application.spin.create_args\n")
  })

  it("must add the member aliases to a handle that the types table names", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/handles.atf", source: "" })
    const values = atf_statement_chain(spec, ["Null", "_"].map((name) => atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, name), field: true }) } })))
    atf_module(spec, module).body = atf_statement_chain(spec, [
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkQueue"), keyword: atf_add_identifier(spec, module, "enum"), fields: values } }) } }),
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkDeviceQueueCreateInfo"), keyword: atf_add_identifier(spec, module, "struct") } }) } }),
    ])
    const code = tests_rendered(declare_module(spec, declare_names("device/queue"), "device/queue", Tags, new Map(), ["VkQueue"]))
    expect(code).toContain("  alias create_args = vk.device.queue.create_args\n")
  })

  it("must place a handle member in the handle namespace", () => {
    const names = names_handles(["VkApplicationSpinEXT"], ["EXT"])
    expect(declare_member(names, ["VkApplicationSpinEXT"], "VkApplicationSpinCreateInfoEXT")).toEqual({ name: "VkApplicationSpinCreateInfoEXT", path: ["spin"], declared: "create_args", handle: "VkApplicationSpinEXT" })
  })

  it("must not place types that are not handle members", () => {
    const names = names_handles(["VkApplicationSpinEXT"], ["EXT"])
    expect(declare_member(names, ["VkApplicationSpinEXT"], "VkApplicationWidget")).toBeNull()
    expect(declare_member(names, ["VkApplicationSpinEXT"], "VkApplicationSpinEXT")).toBeNull()
  })

  it("must give the declared name of a type statement", () => {
    const ast = declare_module(spec_create(), ["VkGizmoInfo"], "application", Tags)
    expect(declare_declared(ast, 0, atf_module(ast, 0).body as Id)).toBe("GizmoInfo")
  })

  it("must add aliases at the end of a handle's fields", () => {
    const ast = declare_module(spec_create(), ["VkGizmoKind"], "application", Tags)
    declare_aliases(ast, 0, atf_module(ast, 0).body as Id, [["vk", "application", "kind", "Flag"]])
    expect(tests_rendered(ast)).toContain(object_Subtypes + "\n  alias Flag = vk.application.kind.Flag\n")
  })


  it("must declare nothing for flags without a spec alias", () => {
    const result = atf_create()
    expect(declare_flags(spec_create(), "VkApplicationSpinFlags", Tags, result, atf_add_module(result, { path: modules_Paths.application, source: "" }))).toEqual([])
  })

  it("must declare derived flags as a Flag enum and a Flags set", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { alias: { name: atf_add_identifier(spec, module, "VkApplicationSpinFlags"), target: atf_add_expression_identifier(spec, module, "VkFlags") } }) } })
    const result = atf_create()
    const target = atf_add_module(result, { path: modules_Paths.application, source: "" })
    expect(declare_derived_type(spec, "application", { name: "VkApplicationSpinFlags", path: ["spin"] }, Tags, result, target, []).map((entry) => entry.path)).toEqual([["spin"], ["spin"]])
  })

  it("must declare a struct ending in Flags as a struct", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationSpinFlags"), keyword: atf_add_identifier(spec, module, "struct") } }) } })
    expect(tests_rendered(declare_module(spec, [], "application", Tags))).toContain("type SpinFlags {.extern.}= object")
  })

  it("must group handle member aliases under one label", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/handles.atf", source: "" })
    const values = atf_statement_chain(spec, ["Null", "_"].map((name) => atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, name), field: true }) } })))
    atf_module(spec, module).body = atf_statement_chain(spec, [
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationSpinEXT"), keyword: atf_add_identifier(spec, module, "enum"), fields: values } }) } }),
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { alias: { name: atf_add_identifier(spec, module, "VkApplicationSpinCreateFlagsEXT"), target: atf_add_expression_identifier(spec, module, "VkFlags") } }) } }),
      atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkApplicationSpinCreateInfoEXT"), keyword: atf_add_identifier(spec, module, "struct") } }) } }),
    ])
    const code = tests_rendered(declare_module(spec, [], "application", ["EXT"], new Map(), ["VkApplicationSpinEXT"]))
    expect(code.split(object_Subtypes).length).toBe(2)
  })

  it("must declare nothing for derived flag bits", () => {
    const result = atf_create()
    const target = atf_add_module(result, { path: modules_Paths.application, source: "" })
    expect(declare_derived_type(spec_create(), "application", { name: "VkApplicationSpinFlagBits", path: ["spin"] }, Tags, result, target, [])).toEqual([])
  })

  it("must declare other derived types as they are", () => {
    const result = atf_create()
    const target = atf_add_module(result, { path: modules_Paths.application, source: "" })
    expect(declare_derived_type(spec_create(), "application", { name: "VkGizmoInfo", path: ["gizmo"] }, Tags, result, target, []).map((entry) => entry.path)).toEqual([["gizmo"]])
  })

  it("must put types and function pointers that share a namespace together", () => {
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

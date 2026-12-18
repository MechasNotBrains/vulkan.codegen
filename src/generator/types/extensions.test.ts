//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_statement, atf_add_binding, atf_add_identifier, atf_add_expression_literal,
  atf_statement_chain, atf_module,
} from "@heysokam/astTF/helpers"
// @deps generator
import {
  extensions_Spec, extensions_value, extensions_list, extensions_module, extensions_constant, extensions_constants, extensions_enum, extensions_cstring, extensions_add, extensions_bindings,
} from "./extensions"
import { modules_Paths } from "../modules"
import { tests_rendered } from "../tests"


//______________________________________
// @section Helpers
//____________________________
const Tags = ["KHR", "EXT"]
//__________________
function spec_create (constants :[string, string][]) :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: extensions_Spec, source: "" })
  atf_module(ast, module).body = atf_statement_chain(ast, constants.map(([name, value]) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
    name  : atf_add_identifier(ast, module, name),
    value : atf_add_expression_literal(ast, module, /^[0-9]+$/.test(value) ? 0 : 2, value),
  }) } })))
  return ast
}


//______________________________________
// @section Extensions: Value
//____________________________
describe("mvulkan.generator.types | extensions value", () => {
  it("must drop VK_ and the vendor tag from an extension name", () => {
    expect(extensions_value("VK_EXT_gizmo_spin", Tags)).toEqual({ name: "gizmo_spin", vendor: "ext" })
  })

  it("must keep the vendor tag in front of an extension name that starts with a number", () => {
    expect(extensions_value("VK_EXT_16bit_spin", Tags)).toEqual({ name: "ext_16bit_spin", vendor: "ext" })
  })

  it("must keep the first word of an extension name that is not a vendor tag", () => {
    expect(extensions_value("VK_WIDGET_gizmo_spin", Tags)).toEqual({ name: "widget_gizmo_spin", vendor: null })
  })
})


//______________________________________
// @section Extensions: List
//____________________________
describe("mvulkan.generator.types | extensions list", () => {
  it("must list the constants, with a value only for strings", () => {
    const spec = spec_create([["VK_EXT_GIZMO_SPIN_SPEC_VERSION", "1"], ["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"]])
    expect(extensions_bindings(spec, 0).map((binding) => [binding.name, binding.value])).toEqual([["VK_EXT_GIZMO_SPIN_SPEC_VERSION", null], ["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"]])
  })

  it("must list each extension once", () => {
    const spec = spec_create([["VK_EXT_GIZMO_SPIN_SPEC_VERSION", "1"], ["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"]])
    expect(extensions_list(spec, Tags).map((entry) => [entry.name, entry.value])).toEqual([["gizmo_spin", "VK_EXT_gizmo_spin"]])
  })

  it("must list each extension constant without the extension prefix", () => {
    const spec = spec_create([["VK_EXT_GIZMO_SPIN_SPEC_VERSION", "1"], ["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"]])
    expect(extensions_list(spec, Tags)[0]?.constants.map((constant) => constant.name)).toEqual(["Version", "Name"])
  })

  it("must match a constant to the longest extension prefix", () => {
    const spec = spec_create([
      ["VK_EXT_GIZMO_EXTENSION_NAME", "VK_EXT_gizmo"],
      ["VK_EXT_GIZMO_SPIN_SPEC_VERSION", "1"],
      ["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"],
    ])
    expect(extensions_list(spec, Tags).map((entry) => entry.constants.map((constant) => constant.name))).toEqual([["Name"], ["Version", "Name"]])
  })

  it("must name extension constants in PascalCase without the dropped words", () => {
    expect(extensions_constant("EXTENSION_NAME")).toBe("Name")
    expect(extensions_constant("SPEC_VERSION")).toBe("Version")
  })

  it("must keep the vendor tag when two extensions get the same name", () => {
    const spec = spec_create([["VK_KHR_GIZMO_SPIN_EXTENSION_NAME", "VK_KHR_gizmo_spin"], ["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"], ["VK_EXT_WIDGET_EXTENSION_NAME", "VK_EXT_widget"]])
    expect(extensions_list(spec, Tags).map((entry) => entry.name)).toEqual(["gizmo_spin_khr", "gizmo_spin_ext", "widget"])
  })
})


//______________________________________
// @section Extensions: Declarations
//____________________________
describe("mvulkan.generator.types | extensions declarations", () => {
  function target () :{ result :astTF, module :number } {
    const result = atf_create()
    return { result, module: atf_add_module(result, { path: modules_Paths.extensions, source: "" }) }
  }

  it("must declare one namespace per extension with its constants", () => {
    const spec = spec_create([["VK_EXT_GIZMO_SPIN_SPEC_VERSION", "1"], ["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"]])
    const { result, module } = target()
    atf_module(result, module).body = atf_statement_chain(result, extensions_constants(spec, extensions_list(spec, Tags), result, module))
    expect(tests_rendered(result)).toContain("namespace gizmo_spin:\n  const Version = 1\n  const Name = \"VK_EXT_gizmo_spin\"\n")
  })

  it("must declare the Name enum with the cstring procedure after its values", () => {
    const spec = spec_create([["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"]])
    const { result, module } = target()
    atf_module(result, module).body = extensions_enum(result, module, extensions_list(spec, Tags))
    expect(tests_rendered(result)).toContain("  gizmo_spin = 0\n  proc cstring")
  })

  it("must give cstring one case branch per extension", () => {
    const spec = spec_create([["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"]])
    const { result, module } = target()
    atf_module(result, module).body = extensions_cstring(result, module, extensions_list(spec, Tags), 0)
    expect(tests_rendered(result)).toContain("proc cstring (N :Name) :ptr {.many.} u8=\n  case N:\n    of .gizmo_spin:\n      return vk.extensions.gizmo_spin.Name\n")
  })
})


//______________________________________
// @section Extensions: Module
//____________________________
describe("mvulkan.generator.types | extensions module", () => {
  function rendered () :string {
    const spec   = spec_create([["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"], ["VK_EXT_WIDGET_EXTENSION_NAME", "VK_EXT_widget"]])
    const result = atf_create()
    const module = atf_add_module(result, { path: modules_Paths.extensions, source: "" })
    atf_module(result, module).body = atf_statement_chain(result, extensions_module(spec, Tags, result, module))
    return tests_rendered(result)
  }

  it("must declare each extension name as Name in its namespace", () => {
    const code = rendered()
    expect(code).toContain("namespace gizmo_spin:\n  const Name = \"VK_EXT_gizmo_spin\"\n")
    expect(code).toContain("namespace widget:\n  const Name = \"VK_EXT_widget\"\n")
  })

  it("must add the extensions after the existing code", () => {
    const spec   = spec_create([["VK_EXT_GIZMO_SPIN_EXTENSION_NAME", "VK_EXT_gizmo_spin"]])
    const result = atf_create()
    const module = atf_add_module(result, { path: modules_Paths.extensions, source: "" })
    atf_module(result, module).body = atf_add_statement(result, { variable: { id: atf_add_binding(result, { name: atf_add_identifier(result, module, "wobble"), value: atf_add_expression_literal(result, module, 0, "1") }) } })
    extensions_add(spec, Tags, result)
    const code = tests_rendered(result)
    expect(code.indexOf("const wobble")).toBeLessThan(code.indexOf("type Name"))
  })

  it("must declare every extension as a value of the Name enum", () => {
    expect(rendered()).toContain("type Name {.backing:i32.}= enum\n  gizmo_spin = 0,\n  widget = 1\n")
  })

  it("must make cstring return the name of each value", () => {
    const code = rendered()
    expect(code).toContain("  proc cstring (N :Name) :ptr {.many.} u8=\n    case N:\n")
    expect(code).toContain("      of .gizmo_spin:\n        return vk.extensions.gizmo_spin.Name\n")
    expect(code).toContain("      of .widget:\n        return vk.extensions.widget.Name\n")
  })
})

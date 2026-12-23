//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_module, atf_statement, atf_alias, atf_expression, atf_source, atf_comment, atf_add_alias,
  atf_add_statement, atf_add_binding, atf_add_identifier, atf_add_expression_affix_dot, atf_statement_chain,
  atf_add_type, atf_add_expression_identifier, atf_add_expression_namespace, atf_add_procedure,
} from "@heysokam/astTF/helpers"
// @deps generator
import { header_object, header_module, header_deps, header_types, header_comment, module_sections, module_groups, module_namespace, header_paths, header_members_unresolved, header_label, header_separator, header_path_solve, header_License, module_Sections, module_Procedures, module_function } from "./header"
import { modules_registry } from "../modules"
import { flags_set } from "../types/flags"
import { header_references } from "./header"
import { tests_rendered } from "../tests"


//______________________________________
// @section Helpers
//____________________________
function chain (ast :astTF, first :Id | undefined) :Id[] {
  const result :Id[]= []
  let current = first
  while (current !== undefined) {
    result.push(current)
    current = (Object.values(atf_statement(ast, current))[0] as { next ?:Id }).next
  }
  return result
}
//__________________
function text (ast :astTF, id :Id) :string {
  const entry = atf_expression(ast, id)
  if ("identifier" in entry) return atf_source(ast, 0, (entry.identifier.name as Identifier).location as Location)
  if ("call" in entry) return `${text(ast, (entry.call as { name :Id }).name)}()`
  const affix = entry.affix as { left :Id, right :Id }
  return `${text(ast, affix.left)}.${text(ast, affix.right)}`
}
//__________________
function render (ast :astTF, id :Id, indent :string) :string {
  const statement = atf_statement(ast, id)
  if ("comment" in statement) {
    const comment = atf_comment(ast, statement.comment.id)
    const marker  = atf_source(ast, 0, (comment.kind as Identifier).location as Location)
    return atf_source(ast, 0, comment.text as Location).split("\n").map((line) => `${indent}${marker}${line}\n`).join("")
  }
  if ("alias" in statement) {
    const alias = atf_alias(ast, statement.alias.id)
    const name  = atf_source(ast, 0, (alias.name as Identifier).location as Location)
    const value = text(ast, alias.target as Id)
    if ((statement.alias as { private ?:boolean }).private === true) return `${indent}alias ${name} {.private.}= ${value}\n`
    return `${indent}alias ${name} = ${value}\n`
  }
  if ("import" in statement) {
    const entry  = statement.import as { path :Location, symbols :Id }
    const symbol = atf_alias(ast, entry.symbols)
    const rename = symbol.target === undefined ? "" : ` as ${text(ast, symbol.target as Id)}`
    return `${indent}from ${atf_source(ast, 0, entry.path)} import ${atf_source(ast, 0, (symbol.name as Identifier).location as Location)}${rename}\n`
  }
  const keyword = atf_expression(ast, (statement.expression as { id :Id }).id).keyword as { label :Identifier, value :Id, pragmas ?:Id }
  const body    = chain(ast, (atf_expression(ast, keyword.value).block as { body :Id }).body).map((inner) => render(ast, inner, indent + "  "))
  const private_ = keyword.pragmas === undefined ? "" : " {.private.}"
  return `${indent}namespace ${atf_source(ast, 0, keyword.label.location as Location)}${private_}:\n${body.join("")}`
}


//______________________________________
// @section Object: Header
//____________________________
describe("mvulkan.generator.object | header", () => {
  it("must add the module aliases and the private vk namespace in front of the module body", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "instance.atf", source: "" })
    const uses   = ["Flags32", "Result"].map((name) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
      name     : atf_add_identifier(ast, module, "value"),
      dataType : atf_add_expression_affix_dot(ast, module, ["vk", name]),
    }) } }))
    atf_module(ast, module).body = atf_statement_chain(ast, uses)
    header_object(ast, module, "VkInstance", [], modules_registry({}))
    expect(chain(ast, atf_module(ast, module).body).slice(0, 5).map((id) => render(ast, id, "")).join("")).toBe(
      "#:___________________________________________________________\n" +
      "#  mvulkan  |  Copyright (C) Ivan Mar (sOkam!)  |  MPL-2.0  :\n" +
      "#:___________________________________________________________\n" +
      "alias instance = @This()\n" +
      "alias This {.private.}= @This()\n" +
      "# @deps mvulkan\n" +
      "namespace vk {.private.}:\n" +
      "  alias instance = This\n" +
      "  alias Instance = This.Instance\n" +
      "  from ./types import Flags32\n" +
      "  from ./result import Result\n"
    )
  })
})


//______________________________________
// @section Header: Label
//____________________________
describe("mvulkan.generator.object | header path", () => {
  it("must solve the import path of a module in the same folder", () => {
    expect(header_path_solve("root/instance.atf", "root/types.atf")).toBe("./types")
  })

  it("must solve the import path of a module in a parent folder", () => {
    expect(header_path_solve("root/device/physical.atf", "root/types.atf")).toBe("../types")
  })

  it("must solve the import path of a module that has the same name as the folder of the importing module", () => {
    expect(header_path_solve("root/device/physical.atf", "root/device.atf")).toBe("../device")
  })

  it("must solve the import path of a module in a child folder", () => {
    expect(header_path_solve("root/instance.atf", "root/device/physical.atf")).toBe("./device/physical")
  })

  it("must import what a nested module uses", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "device/physical.atf", source: "" })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
      name     : atf_add_identifier(ast, module, "value"),
      dataType : atf_add_expression_affix_dot(ast, module, ["vk", "Flags32"]),
    }) } })
    header_object(ast, module, "VkPhysicalDevice", [], modules_registry({}))
    expect(tests_rendered(ast)).toContain("  from ../types import Flags32\n")
  })

  it("must put the aliases of a nested handle inside its namespace", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "device/physical.atf", source: "" })
    header_object(ast, module, "VkPhysicalDevice", [], modules_registry({}))
    expect(tests_rendered(ast)).toContain("  namespace device:\n    alias physical = This\n    alias Physical = This.Physical\n")
  })

  it("must import parent module symbols into the nested namespace", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "device/physical.atf", source: "" })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
      name     : atf_add_identifier(ast, module, "value"),
      dataType : atf_add_expression_affix_dot(ast, module, ["vk", "device", "gizmo_count"]),
    }) } })
    header_object(ast, module, "VkPhysicalDevice", [], modules_registry({}))
    expect(tests_rendered(ast)).toContain("  namespace device:\n    alias physical = This\n    alias Physical = This.Physical\n    from ../device import gizmo_count\n")
  })
})


describe("mvulkan.generator.object | header modules", () => {
  it("must import every module the body uses inside the private vk namespace", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "instance.atf", source: "" })
    const uses   = [["vk", "validation", "Properties"], ["vk", "extensions", "Properties"]].map((path) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
      name     : atf_add_identifier(ast, module, "value"),
      dataType : atf_add_expression_affix_dot(ast, module, path),
    }) } }))
    atf_module(ast, module).body = atf_statement_chain(ast, uses)
    header_object(ast, module, "VkInstance", [], modules_registry({}))
    const code = tests_rendered(ast)
    expect(code).toContain("  import ./validation\n")
    expect(code).toContain("  import ./extensions\n")
  })

  it("must import a renamed module under its new name", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "instance.atf", source: "" })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
      name     : atf_add_identifier(ast, module, "value"),
      dataType : atf_add_expression_affix_dot(ast, module, ["vk", "Fn", "Void"]),
    }) } })
    header_object(ast, module, "VkInstance", [], modules_registry({}))
    expect(tests_rendered(ast)).toContain("  import ./functions as Fn\n")
  })
})


describe("mvulkan.generator.object | header imports", () => {
  function module_create (path :string, uses :string[][]) :{ ast :astTF, module :Id } {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path, source: "" })
    if (uses.length > 0) atf_module(ast, module).body = atf_statement_chain(ast, uses.map((use) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
      name     : atf_add_identifier(ast, module, "value"),
      dataType : atf_add_expression_affix_dot(ast, module, use),
    }) } })))
    return { ast, module }
  }

  it("must import a name from the module the registry gives for it", () => {
    const { ast, module } = module_create("instance.atf", [["vk", "Gizmo"]])
    header_object(ast, module, "VkInstance", [], { ...modules_registry({}), Gizmo: "types" })
    expect(tests_rendered(ast)).toContain("  from ./types import Gizmo\n")
  })

  it("must return every name that no module declares, without importing it", () => {
    const { ast, module } = module_create("instance.atf", [["vk", "Gizmo"], ["vk", "Widget", "Data"]])
    expect(header_object(ast, module, "VkInstance", [], modules_registry({}))).toEqual(["Gizmo", "Widget"])
    expect(tests_rendered(ast)).not.toContain("import Gizmo")
  })

  it("must not import the names declared by the module itself or by its own header", () => {
    const { ast, module } = module_create("instance.atf", [["vk", "Gizmo"], ["vk", "instance", "Flag"], ["vk", "Instance"]])
    expect(header_object(ast, module, "VkInstance", [], { ...modules_registry({}), Gizmo: "instance" })).toEqual([])
    expect(tests_rendered(ast)).not.toContain("import Gizmo")
  })

  it("must alias a module to This when it uses itself", () => {
    const { ast, module } = module_create("validation.atf", [["vk", "validation", "Gizmo"]])
    expect(header_module(ast, module, modules_registry({}))).toEqual([])
    const code = tests_rendered(ast)
    expect(code).toContain("alias This {.private.}= @This()\n")
    expect(code).toContain("namespace vk {.private.}:\n  alias validation = This\n")
  })

  it("must alias its own module to This", () => {
    const { ast, module } = module_create("gizmo.atf", [["vk", "gizmo", "Spin"]])
    expect(header_module(ast, module, modules_registry({ gizmo: ast }))).toEqual([])
    expect(tests_rendered(ast)).toContain("namespace vk {.private.}:\n  alias gizmo = This\n")
  })

  it("must skip the vk namespace when nothing is imported", () => {
    const { ast, module } = module_create("functions.atf", [])
    expect(header_module(ast, module, modules_registry({}))).toEqual([])
    expect(tests_rendered(ast)).not.toContain("namespace vk")
  })

  it("must alias the module of an object named after its own module to This", () => {
    const { ast, module } = module_create("memory.atf", [["vk", "memory", "allocate_args"]])
    header_object(ast, module, "VkDeviceMemory", [], modules_registry({}))
    const code = tests_rendered(ast)
    expect(code).toContain("namespace vk {.private.}:\n  alias memory = This\n  alias Memory = This.Memory\n")
    expect(code).not.toContain("namespace memory:")
  })

  it("must import a module with the name of a nested object", () => {
    const { ast, module } = module_create("command/buffer.atf", [["vk", "buffer", "Barrier"]])
    header_object(ast, module, "VkCommandBuffer", [], modules_registry({}))
    expect(tests_rendered(ast)).toContain("  import ../buffer\n")
  })

  it("must find the paths used in the instantiation of a type", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = flags_set(ast, module, "Flags32", ["vk", "gizmo"], "", "Flag", "Flags")
    expect(header_paths(ast, module).map((path) => path.join("."))).toContain("vk.gizmo.Flag")
  })

  it("must find the names used in the instantiation of a type", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = flags_set(ast, module, "Flags32", ["vk", "gizmo"], "", "Flag", "Flags")
    expect(header_references(ast, module)).toContain("gizmo")
  })

  it("must give the imports without the license", () => {
    const { ast, module } = module_create("functions.atf", [["vk", "Flags32"]])
    const { statements, unresolved } = header_deps(ast, module, modules_registry({}))
    expect(unresolved).toEqual([])
    atf_module(ast, module).body = atf_statement_chain(ast, statements)
    const code = tests_rendered(ast)
    expect(code).not.toContain(header_License.split("\n")[0] ?? "")
    expect(code).toContain("namespace vk {.private.}:\n  from ./types import Flags32\n")
  })

  it("must put the types imports after the license of the types module", () => {
    const { ast, module } = module_create("types.atf", [["vk", "clear", "Color"]])
    const body = atf_module(ast, module).body as Id
    atf_module(ast, module).body = atf_statement_chain(ast, [header_comment(ast, module, header_License), body])
    expect(header_types(ast, module, { ...modules_registry({}), clear: "types" })).toEqual([])
    const code    = tests_rendered(ast)
    const license = header_License.split("\n").map((line) => "#" + line).join("\n") + "\n"
    expect(code).toStartWith(license)
    expect(code).toContain("namespace vk {.private.}:\n  alias clear = This.clear\n")
    expect(code.split(license).length - 1).toBe(1)
  })

  it("must add the license and the imports", () => {
    const { ast, module } = module_create("functions.atf", [["vk", "Flags32"]])
    expect(header_module(ast, module, modules_registry({}))).toEqual([])
    const code = tests_rendered(ast)
    expect(code).toStartWith(header_License.split("\n").map((line) => "#" + line).join("\n") + "\n")
    expect(code).toContain("namespace vk {.private.}:\n  from ./types import Flags32\n")
    expect(code).not.toContain("alias This")
  })
})


function paths_module_create (path :string, uses :string[][]) :{ ast :astTF, module :Id } {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path, source: "" })
  atf_module(ast, module).body = atf_statement_chain(ast, uses.map((use) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
    name     : atf_add_identifier(ast, module, "value"),
    dataType : atf_add_expression_affix_dot(ast, module, use),
  }) } })))
  return { ast, module }
}
//__________________
describe("mvulkan.generator.object | header paths", () => {
  it("must return the full path of every reference to the vk namespace, once", () => {
    const { ast, module } = paths_module_create("gizmo.atf", [["vk", "gizmo", "spin", "Kind"], ["vk", "Widget"], ["vk", "gizmo", "spin", "Kind"]])
    expect(header_paths(ast, module)).toEqual([["vk", "gizmo", "spin", "Kind"], ["vk", "Widget"]])
  })

  it("must leave out the paths that do not start with the vk namespace", () => {
    const { ast, module } = paths_module_create("gizmo.atf", [["gizmo", "spin"]])
    expect(header_paths(ast, module)).toEqual([])
  })
})


describe("mvulkan.generator.object | header members unresolved", () => {
  it("must return paths that the module does not declare", () => {
    const { ast, module } = paths_module_create("validation.atf", [["vk", "validation", "spin", "Kind"], ["vk", "validation", "Fn", "Turn"]])
    expect(header_members_unresolved(ast, module, { validation: [{ path: "Fn", namespace: true }, { path: "Fn.Turn", namespace: false }] })).toEqual(["vk.validation.spin.Kind"])
  })

  it("must accept a path into a member of a type that the module declares", () => {
    const { ast, module } = paths_module_create("validation.atf", [["vk", "validation", "Gizmo", "spin"]])
    expect(header_members_unresolved(ast, module, { validation: [{ path: "Gizmo", namespace: false }] })).toEqual([])
  })

  it("must accept a path to a namespace that the module declares", () => {
    const { ast, module } = paths_module_create("validation.atf", [["vk", "validation", "Fn"]])
    expect(header_members_unresolved(ast, module, { validation: [{ path: "Fn", namespace: true }] })).toEqual([])
  })

  it("must return paths that a namespace does not declare", () => {
    const { ast, module } = paths_module_create("validation.atf", [["vk", "validation", "spin", "Kind"]])
    expect(header_members_unresolved(ast, module, { validation: [{ path: "spin", namespace: true }, { path: "spin.Fn", namespace: true }] })).toEqual(["vk.validation.spin.Kind"])
  })

  it("must leave out the paths that do not go into a module", () => {
    const { ast, module } = paths_module_create("validation.atf", [["vk", "Gizmo", "spin"], ["vk", "validation"]])
    expect(header_members_unresolved(ast, module, {})).toEqual([])
  })
})


describe("mvulkan.generator.object | module namespace", () => {
  it("must be true for a namespace statement", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "base.atf", source: "" })
    const inner  = atf_add_statement(ast, { expression: { id: atf_add_expression_identifier(ast, module, "target") } })
    const id     = atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "Fn", inner) } })
    expect(module_namespace(ast, module, id)).toBe(true)
  })

  it("must be false for a statement that is not a namespace", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "base.atf", source: "" })
    const id     = atf_add_statement(ast, { expression: { id: atf_add_expression_identifier(ast, module, "target") } })
    expect(module_namespace(ast, module, id)).toBe(false)
  })
})


describe("mvulkan.generator.object | module function", () => {
  it("must detect the Fn namespace", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "base.atf", source: "" })
    const inner  = () => atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "Kind"), target: atf_add_expression_identifier(ast, module, "target") } }) } })
    const fn     = atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, module_Sections.functions, inner()) } })
    const other  = atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "spin", inner()) } })
    expect(module_function(ast, module, fn)).toBe(true)
    expect(module_function(ast, module, other)).toBe(false)
  })
})


describe("mvulkan.generator.object | module sections", () => {
  it("must put the types and then the constants under their sections", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "base.atf", source: "" })
    const target = () => atf_add_expression_identifier(ast, module, "target")
    atf_module(ast, module).body = atf_statement_chain(ast, [
      atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "count"), value: target() }) } }),
      atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "Gizmo"), target: target() } }) } }),
      atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "Widget"), target: target() } }) } }),
    ])
    module_sections(ast, module, module_groups(ast, module))
    expect(tests_rendered(ast)).toBe(
      "\n\n" +
      "#_______________________________________\n" +
      "# @section Type Declaration\n" +
      "#_____________________________\n" +
      "type Gizmo = target\n" +
      "#___________________\n" +
      "type Widget = target\n" +
      "\n\n" +
      "#_______________________________________\n" +
      "# @section Constants\n" +
      "#_____________________________\n" +
      "const count = target\n"
    )
  })

  it("must put other namespaces under Type Declaration", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "base.atf", source: "" })
    const target = () => atf_add_expression_identifier(ast, module, "target")
    const inner  = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "Kind"), target: target() } }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, [
      atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "spin", inner) } }),
      atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "Gizmo"), target: target() } }) } }),
    ])
    module_sections(ast, module, module_groups(ast, module))
    const code = tests_rendered(ast)
    expect(code).toContain("# @section Type Declaration\n#_____________________________\ntype Gizmo = target\nnamespace spin:\n")
    expect(code).not.toContain("@section Fn")
  })

  it("must put imports and aliases under Submodules", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "base.atf", source: "" })
    const target = () => atf_add_expression_identifier(ast, module, "target")
    atf_module(ast, module).body = atf_statement_chain(ast, [
      atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "Gizmo"), target: target() } }) } }),
      atf_add_statement(ast, { alias: { id: atf_add_alias(ast, { name: atf_add_identifier(ast, module, "Spin"), target: target() }) } }),
    ])
    module_sections(ast, module, module_groups(ast, module))
    const code = tests_rendered(ast)
    expect(code).toContain("# @section " + module_Sections.submodules + "\n#_____________________________\nalias Spin = target\n")
    expect(code.indexOf(module_Sections.submodules)).toBeLessThan(code.indexOf(module_Sections.types))
  })

  it("must put the Fn namespace between the types and the constants", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "base.atf", source: "" })
    const target = () => atf_add_expression_identifier(ast, module, "target")
    const inner  = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "Spin"), target: target() } }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, [
      atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "count"), value: target() }) } }),
      atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "Fn", inner) } }),
      atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "Gizmo"), target: target() } }) } }),
    ])
    module_sections(ast, module, module_groups(ast, module))
    expect(tests_rendered(ast)).toBe(
      "\n\n" +
      "#_______________________________________\n" +
      "# @section Type Declaration\n" +
      "#_____________________________\n" +
      "type Gizmo = target\n" +
      "\n\n" +
      "#_______________________________________\n" +
      "# @section Fn\n" +
      "#_____________________________\n" +
      "namespace Fn:\n" +
      "  type Spin = target\n" +
      "\n\n" +
      "#_______________________________________\n" +
      "# @section Constants\n" +
      "#_____________________________\n" +
      "const count = target\n"
    )
  })

  it("must put procedures under the section the table gives their module", () => {
    module_Procedures.gizmo = "Spin"
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "turn"), impure: true }) } })
    module_sections(ast, module, module_groups(ast, module))
    delete module_Procedures.gizmo
    expect(tests_rendered(ast)).toContain("# @section Spin\n#_____________________________\nproc turn")
  })

  it("must leave procedures of other modules without a section", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    atf_module(ast, module).body = atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "turn"), impure: true }) } })
    module_sections(ast, module, module_groups(ast, module))
    expect(tests_rendered(ast)).not.toContain("@section")
  })

  it("must put the version procedures under Process", () => {
    expect(module_Procedures.version).toBe("Process")
  })
})


describe("mvulkan.generator.object | header separator", () => {
  it("must create a separator comment statement of twenty characters", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "vulkan/instance.atf", source: "" })
    atf_module(ast, module).body = header_separator(ast, module)
    expect(tests_rendered(ast)).toBe("#___________________\n")
  })
})


describe("mvulkan.generator.object | header label", () => {
  it("must create a single line label comment statement", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "vulkan/instance.atf", source: "" })
    atf_module(ast, module).body = header_label(ast, module, "Subtypes")
    expect(tests_rendered(ast)).toBe("# Subtypes\n")
  })
})


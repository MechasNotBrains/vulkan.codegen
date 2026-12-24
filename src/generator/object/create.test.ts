//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_add_type, atf_add_procedure, atf_add_statement,
  atf_add_binding, atf_statement_chain, atf_source, atf_statement, atf_type, atf_alias, atf_expression, atf_module,
  atf_pragma_find, atf_pragma, atf_add_pragma_key, atf_add_expression_identifier, atf_pragma_filter, atf_comment,
  atf_add_pragma, atf_add_expression_literal, atf_add_expression_type, atf_source, atf_add_expression_namespace, atf_statement_next,
} from "@heysokam/astTF/helpers"
// @deps generator
import { object_create, object_Pragmas, object_member, object_member_unique, object_pointer_name, object_platform, object_category, object_category_function, object_categories, type object_Member, object_handle, object_declare, object_type, object_next_set, object_namespace_merge, object_module_path, object_arguments, object_isMember, object_structs, object_type_name } from "./create"
import { names_path, names_Extending } from "../names"
import { tests_rendered } from "../tests"
import { instance_Config } from "./instance"


//______________________________________
// @section Helpers
//____________________________
const Tags = ["KHR"]
//__________________
function spec_create (extra :string[] = [], pointers :string[] = []) :astTF {
  const ast       = atf_create()
  const handles   = atf_add_module(ast, { path: "vulkan/handles.atf", source: "" })
  const functions = atf_add_module(ast, { path: "vulkan/commands.atf", source: "" })
  const open      = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, handles, "_"), field: true }) } })
  const handle    = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, handles, "VkInstance"), keyword: atf_add_identifier(ast, handles, "enum"), fields: open } }) } })
  atf_module(ast, handles).body = handle
  const procedure = (name :string) => atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, functions, name), impure: true }) } })
  const pointer   = (name :string) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: {
    id       : atf_add_procedure(ast, { name: atf_add_identifier(ast, functions, name), impure: true }),
    mutable  : false,
    optional : false,
  } }) } })
  atf_module(ast, functions).body = atf_statement_chain(ast, [procedure("vkCreateInstance"), procedure("vkDestroyInstance"), procedure("vkCreateDevice"), ...extra.map(procedure), ...pointers.map(pointer)])
  const structs = atf_add_module(ast, { path: "vulkan/structs.atf", source: "" })
  const field   = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, structs, "flags"), field: true }) } })
  const info    = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, structs, "VkInstanceCreateInfo"), keyword: atf_add_identifier(ast, structs, "struct"), fields: field } }) } })
  const flags   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, structs, "VkInstanceCreateFlags"), target: atf_add_expression_identifier(ast, structs, "VkFlags") } }) } })
  const other   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, structs, "VkDeviceCreateInfo"), keyword: atf_add_identifier(ast, structs, "struct") } }) } })
  const bits    = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, structs, "VkInstanceCreateFlagBits"), target: atf_add_expression_identifier(ast, structs, "VkInstanceCreateFlags") } }) } })
  const bitpos  = atf_add_pragma(ast, { key: atf_add_expression_identifier(ast, structs, "bitpos"), value: atf_add_expression_literal(ast, structs, 0, "0") })
  const bit     = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
    name     : atf_add_identifier(ast, structs, "VK_INSTANCE_CREATE_ENUMERATE_PORTABILITY_BIT_KHR"),
    dataType : atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, structs, "VkInstanceCreateFlagBits") } })),
    value    : atf_add_expression_literal(ast, structs, 0, "0x00000001"),
    pragmas  : bitpos,
  }) } })
  atf_module(ast, structs).body = atf_statement_chain(ast, [flags, info, other, bits, bit])
  return ast
}
//__________________
function members (ast :astTF) :string[] {
  const handle = chain(ast, atf_module(ast, 0).body).map((id) => atf_statement(ast, id)).find((statement) => "type" in statement)
  const object = atf_type(ast, (handle?.type as { id :Id }).id).object as { fields :Id }
  return chain(ast, object.fields)
    .map((id) => atf_statement(ast, id))
    .filter((statement) => "alias" in statement)
    .map((statement) => {
      const alias = atf_alias(ast, (statement.alias as { id :Id }).id)
      return `${name(ast, 0, alias.name)}=${dotted(ast, alias.target as Id)}`
    })
}
//__________________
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
function name (ast :astTF, module :Id, identifier :unknown) :string {
  return atf_source(ast, module, (identifier as Identifier).location as Location)
}
//__________________
function functions (ast :astTF) :Id[] {
  const namespace = chain(ast, atf_module(ast, 0).body)
    .map((id) => atf_statement(ast, id))
    .find((statement) => "expression" in statement)
  const keyword = atf_expression(ast, (namespace?.expression as { id :Id }).id).keyword as { value :Id }
  return chain(ast, (atf_expression(ast, keyword.value).block as { body :Id }).body)
    .map((id) => atf_statement(ast, id))
    .filter((statement) => "procedure" in statement)
    .map((statement) => (statement.procedure as { id :Id }).id)
}
//__________________
function dotted (ast :astTF, id :Id) :string {
  const entry = atf_expression(ast, id)
  if ("identifier" in entry) return name(ast, 0, (entry.identifier as { name :Identifier }).name)
  const affix = entry.affix as { left :Id, right :Id }
  return `${dotted(ast, affix.left)}.${dotted(ast, affix.right)}`
}
//__________________
function flags_target (ast :astTF) :string {
  const flags = ast.data.types.find((entry) => "alias" in entry && name(ast, 0, (entry.alias as { name :Identifier }).name) === "Flags")
  const affix = atf_expression(ast, (flags?.alias as { target :Id }).target).affix as { left :Id, right :Id }
  const set   = atf_type(ast, (atf_expression(ast, affix.right).type as { id :Id }).id).primitive as { name :Identifier, instantiation :Id }
  const first = atf_expression(ast, set.instantiation).identifier as { name :Identifier, next ?:Id }
  expect(first.next).toBeUndefined()
  return `${dotted(ast, affix.left)}.${name(ast, 0, set.name)}[${name(ast, 0, first.name)}]`
}


//______________________________________
// @section Instance: Build
//____________________________
describe("mvulkan.generator.object | handle", () => {
  function procedure_create (ast :astTF, first :string | null) :Id {
    const module   = atf_add_module(ast, { path: "test.atf", source: "" })
    const argument = first === null ? undefined : atf_add_binding(ast, { name: atf_add_identifier(ast, module, "gizmo"), dataType: atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, first) } })) })
    return atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "vkSpin"), arguments: argument, impure: true })
  }

  it("must give the handle of a function, which is the type of its first argument", () => {
    const ast = atf_create()
    expect(object_handle(ast, 0, procedure_create(ast, "VkPhysicalDevice"))).toBe("VkPhysicalDevice")
  })

  it("must give no handle for a function without arguments", () => {
    const ast = atf_create()
    expect(object_handle(ast, 0, procedure_create(ast, null))).toBeNull()
  })

  it("must list the function argument type names through pointers", () => {
    const ast      = atf_create()
    const module   = atf_add_module(ast, { path: "test.atf", source: "" })
    const shader   = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "VkShaderModule") } })
    const second   = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "shader"), dataType: atf_add_expression_type(ast, atf_add_type(ast, { ptr: { target: atf_add_expression_type(ast, shader) } })) })
    const first    = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "device"), dataType: atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "VkDevice") } })), next: second })
    const function_id = atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "vkSpin"), arguments: first, impure: true })
    expect(object_arguments(ast, module, function_id)).toEqual(["VkDevice", "VkShaderModule"])
  })
})


describe("mvulkan.generator.object | isMember", () => {
  const shader = { ...instance_Config, handle: "VkShaderModule", object: ["shader"] }
  const vendors = ["KHR", "EXT", "ARM"]

  it("must be a member when an argument is the object handle", () => {
    expect(object_isMember(shader, ["VkDevice", "VkShaderModule"], vendors)).toBe(true)
  })

  it("must be a member when an argument is an object struct", () => {
    expect(object_isMember(shader, ["VkDevice", "VkShaderModuleCreateInfo", "VkShaderModuleIdentifierEXT"], vendors)).toBe(true)
  })

  it("must not be a member when an argument is a struct of a longer handle", () => {
    const pipeline = { ...instance_Config, handle: "VkPipeline", object: ["pipeline"] }
    expect(object_isMember(pipeline, ["VkDevice", "VkPipelineLayoutCreateInfo"], vendors, ["VkPipeline", "VkPipelineLayout"])).toBe(false)
    expect(object_isMember(pipeline, ["VkDevice", "VkPipelineGizmoInfo"], vendors, ["VkPipeline", "VkPipelineLayout"])).toBe(true)
  })

  it("must not be a member when the arguments are another handle", () => {
    expect(object_isMember(shader, ["VkDevice", "VkShaderEXT"], vendors)).toBe(false)
    expect(object_isMember(shader, ["VkDevice", "VkShaderInstrumentationCreateInfoARM", "VkShaderInstrumentationARM"], vendors)).toBe(false)
  })

  const handles = ["VkInstance", "VkDevice", "VkGizmo"]
  function procedure_add (ast :astTF, name :string, args :[string, string][], structs :[string, string, string][] = []) :void {
    const module = 1
    const type   = (type_name :string) => atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, type_name) } }))
    const added  = structs.map(([struct, field, field_type]) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: {
      name    : atf_add_identifier(ast, module, struct),
      keyword : atf_add_identifier(ast, module, "struct"),
      fields  : atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, field), dataType: type(field_type), field: true }) } }),
    } }) } }))
    let first :Id | undefined = undefined
    for (const [arg, arg_type] of [...args].reverse()) first = atf_add_binding(ast, { name: atf_add_identifier(ast, module, arg), dataType: type(arg_type), next: first })
    const procedure = atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, module, name), arguments: first, impure: true }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, [...added, procedure, ...chain(ast, atf_module(ast, module).body)])
  }

  it("must not copy a function with another handle as argument and no object argument", () => {
    const ast = spec_create()
    procedure_add(ast, "vkDestroyInstanceGizmo", [["device", "VkDevice"], ["gizmo", "VkGizmo"]])
    expect(tests_rendered(object_create(ast, Tags, instance_Config, handles))).not.toContain("vkDestroyInstanceGizmo")
  })

  it("must copy a function without another handle as argument", () => {
    const ast = spec_create()
    procedure_add(ast, "vkGetInstanceSpinProperties", [["device", "VkDevice"], ["properties", "VkInstanceSpinProperties"]])
    expect(tests_rendered(object_create(ast, Tags, instance_Config, handles))).toContain("C.vkGetInstanceSpinProperties")
  })

  it("must copy a function with another handle as argument and an object handle field in a struct argument", () => {
    const ast = spec_create()
    procedure_add(ast, "vkGetInstanceGizmo", [["device", "VkDevice"], ["gizmo", "VkGizmo"], ["info", "VkGizmoInfoKHR"]], [["VkGizmoInfoKHR", "instance", "VkInstance"]])
    expect(tests_rendered(object_create(ast, Tags, instance_Config, handles))).toContain("C.vkGetInstanceGizmo")
  })

  it("must not copy a function with another handle as argument and an object struct field in a struct argument", () => {
    const ast = spec_create()
    procedure_add(ast, "vkSetInstanceGizmo", [["device", "VkDevice"], ["gizmo", "VkGizmo"], ["info", "VkGizmoInfoKHR"]], [["VkGizmoInfoKHR", "create", "VkInstanceCreateInfo"]])
    expect(tests_rendered(object_create(ast, Tags, instance_Config, handles))).not.toContain("vkSetInstanceGizmo")
  })

  it("must give the type name through pointers and array elements", () => {
    const ast     = atf_create()
    const module  = atf_add_module(ast, { path: "test.atf", source: "" })
    const element = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "VkPhysicalDevice") } })
    const array   = atf_add_expression_type(ast, atf_add_type(ast, { array: { element } }))
    const pointer = atf_add_expression_type(ast, atf_add_type(ast, { ptr: { target: atf_add_expression_type(ast, element) } }))
    expect(object_type_name(ast, module, array)).toBe("VkPhysicalDevice")
    expect(object_type_name(ast, module, pointer)).toBe("VkPhysicalDevice")
    expect(object_type_name(ast, module, undefined)).toBeNull()
  })

  it("must map each struct name to its field type names", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const type   = (name :string) => atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, name) } }))
    const first  = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "gizmo"), dataType: type("VkGizmo"), field: true }) } })
    const second = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "count"), dataType: atf_add_expression_type(ast, atf_add_type(ast, { ptr: { target: type("uint32_t") } })), field: true }) } })
    const fields = atf_statement_chain(ast, [first, second])
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkGizmoInfo"), keyword: atf_add_identifier(ast, module, "struct"), fields } }) } })
    expect(object_structs(ast).get("VkGizmoInfo")).toEqual(["VkGizmo", "uint32_t"])
  })
})


describe("mvulkan.generator.object | type", () => {
  it("must name a member type of a handle", () => {
    expect(object_type(instance_Config, "VkInstanceCreateInfo", Tags)).toBe("create_args")
  })

  it("must name the member type of an extending struct as a type", () => {
    names_Extending.add("VkImageFormatListCreateInfo")
    expect(object_type({ ...instance_Config, handle: "VkImage", object: ["image"] }, "VkImageFormatListCreateInfo", Tags)).toBe("FormatListCreate")
    names_Extending.delete("VkImageFormatListCreateInfo")
  })

  it("must name the member type of a struct listed in the owned table", () => {
    const pipeline = { ...instance_Config, handle: "VkPipeline", object: ["pipeline"] }
    expect(object_type(pipeline, "VkComputePipelineCreateInfo", Tags)).toBe("create_compute_args")
    expect(object_type(pipeline, "VkGraphicsPipelineCreateInfo", Tags)).toBe("create_graphics_args")
  })

  it("must not name a member type of a longer handle", () => {
    const image = { ...instance_Config, handle: "VkImage", object: ["image"] }
    expect(object_type(image, "VkImageViewCreateInfo", Tags, ["VkImage", "VkImageView"])).toBeNull()
    expect(object_type(image, "VkImageCreateInfo", Tags, ["VkImage", "VkImageView"])).toBe("create_args")
  })

  it("must not name a member type listed in the types table", () => {
    expect(object_type({ ...instance_Config, handle: "VkPipeline", object: ["pipeline"] }, "VkPipelineShaderStageCreateInfo", Tags)).toBeNull()
  })

  it("must name a member type of a handle with a vendor tag", () => {
    expect(object_type({ ...instance_Config, handle: "VkSwapchainKHR" }, "VkSwapchainCreateInfoKHR", Tags)).toBe("create_args")
  })

  it("must give no name to the handle itself", () => {
    expect(object_type({ ...instance_Config, handle: "VkSwapchainKHR" }, "VkSwapchainKHR", Tags)).toBeNull()
  })

  it("must name a member type spelled with the object path instead of the handle name", () => {
    expect(object_type({ ...instance_Config, handle: "VkQueue", object: ["device", "queue"] }, "VkDeviceQueueCreateInfo", Tags)).toBe("create_args")
  })
})


describe("mvulkan.generator.object | declare", () => {
  it("must add the declared types after the object", () => {
    const target = atf_create()
    const module = atf_add_module(target, { path: "gizmo.atf", source: "" })
    atf_module(target, module).body = atf_add_statement(target, { variable: { id: atf_add_binding(target, { name: atf_add_identifier(target, module, "spin") }) } })
    const declared = atf_create()
    const source   = atf_add_module(declared, { path: "gizmo.atf", source: "" })
    atf_module(declared, source).body = atf_statement_chain(declared, ["turn", "wobble"].map((value) => atf_add_statement(declared, { variable: { id: atf_add_binding(declared, { name: atf_add_identifier(declared, source, value) }) } })))
    object_declare(target, declared)
    const code = tests_rendered(target)
    expect(code.indexOf("spin")).toBeLessThan(code.indexOf("turn"))
    expect(code.indexOf("turn")).toBeLessThan(code.indexOf("wobble"))
  })

  it("must skip a declared type that the object already declares", () => {
    const target = atf_create()
    const module = atf_add_module(target, { path: "gizmo.atf", source: "" })
    atf_module(target, module).body = atf_add_statement(target, { type: { id: atf_add_type(target, { alias: { name: atf_add_identifier(target, module, "Flags"), target: atf_add_expression_identifier(target, module, "u32") } }) } })
    const declared = atf_create()
    const source   = atf_add_module(declared, { path: "gizmo.atf", source: "" })
    atf_module(declared, source).body = atf_statement_chain(declared, ["Flags", "Spin"].map((name) => atf_add_statement(declared, { type: { id: atf_add_type(declared, { alias: { name: atf_add_identifier(declared, source, name), target: atf_add_expression_identifier(declared, source, "u32") } }) } })))
    object_declare(target, declared)
    const code = tests_rendered(target)
    expect(code.split("type Flags").length - 1).toBe(1)
    expect(code).toContain("type Spin")
  })

  it("must skip the declared Fn namespace when the object has one", () => {
    const target = atf_create()
    const module = atf_add_module(target, { path: "gizmo.atf", source: "" })
    const spin   = atf_add_statement(target, { variable: { id: atf_add_binding(target, { name: atf_add_identifier(target, module, "spin") }) } })
    atf_module(target, module).body = atf_add_statement(target, { expression: { id: atf_add_expression_namespace(target, module, "Fn", spin) } })
    const declared = atf_create()
    const source   = atf_add_module(declared, { path: "gizmo.atf", source: "" })
    const turn     = atf_add_statement(declared, { variable: { id: atf_add_binding(declared, { name: atf_add_identifier(declared, source, "turn") }) } })
    const wobble   = atf_add_statement(declared, { variable: { id: atf_add_binding(declared, { name: atf_add_identifier(declared, source, "wobble") }) } })
    atf_module(declared, source).body = atf_statement_chain(declared, [atf_add_statement(declared, { expression: { id: atf_add_expression_namespace(declared, source, "Fn", turn) } }), wobble])
    object_declare(target, declared)
    const code = tests_rendered(target)
    expect(code.split("namespace Fn").length - 1).toBe(1)
    expect(code).not.toContain("turn")
    expect(code).toContain("wobble")
  })

  it("must add the contents of a declared namespace to the object namespace with the same name", () => {
    const target = atf_create()
    const module = atf_add_module(target, { path: "gizmo.atf", source: "" })
    const spin   = atf_add_statement(target, { variable: { id: atf_add_binding(target, { name: atf_add_identifier(target, module, "spin") }) } })
    atf_module(target, module).body = atf_add_statement(target, { expression: { id: atf_add_expression_namespace(target, module, "features", spin) } })
    const declared = atf_create()
    const source   = atf_add_module(declared, { path: "gizmo.atf", source: "" })
    const turn     = atf_add_statement(declared, { variable: { id: atf_add_binding(declared, { name: atf_add_identifier(declared, source, "turn") }) } })
    atf_module(declared, source).body = atf_add_statement(declared, { expression: { id: atf_add_expression_namespace(declared, source, "features", turn) } })
    object_declare(target, declared)
    const code = tests_rendered(target)
    expect(code.split("namespace features").length - 1).toBe(1)
    expect(code.indexOf("spin")).toBeLessThan(code.indexOf("turn"))
  })

  it("must set the next statement of a statement", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const spin   = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "spin") }) } })
    const turn   = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "turn") }) } })
    object_next_set(ast, spin, turn)
    expect(atf_statement_next(ast, spin)).toBe(turn)
    object_next_set(ast, spin, undefined)
    expect(atf_statement_next(ast, spin)).toBeUndefined()
  })

  it("must merge the namespaces of a namespace into the namespaces with the same name", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const spin   = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "spin") }) } })
    const turn   = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "turn") }) } })
    const wobble = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "wobble") }) } })
    const left   = atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "outer", atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "inner", spin) } })) } })
    const right  = atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "outer", atf_statement_chain(ast, [atf_add_statement(ast, { expression: { id: atf_add_expression_namespace(ast, module, "inner", turn) } }), wobble])) } })
    object_namespace_merge(ast, left, right)
    atf_module(ast, module).body = left
    const code = tests_rendered(ast)
    expect(code.split("namespace inner").length - 1).toBe(1)
    expect(code.indexOf("spin")).toBeLessThan(code.indexOf("turn"))
    expect(code.indexOf("turn")).toBeLessThan(code.indexOf("wobble"))
  })

  it("must add the contents of a nested declared namespace to the nested object namespace with the same name", () => {
    const target = atf_create()
    const module = atf_add_module(target, { path: "gizmo.atf", source: "" })
    const spin   = atf_add_statement(target, { variable: { id: atf_add_binding(target, { name: atf_add_identifier(target, module, "spin") }) } })
    const inner  = atf_add_statement(target, { expression: { id: atf_add_expression_namespace(target, module, "collection", spin) } })
    atf_module(target, module).body = atf_add_statement(target, { expression: { id: atf_add_expression_namespace(target, module, "fuchsia", inner) } })
    const declared = atf_create()
    const source   = atf_add_module(declared, { path: "gizmo.atf", source: "" })
    const turn     = atf_add_statement(declared, { variable: { id: atf_add_binding(declared, { name: atf_add_identifier(declared, source, "turn") }) } })
    const nested   = atf_add_statement(declared, { expression: { id: atf_add_expression_namespace(declared, source, "collection", turn) } })
    atf_module(declared, source).body = atf_add_statement(declared, { expression: { id: atf_add_expression_namespace(declared, source, "fuchsia", nested) } })
    object_declare(target, declared)
    const code = tests_rendered(target)
    expect(code.split("namespace collection").length - 1).toBe(1)
    expect(code.indexOf("spin")).toBeLessThan(code.indexOf("turn"))
  })
})


describe("mvulkan.generator.object | create", () => {
  it("must create the module of the object in a new ast", () => {
    const ast = object_create(spec_create(), Tags, instance_Config)
    expect(ast.data.modules.map((module) => module.path)).toEqual(["instance.atf"])
  })

  it("must copy only the instance functions into the C namespace", () => {
    const ast   = object_create(spec_create(), Tags, instance_Config)
    const names = functions(ast).map((id) => name(ast, 0, ast.data.procedures[id]?.name))
    expect(names).toEqual(["vkCreateInstance", "vkDestroyInstance"])
  })

  it("must add the section marker of the C namespace right before it", () => {
    const ast        = object_create(spec_create(), Tags, instance_Config)
    const statements = chain(ast, atf_module(ast, 0).body).map((id) => atf_statement(ast, id))
    const namespace  = statements.findIndex((statement) => "expression" in statement)
    const marker     = statements[namespace - 1]
    const comment    = marker !== undefined && "comment" in marker ? atf_comment(ast, marker.comment.id) : undefined
    expect(comment === undefined ? null : atf_source(ast, 0, comment.text as Location)).toBe(
      "_______________________________________\n" +
      " @section C Functions\n" +
      "_____________________________"
    )
  })

  it("must add the type declaration section marker right before the type declaration", () => {
    const ast        = object_create(spec_create(), Tags, instance_Config)
    const statements = chain(ast, atf_module(ast, 0).body).map((id) => atf_statement(ast, id))
    const declaration = statements.findIndex((statement) => "type" in statement)
    const marker     = statements[declaration - 1]
    const comment    = marker !== undefined && "comment" in marker ? atf_comment(ast, marker.comment.id) : undefined
    expect(comment === undefined ? null : atf_source(ast, 0, comment.text as Location).split("\n")[1]).toBe(" @section Type Declaration")
  })

  it("must put two empty lines before every section marker", () => {
    const ast = object_create(spec_create(), Tags, instance_Config)
    const markers = chain(ast, atf_module(ast, 0).body)
      .map((id) => atf_statement(ast, id))
      .filter((statement) => "comment" in statement && atf_source(ast, 0, atf_comment(ast, (statement.comment as { id :Id }).id).text as Location).includes("@section"))
    expect(markers.length).toBe(4)
    for (const marker of markers) {
      const comment = atf_comment(ast, (marker.comment as { id :Id }).id)
      expect(ast.data.formats[comment.fmt as Id]?.newlines).toBe(2)
    }
  })

  it("must alias every function member of the type at the module level", () => {
    const ast     = object_create(spec_create(), Tags, instance_Config)
    const aliases = chain(ast, atf_module(ast, 0).body)
      .map((id) => atf_statement(ast, id))
      .filter((statement) => "alias" in statement)
      .map((statement) => {
        const alias = atf_alias(ast, (statement.alias as { id :Id }).id)
        return `${name(ast, 0, alias.name)}=${dotted(ast, alias.target as Id)}`
      })
    expect(aliases).toEqual(["create=Instance.create", "destroy=Instance.destroy"])
  })

  it("must mark every object type declared as a member as extern", () => {
    const ast = object_create(spec_create(), Tags, instance_Config)
    const args = ast.data.types.find((entry) => "object" in entry && name(ast, 0, (entry.object as { name :Identifier }).name) === "create_args")
    const pragmas = (args?.object as { pragmas ?:Id } | undefined)?.pragmas
    expect(pragmas === undefined ? null : atf_pragma_find(ast, 0, pragmas, "extern")).not.toBeNull()
  })

  it("must mark every function of the C namespace as extern", () => {
    const ast = object_create(spec_create(), Tags, instance_Config)
    for (const id of functions(ast)) {
      const first = ast.data.procedures[id]?.pragmas as Id | undefined
      expect(first === undefined ? null : atf_pragma_find(ast, 0, first, "extern")).not.toBeNull()
    }
  })

  it("must drop the spec pragmas", () => {
    const spec = spec_create()
    for (const procedure of spec.data.procedures) procedure.pragmas = atf_add_pragma_key(spec, 1, "successcodes")
    const handle = spec.data.types.find((entry) => "object" in entry)?.object as { pragmas ?:Id }
    handle.pragmas = atf_add_pragma_key(spec, 0, "dispatchable")
    const ast = object_create(spec, Tags, instance_Config)
    atf_pragma_filter(ast, object_Pragmas)
    for (const id of functions(ast)) {
      const first = ast.data.procedures[id]?.pragmas as Id
      expect(atf_pragma(ast, first).next).toBeUndefined()
    }
    const type = ast.data.types.find((entry) => "object" in entry)?.object as { pragmas ?:Id }
    expect(type.pragmas).toBeUndefined()
  })

  it("must keep the sentinel pragma", () => {
    expect(object_Pragmas).toContain("sentinel")
  })

  it("must keep the inline pragma", () => {
    const spec = spec_create()
    for (const procedure of spec.data.procedures) procedure.pragmas = atf_add_pragma_key(spec, 1, "inline")
    const ast = object_create(spec, Tags, instance_Config)
    atf_pragma_filter(ast, object_Pragmas)
    for (const id of functions(ast)) {
      const first = ast.data.procedures[id]?.pragmas as Id | undefined
      expect(first === undefined ? null : atf_pragma_find(ast, 0, first, "inline")).not.toBeNull()
    }
  })

  it("must skip the member of a function that is an alias of another function", () => {
    const spec  = spec_create(["vkCreateInstanceKHR"])
    const alias = spec.data.procedures.find((procedure) => name(spec, 1, procedure.name) === "vkCreateInstanceKHR")
    if (alias !== undefined) alias.pragmas = atf_add_pragma(spec, { key: atf_add_expression_identifier(spec, 1, "alias"), value: atf_add_expression_identifier(spec, 1, "vkCreateInstance") })
    const code = tests_rendered(object_create(spec, Tags, instance_Config))
    expect(code).toContain("alias create = C.vkCreateInstance\n")
    expect(code).not.toContain("C.vkCreateInstanceKHR\n")
  })

  it("must give the platform of a platform module path", () => {
    expect(object_platform("vulkan/platform/ohos.atf")).toBe("ohos")
  })

  it("must give no platform for any other module path", () => {
    expect(object_platform("vulkan/commands.atf")).toBeNull()
  })

  it("must put the member of a platform function inside the namespace of its platform", () => {
    const spec     = spec_create()
    const platform = atf_add_module(spec, { path: "vulkan/platform/gizmo.atf", source: "" })
    atf_module(spec, platform).body = atf_add_statement(spec, { procedure: { id: atf_add_procedure(spec, { name: atf_add_identifier(spec, platform, "vkResetInstance"), impure: true }) } })
    const code = tests_rendered(object_create(spec, Tags, instance_Config))
    expect(code).toContain("  namespace gizmo:\n    alias reset = C.vkResetInstance\n")
  })

  it("must keep the vendor tag of a function whose member name is taken", () => {
    const code = tests_rendered(object_create(spec_create(["vkCreateInstanceKHR"]), Tags, instance_Config))
    expect(code).toContain("alias create = C.vkCreateInstance\n")
    expect(code).toContain("alias create_khr = C.vkCreateInstanceKHR\n")
  })

  it("must alias each object type inside its type", () => {
    const ast = object_create(spec_create(), Tags, instance_Config)
    expect(members(ast).slice(0, 3)).toEqual(["Flag=vk.instance.Flag", "Flags=vk.instance.Flags", "create_args=vk.instance.create_args"])
  })

  it("must give the object module path as its file path words", () => {
    expect(object_module_path({ ...instance_Config, path: "gizmo/instance.atf" })).toEqual(["gizmo", "instance"])
    expect(object_module_path(instance_Config)).toEqual(["instance"])
  })

  it("must alias each object type from the object module path", () => {
    const ast = object_create(spec_create(), Tags, { ...instance_Config, path: "gizmo/instance.atf" })
    expect(members(ast).slice(0, 3)).toEqual(["Flag=vk.gizmo.instance.Flag", "Flags=vk.gizmo.instance.Flags", "create_args=vk.gizmo.instance.create_args"])
  })

  it("must put each function's function pointer in the Fn section", () => {
    const code = tests_rendered(object_create(spec_create(["vkGetInstanceProcAddr"], ["PFN_vkCreateInstance", "PFN_vkGetInstanceProcAddr", "PFN_vkCreateDevice"]), Tags, instance_Config))
    expect(code).toContain(
      "#_______________________________________\n" +
      "# @section Fn\n" +
      "#_____________________________\n" +
      "namespace Fn:\n" +
      "  type Create = proc () :void\n" +
      "  type ProcGet = proc () :void\n"
    )
    expect(code).not.toContain("type CreateDevice")
  })

  it("must join the words of a member into a function pointer name, vendor tag included", () => {
    expect(object_pointer_name(["surface", "capabilities", "get2_ext"])).toBe("SurfaceCapabilitiesGet2Ext")
  })

  it("must name the function pointer of a function after its member, vendor tag included", () => {
    const code = tests_rendered(object_create(spec_create(["vkCreateInstanceKHR"], ["PFN_vkCreateInstance", "PFN_vkCreateInstanceKHR"]), Tags, instance_Config))
    expect(code).toContain("  type Create = proc () :void\n")
    expect(code).toContain("  type CreateKhr = proc () :void\n")
  })

  it("must skip function pointers of other functions", () => {
    const code = tests_rendered(object_create(spec_create(["vkGetInstanceProcAddr"], ["PFN_vkGetInstanceProcAddr", "PFN_vkGetInstanceProcAddrKHR"]), Tags, instance_Config))
    expect(code.split("type ProcGet").length - 1).toBe(1)
  })

  it("must alias the Fn namespace of the module inside its type", () => {
    const ast = object_create(spec_create([], ["PFN_vkCreateInstance"]), Tags, instance_Config)
    expect(members(ast)).toContain("Fn=vk.instance.Fn")
  })

  it("must separate the subtypes from each other", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain(
      "type Flag {.backing:i32.}= enum\n" +
      "  enumerate_portability = 0\n" +
      "#___________________\n" +
      "type Flags = vk.Flags32[Flag]\n" +
      "#___________________\n" +
      "type create_args {.extern.}= object\n"
    )
  })

  it("must back the flag bits enum with i32", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain("type Flag {.backing:i32.}= enum\n")
  })

  it("must put the object types in their own section after the type", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain(
      "#_______________________________________\n" +
      "# @section Subtypes\n" +
      "#_____________________________\n" +
      "type Flag {.backing:i32.}= enum\n"
    )
  })

  it("must declare flag bits as an enum of bit positions", () => {
    const ast    = object_create(spec_create(), Tags, instance_Config)
    const flag   = ast.data.types.find((entry) => "object" in entry && name(ast, 0, (entry.object as { name :Identifier }).name) === "Flag")
    const fields = chain(ast, (flag?.object as { fields :Id }).fields).map((id) => {
      const binding = ast.data.bindings[(atf_statement(ast, id).variable as { id :Id }).id]
      const value   = atf_expression(ast, binding?.value as Id).literal as { value :Location }
      return `${name(ast, 0, binding?.name)}=${atf_source(ast, 0, value.value)}`
    })
    expect(fields).toEqual(["enumerate_portability=0"])
  })

  it("must declare flags as Flags32 of the flag bits", () => {
    const ast   = object_create(spec_create(), Tags, instance_Config)
    expect(flags_target(ast)).toBe("vk.Flags32[Flag]")
  })

  it("must declare 64-bit flags as Flags64", () => {
    const spec  = spec_create()
    const mask  = spec.data.types.find((entry) => "alias" in entry && name(spec, 2, (entry.alias as { name :Identifier }).name) === "VkInstanceCreateFlags")
    ;(mask?.alias as { pragmas ?:Id }).pragmas = atf_add_pragma_key(spec, 2, "bitwidth")
    const ast   = object_create(spec, Tags, instance_Config)
    expect(flags_target(ast)).toBe("vk.Flags64[Flag]")
  })

  it("must name a member after its verb", () => {
    expect(object_member(instance_Config, names_path("vkCreateInstance", Tags))).toEqual(["create"])
  })

  it("must name a member after the rest of its object and its verb", () => {
    expect(object_member(instance_Config, names_path("vkEnumerateInstanceLayerProperties", Tags))).toEqual(["properties", "layer", "enumerate"])
    expect(object_member(instance_Config, names_path("vkGetInstanceProcAddr", Tags))).toEqual(["proc", "get"])
  })

  it("must nest longer member paths in namespaces", () => {
    const code = tests_rendered(object_create(spec_create(["vkEnumerateInstanceExtensionProperties", "vkEnumerateInstanceLayerProperties"]), Tags, instance_Config))
    expect(code).toContain(
      "  namespace properties:\n" +
      "    namespace extension:\n" +
      "      alias enumerate = C.vkEnumerateInstanceExtensionProperties\n" +
      "    namespace layer:\n" +
      "      alias enumerate = C.vkEnumerateInstanceLayerProperties\n"
    )
    expect(code).toContain(
      "namespace properties:\n" +
      "  namespace extension:\n" +
      "    alias enumerate = Instance.properties.extension.enumerate\n" +
      "  namespace layer:\n" +
      "    alias enumerate = Instance.properties.layer.enumerate\n"
    )
  })

  it("must categorize a member by its verb", () => {
    expect(object_category(["create"])).toBe("Create/Destroy")
    expect(object_category(["destroy"])).toBe("Create/Destroy")
    expect(object_category(["proc", "get"])).toBe("Access Helpers")
    expect(object_category(["properties", "layer", "enumerate"])).toBe("Access Helpers")
  })

  it("must categorize a supported query as an access helper", () => {
    expect(object_category(["surface", "supported"])).toBe("Access Helpers")
  })

  it("must keep every member of a namespace in the same category", () => {
    const members = [
      { name: ["memory", "allocate"], target: "vkAllocateMemory" },
      { name: ["memory", "Opaque", "capture", "address", "get"], target: "vkGetDeviceMemoryOpaqueCaptureAddress" },
      { name: ["create"], target: "vkCreateDevice" },
    ]
    const categories = object_categories(members)
    expect(categories.get(members[0] as object_Member)).toBe("Access Helpers")
    expect(categories.get(members[1] as object_Member)).toBe("Access Helpers")
    expect(categories.get(members[2] as object_Member)).toBe("Create/Destroy")
  })

  it("must categorize a function by the verb of its spec name", () => {
    expect(object_category_function("vkGetPhysicalDeviceSurfaceCapabilitiesKHR")).toBe("Access Helpers")
    expect(object_category_function("vkCreateInstance")).toBe("Create/Destroy")
    expect(object_category_function("vkResetGizmo")).toBe("Process")
  })

  it("must keep a member name that is not taken", () => {
    expect(object_member_unique([{ name: ["destroy"] }], ["create"], "KHR")).toEqual(["create"])
  })

  it("must add the vendor tag to a member name that is taken", () => {
    expect(object_member_unique([{ name: ["surface", "get2"] }], ["surface", "get2"], "EXT")).toEqual(["surface", "get2_ext"])
  })

  it("must categorize a verb with a vendor tag like the verb", () => {
    expect(object_category(["surface", "capabilities", "get2_ext"])).toBe("Access Helpers")
    expect(object_category(["cooperative", "matrix", "properties", "get_nv"])).toBe("Access Helpers")
  })

  it("must categorize a numbered verb like the verb", () => {
    expect(object_category(["surface", "capabilities", "get2"])).toBe("Access Helpers")
  })

  it("must categorize a verb without a category as process", () => {
    expect(object_category(["submit"])).toBe("Process")
  })

  it("must label the section of the C namespace as C Functions", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain(
      "#_______________________________________\n" +
      "# @section C Functions\n" +
      "#_____________________________\n" +
      "namespace C:\n"
    )
  })

  it("must declare the aliases of the module under their own section", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain(
      "#_______________________________________\n" +
      "# @section Aliases\n" +
      "#_____________________________\n" +
      "alias create = Instance.create\n"
    )
  })

  it("must label the member types of the type as its subtypes", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain("\n  _\n  # Subtypes\n  alias Flag = vk.instance.Flag\n")
  })

  it("must label member aliases with their verb category", () => {
    const code = tests_rendered(object_create(spec_create(["vkGetInstanceProcAddr"]), Tags, instance_Config))
    expect(code).toContain("\n  # Create/Destroy\n  alias create = C.vkCreateInstance\n  alias destroy = C.vkDestroyInstance\n")
    expect(code).toContain("\n  # Access Helpers\n  namespace proc:\n")
  })

  it("must not name a member for another object's function", () => {
    expect(object_member(instance_Config, names_path("vkCreateDevice", Tags))).toBeNull()
    expect(object_member(instance_Config, names_path("vkEnumeratePhysicalDevices", Tags))).toBeNull()
  })

  it("must not name a member for a function of its own submodule", () => {
    const image = { ...instance_Config, handle: "VkImage", object: ["image"] }
    expect(object_member(image, names_path("vkCreateImageView", Tags), "VkDevice")).toBeNull()
    expect(object_member(image, names_path("vkDestroyImageView", Tags), "VkDevice")).toBeNull()
  })

  it("must name the Cmd functions as command buffer members", () => {
    const buffer = { ...instance_Config, handle: "VkCommandBuffer", object: ["command", "buffer"] }
    expect(object_member(buffer, names_path("vkCmdClearColorImage", Tags), "VkCommandBuffer")).toEqual(["clear", "color"])
    expect(object_member(buffer, names_path("vkCmdBindPipeline", Tags), "VkCommandBuffer")).toEqual(["pipeline", "enable"])
  })

  it("must name a member without a verb", () => {
    const buffer = { ...instance_Config, handle: "VkCommandBuffer", object: ["command", "buffer"] }
    expect(object_member(buffer, names_path("vkCmdPipelineBarrier", Tags), "VkCommandBuffer")).toEqual(["pipeline", "barrier"])
  })

  it("must not name a member for a function named under a sibling object", () => {
    const physical = { ...instance_Config, handle: "VkPhysicalDevice", object: ["device", "physical"] }
    expect(object_member(physical, names_path("vkCreateDevice", Tags), "VkPhysicalDevice")).toBeNull()
  })

  it("must not name a member for a function outside of an object without parent", () => {
    expect(object_member(instance_Config, names_path("vkCreateXlibSurfaceKHR", Tags), "VkInstance")).toBeNull()
  })

  it("must not name a member for a function that takes another handle", () => {
    const buffer = { ...instance_Config, handle: "VkCommandBuffer", object: ["command", "buffer"] }
    expect(object_member(buffer, names_path("vkCreateCommandPool", Tags), "VkDevice")).toBeNull()
  })

  it("must declare the Instance type with a member alias for each of its functions", () => {
    const ast    = object_create(spec_create(), Tags, instance_Config)
    const handle = chain(ast, atf_module(ast, 0).body).map((id) => atf_statement(ast, id)).find((statement) => "type" in statement)
    const entry  = atf_type(ast, (handle?.type as { id :Id }).id)
    const object = entry.object as { name :Identifier, fields :Id }
    expect(name(ast, 0, object.name)).toBe("Instance")
    const members = chain(ast, object.fields)
      .map((id) => atf_statement(ast, id))
      .filter((statement) => "alias" in statement)
      .map((statement) => {
        const alias = atf_alias(ast, (statement.alias as { id :Id }).id)
        return `${name(ast, 0, alias.name)}=${dotted(ast, alias.target as Id)}`
      })
    expect(members).toEqual([
      "Flag=vk.instance.Flag", "Flags=vk.instance.Flags", "create_args=vk.instance.create_args",
      "create=C.vkCreateInstance", "destroy=C.vkDestroyInstance",
    ])
  })
})

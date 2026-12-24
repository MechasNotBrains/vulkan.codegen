//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_add_type, atf_add_expression_type,
  atf_add_binding, atf_add_statement, atf_statement_chain, atf_module, atf_expression, atf_type, atf_source,
  atf_add_expression_identifier, atf_add_procedure, atf_add_expression_type_primitive, atf_binding, atf_add_expression,
  atf_expression_identifier_name, atf_add_pragma,
} from "@heysokam/astTF/helpers"
// @deps generator
import {
  names_path, names_type, names_parent, names_member, names_member_info, names_member_is, names_handle_member, names_handle_prefixes, names_words, names_collisions, names_Tagged, names_Platforms, names_platform_types, names_rename_type, names_kinds, names_handles, names_functions, names_Commands, names_rename, names_pointer, names_remap, names_function, names_prefix_remove, names_binding_rename, names_owners, names_values,
  names_enum_value, names_enum_prefix, names_enum_suffixed, names_constant, names_define, names_Arguments, names_enum_values, names_structures, names_Paths, names_platforms, names_Presentation, names_Functions, names_Constants, names_Members, names_Fields, names_Qualifiers, names_Values, names_Phrases, names_Types, names_Namespaces, names_Extending, names_extending,
} from "./names"
import { tests_rendered } from "./tests"
import { modules_Owners } from "./modules"


//______________________________________
// @section Helpers
//____________________________
const Tags     = ["KHR", "EXT", "NV", "NVX", "AMD", "HUAWEI"]
const Handles  = ["VkInstance", "VkDevice", "VkPhysicalDevice"]
//__________________
function ast_create (names :string[]) :{ ast :astTF, bindings :Id[] } {
  const ast      = atf_create()
  const module   = atf_add_module(ast, { path: "vulkan/instance.atf", source: "" })
  const bindings = names.map((name, index) => {
    const used = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, name) } })
    return atf_add_binding(ast, { name: atf_add_identifier(ast, module, `value${index}`), dataType: atf_add_expression_type(ast, used) })
  })
  atf_module(ast, module).body = atf_statement_chain(ast, bindings.map((id) => atf_add_statement(ast, { variable: { id } })))
  return { ast, bindings }
}
//__________________
function dotted (ast :astTF, id :Id) :string {
  const entry = atf_expression(ast, id)
  if ("identifier" in entry) return atf_source(ast, 0, (entry.identifier.name as Identifier).location as Location)
  if ("type" in entry) {
    const type = atf_type(ast, entry.type.id)
    return "primitive" in type ? atf_source(ast, 0, type.primitive.name.location as Location) : ""
  }
  const affix = entry.affix as { left :Id, right :Id }
  return `${dotted(ast, affix.left)}.${dotted(ast, affix.right)}`
}
//__________________
function renamed (ast :astTF, binding :Id | undefined) :string {
  return dotted(ast, ast.data.bindings[binding ?? 0]?.dataType as Id)
}
//__________________
function literal (ast :astTF, id :Id) :string {
  const entry = atf_expression(ast, id)
  if (!("affix" in entry)) return dotted(ast, id)
  const affix = entry.affix as { operator :{ name :Identifier }, right :Id }
  return atf_source(ast, 0, affix.operator.name.location as Location) + dotted(ast, affix.right)
}


//______________________________________
// @section Names: Rename
//____________________________
describe("mvulkan.generator.names | rename", () => {
  it("must rename an Info member to its args", () => {
    expect(names_member("BeginInfo")).toBe("begin_args")
    expect(names_member("InheritanceRenderingInfo")).toBe("inheritanceRendering_args")
    expect(names_member("SubmitInfo2")).toBe("submit_args2")
  })

  it("must rename a member with the members table before the Info rule", () => {
    expect(names_member("CreateInfo")).toBe("create_args")
    expect(names_member("CreateFlags")).toBe("Flags")
  })

  it("must not rename a member that is neither in the table nor an Info", () => {
    expect(names_member("Properties")).toBeNull()
  })

  it("must give the member of the longest handle that starts the struct name", () => {
    expect(names_handle_member("VkCommandBufferBeginInfo", ["VkCommandPool", "VkCommandBuffer"], Tags)).toEqual(["vk", "command", "Buffer", "begin_args"])
  })

  it("must give the member of a struct named with the object path of its handle", () => {
    expect(names_handle_member("VkMemoryAllocateInfo", ["VkDeviceMemory"], Tags)).toEqual(["vk", "memory", "Memory", "allocate_args"])
  })

  it("must give the prefixes of a handle: its name and its object path", () => {
    expect(names_handle_prefixes("VkDeviceMemory", Tags)).toEqual(["VkDeviceMemory", "VkMemory"])
    expect(names_handle_prefixes("VkQueue", Tags)).toEqual(["VkQueue", "VkDeviceQueue"])
  })

  it("must only rename an Info struct named with the object path of its handle", () => {
    expect(names_handle_member("VkMemoryCreateFlags", ["VkDeviceMemory"], Tags)).toBeNull()
  })

  it("must rename a struct listed in the owned table as the member of its handle", () => {
    expect(names_handle_member("VkComputePipelineCreateInfo", ["VkPipeline"], Tags)).toEqual([...names_type("VkPipeline", Tags), "create_compute_args"])
    expect(names_handle_member("VkGraphicsPipelineCreateInfo", ["VkPipeline"], Tags)).toEqual([...names_type("VkPipeline", Tags), "create_graphics_args"])
    expect(names_handle_member("VkPushConstantRange", ["VkPipelineLayout"], Tags)).toEqual([...names_type("VkPipelineLayout", Tags), "Constants"])
  })

  it("must not rename a struct listed in the types table as a handle member", () => {
    expect(names_handle_member("VkPipelineShaderStageCreateInfo", ["VkPipeline"], Tags)).toBeNull()
  })

  it("must rename an Info member with the Infos table before the Info rule", () => {
    expect(names_member_info("AllocateFlagsInfo")).toBe("AllocateFlags")
    expect(names_member_is("AllocateFlags")).toBe(true)
  })

  it("must rename the Info member of an extending struct as a type", () => {
    expect(names_member_info("FormatListCreateInfo", true)).toBe("FormatListCreate")
    expect(names_member_info("TimelineInfo2", true)).toBe("Timeline2")
    expect(names_member("FormatListCreateInfo", true)).toBe("FormatListCreate")
  })

  it("must rename an extending struct as a type member of its handle", () => {
    names_Extending.add("VkImageFormatListCreateInfo")
    expect(names_handle_member("VkImageFormatListCreateInfo", ["VkImage"], Tags)).toEqual([...names_type("VkImage", Tags), "FormatListCreate"])
    expect(names_member_is("FormatListCreate", "VkImageFormatListCreateInfo")).toBe(true)
    expect(names_member_is("FormatListCreate", "VkImageCreateInfo")).toBe(false)
    names_Extending.delete("VkImageFormatListCreateInfo")
  })

  it("must list the structs that extend another struct", () => {
    const ast     = atf_create()
    const module  = atf_add_module(ast, { path: "vulkan/structs.atf", source: "" })
    const extends_pragma = atf_add_pragma(ast, { key: atf_add_expression_identifier(ast, module, "extends"), value: atf_add_expression_identifier(ast, module, "VkImageCreateInfo") })
    const extending = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkImageFormatListCreateInfo"), keyword: atf_add_identifier(ast, module, "struct"), pragmas: extends_pragma } }) } })
    const plain     = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkImageCreateInfo"), keyword: atf_add_identifier(ast, module, "struct") } }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, [extending, plain])
    expect([...names_extending(ast)]).toEqual(["VkImageFormatListCreateInfo"])
  })

  it("must list the aliases of the structs that extend another struct", () => {
    const ast     = atf_create()
    const module  = atf_add_module(ast, { path: "vulkan/structs.atf", source: "" })
    const extends_pragma = atf_add_pragma(ast, { key: atf_add_expression_identifier(ast, module, "extends"), value: atf_add_expression_identifier(ast, module, "VkImageCreateInfo") })
    const extending = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkImageFormatListCreateInfo"), keyword: atf_add_identifier(ast, module, "struct"), pragmas: extends_pragma } }) } })
    const aliased   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "VkImageFormatListCreateInfoKHR"), target: atf_add_expression_identifier(ast, module, "VkImageFormatListCreateInfo") } }) } })
    const typed     = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, "VkImageFormatListCreateInfoEXT"), target: atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "VkImageFormatListCreateInfo") } })) } }) } })
    atf_module(ast, module).body = atf_statement_chain(ast, [aliased, typed, extending])
    expect([...names_extending(ast)].sort()).toEqual(["VkImageFormatListCreateInfo", "VkImageFormatListCreateInfoEXT", "VkImageFormatListCreateInfoKHR"])
  })

  it("renames memory allocate flags to memory.Allocate", () => {
    expect(names_type("VkMemoryAllocateFlags", Tags)).toEqual(["vk", "memory", "Allocate"])
  })

  it("names the device size and address device.Size and device.Address", () => {
    expect(names_type("VkDeviceSize", Tags)).toEqual(["vk", "device", "Size"])
    expect(names_type("VkDeviceAddress", Tags)).toEqual(["vk", "device", "Address"])
  })

  it("names a vendor alias of a flags table entry with the entry", () => {
    expect(names_type("VkMemoryAllocateFlagsKHR", Tags)).toEqual(["vk", "memory", "Allocate"])
  })

  it("must rename an Info member with the Info rule only", () => {
    expect(names_member_info("AllocateInfo")).toBe("allocate_args")
    expect(names_member_info("CreateFlags")).toBeNull()
  })

  it("must give no member for a struct with another vendor than its handle", () => {
    expect(names_handle_member("VkSurfaceCreateInfoOHOS", ["VkSurfaceKHR"], [...Tags, "OHOS"])).toBeNull()
    expect(names_handle_member("VkDeviceFaultInfoEXT", ["VkDevice"], Tags)).toBeNull()
  })

  it("must give no member for a struct that no handle starts", () => {
    expect(names_handle_member("VkSubmitInfo", ["VkCommandBuffer"], Tags)).toBeNull()
  })

  it("must find the Info members of the handles in the handles names", () => {
    expect(names_handles(["VkCommandBuffer"], Tags).get("VkCommandBufferBeginInfo")).toEqual(["vk", "command", "Buffer", "begin_args"])
  })

  it("must not give a handle member to a struct listed in the types table", () => {
    expect(names_handles(["VkPipeline"], Tags).get("VkPipelineShaderStageCreateInfo")).toBeUndefined()
  })

  it("must know the args and the table members as members", () => {
    expect(names_member_is("begin_args")).toBe(true)
    expect(names_member_is("submit_args2")).toBe(true)
    expect(names_member_is("Flags")).toBe(true)
    expect(names_member_is("Properties")).toBe(false)
  })

  it("must rename object members with the members table", () => {
    expect(names_Members["CreateInfo"]).toBe("create_args")
    expect(names_Members["CreateFlags"]).toBe("Flags")
  })

  it("must rename every use of a handle", () => {
    const { ast, bindings } = ast_create(["VkInstance", "VkDevice", "VkPhysicalDevice"])
    names_rename(ast, Handles, Tags)
    expect(renamed(ast, bindings[0])).toBe("vk.Instance")
    expect(renamed(ast, bindings[1])).toBe("vk.device.Logical")
    expect(renamed(ast, bindings[2])).toBe("vk.device.Physical")
  })

  it("must rename every use of a type from the types table", () => {
    const { ast, bindings } = ast_create(["VkFlags", "VkStructureType", "VkResult", "VkAllocationCallbacks", "VkApplicationInfo", "VkResult"])
    names_rename(ast, Handles, Tags)
    expect(bindings.map((binding) => renamed(ast, binding))).toEqual(["vk.Flags32", "vk.Structure", "vk.Result", "vk.Allocator", "vk.Application", "vk.Result"])
  })

  it("must rename every use of a function pointer", () => {
    const { ast, bindings } = ast_create(["PFN_vkVoidFunction", "PFN_vkGizmoSpinCallbackEXT"])
    names_rename(ast, Handles, Tags)
    expect(bindings.map((binding) => renamed(ast, binding))).toEqual(["vk.Fn.Void", "vk.Fn.GizmoSpinCallback"])
  })

  it("must rename every use of a data type", () => {
    const { ast, bindings } = ast_create(["VkExtensionProperties", "VkLayerProperties"])
    names_rename(ast, Handles, Tags)
    expect(bindings.map((binding) => renamed(ast, binding))).toEqual(["vk.extensions.Properties", "vk.validation.Properties"])
  })

  it("must rename every use of a type that is not in any table", () => {
    const { ast, bindings } = ast_create(["VkThingStuffKind", "VkThingStuffDataEXT", "VkWidget32"])
    names_rename(ast, Handles, Tags)
    expect(bindings.map((binding) => renamed(ast, binding))).toEqual(["vk.ThingStuffKind", "vk.ThingStuffData", "vk.Widget32"])
  })

  it("must rename every use of a FlagBits type to its Flags set", () => {
    const { ast, bindings } = ast_create(["VkThingSpinFlagBits", "VkThingSpinFlagBitsEXT"])
    names_rename(ast, Handles, Tags)
    expect(bindings.map((binding) => renamed(ast, binding))).toEqual(["vk.ThingSpinFlags", "vk.ThingSpinFlags"])
  })

  it("must keep a renamed type optional", () => {
    const { ast, bindings } = ast_create(["VkThingStuffKind"])
    const expression = atf_expression(ast, ast.data.bindings[bindings[0] ?? 0]?.dataType as Id) as { type :{ id :Id } }
    ;(atf_type(ast, expression.type.id) as { primitive :{ optional ?:boolean } }).primitive.optional = true
    names_rename(ast, Handles, Tags)
    expect(tests_rendered(ast)).toContain(":?vk.ThingStuffKind")
  })

  it("lists the type field of a struct that also has sType", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "vulkan/structs.atf", source: "" })
    const ids    = ["sType", "type"].map((name) => atf_add_binding(ast, { name: atf_add_identifier(ast, module, name), field: true }))
    const fields = atf_statement_chain(ast, ids.map((id) => atf_add_statement(ast, { variable: { id } })))
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkGizmoData"), keyword: atf_add_identifier(ast, module, "struct"), fields } }) } })
    expect([...names_kinds(ast, module)]).toEqual([ids[1]])
  })

  it("lists no type field of a struct without sType", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "vulkan/structs.atf", source: "" })
    const fields = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, "type"), field: true }) } })
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkGizmoSize"), keyword: atf_add_identifier(ast, module, "struct"), fields } }) } })
    expect(names_kinds(ast, module).size).toBe(0)
  })

  it("must rename the type field of a struct that also has sType to kind", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "vulkan/structs.atf", source: "" })
    const fields = atf_statement_chain(ast, ["sType", "type"].map((name) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, module, name), field: true }) } })))
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkGizmoData"), keyword: atf_add_identifier(ast, module, "struct"), fields } }) } })
    names_rename(ast, Handles, Tags)
    const code = tests_rendered(ast)
    expect(code).toContain("  type")
    expect(code).toContain("  kind")
  })

  it("gives the renamed path of a spec type", () => {
    expect(names_rename_type("VkThingStuffKind", new Map(), Tags, new Map())).toEqual(["vk", "ThingStuffKind"])
  })

  it("renames flag bits with the table name of their flags", () => {
    expect(names_rename_type("VkSampleCountFlagBits", new Map(), Tags, new Map())).toEqual(["vk", "image", "SampleCount"])
  })

  it("gives no path for a name that is not a spec type", () => {
    expect(names_rename_type("u32", new Map(), Tags, new Map())).toBeNull()
  })

  it("must rename the element type of an array", () => {
    const ast     = atf_create()
    const module  = atf_add_module(ast, { path: "vulkan/structs.atf", source: "" })
    const element = atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "VkThingStuffKind") } })
    const array   = atf_add_type(ast, { array: { element, length: atf_add_expression_identifier(ast, module, "count") } })
    const binding = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "kinds"), dataType: atf_add_expression_type(ast, array) })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: binding } })
    names_rename(ast, Handles, Tags)
    expect(tests_rendered(ast)).toContain("vk.ThingStuffKind]")
  })

  it("must rename structure type values with the names of the structure type enum", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const values = ["VK_STRUCTURE_TYPE_GIZMO_CREATE_INFO_EXT", "VK_STRUCTURE_TYPE_APPLICATION_INFO"].map((name) =>
      atf_add_binding(ast, { name: atf_add_identifier(ast, module, "type"), value: atf_add_expression_identifier(ast, module, name), field: true }))
    atf_module(ast, module).body = atf_statement_chain(ast, values.map((id) => atf_add_statement(ast, { variable: { id } })))
    const structures = new Map([["VK_STRUCTURE_TYPE_GIZMO_CREATE_INFO_EXT", "gizmo"], ["VK_STRUCTURE_TYPE_APPLICATION_INFO", "application"]])
    names_rename(ast, Handles, Tags, new Map(), new Set(), new Set(), structures)
    expect(values.map((id) => literal(ast, ast.data.bindings[id]?.value as Id))).toEqual([".gizmo", ".application"])
  })

  it("must rename the structure type and next chain fields", () => {
    expect(names_Fields["sType"]).toBe("type")
    expect(names_Fields["pNext"]).toBe("next")
  })

  it("must rename the queue family index fields to queue_family_indices_len and queue_family_indices_ptr", () => {
    expect(names_Fields["queueFamilyIndexCount"]).toBe("queue_family_indices_len")
    expect(names_Fields["pQueueFamilyIndices"]).toBe("queue_family_indices_ptr")
  })

  it("must rename the queue create fields to queue_create_len and queue_create_ptr", () => {
    expect(names_Fields["queueCreateInfoCount"]).toBe("queue_create_len")
    expect(names_Fields["pQueueCreateInfos"]).toBe("queue_create_ptr")
  })

  it("must rename arguments with the arguments table", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: "test.atf", source: "" })
    const arguments_ = ["pCreateInfo", "pAllocator", "pInstance"].map((name) => atf_add_binding(ast, { name: atf_add_identifier(ast, module, name) }))
    for (let index = 1; index < arguments_.length; index++) (ast.data.bindings[arguments_[index - 1] ?? 0] as { next ?:Id }).next = arguments_[index]
    const procedure = atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "vkCreateInstance"), arguments: arguments_[0], impure: true })
    atf_module(ast, module).body = atf_add_statement(ast, { procedure: { id: procedure } })
    names_rename(ast, Handles, Tags)
    expect(arguments_.map((id) => atf_source(ast, 0, ast.data.bindings[id]?.name?.location as Location))).toEqual(["arg", "A", "result"])
  })

  it("must rename the uses of a renamed argument inside its procedure", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: "test.atf", source: "" })
    const argument  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "pCreateInfo") })
    const use       = atf_add_expression_identifier(ast, module, "pCreateInfo")
    const procedure = atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "spin"), arguments: argument, impure: true, body: atf_add_statement(ast, { expression: { id: use } }) })
    const other     = atf_add_expression_identifier(ast, module, "pCreateInfo")
    atf_module(ast, module).body = atf_statement_chain(ast, [atf_add_statement(ast, { procedure: { id: procedure } }), atf_add_statement(ast, { expression: { id: other } })])
    names_rename(ast, Handles, Tags)
    expect(dotted(ast, use)).toBe("arg")
    expect(dotted(ast, other)).toBe("pCreateInfo")
  })

  it("must not rename @cast", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: "test.atf", source: "" })
    const argument  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "pCreateInfo") })
    ast.data.synthetic = "@cast"
    const use       = atf_add_expression(ast, { identifier: { name: { location: { start: 0, end: 4 }, synthetic: true } } })
    const procedure = atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "spin"), arguments: argument, impure: true, body: atf_add_statement(ast, { expression: { id: use } }) })
    atf_module(ast, module).body = atf_add_statement(ast, { procedure: { id: procedure } })
    names_rename(ast, Handles, Tags)
    expect(atf_expression_identifier_name(ast, module, use)).toBe("@cast")
  })

  it("must rename the version arguments to M, m and p", () => {
    expect([names_Arguments.major, names_Arguments.minor, names_Arguments.patch]).toEqual(["M", "m", "p"])
  })

  it("must rename fields with the fields table", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const field  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "enabledLayerCount"), field: true })
    const other  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "enabledLayerCount") })
    atf_module(ast, module).body = atf_statement_chain(ast, [atf_add_statement(ast, { variable: { id: field } }), atf_add_statement(ast, { variable: { id: other } })])
    names_rename(ast, Handles, Tags)
    expect(atf_source(ast, 0, ast.data.bindings[field]?.name?.location as Location)).toBe("layers_len")
    expect(atf_source(ast, 0, ast.data.bindings[other]?.name?.location as Location)).toBe("enabledLayerCount")
  })

  it("must remove the prefix of other arguments", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: "test.atf", source: "" })
    const arguments_ = ["pLayerName", "pPropertyCount", "pApiVersion"].map((name) => atf_add_binding(ast, { name: atf_add_identifier(ast, module, name) }))
    for (let index = 1; index < arguments_.length; index++) (ast.data.bindings[arguments_[index - 1] ?? 0] as { next ?:Id }).next = arguments_[index]
    const procedure = atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "vkEnumerateInstanceLayerProperties"), arguments: arguments_[0], impure: true })
    atf_module(ast, module).body = atf_add_statement(ast, { procedure: { id: procedure } })
    names_rename(ast, Handles, Tags)
    expect(arguments_.map((id) => atf_source(ast, 0, ast.data.bindings[id]?.name?.location as Location))).toEqual(["layer_name", "property_count", "api_version"])
  })

  it("must keep enum value names", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const values = ["Null", "_"].map((name) => atf_add_binding(ast, { name: atf_add_identifier(ast, module, name), field: true }))
    const fields = atf_statement_chain(ast, values.map((id) => atf_add_statement(ast, { variable: { id } })))
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkGizmo"), keyword: atf_add_identifier(ast, module, "enum"), fields } }) } })
    names_rename(ast, Handles, Tags)
    expect(values.map((id) => atf_source(ast, 0, ast.data.bindings[id]?.name?.location as Location))).toEqual(["Null", "_"])
  })

  it("must list enum values only", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const object = (keyword :string, name :string) => {
      const value = atf_add_binding(ast, { name: atf_add_identifier(ast, module, name), field: true })
      const type  = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: {
        name    : atf_add_identifier(ast, module, "VkGizmo" + name),
        keyword : atf_add_identifier(ast, module, keyword),
        fields  : atf_add_statement(ast, { variable: { id: value } }),
      } }) } })
      return { value, type }
    }
    const value = object("enum", "Spin")
    const field = object("struct", "pSpin")
    atf_module(ast, module).body = atf_statement_chain(ast, [value.type, field.type])
    expect([...names_values(ast, module)]).toEqual([value.value])
  })

  it("must remove the prefix of other fields", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const field  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "pQueuePriorities"), field: true })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: field } })
    names_rename(ast, Handles, Tags)
    expect(atf_source(ast, 0, ast.data.bindings[field]?.name?.location as Location)).toBe("queue_priorities")
  })

  it("must rename every use of a handle member", () => {
    const { ast, bindings } = ast_create(["VkInstanceCreateInfo", "VkInstanceCreateFlags", "VkDeviceCreateInfo"])
    names_rename(ast, Handles, Tags)
    expect(renamed(ast, bindings[0])).toBe("vk.Instance.create_args")
    expect(renamed(ast, bindings[1])).toBe("vk.Instance.Flags")
    expect(renamed(ast, bindings[2])).toBe("vk.device.Logical.create_args")
  })
})


//______________________________________
// @section Names: Remap
//____________________________
describe("mvulkan.generator.names | function", () => {
  it("must name a function pointer without PFN_vk and Function", () => {
    expect(names_function("PFN_vkVoidFunction", Tags)).toEqual(["vk", "Fn", "Void"])
    expect(names_function("PFN_vkFreeFunction", Tags)).toEqual(["vk", "Fn", "Free"])
  })

  it("must remove the vendor tag of a function pointer", () => {
    expect(names_function("PFN_vkGizmoSpinCallbackEXT", Tags)).toEqual(["vk", "Fn", "GizmoSpinCallback"])
  })

  it("must rename phrases before removing owner words", () => {
    names_Phrases["gizmo spin"] = ["widget"]
    expect(names_function("PFN_vkGizmoSpinTurnFunction", Tags, ["vk", "widget"])).toEqual(["vk", "widget", "Fn", "Turn"])
    delete names_Phrases["gizmo spin"]
  })

  it("must use the functions table name", () => {
    expect(names_function("PFN_vkAllocationFunction", Tags)).toEqual(["vk", "Fn", "Alloc"])
    expect(names_function("PFN_vkReallocationFunction", Tags)).toEqual(["vk", "Fn", "Resize"])
  })

  it("must put a function pointer in its owner's Fn namespace", () => {
    expect(names_function("PFN_vkSpinFunction", Tags, ["vk", "gizmo"])).toEqual(["vk", "gizmo", "Fn", "Spin"])
  })

  it("must put a qualified function pointer in its qualifier namespace", () => {
    names_Qualifiers.gizmo = ["inner"]
    expect(names_function("PFN_vkInnerFreeNotification", Tags, ["vk", "gizmo"])).toEqual(["vk", "gizmo", "inner", "Fn", "NotificationFree"])
    delete names_Qualifiers.gizmo
  })

  it("must put the verb last", () => {
    expect(names_function("PFN_vkFreeWidgetFunction", Tags, ["vk", "gizmo"])).toEqual(["vk", "gizmo", "Fn", "WidgetFree"])
  })

  it("must remove owner words from a function pointer name", () => {
    expect(names_function("PFN_vkGizmoWidgetCallbackEXT", Tags, ["vk", "gizmo", "widget"])).toEqual(["vk", "gizmo", "widget", "Fn", "Callback"])
  })

  it("must not name other types", () => {
    expect(names_function("VkInstance", Tags)).toBeNull()
  })
})


describe("mvulkan.generator.names | enum prefix", () => {
  it("must give the type prefix when the value has it", () => {
    expect(names_enum_prefix("VK_GIZMO_KIND_SPIN_EXT", "VkGizmoKindEXT", Tags)).toBe("VK_GIZMO_KIND_")
  })

  it("must give the vk prefix otherwise", () => {
    expect(names_enum_prefix("VK_SPIN", "VkGizmoKind", Tags)).toBe("VK_")
  })
})


describe("mvulkan.generator.names | enum suffixed", () => {
  it("must remove the prefix, vendor tag and bit suffix, but keep the table suffixes", () => {
    names_Values.VK_GIZMO_KIND_ = ["_INFO"]
    expect(names_enum_suffixed("VK_GIZMO_KIND_SPIN_INFO_EXT", "VkGizmoKind", Tags)).toBe("SPIN_INFO")
    delete names_Values.VK_GIZMO_KIND_
  })
})


describe("mvulkan.generator.names | enum value", () => {
  it("must remove the type prefix from an enum value", () => {
    expect(names_enum_value("VK_GIZMO_KIND_SPIN_FAST", "VkGizmoKind", Tags)).toBe("spin_fast")
  })

  it("must remove only VK_ when the value has no type prefix", () => {
    expect(names_enum_value("VK_SPIN_FAST", "VkGizmo", Tags)).toBe("spin_fast")
  })

  it("must remove the type prefix when the type has a vendor tag", () => {
    expect(names_enum_value("VK_GIZMO_KIND_SPIN_EXT", "VkGizmoKindEXT", Tags)).toBe("spin")
  })

  it("must remove the vendor tag and bit suffix from an enum value", () => {
    expect(names_enum_value("VK_GIZMO_SPIN_BIT_EXT", "VkGizmoFlagBits", Tags)).toBe("spin")
  })

  it("must remove the suffixes from the values table", () => {
    names_Values.VK_GIZMO_KIND_ = ["_FAST"]
    expect(names_enum_value("VK_GIZMO_KIND_SPIN_FAST", "VkGizmoKind", Tags)).toBe("spin")
    delete names_Values.VK_GIZMO_KIND_
  })
})


describe("mvulkan.generator.names | enum values", () => {
  it("must name every value of an enum, without its prefix, vendor tag and table suffix", () => {
    const names = names_enum_values(["VK_STRUCTURE_TYPE_GIZMO_CREATE_INFO_EXT", "VK_STRUCTURE_TYPE_WIDGET_INFO"], "VkStructureType", ["EXT"])
    expect([...names.values()]).toEqual(["gizmo", "widget"])
  })

  it("must keep the vendor tag of values that get the same name", () => {
    const names = names_enum_values(["VK_STRUCTURE_TYPE_GIZMO_CREATE_INFO", "VK_STRUCTURE_TYPE_GIZMO_CREATE_INFO_EXT"], "VkStructureType", ["EXT"])
    expect([...names.values()]).toEqual(["gizmo", "gizmo_ext"])
  })

  it("must keep the suffix of values that still get the same name", () => {
    const names = names_enum_values(["VK_STRUCTURE_TYPE_GIZMO_CREATE_INFO", "VK_STRUCTURE_TYPE_GIZMO_INFO"], "VkStructureType", ["EXT"])
    expect([...names.values()]).toEqual(["gizmo_create_info", "gizmo_info"])
  })

  it("must prefix values that start with a digit with the enum table prefix", () => {
    const names = names_enum_values(["VK_IMAGE_TYPE_1D", "VK_IMAGE_TYPE_2D"], "VkImageType", Tags)
    expect([...names.values()]).toEqual(["dim1d", "dim2d"])
  })

  it("must remap values listed in the enum table", () => {
    const names = names_enum_values(["VK_IMAGE_VIEW_TYPE_1D", "VK_IMAGE_VIEW_TYPE_1D_ARRAY", "VK_IMAGE_VIEW_TYPE_CUBE"], "VkImageViewType", Tags)
    expect([...names.values()]).toEqual(["dim1d", "array1d", "cube"])
  })

  it("must remap the 32 bit only float controls independence value to only32bit", () => {
    const names = names_enum_values(["VK_SHADER_FLOAT_CONTROLS_INDEPENDENCE_32_BIT_ONLY", "VK_SHADER_FLOAT_CONTROLS_INDEPENDENCE_ALL"], "VkShaderFloatControlsIndependence", Tags)
    expect([...names.values()]).toEqual(["only32bit", "all"])
  })
})


describe("mvulkan.generator.names | structures", () => {
  it("must name every value of the structure type enum of the spec", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/enums.atf", source: "" })
    const values = atf_statement_chain(spec, ["VK_STRUCTURE_TYPE_GIZMO_CREATE_INFO_EXT", "VK_STRUCTURE_TYPE_WIDGET_INFO"].map((name) => atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, name), field: true }) } })))
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkStructureType"), keyword: atf_add_identifier(spec, module, "enum"), fields: values } }) } })
    expect([...names_structures(spec, ["EXT"]).entries()]).toEqual([["VK_STRUCTURE_TYPE_GIZMO_CREATE_INFO_EXT", "gizmo"], ["VK_STRUCTURE_TYPE_WIDGET_INFO", "widget"]])
  })

  it("must give no names when the spec has no structure type enum", () => {
    expect(names_structures(atf_create(), ["EXT"]).size).toBe(0)
  })
})


describe("mvulkan.generator.names | collisions", () => {
  function spec_create (types :{ name :string, alias ?:string }[]) :astTF {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/structs.atf", source: "" })
    atf_module(spec, module).body = atf_statement_chain(spec, types.map((type) => atf_add_statement(spec, { type: { id: atf_add_type(spec, type.alias === undefined
      ? { object: { name: atf_add_identifier(spec, module, type.name), keyword: atf_add_identifier(spec, module, "struct") } }
      : { alias: { name: atf_add_identifier(spec, module, type.name), target: atf_add_expression_identifier(spec, module, type.alias) } }) } })))
    return spec
  }

  it("lists the types whose name is taken by an earlier type", () => {
    expect(names_collisions(spec_create([{ name: "VkGizmoInfoEXT" }, { name: "VkGizmoInfoKHR" }]), Tags)).toEqual(["VkGizmoInfoKHR"])
  })

  it("lists no type aliases", () => {
    expect(names_collisions(spec_create([{ name: "VkGizmoInfo" }, { name: "VkGizmoInfoKHR", alias: "VkGizmoInfo" }]), Tags)).toEqual([])
  })

  it("puts a platform type inside the namespace of its platform", () => {
    names_Platforms.set("VkGizmoCreateInfoOHOS", "ohos")
    const path = names_type("VkGizmoCreateInfoOHOS", [...Tags, "OHOS"])
    names_Platforms.delete("VkGizmoCreateInfoOHOS")
    expect(path).toEqual(["vk", "ohos", "GizmoCreateInfo"])
  })

  it("lists the platform of each type defined in a platform module", () => {
    const spec   = atf_create()
    const module = atf_add_module(spec, { path: "vulkan/platform/ohos.atf", source: "" })
    atf_module(spec, module).body = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkGizmoCreateInfoOHOS"), keyword: atf_add_identifier(spec, module, "struct") } }) } })
    expect([...names_platform_types(spec).entries()]).toEqual([["VkGizmoCreateInfoOHOS", "ohos"]])
  })

  it("keeps the vendor tag of a listed type", () => {
    names_Tagged.add("VkGizmoInfoKHR")
    const path = names_type("VkGizmoInfoKHR", Tags)
    names_Tagged.delete("VkGizmoInfoKHR")
    expect(path).toEqual(["vk", "GizmoInfoKHR"])
  })
})


describe("mvulkan.generator.names | define", () => {
  it("must move a version define to the version module", () => {
    expect(names_define("VK_HEADER_VERSION_COMPLETE", Tags)).toEqual({ module: "version", name: "header_complete" })
  })

  it("must rename make to create", () => {
    expect(names_define("VK_MAKE_API_VERSION", Tags)).toEqual({ module: "version", name: "create_api" })
    expect(names_define("VK_MAKE_VERSION", Tags)).toEqual({ module: "version", name: "create" })
  })

  it("must name other defines like constants", () => {
    expect(names_define("VK_USE_64_BIT_PTR_DEFINES", Tags)).toEqual({ module: "base", name: "use_64_bit_ptr_defines" })
    expect(names_define("VK_RESULT_SPIN_COUNT", Tags)).toEqual({ module: "result", name: "spin_count" })
  })
})


describe("mvulkan.generator.names | constant", () => {
  it("must use the constants table name", () => {
    names_Constants.VK_GIZMO = "Gizmo"
    expect(names_constant("VK_GIZMO", Tags)).toEqual({ module: "base", name: "Gizmo" })
    delete names_Constants.VK_GIZMO
  })

  it("must send a constant to its owner module and put max last", () => {
    modules_Owners.gizmo = "application"
    expect(names_constant("VK_MAX_GIZMO_SPIN_SIZE", Tags)).toEqual({ module: "application", name: "gizmo_spin_size_max" })
    delete modules_Owners.gizmo
  })

  it("must turn VK_RESULT_SPIN_COUNT into result.spin_count", () => {
    expect(names_constant("VK_RESULT_SPIN_COUNT", Tags)).toEqual({ module: "result", name: "spin_count" })
  })

  it("must send memory constants to the memory module", () => {
    expect(names_constant("VK_MAX_MEMORY_TYPES", Tags)).toEqual({ module: "memory", name: "types_max" })
  })

  it("must send the queue family constants to the queue family namespace", () => {
    expect(names_constant("VK_QUEUE_FAMILY_IGNORED", Tags)).toEqual({ module: "device/queue", path: ["family"], name: "Ignored" })
  })

  it("must send a constant listed in the constants table to its listed module and name", () => {
    expect(names_constant("VK_WHOLE_SIZE", Tags)).toEqual({ module: "buffer", name: "Whole" })
  })

  it("must send other constants to base without the vendor tag", () => {
    expect(names_constant("VK_WOBBLE_SIZE_EXT", Tags)).toEqual({ module: "base", name: "wobble_size" })
  })

  it("must rename every use of a constant", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const values = ["VK_WOBBLE_SIZE_EXT", "VK_RESULT_SPIN_COUNT", "VK_GIZMO_OTHER"].map((name) => atf_add_binding(ast, { name: atf_add_identifier(ast, module, "value"), value: atf_add_expression_identifier(ast, module, name) }))
    atf_module(ast, module).body = atf_statement_chain(ast, values.map((id) => atf_add_statement(ast, { variable: { id } })))
    names_rename(ast, Handles, Tags, new Map(), new Set(["VK_WOBBLE_SIZE_EXT", "VK_RESULT_SPIN_COUNT"]))
    expect(values.map((id) => dotted(ast, ast.data.bindings[id]?.value as Id))).toEqual(["vk.wobble_size", "vk.result.spin_count", "VK_GIZMO_OTHER"])
  })

  it("must rename every use of a submodule constant to its full path", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const value  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "value"), value: atf_add_expression_identifier(ast, module, "VK_QUEUE_FAMILY_IGNORED") })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: value } })
    names_rename(ast, Handles, Tags, new Map(), new Set(["VK_QUEUE_FAMILY_IGNORED"]))
    expect(dotted(ast, ast.data.bindings[value]?.value as Id)).toBe("vk.device.queue.family.Ignored")
  })

  it("must rename every use of a define", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const values = ["VK_MAKE_GIZMO_VERSION", "VK_WOBBLE_SIZE", "VK_GIZMO_OTHER"].map((name) => atf_add_binding(ast, { name: atf_add_identifier(ast, module, "value"), value: atf_add_expression_identifier(ast, module, name) }))
    atf_module(ast, module).body = atf_statement_chain(ast, values.map((id) => atf_add_statement(ast, { variable: { id } })))
    names_rename(ast, Handles, Tags, new Map(), new Set(), new Set(["VK_MAKE_GIZMO_VERSION", "VK_WOBBLE_SIZE"]))
    expect(values.map((id) => dotted(ast, ast.data.bindings[id]?.value as Id))).toEqual(["vk.version.create_gizmo", "vk.wobble_size", "VK_GIZMO_OTHER"])
  })
})


describe("mvulkan.generator.names | owners", () => {
  function spec_create (structs :[string, string][]) :astTF {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "structs.atf", source: "" })
    atf_module(ast, module).body = atf_statement_chain(ast, structs.map(([name, pointer]) => {
      const field = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
        name     : atf_add_identifier(ast, module, "pfnThing"),
        dataType : atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, pointer) } })),
        field    : true,
      }) } })
      return atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, name), keyword: atf_add_identifier(ast, module, "struct"), fields: field } }) } })
    }))
    return ast
  }

  it("must give a function pointer the namespace of the struct that uses it", () => {
    const owners = names_owners(spec_create([["VkApplicationSpinThing", "PFN_vkSpinFunction"]]), Handles, Tags)
    expect(owners.get("PFN_vkSpinFunction")).toEqual(["vk", "application"])
  })

  it("must not give an owner when the struct has no namespace", () => {
    const owners = names_owners(spec_create([["VkGizmoThing", "PFN_vkSpinFunction"]]), Handles, Tags)
    expect(owners.has("PFN_vkSpinFunction")).toBe(false)
  })

  it("must give a function pointer the table name of its struct", () => {
    names_Types.VkGizmoThing = ["Gizmo"]
    const owners = names_owners(spec_create([["VkGizmoThing", "PFN_vkSpinFunction"]]), Handles, Tags)
    delete names_Types.VkGizmoThing
    expect(owners.get("PFN_vkSpinFunction")).toEqual(["vk", "gizmo"])
  })

  it("must give a handle the function pointers its members use", () => {
    const owners = names_owners(spec_create([["VkInstanceCreateInfo", "PFN_vkWobbleFunction"]]), Handles, Tags)
    expect(owners.get("PFN_vkWobbleFunction")).toEqual(["vk", "instance"])
  })

  it("must give a vendor tagged handle the function pointers its members use", () => {
    const owners = names_owners(spec_create([["VkApplicationSpinCreateInfoEXT", "PFN_vkWobbleFunction"]]), ["VkApplicationSpinEXT"], Tags)
    expect(owners.get("PFN_vkWobbleFunction")).toEqual(["vk", "application", "spin"])
  })

  it("must rename every use of an owned function pointer", () => {
    const { ast, bindings } = ast_create(["PFN_vkSpinFunction"])
    names_rename(ast, Handles, Tags, new Map([["PFN_vkSpinFunction", ["vk", "gizmo", "thing"]]]))
    expect(renamed(ast, bindings[0])).toBe("vk.gizmo.thing.Fn.Spin")
  })
})


describe("mvulkan.generator.names | functions", () => {
  function spec_create (pointers :string[]) :astTF {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: names_Commands, source: "" })
    atf_module(ast, module).body = atf_statement_chain(ast, pointers.map((pointer) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: {
      id       : atf_add_procedure(ast, { name: atf_add_identifier(ast, module, pointer), impure: true }),
      mutable  : false,
      optional : false,
    } }) } })))
    return ast
  }

  it("must give a function's function pointer to its handle", () => {
    const owners = names_functions(spec_create(["PFN_vkCreateApplicationSpinEXT", "PFN_vkQueueBeginApplicationSpinLabelEXT"]), ["VkApplicationSpinEXT"], Tags)
    expect(owners.get("PFN_vkCreateApplicationSpinEXT")).toEqual(["vk", "application", "spin"])
    expect(owners.get("PFN_vkQueueBeginApplicationSpinLabelEXT")).toEqual(["vk", "application", "spin"])
  })

  it("must not give an owner to a function without a handle", () => {
    const owners = names_functions(spec_create(["PFN_vkCreateWidget", "PFN_vkCreateWobble"]), ["VkGizmoSpinEXT", "VkWobble"], Tags)
    expect(owners.has("PFN_vkCreateWidget")).toBe(false)
    expect(owners.has("PFN_vkCreateWobble")).toBe(false)
  })
})


describe("mvulkan.generator.names | handles", () => {
  it("must name the device queue create info as a member of the queue", () => {
    const names = names_handles(["VkQueue"], Tags)
    expect(names.get("VkDeviceQueueCreateInfo")).toEqual(["vk", "device", "Queue", "create_args"])
    expect(names.get("VkDeviceQueueCreateFlags")).toBeUndefined()
  })

  it("must name base types from the types table", () => {
    expect(names_type("VkBool32", Tags)).toEqual(["vk", "Bool"])
    expect(names_type("VkObjectType", Tags)).toEqual(["vk", "Object"])
    expect(names_type("VkQueue", Tags)).toEqual(["vk", "device", "Queue"])
  })

  it("must name a handle from the types table", () => {
    names_Types.VkGizmoSpin = ["widget", "Spin"]
    const names = names_handles(["VkGizmoSpin"], Tags)
    delete names_Types.VkGizmoSpin
    expect(names.get("VkGizmoSpin")).toEqual(["vk", "widget", "Spin"])
    expect(names.get("VkGizmoSpinCreateInfo")).toEqual(["vk", "widget", "Spin", "create_args"])
  })

  it("must name handle members after the handle", () => {
    expect(names_handles(["VkApplicationSpin"], Tags).get("VkApplicationSpinCreateInfo")).toEqual(["vk", "application", "Spin", "create_args"])
  })

  it("must put the vendor tag after the member name", () => {
    expect(names_handles(["VkApplicationSpinEXT"], Tags).get("VkApplicationSpinCreateInfoEXT")).toEqual(["vk", "application", "Spin", "create_args"])
  })
})


describe("mvulkan.generator.names | prefix", () => {
  it("must remove the pointer prefix of a name", () => {
    expect(names_prefix_remove("pName")).toBe("Name")
    expect(names_prefix_remove("ppEnabledLayerNames")).toBe("EnabledLayerNames")
  })

  it("must remove the function pointer prefix of a name", () => {
    expect(names_prefix_remove("pfnGizmoSpin")).toBe("GizmoSpin")
  })

  it("must keep a name that only looks like it starts with pfn", () => {
    expect(names_prefix_remove("pfngizmo")).toBe("pfngizmo")
  })

  it("must keep a name without a prefix", () => {
    expect(names_prefix_remove("apiVersion")).toBe("apiVersion")
    expect(names_prefix_remove("properties")).toBe("properties")
  })
})


describe("mvulkan.generator.names | binding", () => {
  it("must turn a binding name into snake case", () => {
    expect(names_binding_rename("LayerName")).toBe("layer_name")
    expect(names_binding_rename("apiVersion")).toBe("api_version")
    expect(names_binding_rename("flags")).toBe("flags")
  })

  it("must put a qualifier after its object", () => {
    expect(names_binding_rename("EnabledLayerNames")).toBe("layer_names_enabled")
  })

  it("must put min and max after their object", () => {
    expect(names_binding_rename("minImageCount")).toBe("image_count_min")
    expect(names_binding_rename("maxImageCount")).toBe("image_count_max")
  })

  it("must put mag after its object, the same as its min pair", () => {
    expect(names_binding_rename("magFilter")).toBe("filter_mag")
    expect(names_binding_rename("minFilter")).toBe("filter_min")
  })

  it("must detect a function pointer field from its type", () => {
    const ast     = atf_create()
    const module  = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const pointer = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "pfnGizmo"), dataType: atf_add_expression_type_primitive(ast, module, "PFN_vkGizmoFunction"), field: true })
    const value   = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "gizmo"), dataType: atf_add_expression_type_primitive(ast, module, "uint32_t"), field: true })
    expect(names_pointer(ast, module, pointer)).toBe(true)
    expect(names_pointer(ast, module, value)).toBe(false)
  })

  it("must rename a function pointer field with the functions table", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const field  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "pfnInternalGizmo"), dataType: atf_add_expression_type_primitive(ast, module, "PFN_vkGizmoFunction"), field: true })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: field } })
    names_Functions.gizmo = "spin"
    names_rename(ast, [], [])
    delete names_Functions.gizmo
    expect(atf_source(ast, module, (atf_binding(ast, field).name as Identifier).location as Location)).toBe("internal_spin")
  })

  it("must rename a function pointer binding with the functions table", () => {
    names_Functions.gizmo = "spin"
    expect(names_binding_rename("InternalGizmo", true)).toBe("internal_spin")
    expect(names_binding_rename("InternalGizmo")).toBe("internal_gizmo")
    delete names_Functions.gizmo
  })
})


describe("mvulkan.generator.names | remap", () => {
  it("replaces a short word with its full word", () => {
    expect(names_remap(["thing", "addr"])).toEqual(["thing", "address"])
  })

  it("replaces a phrase before single words", () => {
    expect(names_remap(["instance", "proc", "addr"])).toEqual(["instance", "proc"])
  })

  it("keeps words that have no replacement", () => {
    expect(names_remap(["instance", "create"])).toEqual(["instance", "create"])
  })
})


//______________________________________
// @section Names: Path
//____________________________
describe("mvulkan.generator.names | path", () => {
  it("orders a function as subject, object, verb", () => {
    expect(names_path("vkCreateInstance", Tags)).toEqual({ subject: ["vk"], object: ["instance"], verb: ["create"], vendor: null })
  })

  it("uses the paths table path of a function", () => {
    names_Paths.vkSpinGizmo = { object: ["gizmo", "turn"], verb: ["spin"] }
    const path = names_path("vkSpinGizmo", Tags)
    delete names_Paths.vkSpinGizmo
    expect(path).toEqual({ subject: ["vk"], object: ["gizmo", "turn"], verb: ["spin"], vendor: null })
  })

  it("moves the number of the last object word to the verb", () => {
    const path = names_path("vkGetPhysicalDeviceDisplayProperties2KHR", Tags)
    expect(path.object).toEqual(["device", "physical", "display"])
    expect(path.verb).toEqual(["properties2"])
  })

  it("keeps the number of the last word of a type", () => {
    expect(names_path("VkPhysicalDeviceFeatures2", Tags).object).toEqual(["device", "physical", "features2"])
  })

  it("keeps presentationSupport as one name", () => {
    expect(names_path("vkGetPhysicalDeviceXlibPresentationSupportKHR", Tags).object).toContain("presentationSupport")
  })

  it("puts the platform after presentationSupport", () => {
    names_Qualifiers[names_Presentation] = ["xlib"]
    const path = names_path("vkGetPhysicalDeviceXlibPresentationSupportKHR", Tags)
    delete names_Qualifiers[names_Presentation]
    expect(path.object).toEqual(["device", "physical", "presentationSupport", "xlib"])
    expect(path.verb).toEqual(["get"])
  })

  it("lists the platforms of the spec", () => {
    const spec = atf_create()
    atf_add_module(spec, { path: "vulkan/platform/xlib.atf", source: "" })
    atf_add_module(spec, { path: "vulkan/commands.atf", source: "" })
    atf_add_module(spec, { path: "vulkan/platform/wayland.atf", source: "" })
    expect(names_platforms(spec)).toEqual(["xlib", "wayland"])
  })

  it("places the physical device enumerate functions on the physical device", () => {
    expect(names_path("vkEnumeratePhysicalDevices", Tags).object).toEqual(["device", "physical"])
    expect(names_path("vkEnumerateDeviceExtensionProperties", Tags).object).toEqual(["device", "physical", "properties", "extension"])
  })

  it("moves a qualifier after its object", () => {
    expect(names_path("vkGetPhysicalDeviceProperties", Tags).object).toEqual(["device", "physical", "properties"])
  })

  it("moves a properties qualifier after properties", () => {
    expect(names_path("vkEnumerateInstanceExtensionProperties", Tags).object).toEqual(["instance", "properties", "extension"])
    expect(names_path("vkEnumerateInstanceLayerProperties", Tags).object).toEqual(["instance", "properties", "layer"])
  })

  it("expands a short word in a path", () => {
    expect(names_path("vkGetThingAddr", Tags).object).toEqual(["thing", "address"])
  })

  it("replaces a phrase in a path", () => {
    expect(names_path("vkGetInstanceProcAddr", Tags)).toEqual({ subject: ["vk"], object: ["instance", "proc"], verb: ["get"], vendor: null })
  })

  it("names allocation types after the allocator, then the qualifier", () => {
    expect(names_path("VkSystemAllocationScope", Tags).object).toEqual(["allocator", "system", "scope"])
    expect(names_path("VkInternalAllocationType", Tags).object).toEqual(["allocator", "internal", "type"])
  })

  it("renames debug utils messenger to validation debug", () => {
    expect(names_type("VkDebugUtilsMessengerEXT", Tags)).toEqual(["vk", "validation", "Debug"])
    expect(names_type("VkDebugUtilsMessengerCallbackDataEXT", Tags)).toEqual(["vk", "validation", "debug", "CallbackData"])
  })

  it("renames debug utils types to validation debug", () => {
    expect(names_type("VkDebugUtilsLabelEXT", Tags)).toEqual(["vk", "validation", "debug", "Label"])
    expect(names_type("VkDebugUtilsLabelEXT", Tags)).toEqual(["vk", "validation", "debug", "Label"])
  })

  it("renames message severity to severity", () => {
    expect(names_type("VkDebugUtilsMessageSeverityFlagsEXT", Tags)).toEqual(["vk", "validation", "debug", "severity", "Flags"])
  })

  it("renames message type to messageType", () => {
    expect(names_type("VkDebugUtilsMessageTypeFlagsEXT", Tags)).toEqual(["vk", "validation", "debug", "messageType", "Flags"])
  })

  it("renames the color space to surface.ColorSpace", () => {
    expect(names_type("VkColorSpaceKHR", Tags)).toEqual(["vk", "surface", "ColorSpace"])
  })

  it("renames the format enum to image.Format", () => {
    expect(names_type("VkFormat", Tags)).toEqual(["vk", "image", "Format"])
  })

  it("renames the clear values to clear.Value, clear.Color and clear.DepthStencil", () => {
    expect(names_type("VkClearValue", Tags)).toEqual(["vk", "clear", "Value"])
    expect(names_type("VkClearColorValue", Tags)).toEqual(["vk", "clear", "Color"])
    expect(names_type("VkClearDepthStencilValue", Tags)).toEqual(["vk", "clear", "DepthStencil"])
  })

  it("renames the component mapping to image.Components", () => {
    expect(names_type("VkComponentMapping", Tags)).toEqual(["vk", "image", "Components"])
  })

  it("renames the component swizzle to image.Swizzle", () => {
    expect(names_type("VkComponentSwizzle", Tags)).toEqual(["vk", "image", "Swizzle"])
  })

  it("renames composite alpha flags to surface.Alpha", () => {
    expect(names_type("VkCompositeAlphaFlagsKHR", Tags)).toEqual(["vk", "surface", "Alpha"])
  })

  it("names the surface support function surface.supported on the physical device", () => {
    const path = names_path("vkGetPhysicalDeviceSurfaceSupportKHR", Tags)
    expect(path.object).toEqual(["device", "physical", "surface"])
    expect(path.verb).toEqual(["supported"])
  })

  it("names the surface queries surface.capabilities, surface.formats and surface.modes on the physical device", () => {
    const expected :Record<string, string>= {
      vkGetPhysicalDeviceSurfaceCapabilitiesKHR  : "capabilities",
      vkGetPhysicalDeviceSurfaceCapabilities2KHR : "capabilities2",
      vkGetPhysicalDeviceSurfaceCapabilities2EXT : "capabilities2_ext",
      vkGetPhysicalDeviceSurfaceFormatsKHR       : "formats",
      vkGetPhysicalDeviceSurfaceFormats2KHR      : "formats2",
      vkGetPhysicalDeviceSurfacePresentModesKHR  : "modes",
    }
    for (const [target, verb] of Object.entries(expected)) {
      const path = names_path(target, Tags)
      expect(path.object).toEqual(["device", "physical", "surface"])
      expect(path.verb).toEqual([verb])
    }
  })

  it("names the display plane queries display.planes on the physical device", () => {
    for (const [target, verb] of [["vkGetPhysicalDeviceDisplayPlanePropertiesKHR", "planes"], ["vkGetPhysicalDeviceDisplayPlaneProperties2KHR", "planes2"]]) {
      const path = names_path(target ?? "", Tags)
      expect(path.object).toEqual(["device", "physical", "display"])
      expect(path.verb).toEqual([verb])
    }
  })

  it("renames the device queue create flags to queue.CreateFlags", () => {
    expect(names_type("VkDeviceQueueCreateFlags", Tags)).toEqual(["vk", "device", "queue", "CreateFlags"])
  })

  it("writes the opaque word as Opaque", () => {
    expect(names_path("vkGetDeviceMemoryOpaqueCaptureAddress", Tags).object).toContain("Opaque")
  })

  it("renames the present mode to surface.Mode", () => {
    expect(names_type("VkPresentModeKHR", Tags)).toEqual(["vk", "surface", "Mode"])
  })

  it("renames extents to Size and Size3", () => {
    expect(names_type("VkExtent2D", Tags)).toEqual(["vk", "Size"])
    expect(names_type("VkExtent3D", Tags)).toEqual(["vk", "Size3"])
  })

  it("renames offsets to ISize and ISize3", () => {
    expect(names_type("VkOffset2D", Tags)).toEqual(["vk", "ISize"])
    expect(names_type("VkOffset3D", Tags)).toEqual(["vk", "ISize3"])
  })

  it("renames the render pass to rendering.Pass", () => {
    expect(names_type("VkRenderPass", Tags)).toEqual(["vk", "rendering", "Pass"])
  })

  it("renames the 2D rect to Area", () => {
    expect(names_type("VkRect2D", Tags)).toEqual(["vk", "Area"])
  })

  it("puts the synchronization handles in the sync module", () => {
    expect(names_type("VkSemaphore", Tags)).toEqual(["vk", "sync", "Semaphore"])
    expect(names_type("VkFence", Tags)).toEqual(["vk", "sync", "Fence"])
    expect(names_type("VkEvent", Tags)).toEqual(["vk", "sync", "Event"])
  })

  it("puts the synchronization functions on their sync handle", () => {
    expect(names_path("vkCreateSemaphore", Tags).object).toEqual(["sync", "semaphore"])
    expect(names_path("vkWaitSemaphores", Tags).object).toEqual(["sync", "semaphore"])
    expect(names_path("vkCreateFence", Tags).object).toEqual(["sync", "fence"])
    expect(names_path("vkResetFences", Tags).object).toEqual(["sync", "fence"])
    expect(names_path("vkWaitForFences", Tags).object).toEqual(["sync", "fence"])
    expect(names_path("vkSetEvent", Tags).object).toEqual(["sync", "event"])
  })

  it("keeps the buffer types out of the command module, where the spec name does not start with Command", () => {
    expect(names_type("VkBufferView", Tags)[1]).not.toBe("command")
    expect(names_type("VkBufferUsageFlagBits", Tags)[1]).not.toBe("command")
    expect(names_type("VkBufferCreateFlagBits", Tags)[1]).not.toBe("command")
    expect(names_type("VkCommandBufferUsageFlagBits", Tags)).toEqual(["vk", "command", "buffer", "UsageFlag"])
  })

  it("puts the queue functions inside the device module, on the queue handle", () => {
    expect(names_path("vkQueueSubmit", Tags)).toMatchObject({ object: ["device", "queue"], verb: ["submit"] })
    expect(names_path("vkQueuePresentKHR", Tags)).toMatchObject({ object: ["device", "queue"], verb: ["present"] })
    expect(names_path("vkGetPhysicalDeviceQueueFamilyProperties", Tags).object).toEqual(["device", "physical", "queue", "family", "properties"])
  })

  it("keeps the qualifier of a verb with its verb, instead of making it an object", () => {
    expect(names_path("vkQueueBindSparse", Tags)).toMatchObject({ object: ["device", "queue"], verb: ["enable", "sparse"] })
  })

  it("names the wait idle functions wait", () => {
    expect(names_path("vkQueueWaitIdle", Tags)).toMatchObject({ object: ["device", "queue"], verb: ["wait"] })
    expect(names_path("vkDeviceWaitIdle", Tags)).toMatchObject({ object: ["device", "logical"], verb: ["wait"] })
  })

  it("reads the Bind word as enable", () => {
    expect(names_path("vkBindImageMemory", Tags)).toMatchObject({ object: ["image", "memory"], verb: ["enable"] })
    expect(names_type("VkBindImageMemoryInfo", Tags)).toEqual(["vk", "EnableImageMemoryInfo"])
  })

  it("reads the Cmd word as command", () => {
    expect(names_path("vkCmdPipelineBarrier", Tags).object).toEqual(["command", "pipeline", "barrier"])
  })

  it("reads the shader module words as shader", () => {
    expect(names_path("vkCreateShaderModule", Tags)).toMatchObject({ object: ["shader"], verb: ["create"] })
    expect(names_path("vkGetShaderModuleIdentifierEXT", Tags)).toMatchObject({ object: ["shader"], verb: ["identifier"] })
    expect(names_path("vkGetShaderModuleCreateInfoIdentifierEXT", Tags)).toMatchObject({ object: ["shader"], verb: ["identifier_fromArgs"] })
  })

  it("names the buffer to image copy functions copy_toImage", () => {
    expect(names_path("vkCmdCopyBufferToImage", Tags)).toMatchObject({ object: ["command", "buffer"], verb: ["copy_toImage"] })
    expect(names_path("vkCmdCopyBufferToImage2", Tags)).toMatchObject({ object: ["command", "buffer"], verb: ["copy_toImage2"] })
  })

  it("names the image clear functions clear.color and clear.depthStencil", () => {
    expect(names_path("vkCmdClearColorImage", Tags)).toMatchObject({ object: ["command", "clear"], verb: ["color"] })
    expect(names_path("vkCmdClearDepthStencilImage", Tags)).toMatchObject({ object: ["command", "clear"], verb: ["depthStencil"] })
  })

  it("names the next image acquire function swapchain.next", () => {
    expect(names_path("vkAcquireNextImageKHR", Tags)).toMatchObject({ object: ["swapchain"], verb: ["next"] })
  })

  it("names the depth bounds functions depthBounds", () => {
    expect(names_path("vkCmdSetDepthBounds", Tags)).toMatchObject({ object: ["command", "depthBounds"], verb: ["set"] })
    expect(names_path("vkCmdSetDepthBoundsTestEnable", Tags)).toMatchObject({ object: ["command", "depthBounds"], verb: ["enable"] })
    expect(names_path("vkCmdSetDepthBoundsTestEnableEXT", Tags)).toMatchObject({ object: ["command", "depthBounds"], verb: ["enable"] })
  })

  it("names the shading rate functions shadingRate", () => {
    expect(names_path("vkCmdSetFragmentShadingRateKHR", Tags)).toMatchObject({ object: ["command", "shadingRate", "fragment"], verb: ["set"] })
    expect(names_path("vkCmdSetFragmentShadingRateEnumNV", Tags)).toMatchObject({ object: ["command", "shadingRate", "fragment"], verb: ["set_enum"] })
    expect(names_path("vkCmdBindShadingRateImageNV", Tags)).toMatchObject({ object: ["command", "shadingRate"], verb: ["enable"] })
    expect(names_path("vkCmdSetShadingRateImageEnableNV", Tags)).toMatchObject({ object: ["command", "shadingRate", "viewport"], verb: ["enable"] })
    expect(names_path("vkCmdSetViewportShadingRatePaletteNV", Tags)).toMatchObject({ object: ["command", "shadingRate", "viewport", "palette"], verb: ["set"] })
  })

  it("names the dispatch parameters function dispatchParameters.set", () => {
    expect(names_path("vkCmdSetDispatchParametersARM", Tags)).toMatchObject({ object: ["command", "dispatchParameters"], verb: ["set"] })
  })

  it("names the test enable functions enable", () => {
    expect(names_path("vkCmdSetDepthTestEnable", Tags)).toMatchObject({ object: ["command", "depth"], verb: ["enable"] })
    expect(names_path("vkCmdSetStencilTestEnable", Tags)).toMatchObject({ object: ["command", "stencil"], verb: ["enable"] })
    expect(names_path("vkCmdSetRepresentativeFragmentTestEnableNV", Tags)).toMatchObject({ object: ["command", "representativeFragment"], verb: ["enable"] })
  })

  it("puts the plural command buffer functions on the command buffer handle", () => {
    expect(names_path("vkAllocateCommandBuffers", Tags)).toMatchObject({ object: ["command", "buffer"], verb: ["allocate"] })
    expect(names_path("vkFreeCommandBuffers", Tags)).toMatchObject({ object: ["command", "buffer"], verb: ["free"] })
  })

  it("puts the sharing mode in the queue module", () => {
    expect(names_type("VkSharingMode", Tags)).toEqual(["vk", "device", "queue", "SharingMode"])
  })

  it("puts attachment types in the attachment module", () => {
    expect(names_type("VkAttachmentDescription", Tags)).toEqual(["vk", "attachment", "Description"])
    expect(names_type("VkAttachmentLoadOp", Tags)).toEqual(["vk", "attachment", "LoadOp"])
  })

  it("puts memory types in the memory module", () => {
    expect(names_type("VkMemoryType", Tags)).toEqual(["vk", "memory", "Type"])
    expect(names_type("VkMemoryHeap", Tags)).toEqual(["vk", "memory", "Heap"])
  })

  it("names the device memory handle memory.Memory", () => {
    expect(names_type("VkDeviceMemory", Tags)).toEqual(["vk", "memory", "Memory"])
  })

  it("renames image usage flags to image.Usage", () => {
    expect(names_type("VkImageUsageFlags", Tags)).toEqual(["vk", "image", "Usage"])
  })

  it("names the buffer memory barriers buffer.Barrier", () => {
    expect(names_type("VkBufferMemoryBarrier", Tags)).toEqual(["vk", "buffer", "Barrier"])
    expect(names_type("VkBufferMemoryBarrier2", Tags)).toEqual(["vk", "buffer", "Barrier2"])
  })

  it("names the queue submit and present infos queue args", () => {
    expect(names_type("VkSubmitInfo", Tags)).toEqual(["vk", "device", "queue", "submit_args"])
    expect(names_type("VkSubmitInfo2", Tags)).toEqual(["vk", "device", "queue", "submit_args2"])
    expect(names_type("VkPresentInfoKHR", Tags)).toEqual(["vk", "device", "queue", "present_args"])
  })

  it("names the image memory barriers image.Barrier", () => {
    expect(names_type("VkImageMemoryBarrier", Tags)).toEqual(["vk", "image", "Barrier"])
    expect(names_type("VkImageMemoryBarrier2", Tags)).toEqual(["vk", "image", "Barrier2"])
  })

  it("names a vendor alias of a types table entry with the entry", () => {
    expect(names_type("VkBufferMemoryBarrier2KHR", Tags)).toEqual(["vk", "buffer", "Barrier2"])
  })

  it("renames dependency flags to sync.Dependency", () => {
    expect(names_type("VkDependencyFlags", Tags)).toEqual(["vk", "sync", "Dependency"])
  })

  it("renames the pipeline shader stage create info to shader.stage_args", () => {
    expect(names_type("VkPipelineShaderStageCreateInfo", Tags)).toEqual(["vk", "shader", "stage_args"])
  })
  it("renames the border color to image.sampler.BorderColor", () => {
    expect(names_type("VkBorderColor", Tags)).toEqual(["vk", "image", "sampler", "BorderColor"])
  })

  it("names the sampler create and destroy functions on the image sampler", () => {
    expect(names_path("vkCreateSampler", Tags)).toMatchObject({ object: ["image", "sampler"], verb: ["create"] })
    expect(names_path("vkDestroySampler", Tags)).toMatchObject({ object: ["image", "sampler"], verb: ["destroy"] })
  })

  it("renames the sampler mipmap and address modes into image.sampler", () => {
    expect(names_type("VkSamplerMipmapMode", Tags)).toEqual(["vk", "image", "sampler", "MipmapMode"])
    expect(names_type("VkSamplerAddressMode", Tags)).toEqual(["vk", "image", "sampler", "AddressMode"])
  })

  it("must keep the sampler word of a member name", () => {
    expect(names_binding_rename("samplerAnisotropy")).toBe("sampler_anisotropy")
    expect(names_binding_rename("maxSamplerAnisotropy")).toBe("sampler_anisotropy_max")
  })

  it("renames the sampler to image.Sampler", () => {
    expect(names_type("VkSampler", Tags)).toEqual(["vk", "image", "Sampler"])
  })

  it("renames the filter to image.Filter", () => {
    expect(names_type("VkFilter", Tags)).toEqual(["vk", "image", "Filter"])
  })

  it("renames the dynamic state to pipeline.state.Dynamic", () => {
    expect(names_type("VkDynamicState", Tags)).toEqual(["vk", "pipeline", "state", "Dynamic"])
  })

  it("renames the pipeline dynamic state create info to pipeline.state.dynamic_args", () => {
    expect(names_type("VkPipelineDynamicStateCreateInfo", Tags)).toEqual(["vk", "pipeline", "state", "dynamic_args"])
  })

  it("renames the pipeline vertex input state create info to pipeline.state.vertexInput_args", () => {
    expect(names_type("VkPipelineVertexInputStateCreateInfo", Tags)).toEqual(["vk", "pipeline", "state", "vertexInput_args"])
  })

  it("renames the pipeline input assembly state create info to pipeline.state.inputAssembly_args", () => {
    expect(names_type("VkPipelineInputAssemblyStateCreateInfo", Tags)).toEqual(["vk", "pipeline", "state", "inputAssembly_args"])
  })

  it("renames the pipeline viewport state create info to pipeline.state.viewport_args", () => {
    expect(names_type("VkPipelineViewportStateCreateInfo", Tags)).toEqual(["vk", "pipeline", "state", "viewport_args"])
  })

  it("renames the pipeline rasterization state create info to pipeline.state.rasterization_args", () => {
    expect(names_type("VkPipelineRasterizationStateCreateInfo", Tags)).toEqual(["vk", "pipeline", "state", "rasterization_args"])
  })

  it("renames the pipeline multisample state create info to pipeline.state.multisample_args", () => {
    expect(names_type("VkPipelineMultisampleStateCreateInfo", Tags)).toEqual(["vk", "pipeline", "state", "multisample_args"])
  })

  it("renames the pipeline color blend state create info to pipeline.state.colorBlend_args", () => {
    expect(names_type("VkPipelineColorBlendStateCreateInfo", Tags)).toEqual(["vk", "pipeline", "state", "colorBlend_args"])
  })

  it("renames the pipeline color blend attachment state to pipeline.state.ColorBlend", () => {
    expect(names_type("VkPipelineColorBlendAttachmentState", Tags)).toEqual(["vk", "pipeline", "state", "ColorBlend"])
  })

  it("renames the pipeline rendering create info to pipeline.Rendering", () => {
    expect(names_type("VkPipelineRenderingCreateInfo", Tags)).toEqual(["vk", "pipeline", "Rendering"])
  })

  it("renames the rendering info to rendering.Rendering", () => {
    expect(names_type("VkRenderingInfo", Tags)).toEqual(["vk", "rendering", "Rendering"])
  })

  it("renames the rendering attachment info to rendering.Attachment", () => {
    expect(names_type("VkRenderingAttachmentInfo", Tags)).toEqual(["vk", "rendering", "Attachment"])
  })

  it("renames the viewport to pipeline.state.Viewport", () => {
    expect(names_type("VkViewport", Tags)).toEqual(["vk", "pipeline", "state", "Viewport"])
  })

  it("renames the primitive topology to pipeline.state.Topology", () => {
    expect(names_type("VkPrimitiveTopology", Tags)).toEqual(["vk", "pipeline", "state", "Topology"])
  })

  it("renames the polygon mode to pipeline.state.Polygon", () => {
    expect(names_type("VkPolygonMode", Tags)).toEqual(["vk", "pipeline", "state", "Polygon"])
  })

  it("renames the front face to pipeline.state.FrontFace", () => {
    expect(names_type("VkFrontFace", Tags)).toEqual(["vk", "pipeline", "state", "FrontFace"])
  })

  it("renames the blend types into pipeline.state with the Blend prefix", () => {
    expect(names_type("VkBlendFactor", Tags)).toEqual(["vk", "pipeline", "state", "BlendFactor"])
    expect(names_type("VkBlendOp", Tags)).toEqual(["vk", "pipeline", "state", "BlendOp"])
    expect(names_type("VkColorBlendEquationEXT", Tags)).toEqual(["vk", "pipeline", "state", "BlendEquation"])
    expect(names_type("VkColorBlendAdvancedEXT", Tags)).toEqual(["vk", "pipeline", "state", "BlendAdvanced"])
    expect(names_type("VkBlendOverlapEXT", Tags)).toEqual(["vk", "pipeline", "state", "BlendOverlap"])
    expect(names_type("VkColorComponentFlags", Tags)).toEqual(["vk", "pipeline", "state", "BlendColor"])
    expect(names_type("VkColorComponentFlagBits", Tags)).toEqual(["vk", "pipeline", "state", "BlendColorFlag"])
    expect(names_type("VkLogicOp", Tags)).toEqual(["vk", "pipeline", "state", "BlendLogic"])
  })

  it("renames the sample mask to pipeline.state.SampleMask", () => {
    expect(names_type("VkSampleMask", Tags)).toEqual(["vk", "pipeline", "state", "SampleMask"])
  })

  it("renames the pipeline depth stencil and tessellation state create infos into pipeline.state", () => {
    expect(names_type("VkPipelineDepthStencilStateCreateInfo", Tags)).toEqual(["vk", "pipeline", "state", "depthStencil_args"])
    expect(names_type("VkPipelineTessellationStateCreateInfo", Tags)).toEqual(["vk", "pipeline", "state", "tessellation_args"])
  })

  it("renames the compare op to pipeline.state.Compare", () => {
    expect(names_type("VkCompareOp", Tags)).toEqual(["vk", "pipeline", "state", "Compare"])
  })

  it("renames the stencil op state to pipeline.state.Stencil", () => {
    expect(names_type("VkStencilOpState", Tags)).toEqual(["vk", "pipeline", "state", "Stencil"])
  })

  it("renames the stencil op to pipeline.state.StencilOp", () => {
    expect(names_type("VkStencilOp", Tags)).toEqual(["vk", "pipeline", "state", "StencilOp"])
  })

  it("renames the vertex input binding description to pipeline.state.VertexBinding", () => {
    expect(names_type("VkVertexInputBindingDescription", Tags)).toEqual(["vk", "pipeline", "state", "VertexBinding"])
  })

  it("renames the vertex input attribute description to pipeline.state.VertexAttribute", () => {
    expect(names_type("VkVertexInputAttributeDescription", Tags)).toEqual(["vk", "pipeline", "state", "VertexAttribute"])
  })

  it("renames the vertex input rate to pipeline.state.VertexRate", () => {
    expect(names_type("VkVertexInputRate", Tags)).toEqual(["vk", "pipeline", "state", "VertexRate"])
  })

  it("renames the debug utils object name and tag infos to validation.debug.ObjectName and ObjectTag", () => {
    expect(names_type("VkDebugUtilsObjectNameInfoEXT", Tags)).toEqual(["vk", "validation", "debug", "ObjectName"])
    expect(names_type("VkDebugUtilsObjectTagInfoEXT", Tags)).toEqual(["vk", "validation", "debug", "ObjectTag"])
  })

  it("renames the query pool to query.Pool", () => {
    expect(names_type("VkQueryPool", Tags)).toEqual(["vk", "query", "Pool"])
  })

  it("names the query pool results function results on the query pool", () => {
    expect(names_path("vkGetQueryPoolResults", Tags)).toMatchObject({ object: ["query", "pool"], verb: ["results"] })
  })

  it("renames the index type to buffer.Index", () => {
    expect(names_type("VkIndexType", Tags)).toEqual(["vk", "buffer", "Index"])
  })

  it("renames the buffer copy region to buffer.copy_args", () => {
    expect(names_type("VkBufferCopy", Tags)).toEqual(["vk", "buffer", "copy_args"])
  })

  it("renames the buffer device address info as the address_args member of the buffer", () => {
    expect(names_handle_member("VkBufferDeviceAddressInfo", ["VkBuffer"], Tags)).toEqual([...names_type("VkBuffer", Tags), "address_args"])
  })

  it("names the buffer device address function address on the buffer", () => {
    expect(names_path("vkGetBufferDeviceAddress", Tags)).toMatchObject({ object: ["buffer"], verb: ["address"] })
  })

  it("names the vertex and index buffer bind functions vertex.enable and index.enable on the command buffer", () => {
    expect(names_path("vkCmdBindVertexBuffers", Tags)).toMatchObject({ object: ["command", "buffer", "vertex"], verb: ["enable"] })
    expect(names_path("vkCmdBindVertexBuffers2", Tags)).toMatchObject({ object: ["command", "buffer", "vertex"], verb: ["enable2"] })
    expect(names_path("vkCmdBindVertexBuffers3KHR", Tags)).toMatchObject({ object: ["command", "buffer", "vertex"], verb: ["enable3"] })
    expect(names_path("vkCmdBindIndexBuffer", Tags)).toMatchObject({ object: ["command", "buffer", "index"], verb: ["enable"] })
    expect(names_path("vkCmdBindIndexBuffer2", Tags)).toMatchObject({ object: ["command", "buffer", "index"], verb: ["enable2"] })
    expect(names_path("vkCmdBindIndexBuffer3KHR", Tags)).toMatchObject({ object: ["command", "buffer", "index"], verb: ["enable3"] })
  })

  it("names the draw functions in the draw namespace of the command buffer", () => {
    expect(names_path("vkCmdDraw", Tags)).toMatchObject({ object: ["command", "draw"], verb: ["standard"] })
    expect(names_path("vkCmdDrawIndirect", Tags)).toMatchObject({ object: ["command", "draw"], verb: ["indirect"] })
    expect(names_path("vkCmdDrawIndirectCount", Tags)).toMatchObject({ object: ["command", "draw"], verb: ["indirect_count"] })
    expect(names_path("vkCmdDrawIndexed", Tags)).toMatchObject({ object: ["command", "draw"], verb: ["indexed"] })
    expect(names_path("vkCmdDrawIndexedIndirect", Tags)).toMatchObject({ object: ["command", "draw"], verb: ["indexed_indirect"] })
    expect(names_path("vkCmdDrawIndexedIndirectCount", Tags)).toMatchObject({ object: ["command", "draw"], verb: ["indexed_indirect_count"] })
  })

  it("renames the draw indirect commands to command.Draw and command.DrawIndexed", () => {
    expect(names_type("VkDrawIndirectCommand", Tags)).toEqual(["vk", "command", "Draw"])
    expect(names_type("VkDrawIndexedIndirectCommand", Tags)).toEqual(["vk", "command", "DrawIndexed"])
  })

  it("renames the pipeline bind point to pipeline.Kind", () => {
    expect(names_type("VkPipelineBindPoint", Tags)).toEqual(["vk", "pipeline", "Kind"])
  })

  it("names the pipeline create functions create_compute and create_graphics", () => {
    expect(names_path("vkCreateComputePipelines", Tags)).toMatchObject({ object: ["pipeline"], verb: ["create_compute"] })
    expect(names_path("vkCreateGraphicsPipelines", Tags)).toMatchObject({ object: ["pipeline"], verb: ["create_graphics"] })
  })

  it("reads the descriptor sets words as the descriptor set", () => {
    expect(names_path("vkAllocateDescriptorSets", Tags)).toMatchObject({ object: ["descriptor", "set"], verb: ["allocate"] })
    expect(names_path("vkUpdateDescriptorSets", Tags)).toMatchObject({ object: ["descriptor", "set"], verb: ["update"] })
  })

  it("renames the descriptor pool size as the Size member of the pool", () => {
    expect(names_handle_member("VkDescriptorPoolSize", ["VkDescriptorPool"], Tags)).toEqual([...names_type("VkDescriptorPool", Tags), "Size"])
  })

  it("renames the descriptor set layout to descriptor.Layout", () => {
    expect(names_type("VkDescriptorSetLayout", Tags)).toEqual(["vk", "descriptor", "Layout"])
    expect(names_path("vkCreateDescriptorSetLayout", Tags)).toMatchObject({ object: ["descriptor", "layout"], verb: ["create"] })
  })

  it("renames the descriptor types into the descriptor module", () => {
    expect(names_type("VkDescriptorType", Tags)).toEqual(["vk", "descriptor", "Type"])
    expect(names_type("VkDescriptorSetLayoutBinding", Tags)).toEqual(["vk", "descriptor", "Binding"])
    expect(names_type("VkDescriptorImageInfo", Tags)).toEqual(["vk", "descriptor", "Image"])
    expect(names_type("VkDescriptorBufferInfo", Tags)).toEqual(["vk", "descriptor", "Buffer"])
    expect(names_type("VkWriteDescriptorSet", Tags)).toEqual(["vk", "descriptor", "WriteSet"])
    expect(names_type("VkCopyDescriptorSet", Tags)).toEqual(["vk", "descriptor", "CopySet"])
  })

  it("renames the specialization types to shader.Specialization and its Entry", () => {
    expect(names_type("VkSpecializationInfo", Tags)).toEqual(["vk", "shader", "Specialization"])
    expect(names_type("VkSpecializationMapEntry", Tags)).toEqual(["vk", "shader", "Specialization", "Entry"])
  })

  it("renames the shader module to shader.Shader", () => {
    expect(names_type("VkShaderModule", Tags)).toEqual(["vk", "shader", "Shader"])
  })

  it("renames resolve mode flags to attachment.Resolve", () => {
    expect(names_type("VkResolveModeFlags", Tags)).toEqual(["vk", "attachment", "Resolve"])
    expect(names_type("VkResolveModeFlagBits", Tags)).toEqual(["vk", "attachment", "ResolveFlag"])
  })

  it("renames cull mode flags to pipeline.state.Cull", () => {
    expect(names_type("VkCullModeFlags", Tags)).toEqual(["vk", "pipeline", "state", "Cull"])
    expect(names_type("VkCullModeFlagBits", Tags)).toEqual(["vk", "pipeline", "state", "CullFlag"])
  })

  it("renames shader stage flags to shader.Stage", () => {
    expect(names_type("VkShaderStageFlags", Tags)).toEqual(["vk", "shader", "Stage"])
    expect(names_type("VkShaderStageFlagBits", Tags)).toEqual(["vk", "shader", "StageFlag"])
  })

  it("renames pipeline stage flags to pipeline.Stage", () => {
    expect(names_type("VkPipelineStageFlags", Tags)).toEqual(["vk", "pipeline", "Stage"])
  })

  it("renames access flags to memory.Access", () => {
    expect(names_type("VkAccessFlags", Tags)).toEqual(["vk", "memory", "Access"])
  })

  it("renames sample count flags to image.SampleCount", () => {
    expect(names_type("VkSampleCountFlags", Tags)).toEqual(["vk", "image", "SampleCount"])
  })

  it("only makes namespaces from the namespaces table, and joins the other words", () => {
    expect(names_type("VkApplicationShaderEarlyAndLateFragmentTestsKindAMD", ["AMD"])).toEqual(["vk", "application", "ShaderEarlyAndLateFragmentTestsKind"])
  })

  it("only makes a namespace at the level the table gives", () => {
    names_Namespaces["vk.application"] = ["spin"]
    const placed = names_type("VkApplicationSpinTurnKind", Tags)
    const other  = names_type("VkApplicationTurnSpinKind", Tags)
    delete names_Namespaces["vk.application"]
    expect(placed).toEqual(["vk", "application", "spin", "TurnKind"])
    expect(other).toEqual(["vk", "application", "TurnSpinKind"])
  })

  it("keeps the verb of a type name in its place", () => {
    expect(names_type("VkCommandPoolResetFlagBits", Tags)).toEqual(["vk", "command", "pool", "ResetFlag"])
    expect(names_type("VkCommandPoolResetFlags", Tags)).toEqual(["vk", "command", "pool", "ResetFlags"])
    expect(names_type("VkCommandBufferBeginInfo", Tags)).toEqual(["vk", "command", "buffer", "BeginInfo"])
  })

  it("finds the module that a submodule belongs to", () => {
    expect(names_parent("queue")).toBe("device")
  })

  it("finds no parent for a word that is not a submodule", () => {
    expect(names_parent("surface")).toBeNull()
  })

  it("puts a type that starts with a device submodule inside that submodule", () => {
    expect(names_type("VkQueueFlags", Tags)).toEqual(["vk", "device", "queue", "Flags"])
  })

  it("splits an acronym from the word after it", () => {
    expect(names_words("VkQueueFamilyDataGraphTOSAPropertiesARM")).toEqual(["queue", "family", "data", "graph", "tosa", "properties", "arm"])
  })

  it("puts a numbered properties type in the properties namespace, keeping the number", () => {
    expect(names_type("VkQueueFamilyCheckpointProperties2NV", ["NV"])).toEqual(["vk", "device", "queue", "family", "properties", "Checkpoint2"])
  })

  it("puts the queue family types in the family namespace of the queue", () => {
    expect(names_type("VkQueueFamilyProperties", Tags)).toEqual(["vk", "device", "queue", "family", "Properties"])
    expect(names_type("VkQueueFamilyGlobalPriorityProperties", Tags)).toEqual(["vk", "device", "queue", "family", "properties", "GlobalPriority"])
  })

  it("puts a physical device features or properties type in its namespace", () => {
    expect(names_type("VkPhysicalDeviceShaderCoreFeaturesAMD", Tags)).toEqual(["vk", "device", "physical", "features", "ShaderCore"])
    expect(names_type("VkPhysicalDeviceMemoryProperties", Tags)).toEqual(["vk", "device", "physical", "properties", "Memory"])
  })

  it("keeps the physical device features and properties types themselves", () => {
    expect(names_type("VkPhysicalDeviceFeatures", Tags)).toEqual(["vk", "device", "physical", "Features"])
    expect(names_type("VkPhysicalDeviceProperties", Tags)).toEqual(["vk", "device", "physical", "Properties"])
  })

  it("names the flag bits type of an object as the Flag of that object", () => {
    expect(names_type("VkApplicationFlagBits", Tags)).toEqual(["vk", "application", "Flag"])
    expect(names_type("VkApplicationFlagBitsEXT", Tags)).toEqual(["vk", "application", "Flag"])
  })

  it("adds the implied qualifier when there is none", () => {
    expect(names_path("vkCreateDevice", Tags).object).toEqual(["device", "logical"])
  })

  it("finds the verb after the object", () => {
    expect(names_path("vkQueueSubmit", Tags)).toEqual({ subject: ["vk"], object: ["device", "queue"], verb: ["submit"], vendor: null })
    expect(names_path("vkCmdBindPipeline", Tags)).toEqual({ subject: ["vk"], object: ["command", "pipeline"], verb: ["enable"], vendor: null })
  })

  it("leaves the verb empty for a name without one", () => {
    expect(names_path("vkCmdPipelineBarrier", Tags).verb).toEqual([])
  })

  it("removes the vendor tag and returns it", () => {
    expect(names_path("vkDeferredOperationJoinKHR", Tags)).toEqual({ subject: ["vk"], object: ["deferred", "operation"], verb: ["join"], vendor: "KHR" })
    expect(names_path("vkCmdSubpassShadingHUAWEI", Tags).vendor).toBe("HUAWEI")
  })
})


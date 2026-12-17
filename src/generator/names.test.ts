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
  atf_add_expression_identifier, atf_add_procedure, atf_add_expression_type_primitive, atf_binding,
} from "@heysokam/astTF/helpers"
// @deps generator
import {
  names_path, names_rename, names_pointer, names_remap, names_function, names_prefix_remove, names_binding_rename, names_owners, names_values,
  names_enum_value, names_enum_prefix, names_enum_suffixed, names_constant, names_Functions, names_Constants, names_Members, names_Fields, names_Qualifiers, names_Values,
} from "./names"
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
  it("must remap the names of the members of every object with the same table", () => {
    expect(names_Members["CreateInfo"]).toBe("create_args")
    expect(names_Members["CreateFlags"]).toBe("Flags")
  })

  it("must rename every use of a handle to its namespace and its type", () => {
    const { ast, bindings } = ast_create(["VkInstance", "VkDevice", "VkPhysicalDevice"])
    names_rename(ast, Handles, Tags)
    expect(renamed(ast, bindings[0])).toBe("vk.Instance")
    expect(renamed(ast, bindings[1])).toBe("vk.device.Logical")
    expect(renamed(ast, bindings[2])).toBe("vk.device.Physical")
  })

  it("must rename every use of a type on the type table to its name in the vk namespace", () => {
    const { ast, bindings } = ast_create(["VkFlags", "VkStructureType", "VkResult", "VkAllocationCallbacks", "VkApplicationInfo", "VkResult"])
    names_rename(ast, Handles, Tags)
    expect(bindings.map((binding) => renamed(ast, binding))).toEqual(["vk.Flags32", "vk.Structure", "vk.Result", "vk.Allocator", "vk.Application", "vk.Result"])
  })

  it("must rename every use of a function pointer type to its name in the Fn namespace", () => {
    const { ast, bindings } = ast_create(["PFN_vkVoidFunction", "PFN_vkDebugUtilsMessengerCallbackEXT"])
    names_rename(ast, Handles, Tags)
    expect(bindings.map((binding) => renamed(ast, binding))).toEqual(["vk.Fn.Void", "vk.Fn.DebugUtilsMessengerCallback"])
  })

  it("must rename every use of a data type to its type in the module that declares it", () => {
    const { ast, bindings } = ast_create(["VkExtensionProperties", "VkLayerProperties"])
    names_rename(ast, Handles, Tags)
    expect(bindings.map((binding) => renamed(ast, binding))).toEqual(["vk.extensions.Properties", "vk.validation.Properties"])
  })

  it("must rename every use of a type that no table overrides to its path in the vk namespace", () => {
    const { ast, bindings } = ast_create(["VkThingStuffKind", "VkThingStuffDataEXT", "VkWidget32"])
    names_rename(ast, Handles, Tags)
    expect(bindings.map((binding) => renamed(ast, binding))).toEqual(["vk.thing.stuff.Kind", "vk.thing.stuff.Data", "vk.Widget32"])
  })

  it("must rename every structure type value to its enum literal", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const values = ["VK_STRUCTURE_TYPE_INSTANCE_CREATE_INFO", "VK_STRUCTURE_TYPE_APPLICATION_INFO"].map((name) =>
      atf_add_binding(ast, { name: atf_add_identifier(ast, module, "type"), value: atf_add_expression_identifier(ast, module, name), field: true }))
    atf_module(ast, module).body = atf_statement_chain(ast, values.map((id) => atf_add_statement(ast, { variable: { id } })))
    names_rename(ast, Handles, Tags)
    expect(values.map((id) => literal(ast, ast.data.bindings[id]?.value as Id))).toEqual([".instance", ".application"])
  })

  it("must rename the structure type and next chain fields", () => {
    expect(names_Fields["sType"]).toBe("type")
    expect(names_Fields["pNext"]).toBe("next")
  })

  it("must rename every procedure argument on the argument table", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: "test.atf", source: "" })
    const arguments_ = ["pCreateInfo", "pAllocator", "pInstance"].map((name) => atf_add_binding(ast, { name: atf_add_identifier(ast, module, name) }))
    for (let index = 1; index < arguments_.length; index++) (ast.data.bindings[arguments_[index - 1] ?? 0] as { next ?:Id }).next = arguments_[index]
    const procedure = atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "vkCreateInstance"), arguments: arguments_[0], impure: true })
    atf_module(ast, module).body = atf_add_statement(ast, { procedure: { id: procedure } })
    names_rename(ast, Handles, Tags)
    expect(arguments_.map((id) => atf_source(ast, 0, ast.data.bindings[id]?.name?.location as Location))).toEqual(["arg", "A", "result"])
  })

  it("must rename every field on the field table, and no other binding", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const field  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "enabledLayerCount"), field: true })
    const other  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "enabledLayerCount") })
    atf_module(ast, module).body = atf_statement_chain(ast, [atf_add_statement(ast, { variable: { id: field } }), atf_add_statement(ast, { variable: { id: other } })])
    names_rename(ast, Handles, Tags)
    expect(atf_source(ast, 0, ast.data.bindings[field]?.name?.location as Location)).toBe("layers_len")
    expect(atf_source(ast, 0, ast.data.bindings[other]?.name?.location as Location)).toBe("enabledLayerCount")
  })

  it("must remove the prefix of every procedure argument that is not on the argument table", () => {
    const ast       = atf_create()
    const module    = atf_add_module(ast, { path: "test.atf", source: "" })
    const arguments_ = ["pLayerName", "pPropertyCount", "pApiVersion"].map((name) => atf_add_binding(ast, { name: atf_add_identifier(ast, module, name) }))
    for (let index = 1; index < arguments_.length; index++) (ast.data.bindings[arguments_[index - 1] ?? 0] as { next ?:Id }).next = arguments_[index]
    const procedure = atf_add_procedure(ast, { name: atf_add_identifier(ast, module, "vkEnumerateInstanceLayerProperties"), arguments: arguments_[0], impure: true })
    atf_module(ast, module).body = atf_add_statement(ast, { procedure: { id: procedure } })
    names_rename(ast, Handles, Tags)
    expect(arguments_.map((id) => atf_source(ast, 0, ast.data.bindings[id]?.name?.location as Location))).toEqual(["layer_name", "property_count", "api_version"])
  })

  it("must keep the names of the values of an enum", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const values = ["Null", "_"].map((name) => atf_add_binding(ast, { name: atf_add_identifier(ast, module, name), field: true }))
    const fields = atf_statement_chain(ast, values.map((id) => atf_add_statement(ast, { variable: { id } })))
    atf_module(ast, module).body = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, "VkGizmo"), keyword: atf_add_identifier(ast, module, "enum"), fields } }) } })
    names_rename(ast, Handles, Tags)
    expect(values.map((id) => atf_source(ast, 0, ast.data.bindings[id]?.name?.location as Location))).toEqual(["Null", "_"])
  })

  it("must list the bindings of the values of every enum, and no field of any other object", () => {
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

  it("must remove the prefix of every field that is not on the field table", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const field  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "pQueuePriorities"), field: true })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: field } })
    names_rename(ast, Handles, Tags)
    expect(atf_source(ast, 0, ast.data.bindings[field]?.name?.location as Location)).toBe("queue_priorities")
  })

  it("must rename every use of a member type to its name inside the type of its handle", () => {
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
  it("must name a function pointer type inside the Fn namespace, without its prefix and its Function suffix", () => {
    expect(names_function("PFN_vkVoidFunction", Tags)).toEqual(["vk", "Fn", "Void"])
    expect(names_function("PFN_vkFreeFunction", Tags)).toEqual(["vk", "Fn", "Free"])
  })

  it("must remove the vendor tag of a function pointer type", () => {
    expect(names_function("PFN_vkDebugUtilsMessengerCallbackEXT", Tags)).toEqual(["vk", "Fn", "DebugUtilsMessengerCallback"])
  })

  it("must remap a function pointer name that has a remapped name", () => {
    expect(names_function("PFN_vkAllocationFunction", Tags)).toEqual(["vk", "Fn", "Alloc"])
    expect(names_function("PFN_vkReallocationFunction", Tags)).toEqual(["vk", "Fn", "Resize"])
  })

  it("must name a function pointer type inside the Fn namespace of its owner", () => {
    expect(names_function("PFN_vkSpinFunction", Tags, ["vk", "gizmo"])).toEqual(["vk", "gizmo", "Fn", "Spin"])
  })

  it("must put a function pointer type whose name has a qualifier of its owner inside the namespace of that qualifier", () => {
    names_Qualifiers.gizmo = ["inner"]
    expect(names_function("PFN_vkInnerFreeNotification", Tags, ["vk", "gizmo"])).toEqual(["vk", "gizmo", "inner", "Fn", "NotificationFree"])
    delete names_Qualifiers.gizmo
  })

  it("must put the verb of a function pointer name after its object", () => {
    expect(names_function("PFN_vkFreeWidgetFunction", Tags, ["vk", "gizmo"])).toEqual(["vk", "gizmo", "Fn", "WidgetFree"])
  })

  it("must remove the words of its owner from the name of a function pointer type", () => {
    expect(names_function("PFN_vkGizmoWidgetCallbackEXT", Tags, ["vk", "gizmo", "widget"])).toEqual(["vk", "gizmo", "widget", "Fn", "Callback"])
  })

  it("must not name a type that is not a function pointer", () => {
    expect(names_function("VkInstance", Tags)).toBeNull()
  })
})


describe("mvulkan.generator.names | enum prefix", () => {
  it("must give the prefix of its type when the value starts with it", () => {
    expect(names_enum_prefix("VK_GIZMO_KIND_SPIN_EXT", "VkGizmoKindEXT", Tags)).toBe("VK_GIZMO_KIND_")
  })

  it("must give the vk prefix when the value does not start with the prefix of its type", () => {
    expect(names_enum_prefix("VK_SPIN", "VkGizmoKind", Tags)).toBe("VK_")
  })
})


describe("mvulkan.generator.names | enum suffixed", () => {
  it("must remove the prefix, the vendor tag and the bit suffix, and keep the suffixes the value table gives", () => {
    names_Values.VK_GIZMO_KIND_ = ["_INFO"]
    expect(names_enum_suffixed("VK_GIZMO_KIND_SPIN_INFO_EXT", "VkGizmoKind", Tags)).toBe("SPIN_INFO")
    delete names_Values.VK_GIZMO_KIND_
  })
})


describe("mvulkan.generator.names | enum value", () => {
  it("must remove the prefix of its type from an enum value", () => {
    expect(names_enum_value("VK_GIZMO_KIND_SPIN_FAST", "VkGizmoKind", Tags)).toBe("spin_fast")
  })

  it("must remove only the vk prefix from an enum value that does not start with the prefix of its type", () => {
    expect(names_enum_value("VK_SPIN_FAST", "VkGizmo", Tags)).toBe("spin_fast")
  })

  it("must remove the prefix of its type from an enum value when the type has a vendor tag", () => {
    expect(names_enum_value("VK_GIZMO_KIND_SPIN_EXT", "VkGizmoKindEXT", Tags)).toBe("spin")
  })

  it("must remove the vendor tag and the bit suffix from an enum value", () => {
    expect(names_enum_value("VK_GIZMO_SPIN_BIT_EXT", "VkGizmoFlagBits", Tags)).toBe("spin")
  })

  it("must remove the suffixes the value table gives for the prefix of its type", () => {
    names_Values.VK_GIZMO_KIND_ = ["_FAST"]
    expect(names_enum_value("VK_GIZMO_KIND_SPIN_FAST", "VkGizmoKind", Tags)).toBe("spin")
    delete names_Values.VK_GIZMO_KIND_
  })
})


describe("mvulkan.generator.names | constant", () => {
  it("must give a constant the name that the constants table gives it", () => {
    names_Constants.VK_GIZMO = "Gizmo"
    expect(names_constant("VK_GIZMO", Tags)).toEqual({ module: "base", name: "Gizmo" })
    delete names_Constants.VK_GIZMO
  })

  it("must place a constant in the module of its owner word, keeping a word that does not name that module, and with max last", () => {
    modules_Owners.gizmo = "application"
    expect(names_constant("VK_MAX_GIZMO_SPIN_SIZE", Tags)).toEqual({ module: "application", name: "gizmo_spin_size_max" })
    delete modules_Owners.gizmo
  })

  it("must place a constant whose word is the key of a module in that module, without that word", () => {
    expect(names_constant("VK_RESULT_SPIN_COUNT", Tags)).toEqual({ module: "result", name: "spin_count" })
  })

  it("must place a constant without an owner word in the base module, without its vendor tag", () => {
    expect(names_constant("VK_WOBBLE_SIZE_EXT", Tags)).toEqual({ module: "base", name: "wobble_size" })
  })

  it("must rename every use of a constant to its name in the vk namespace, through its module when it is not base", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "test.atf", source: "" })
    const values = ["VK_WOBBLE_SIZE_EXT", "VK_RESULT_SPIN_COUNT", "VK_GIZMO_OTHER"].map((name) => atf_add_binding(ast, { name: atf_add_identifier(ast, module, "value"), value: atf_add_expression_identifier(ast, module, name) }))
    atf_module(ast, module).body = atf_statement_chain(ast, values.map((id) => atf_add_statement(ast, { variable: { id } })))
    names_rename(ast, Handles, Tags, new Map(), new Set(["VK_WOBBLE_SIZE_EXT", "VK_RESULT_SPIN_COUNT"]))
    expect(values.map((id) => dotted(ast, ast.data.bindings[id]?.value as Id))).toEqual(["vk.wobble_size", "vk.result.spin_count", "VK_GIZMO_OTHER"])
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

  it("must own every function pointer type by the struct that holds it as a field", () => {
    const owners = names_owners(spec_create([["VkGizmoThing", "PFN_vkSpinFunction"]]), Handles, Tags)
    expect(owners.get("PFN_vkSpinFunction")).toEqual(["vk", "gizmo", "thing"])
  })

  it("must own a function pointer type held by a member of a handle by that handle", () => {
    const owners = names_owners(spec_create([["VkInstanceCreateInfo", "PFN_vkWobbleFunction"]]), Handles, Tags)
    expect(owners.get("PFN_vkWobbleFunction")).toEqual(["vk", "instance"])
  })

  it("must rename every use of an owned function pointer type inside the Fn namespace of its owner", () => {
    const { ast, bindings } = ast_create(["PFN_vkSpinFunction"])
    names_rename(ast, Handles, Tags, new Map([["PFN_vkSpinFunction", ["vk", "gizmo", "thing"]]]))
    expect(renamed(ast, bindings[0])).toBe("vk.gizmo.thing.Fn.Spin")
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

  it("must keep a name that starts with the letters of the function pointer prefix, without the prefix", () => {
    expect(names_prefix_remove("pfngizmo")).toBe("pfngizmo")
  })

  it("must keep a name without a pointer prefix", () => {
    expect(names_prefix_remove("apiVersion")).toBe("apiVersion")
    expect(names_prefix_remove("properties")).toBe("properties")
  })
})


describe("mvulkan.generator.names | binding", () => {
  it("must rename a binding to the snake case of its words", () => {
    expect(names_binding_rename("LayerName")).toBe("layer_name")
    expect(names_binding_rename("apiVersion")).toBe("api_version")
    expect(names_binding_rename("flags")).toBe("flags")
  })

  it("must move a qualifier of the object of a binding after the object", () => {
    expect(names_binding_rename("EnabledLayerNames")).toBe("layer_names_enabled")
  })

  it("must find that a binding holds a function pointer from its type", () => {
    const ast     = atf_create()
    const module  = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const pointer = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "pfnGizmo"), dataType: atf_add_expression_type_primitive(ast, module, "PFN_vkGizmoFunction"), field: true })
    const value   = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "gizmo"), dataType: atf_add_expression_type_primitive(ast, module, "uint32_t"), field: true })
    expect(names_pointer(ast, module, pointer)).toBe(true)
    expect(names_pointer(ast, module, value)).toBe(false)
  })

  it("must rename a field that holds a function pointer with the functions table", () => {
    const ast    = atf_create()
    const module = atf_add_module(ast, { path: "gizmo.atf", source: "" })
    const field  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "pfnInternalGizmo"), dataType: atf_add_expression_type_primitive(ast, module, "PFN_vkGizmoFunction"), field: true })
    atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: field } })
    names_Functions.gizmo = "spin"
    names_rename(ast, [], [])
    delete names_Functions.gizmo
    expect(atf_source(ast, module, (atf_binding(ast, field).name as Identifier).location as Location)).toBe("internal_spin")
  })

  it("must rename the words of a function pointer binding with the functions table", () => {
    names_Functions.gizmo = "spin"
    expect(names_binding_rename("InternalGizmo", true)).toBe("internal_spin")
    expect(names_binding_rename("InternalGizmo")).toBe("internal_gizmo")
    delete names_Functions.gizmo
  })
})


describe("mvulkan.generator.names | remap", () => {
  it("replaces a word that has a remapped full word", () => {
    expect(names_remap(["thing", "addr"])).toEqual(["thing", "address"])
  })

  it("replaces a sequence of words that has a remapped phrase before remapping its single words", () => {
    expect(names_remap(["instance", "proc", "addr"])).toEqual(["instance", "proc"])
  })

  it("keeps the words that have no remapping", () => {
    expect(names_remap(["instance", "create"])).toEqual(["instance", "create"])
  })
})


//______________________________________
// @section Names: Path
//____________________________
describe("mvulkan.generator.names | path", () => {
  it("orders a command as subject, object, verb", () => {
    expect(names_path("vkCreateInstance", Tags)).toEqual({ subject: ["vk"], object: ["instance"], verb: ["create"], vendor: null })
  })

  it("moves a qualifier after the object it qualifies", () => {
    expect(names_path("vkGetPhysicalDeviceProperties", Tags).object).toEqual(["device", "physical", "properties"])
  })

  it("moves the qualifier of a properties object after the properties", () => {
    expect(names_path("vkEnumerateInstanceExtensionProperties", Tags).object).toEqual(["instance", "properties", "extension"])
    expect(names_path("vkEnumerateInstanceLayerProperties", Tags).object).toEqual(["instance", "properties", "layer"])
  })

  it("remaps a shortened word of a path to its full word", () => {
    expect(names_path("vkGetThingAddr", Tags).object).toEqual(["thing", "address"])
  })

  it("remaps a sequence of words of a path to its replacement words", () => {
    expect(names_path("vkGetInstanceProcAddr", Tags)).toEqual({ subject: ["vk"], object: ["instance", "proc"], verb: ["get"], vendor: null })
  })

  it("names the types of allocation after the allocator they belong to, followed by their qualifier", () => {
    expect(names_path("VkSystemAllocationScope", Tags).object).toEqual(["allocator", "system", "scope"])
    expect(names_path("VkInternalAllocationType", Tags).object).toEqual(["allocator", "internal", "type"])
  })

  it("adds the implied qualifier of an unqualified object", () => {
    expect(names_path("vkCreateDevice", Tags).object).toEqual(["device", "logical"])
  })

  it("finds the verb after an object that starts the name", () => {
    expect(names_path("vkQueueSubmit", Tags)).toEqual({ subject: ["vk"], object: ["queue"], verb: ["submit"], vendor: null })
    expect(names_path("vkCmdBindPipeline", Tags)).toEqual({ subject: ["vk"], object: ["cmd", "pipeline"], verb: ["bind"], vendor: null })
  })

  it("leaves the verb empty for a name without one", () => {
    expect(names_path("vkCmdPipelineBarrier", Tags).verb).toEqual([])
  })

  it("removes the vendor suffix from the path and returns it on the side", () => {
    expect(names_path("vkDeferredOperationJoinKHR", Tags)).toEqual({ subject: ["vk"], object: ["deferred", "operation"], verb: ["join"], vendor: "KHR" })
    expect(names_path("vkCmdSubpassShadingHUAWEI", Tags).vendor).toBe("HUAWEI")
  })
})


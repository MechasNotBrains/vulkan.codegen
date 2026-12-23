//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Location, Identifier } from "@heysokam/astTF"
import {
  atf_walk, atf_statement_next, atf_expression, atf_expression_identifier_name, atf_type, atf_source, atf_add_expression_affix_dot, atf_binding, atf_add_identifier,
  atf_add_expression_identifier, atf_procedure, atf_statement, atf_module,
} from "@heysokam/astTF/helpers"
// @deps generator
import { modules_Paths, modules_Owners, modules_Base, modules_Submodules, modules_Separator, type modules_Key } from "./modules"


//______________________________________
// @section Names: Tables
//____________________________
export const names_Subject = "vk"
export const names_Type    = "Vk"
//__________________
export const names_Verbs = [
  "get", "create", "destroy", "set", "enumerate", "acquire", "enable", "copy", "import", "reset", "release", "update",
  "wait", "write", "allocate", "free", "register", "unregister", "map", "unmap", "merge", "build", "flush", "invalidate",
  "begin", "end", "trim", "submit", "submit2", "signal", "compile", "initialize", "uninitialize", "transition", "export",
  "shutdown", "convert", "clear", "draw", "dispatch", "push", "trace", "decompress", "execute", "blit", "fill", "resolve",
  "next", "preprocess", "insert", "sleep", "notify", "present", "report", "refresh", "decode", "encode", "control",
  "join", "launch",
]
//__________________
export const names_Qualifiers :Record<string, string[]>= {
  device     : ["physical"],
  properties : ["extension", "layer"],
  allocator  : ["system", "internal"],
  enable     : ["sparse"],
  wait       : ["idle"],
}
//__________________
export const names_Implied :Record<string, string>= {
  device : "logical",
}
//__________________
export const names_Submodules :Record<string, string>= {
  physical  : "device",
  logical   : "device",
  queue     : "device",
  semaphore : "sync",
  fence     : "sync",
  event     : "sync",
}
//__________________
export const names_Words :Record<string, string>= {
  addr       : "address",
  cmd        : "command",
  bind       : "enable",
  allocation : "allocator",
  opaque     : "Opaque",
}
//__________________
export const names_Phrases :Record<string, string[]>= {
  "proc addr"             : ["proc"],
  "debug utils messenger" : ["validation", "debug"],
  "debug utils"           : ["validation", "debug"],
  "semaphore"             : ["sync", "semaphore"],
  "semaphores"            : ["sync", "semaphore"],
  "for fences"            : ["sync", "fence"],
  "fences"                : ["sync", "fence"],
  "fence"                 : ["sync", "fence"],
  "event"                 : ["sync", "event"],
  "command buffers"       : ["command", "buffer"],
  "message severity"      : ["severity"],
  "message type"          : ["messageType"],
  "presentation support"  : ["presentationSupport"],
}
//__________________
export const names_Suffixes :Record<string, string[]>= {
  "vk.device.physical"     : ["features", "properties"],
  "vk.device.queue.family" : ["properties"],
}
export const names_Presentation = "presentationSupport"
export const names_Platform     = { prefix: "vulkan/platform/", extension: ".atf" }
export function names_platforms (spec :astTF) :string[] {
  return spec.data.modules
    .map((module) => module.path)
    .filter((path) => path.startsWith(names_Platform.prefix))
    .map((path) => path.slice(names_Platform.prefix.length, path.length - names_Platform.extension.length))
}
//__________________
export const names_Prefix   = /^(pfn|p+)(?=[A-Z])/
export const names_Trailing = ["enabled", "max", "min"]
//__________________
export const names_Members :Record<string, string>= {
  CreateInfo  : "create_args",
  CreateFlags : "Flags",
}
export const names_Parents = ["CreateInfo"]
export const names_Info    = { pattern: /^([A-Z][A-Za-z]*)Info([0-9]*)$/, suffix: "_args", member: /_args[0-9]*$/ }
//__________________
export function names_member_is (member :string) :boolean {
  return Object.values(names_Members).includes(member) || Object.values(names_Infos).includes(member) || names_Info.member.test(member)
}
//__________________
export function names_member (suffix :string) :string | null {
  return names_Members[suffix] ?? names_member_info(suffix)
}
//__________________
export const names_Infos :Record<string, string>= {
  AllocateFlagsInfo : "AllocateFlags",
}
//__________________
export function names_member_info (suffix :string) :string | null {
  const listed = names_Infos[suffix]
  if (listed !== undefined) return listed
  const found = suffix.match(names_Info.pattern)
  if (found === null) return null
  const name = found[1] ?? ""
  return name.charAt(0).toLowerCase() + name.slice(1) + names_Info.suffix + (found[2] ?? "")
}
//__________________
export function names_handle_member (struct :string, handles :string[], tags :string[]) :string[] | null {
  const vendor = names_vendor(struct, tags) ?? ""
  const base   = struct.slice(0, struct.length - vendor.length)
  const found  = handles
    .filter((entry) => (names_vendor(entry, tags) ?? "") === vendor)
    .flatMap((entry) => names_handle_prefixes(entry, tags).map((prefix) => ({ handle: entry, prefix })))
    .filter((entry) => base.startsWith(entry.prefix))
    .sort((left, right) => right.prefix.length - left.prefix.length)[0]
  if (found === undefined) return null
  const suffix = base.slice(found.prefix.length)
  const member = found.prefix === names_handle_prefixes(found.handle, tags)[0] ? names_member(suffix) : names_member_info(suffix)
  return member === null ? null : [...names_type(found.handle, tags), member]
}
//__________________
export function names_handle_prefixes (handle :string, tags :string[]) :string[] {
  const vendor = names_vendor(handle, tags) ?? ""
  const path   = names_type(handle, tags).slice(1)
  const last   = path[path.length - 1] ?? ""
  const object = last.toLowerCase() === path[path.length - 2] ? path.slice(0, -1) : path
  return [handle.slice(0, handle.length - vendor.length), names_Type + object.map(names_pascal).join("")]
}
//__________________
export const names_Fields :Record<string, string>= {
  sType                   : "type",
  pNext                   : "next",
  pApplicationInfo        : "application",
  enabledLayerCount       : "layers_len",
  ppEnabledLayerNames     : "layers_ptr",
  enabledExtensionCount   : "extensions_len",
  ppEnabledExtensionNames : "extensions_ptr",
  queueCreateInfoCount    : "queue_create_len",
  pQueueCreateInfos       : "queue_create_ptr",
  queueFamilyIndexCount   : "queue_family_indices_len",
  pQueueFamilyIndices     : "queue_family_indices_ptr",
}
//__________________
export const names_Arguments :Record<string, string>= {
  pCreateInfo : "arg",
  pAllocator  : "A",
  pInstance   : "result",
  major       : "M",
  minor       : "m",
  patch       : "p",
  B           : "B",
}
//__________________
export const names_Values :Record<string, string[]>= {
  VK_STRUCTURE_TYPE_ : ["_CREATE_INFO", "_INFO"],
}
//__________________
export const names_Enum_Prefix = "VK_"
export const names_Bits        = { type: "FlagBits", value: "_BIT", set: "Flags" }
export function names_upper (name :string) :string {
  return names_Enum_Prefix + name.replace(/^Vk/, "").split(/(?<=[a-z0-9])(?=[A-Z])/).join("_").toUpperCase()
}
//__________________
export function names_enum_prefix (name :string, type :string, tags :string[]) :string {
  const tag   = names_vendor(type, tags)
  const plain = tag === null ? type : type.slice(0, type.length - tag.length)
  const base  = plain.endsWith(names_Bits.type) ? plain.slice(0, plain.length - names_Bits.type.length) : plain
  const own   = names_upper(base) + "_"
  return name.startsWith(own) ? own : names_Enum_Prefix
}
//__________________
export function names_enum_suffixed (name :string, type :string, tags :string[]) :string {
  let result = name.slice(names_enum_prefix(name, type, tags).length)
  const vendor = names_vendor(result, tags)
  if (vendor !== null) result = result.slice(0, result.length - vendor.length - 1)
  if (result.endsWith(names_Bits.value)) result = result.slice(0, result.length - names_Bits.value.length)
  return result
}
//__________________
export function names_enum_value (name :string, type :string, tags :string[]) :string {
  let result = names_enum_suffixed(name, type, tags)
  const suffix = (names_Values[names_enum_prefix(name, type, tags)] ?? []).find((entry) => result.endsWith(entry))
  if (suffix !== undefined) result = result.slice(0, result.length - suffix.length)
  return result.toLowerCase()
}
//__________________
export function names_enum_values (sources :string[], type :string, tags :string[]) :Map<string, string> {
  const table   = names_Enums[type]
  const renamed = sources.map((source) => {
    const name   = names_enum_value(source, type, tags)
    const mapped = table?.values?.[name] ?? name
    return names_Digit.test(mapped) ? (table?.prefix ?? "") + mapped : mapped
  })
  const tagged  = sources.map((source, index) => {
    const collides = renamed.some((other, position) => position !== index && other === renamed[index])
    const vendor   = names_vendor(source, tags)
    return collides && vendor !== null ? "_" + vendor.toLowerCase() : ""
  })
  const names  = renamed.map((name, index) => name + (tagged[index] ?? ""))
  const result = new Map<string, string>()
  sources.forEach((source, index) => {
    const name     = names[index] ?? ""
    const collides = names.some((other, position) => position !== index && other === name)
    result.set(source, collides ? names_enum_suffixed(source, type, tags).toLowerCase() + (tagged[index] ?? "") : name)
  })
  return result
}
//__________________
export const names_Structure = "VkStructureType"
export function names_structures (spec :astTF, tags :string[]) :Map<string, string> {
  let result :Map<string, string> | null = null
  for (let module = 0; module < spec.data.modules.length && result === null; module++) {
    atf_walk(spec, module, { type: (id) => {
      const entry = atf_type(spec, id)
      if (!("object" in entry) || entry.object.name === undefined) return
      if (atf_source(spec, module, (entry.object.name as Identifier).location as Location) !== names_Structure) return
      const sources :string[]= []
      for (let current = entry.object.fields as Id | undefined; current !== undefined; current = atf_statement_next(spec, current)) {
        const statement = atf_statement(spec, current)
        if (!("variable" in statement)) continue
        const name = atf_binding(spec, statement.variable.id).name
        if (name !== undefined) sources.push(atf_source(spec, module, name.location as Location))
      }
      result = names_enum_values(sources, names_Structure, tags)
    }})
  }
  return result ?? new Map()
}
//__________________
export const names_Types :Record<string, string[]>= {
  VkFlags                  : ["Flags32"],
  VkBool32                 : ["Bool"],
  VkStructureType          : ["Structure"],
  VkObjectType             : ["Object"],
  VkExtent2D               : ["Size"],
  VkExtent3D               : ["Size3"],
  VkOffset2D               : ["ISize"],
  VkOffset3D               : ["ISize3"],
  VkPresentModeKHR         : ["surface", "Mode"],
  VkFormat                 : ["image", "Format"],
  VkComponentMapping       : ["image", "Components"],
  VkComponentSwizzle       : ["image", "Swizzle"],
  VkColorSpaceKHR          : ["surface", "ColorSpace"],
  VkSharingMode            : ["device", "queue", "SharingMode"],
  VkDeviceSize             : ["device", "Size"],
  VkDeviceAddress          : ["device", "Address"],
  VkSubmitInfo             : ["device", "queue", "submit_args"],
  VkSubmitInfo2            : ["device", "queue", "submit_args2"],
  VkPresentInfoKHR         : ["device", "queue", "present_args"],
  VkClearValue             : ["clear", "Value"],
  VkClearColorValue        : ["clear", "Color"],
  VkClearDepthStencilValue : ["clear", "DepthStencil"],
  VkBufferMemoryBarrier    : ["buffer", "Barrier"],
  VkBufferMemoryBarrier2   : ["buffer", "Barrier2"],
  VkImageMemoryBarrier     : ["image", "Barrier"],
  VkImageMemoryBarrier2    : ["image", "Barrier2"],
  VkSemaphore              : ["sync", "Semaphore"],
  VkFence                  : ["sync", "Fence"],
  VkEvent                  : ["sync", "Event"],
  VkQueue                  : ["device", "Queue"],
  VkDevice                 : ["device", "Logical"],
  VkPhysicalDevice         : ["device", "Physical"],
  VkDeviceMemory           : ["memory", "Memory"],
  VkCommandBuffer          : ["command", "Buffer"],
  VkResult                 : ["Result"],
  VkAllocationCallbacks    : ["Allocator"],
  VkApplicationInfo        : ["Application"],
  VkLayerProperties        : ["validation", "Properties"],
  VkExtensionProperties    : ["extensions", "Properties"],
}
//__________________
export type names_FlagPair = { path :string[], flag :string, flags :string, prefix ?:string }
export const names_Flags :Record<string, names_FlagPair>= {
  VkSampleCountFlags                  : { path: ["image"], flag: "SampleCountFlag", flags: "SampleCount", prefix: "b" },
  VkImageUsageFlags                   : { path: ["image"], flag: "UsageFlag", flags: "Usage" },
  VkAccessFlags                       : { path: ["memory"], flag: "AccessFlag", flags: "Access" },
  VkPipelineStageFlags                : { path: ["pipeline"], flag: "StageFlag", flags: "Stage" },
  VkDependencyFlags                   : { path: ["sync"], flag: "DependencyFlag", flags: "Dependency" },
  VkMemoryAllocateFlags               : { path: ["memory"], flag: "AllocateFlag", flags: "Allocate" },
  VkCompositeAlphaFlagsKHR            : { path: ["surface"], flag: "AlphaFlag", flags: "Alpha" },
  VkDeviceQueueCreateFlags            : { path: ["device", "queue"], flag: "CreateFlag", flags: "CreateFlags" },
  VkImageCompressionFixedRateFlagsEXT : { path: ["image"], flag: "CompressionRateFixedFlag", flags: "CompressionRateFixed", prefix: "b" },
}
export const names_Digit = /^[0-9]/
//__________________
export type names_EnumNames = { prefix ?:string, values ?:Record<string, string> }
export const names_Enums :Record<string, names_EnumNames>= {
  VkImageType     : { prefix: "dim" },
  VkImageViewType       : { prefix: "dim", values: { "1d_array": "array1d", "2d_array": "array2d" } },
  VkImageCreateFlagBits : { values: { "2d_array_compatible": "array2d_compatible", "2d_view_compatible": "view2d_compatible" } },
}
//__________________
export const names_Function  = { prefix: "PFN_vk", suffix: "Function", namespace: "Fn" }
export const names_Functions :Record<string, string>= {
  allocation   : "alloc",
  reallocation : "resize",
}


//______________________________________
// @section Names: Words
//____________________________
export function names_pascal (word :string) :string {
  return word.charAt(0).toUpperCase() + word.slice(1)
}
//__________________
export function names_words (name :string) :string[] {
  return name.replace(/^(vk|Vk|VK_)/, "").split(/_|(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/).filter((word) => word.length > 0).map((word) => word.toLowerCase())
}


//______________________________________
// @section Names: Path
//____________________________
export type names_Path = { subject :string[], object :string[], verb :string[], vendor :string | null }
export const names_Paths :Record<string, { object :string[], verb :string[] }>= {
  vkEnumeratePhysicalDevices           : { object: ["device", "physical"], verb: ["enumerate"] },
  vkEnumerateDeviceExtensionProperties : { object: ["device", "physical", "properties", "extension"], verb: ["enumerate"] },
  vkGetPhysicalDeviceSurfaceSupportKHR       : { object: ["device", "physical", "surface"], verb: ["supported"] },
  vkGetPhysicalDeviceSurfaceCapabilitiesKHR  : { object: ["device", "physical", "surface"], verb: ["capabilities"] },
  vkGetPhysicalDeviceSurfaceCapabilities2KHR : { object: ["device", "physical", "surface"], verb: ["capabilities2"] },
  vkGetPhysicalDeviceSurfaceCapabilities2EXT : { object: ["device", "physical", "surface"], verb: ["capabilities2_ext"] },
  vkGetPhysicalDeviceSurfaceFormatsKHR       : { object: ["device", "physical", "surface"], verb: ["formats"] },
  vkGetPhysicalDeviceSurfaceFormats2KHR      : { object: ["device", "physical", "surface"], verb: ["formats2"] },
  vkGetPhysicalDeviceSurfacePresentModesKHR  : { object: ["device", "physical", "surface"], verb: ["modes"] },
  vkGetPhysicalDeviceDisplayPropertiesKHR       : { object: ["device", "physical", "display"], verb: ["properties"] },
  vkGetPhysicalDeviceDisplayProperties2KHR      : { object: ["device", "physical", "display"], verb: ["properties2"] },
  vkGetPhysicalDeviceDisplayPlanePropertiesKHR  : { object: ["device", "physical", "display"], verb: ["planes"] },
  vkGetPhysicalDeviceDisplayPlaneProperties2KHR : { object: ["device", "physical", "display"], verb: ["planes2"] },
  vkGetDeviceQueue                              : { object: ["device", "logical"], verb: ["queue"] },
  vkGetDeviceQueue2                             : { object: ["device", "logical"], verb: ["queue2"] },
  vkAcquireNextImageKHR                         : { object: ["swapchain"], verb: ["next"] },
  vkQueueWaitIdle                               : { object: ["device", "queue"], verb: ["wait"] },
  vkDeviceWaitIdle                              : { object: ["device", "logical"], verb: ["wait"] },
  vkCmdCopyBufferToImage                        : { object: ["command", "buffer"], verb: ["copy_toImage"] },
  vkCmdCopyBufferToImage2                       : { object: ["command", "buffer"], verb: ["copy_toImage2"] },
  vkCmdClearColorImage                          : { object: ["command", "clear"], verb: ["color"] },
  vkCmdClearDepthStencilImage                   : { object: ["command", "clear"], verb: ["depthStencil"] },
  vkCmdSetDepthBounds                           : { object: ["command", "depthBounds"], verb: ["set"] },
  vkCmdSetDepthBoundsTestEnable                 : { object: ["command", "depthBounds"], verb: ["enable"] },
  vkCmdSetDepthBoundsTestEnableEXT              : { object: ["command", "depthBounds"], verb: ["enable"] },
  vkCmdSetFragmentShadingRateKHR                : { object: ["command", "shadingRate", "fragment"], verb: ["set"] },
  vkCmdSetFragmentShadingRateEnumNV             : { object: ["command", "shadingRate", "fragment"], verb: ["set_enum"] },
  vkCmdBindShadingRateImageNV                   : { object: ["command", "shadingRate"], verb: ["enable"] },
  vkCmdSetShadingRateImageEnableNV              : { object: ["command", "shadingRate", "viewport"], verb: ["enable"] },
  vkCmdSetViewportShadingRatePaletteNV          : { object: ["command", "shadingRate", "viewport", "palette"], verb: ["set"] },
  vkCmdSetDispatchParametersARM                 : { object: ["command", "dispatchParameters"], verb: ["set"] },
  vkCmdSetDepthTestEnable                       : { object: ["command", "depth"], verb: ["enable"] },
  vkCmdSetDepthTestEnableEXT                    : { object: ["command", "depth"], verb: ["enable"] },
  vkCmdSetStencilTestEnable                     : { object: ["command", "stencil"], verb: ["enable"] },
  vkCmdSetStencilTestEnableEXT                  : { object: ["command", "stencil"], verb: ["enable"] },
  vkCmdSetRepresentativeFragmentTestEnableNV    : { object: ["command", "representativeFragment"], verb: ["enable"] },
}
//__________________
export function names_vendor (name :string, tags :string[]) :string | null {
  return tags.filter((tag) => name.endsWith(tag)).sort((left, right) => right.length - left.length)[0] ?? null
}
//__________________
export function names_prefix_remove (name :string) :string {
  return name.replace(names_Prefix, "")
}
//__________________
export function names_pointer (
    ast     : astTF,
    module  : Id,
    binding : Id,
  ) :boolean {
  const dataType = atf_binding(ast, binding).dataType
  if (dataType === undefined) return false
  const expression = atf_expression(ast, dataType)
  if (!("type" in expression)) return false
  const type = atf_type(ast, expression.type.id)
  if (!("primitive" in type)) return false
  return atf_source(ast, module, type.primitive.name.location as Location).startsWith(names_Function.prefix)
}
//__________________
export function names_binding_rename (name :string, pointer :boolean = false) :string {
  const words = names_remap(names_words(name).map((word) => pointer ? names_Functions[word] ?? word : word))
  return [...words.filter((word) => !names_Trailing.includes(word)), ...words.filter((word) => names_Trailing.includes(word))].join("_")
}
//__________________
export type names_Constant = { module :modules_Key, name :string, path ?:string[] }
//__________________
export function names_constant_submodule (words :string[], submodule :string) :names_Constant {
  const parent = names_Submodules[submodule] ?? ""
  const rest   = words.slice(words.indexOf(submodule) + 1)
  const inner  = names_Namespaces[[names_Subject, parent, submodule].join(".")] ?? []
  const path   = rest.length > 1 && inner.includes(rest[0] ?? "") ? [rest[0] ?? ""] : []
  const name   = rest.slice(path.length).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("")
  return { module: parent + modules_Separator + submodule, path, name }
}
export const names_Constants :Record<string, string>= {}
export function names_constant (
    name : string,
    tags : string[],
  ) :names_Constant {
  let rest = name.startsWith(names_Enum_Prefix) ? name.slice(names_Enum_Prefix.length) : name
  const vendor = names_vendor(rest, tags)
  if (vendor !== null) rest = rest.slice(0, rest.length - vendor.length - 1)
  const words  = rest.toLowerCase().split("_").filter((word) => word.length > 0)
  const owner  = words.find((word) => modules_Owners[word] !== undefined || word in modules_Paths)
  const submodule = owner === undefined ? words.find((word) => names_Submodules[word] !== undefined) : undefined
  if (submodule !== undefined) return names_constant_submodule(words, submodule)
  const module = owner === undefined ? modules_Base : modules_Owners[owner] ?? owner as modules_Key
  const kept   = words.filter((word) => word !== owner || !module.startsWith(word))
  const result = [...kept.filter((word) => !names_Trailing.includes(word)), ...kept.filter((word) => names_Trailing.includes(word))]
  return { module, name: names_Constants[name] ?? result.join("_") }
}
//__________________
export const names_Defines_Modules = ["version"]
export const names_Defines_Verbs :Record<string, string>= { make: "create" }
export function names_define (
    name : string,
    tags : string[],
  ) :names_Constant {
  const constant = names_constant(name, tags)
  const words    = constant.name.split("_")
  const owner    = words.find((word) => names_Defines_Modules.includes(word))
  const renamed  = words.filter((word) => word !== owner).map((word) => names_Defines_Verbs[word] ?? word).join("_")
  return { module: owner ?? constant.module, name: renamed }
}
//__________________
export function names_remap (words :string[]) :string[] {
  const result :string[]= []
  let index = 0
  while (index < words.length) {
    const phrase = Object.keys(names_Phrases).find((key) => key.split(" ").every((word, offset) => words[index + offset] === word))
    if (phrase !== undefined) {
      result.push(...(names_Phrases[phrase] ?? []))
      index += phrase.split(" ").length
      continue
    }
    const word = words[index] ?? ""
    result.push(names_Words[word] ?? word)
    index += 1
  }
  return result
}
//__________________
export function names_path (
    name  : string,
    tags  : string[],
    verbs : boolean = true,
  ) :names_Path {
  const vendor = names_vendor(name, tags)
  const listed = names_Paths[name]
  if (listed !== undefined) return { subject: [names_Subject], object: [...listed.object], verb: [...listed.verb], vendor }
  const words  = names_remap(names_words(vendor === null ? name : name.slice(0, name.length - vendor.length)))
  const found  = verbs ? words.findIndex((word) => names_Verbs.includes(word)) : -1
  const verb   = found < 0 ? undefined : words.splice(found, 1)[0]
  const qualified = verb !== undefined && (names_Qualifiers[verb] ?? []).includes(words[found] ?? "")
  const qualifier = qualified ? words.splice(found, 1) : []
  const result :string[]= []
  let index = 0
  while (index < words.length) {
    const word = words[index] ?? ""
    const noun = words[index + 1] ?? ""
    if ((names_Qualifiers[noun] ?? []).includes(word)) {
      result.push(noun, word)
      index += 2
      continue
    }
    result.push(word)
    const implied = names_Implied[word]
    if (implied !== undefined) result.push(implied)
    index += 1
  }
  const parent = names_parent(result[0] ?? "")
  if (parent !== null) result.unshift(parent)
  if (verb === undefined) return { subject: [names_Subject], object: result, verb: [], vendor }
  const last   = result[result.length - 1] ?? ""
  const number = last.match(names_Number)?.[0] ?? ""
  if (number.length > 0) result[result.length - 1] = last.slice(0, last.length - number.length)
  return { subject: [names_Subject], object: result, verb: [verb + number, ...qualifier], vendor }
}
//__________________
export const names_Number = /[0-9]+$/


//______________________________________
// @section Names: Rename
//____________________________
export const names_Namespaces :Record<string, string[]>= {
  "vk.validation"       : ["debug"],
  "vk.validation.debug" : ["severity", "messageType"],
  "vk.allocator"        : ["system", "internal"],
  "vk.device.queue"     : ["family"],
  "vk.command"          : ["pool", "buffer"],
}
//__________________
export function names_namespaces (parent :string[]) :string[] {
  if (parent.length === 1) return Object.keys(modules_Paths)
  const result = [...(names_Namespaces[parent.join(".")] ?? [])]
  if (parent.length === 2) result.push(...(modules_Submodules[parent[1] ?? ""] ?? []))
  return result
}
//__________________
export function names_parent (word :string) :string | null {
  if (word in modules_Paths) return null
  return names_Submodules[word] ?? null
}
//__________________
export function names_type (
    handle : string,
    tags   : string[],
  ) :string[] {
  const tag    = names_vendor(handle, tags) ?? ""
  const table  = names_Types[handle] ?? names_Types[handle.slice(0, handle.length - tag.length)]
  if (table !== undefined) return [names_Subject, ...table]
  const pair   = names_Flags[handle] ?? names_Flags[handle.slice(0, handle.length - tag.length)]
  if (pair !== undefined) return [names_Subject, ...pair.path, pair.flags]
  const path   = names_path(handle, tags, false).object
  const bits   = names_words(names_Bits.type)
  const object = bits.every((word, index) => path[path.length - bits.length + index] === word) ? path.slice(0, 1 - bits.length) : path
  const result = [names_Subject]
  const parent = object.length > 1 ? names_parent(object[0] ?? "") : null
  if (parent !== null) result.push(parent)
  let   index  = 0
  while (index < object.length - 1 && names_namespaces(result).includes(object[index] ?? "")) {
    result.push(object[index] ?? "")
    index += 1
  }
  let rest = object.slice(index)
  const last   = rest[rest.length - 1] ?? ""
  const number = last.match(names_Number)?.[0] ?? ""
  const suffix = last.slice(0, last.length - number.length)
  if (rest.length > 1 && (names_Suffixes[result.join(".")] ?? []).includes(suffix)) {
    result.push(suffix)
    rest = [...rest.slice(0, -2), (rest[rest.length - 2] ?? "") + number]
  }
  const vendor   = names_Tagged.has(handle) ? names_vendor(handle, tags) ?? "" : ""
  const platform = names_Platforms.get(handle)
  return [...result, ...(platform === undefined ? [] : [platform]), rest.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("") + vendor]
}
//__________________
export const names_Platforms = new Map<string, string>()
export function names_platform_types (spec :astTF) :Map<string, string> {
  const result = new Map<string, string>()
  for (let module = 0; module < spec.data.modules.length; module++) {
    const path = atf_module(spec, module).path
    if (!path.startsWith(names_Platform.prefix) || !path.endsWith(names_Platform.extension)) continue
    const platform = path.slice(names_Platform.prefix.length, path.length - names_Platform.extension.length)
    for (let current = atf_module(spec, module).body; current !== undefined; current = atf_statement_next(spec, current)) {
      const statement = atf_statement(spec, current)
      if (!("type" in statement)) continue
      const variant = Object.values(atf_type(spec, statement.type.id))[0] as { name ?:Identifier }
      if (variant.name === undefined) continue
      const name = atf_source(spec, module, variant.name.location as Location)
      if (name.startsWith(names_Type)) result.set(name, platform)
    }
  }
  return result
}
//__________________
export const names_Tagged = new Set<string>()
export function names_collisions (
    spec : astTF,
    tags : string[],
  ) :string[] {
  const result :string[]= []
  const taken  = new Set<string>()
  for (let source = 0; source < spec.data.modules.length; source++) {
    let current = atf_module(spec, source).body
    while (current !== undefined) {
      const statement = atf_statement(spec, current)
      current = (Object.values(statement)[0] as { next ?:Id }).next
      if (!("type" in statement)) continue
      const entry = atf_type(spec, statement.type.id)
      if ("alias" in entry) continue
      const variant = Object.values(entry)[0] as { name ?:Identifier }
      if (variant.name === undefined) continue
      const name = atf_source(spec, source, variant.name.location as Location)
      if (!name.startsWith(names_Type)) continue
      const path = names_type(name, tags).join(".")
      if (taken.has(path)) result.push(name)
      taken.add(path)
    }
  }
  return result
}
//__________________
export function names_function (
    name  : string,
    tags  : string[],
    owner : string[] | null = null,
  ) :string[] | null {
  if (!name.startsWith(names_Function.prefix)) return null
  let result = name.slice(names_Function.prefix.length)
  const vendor = names_vendor(result, tags)
  if (vendor !== null) result = result.slice(0, result.length - vendor.length)
  if (result.endsWith(names_Function.suffix)) result = result.slice(0, result.length - names_Function.suffix.length)
  const base       = owner ?? [names_Subject]
  const verbs      = [...names_Verbs, ...Object.values(names_Functions)]
  const qualifiers = names_Qualifiers[base[base.length - 1] ?? ""] ?? []
  const words      = names_remap(names_words(result).map((word) => names_Functions[word] ?? word))
  const rest       = words.filter((word) => !qualifiers.includes(word) && !base.includes(word))
  const ordered    = [...rest.filter((word) => !verbs.includes(word)), ...rest.filter((word) => verbs.includes(word))]
  const pascal     = ordered.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("")
  return [...base, ...words.filter((word) => qualifiers.includes(word)), names_Function.namespace, pascal]
}
//__________________
export class names_HandleMap extends Map<string, string[]> {
  constructor (readonly handles :string[], readonly tags :string[]) { super() }
  override get (key :string) :string[] | undefined {
    return super.get(key) ?? names_handle_member(key, this.handles, this.tags) ?? undefined
  }
}
//__________________
export function names_handles (
    handles : string[],
    tags    : string[],
  ) :Map<string, string[]> {
  const result = new names_HandleMap(handles, tags)
  for (const handle of handles) {
    const type   = names_type(handle, tags)
    const vendor = names_vendor(handle, tags) ?? ""
    const base   = handle.slice(0, handle.length - vendor.length)
    const parent = type.length > 2 ? names_Type + names_pascal(type[1] ?? "") + (type[type.length - 1] ?? "") : null
    result.set(handle, type)
    for (const [suffix, member] of Object.entries(names_Members)) {
      result.set(base + suffix + vendor, [...type, member])
      if (parent !== null && parent !== base && names_Parents.includes(suffix)) result.set(parent + suffix + vendor, [...type, member])
    }
  }
  return result
}
//__________________
export function names_owner (
    names  : Map<string, string[]>,
    struct : string,
    tags   : string[],
  ) :string[] {
  const path = names.get(struct) ?? (struct in names_Types ? names_type(struct, tags) : undefined)
  if (path === undefined) return names_type(struct, tags).slice(0, -1)
  const owner = names_member_is(path[path.length - 1] ?? "") ? path.slice(0, -1) : path
  return [...owner.slice(0, -1), (owner[owner.length - 1] ?? "").toLowerCase()]
}
//__________________
export function names_owners (
    spec    : astTF,
    handles : string[],
    tags    : string[],
  ) :Map<string, string[]> {
  const names  = names_handles(handles, tags)
  const result = new Map<string, string[]>()
  for (let module = 0; module < spec.data.modules.length; module++) {
    atf_walk(spec, module, { type: (id) => {
      const entry = atf_type(spec, id)
      if (!("object" in entry) || entry.object.name === undefined) return
      const struct = atf_source(spec, module, (entry.object.name as Identifier).location as Location)
      let current = entry.object.fields
      while (current !== undefined) {
        const statement = atf_statement(spec, current)
        current = (Object.values(statement)[0] as { next ?:Id }).next
        if (!("variable" in statement)) continue
        const binding = atf_binding(spec, statement.variable.id)
        if (binding.dataType === undefined) continue
        const expression = atf_expression(spec, binding.dataType)
        if (!("type" in expression)) continue
        const field = atf_type(spec, expression.type.id)
        if (!("primitive" in field)) continue
        const pointer = atf_source(spec, module, field.primitive.name.location as Location)
        if (!pointer.startsWith(names_Function.prefix) || result.has(pointer)) continue
        const owner = names_owner(names, struct, tags)
        if (owner.length > 1) result.set(pointer, owner)
      }
    }})
  }
  return result
}
//__________________
export const names_Commands = "vulkan/commands.atf"
export function names_commands (
    spec    : astTF,
    handles : string[],
    tags    : string[],
  ) :Map<string, string[]> {
  const result = new Map<string, string[]>()
  const owners = handles.map((handle) => names_type(handle, tags)).filter((path) => path.length > 2).map((path) => path.slice(1).map((word) => word.toLowerCase()))
  const source = spec.data.modules.findIndex((entry) => entry.path === names_Commands)
  let current = source < 0 ? undefined : atf_module(spec, source).body
  while (current !== undefined) {
    const statement = atf_statement(spec, current)
    current = (Object.values(statement)[0] as { next ?:Id }).next
    if (!("type" in statement)) continue
    const entry = atf_type(spec, statement.type.id)
    if (!("procedure" in entry)) continue
    const pointer = atf_source(spec, source, (atf_procedure(spec, entry.procedure.id).name as Identifier).location as Location)
    if (!pointer.startsWith(names_Function.prefix)) continue
    const object = names_path(names_Subject + pointer.slice(names_Function.prefix.length), tags).object
    const found  = owners.filter((words) => object.some((_, index) => words.every((word, offset) => object[index + offset] === word)))
    const owner  = found.find((words) => Object.values(modules_Owners).includes(words[0] ?? "")) ?? found[0]
    if (owner !== undefined) result.set(pointer, [names_Subject, ...owner])
  }
  return result
}
//__________________
export const names_Enum = "enum"
export function names_values (
    ast    : astTF,
    module : Id,
  ) :Set<Id> {
  const result = new Set<Id>()
  atf_walk(ast, module, { type: (id) => {
    const entry = atf_type(ast, id)
    if (!("object" in entry) || entry.object.keyword === undefined) return
    if (atf_source(ast, module, (entry.object.keyword as Identifier).location as Location) !== names_Enum) return
    let current = entry.object.fields
    while (current !== undefined) {
      const statement = atf_statement(ast, current)
      if ("variable" in statement) result.add(statement.variable.id)
      current = (Object.values(statement)[0] as { next ?:Id }).next
    }
  }})
  return result
}
//__________________
export const names_Kind = { field: "type", sibling: "sType", name: "kind" }
export function names_kinds (
    ast    : astTF,
    module : Id,
  ) :Set<Id> {
  const result = new Set<Id>()
  atf_walk(ast, module, { type: (id) => {
    const entry = atf_type(ast, id)
    if (!("object" in entry)) return
    const fields = new Map<string, Id>()
    for (let current = entry.object.fields; current !== undefined; current = atf_statement_next(ast, current)) {
      const statement = atf_statement(ast, current)
      if (!("variable" in statement)) continue
      const name = atf_binding(ast, statement.variable.id).name
      if (name !== undefined) fields.set(atf_source(ast, module, name.location as Location), statement.variable.id)
    }
    const field = fields.get(names_Kind.field)
    if (field !== undefined && fields.has(names_Kind.sibling)) result.add(field)
  }})
  return result
}
//__________________
export function names_rename (
    ast        : astTF,
    handles    : string[],
    tags       : string[],
    owners     : Map<string, string[]> = new Map(),
    constants  : Set<string> = new Set(),
    defines    : Set<string> = new Set(),
    structures : Map<string, string> = new Map(),
  ) :void {
  const names = names_handles(handles, tags)
  for (let module = 0; module < ast.data.modules.length; module++) {
    const values = names_values(ast, module)
    const kinds  = names_kinds(ast, module)
    const top    = new Set<Id>()
    for (let current = atf_module(ast, module).body; current !== undefined; current = atf_statement_next(ast, current)) top.add(current)
    let arguments_ = new Map<string, string>()
    atf_walk(ast, module, { statement: (id) => {
      if (top.has(id)) arguments_ = new Map()
    }, procedure: (id) => {
      let current = atf_procedure(ast, id).arguments as Id | undefined
      while (current !== undefined) {
        const argument = atf_binding(ast, current)
        const source   = argument.name === undefined ? undefined : atf_source(ast, module, argument.name.location as Location)
        if (source !== undefined && names_Arguments[source] !== undefined) arguments_.set(source, names_Arguments[source])
        if (source !== undefined) argument.name = atf_add_identifier(ast, module, names_Arguments[source] ?? names_binding_rename(names_prefix_remove(source)))
        current = argument.next
      }
    }, binding: (id) => {
      const binding = atf_binding(ast, id)
      if (binding.field !== true || binding.name === undefined || values.has(id)) return
      if (kinds.has(id)) return void (binding.name = atf_add_identifier(ast, module, names_Kind.name))
      const source = atf_source(ast, module, binding.name.location as Location)
      binding.name = atf_add_identifier(ast, module, names_Fields[source] ?? names_binding_rename(names_prefix_remove(source), names_pointer(ast, module, id)))
    }, expression: (id) => {
      const expression = atf_expression(ast, id)
      if ("identifier" in expression) {
        const source = atf_expression_identifier_name(ast, module, id)
        const local  = arguments_.get(source)
        if (local !== undefined) {
          ast.data.expressions[id] = { identifier: { name: atf_add_identifier(ast, module, local) } }
          return
        }
        if (constants.has(source) || defines.has(source)) {
          const constant = defines.has(source) ? names_define(source, tags) : names_constant(source, tags)
          const path     = constant.module === modules_Base ? [names_Subject, constant.name] : [names_Subject, ...constant.module.split(modules_Separator), ...(constant.path ?? []), constant.name]
          const renamed  = ast.data.expressions[atf_add_expression_affix_dot(ast, module, path)]
          if (renamed !== undefined) ast.data.expressions[id] = renamed
          return
        }
        const value = structures.get(source)
        if (value === undefined) return
        ast.data.expressions[id] = { affix: {
          operator : { name: atf_add_identifier(ast, module, ".") },
          right    : atf_add_expression_identifier(ast, module, value),
        }}
        return
      }
      if (!("type" in expression)) return
      const entry = atf_type(ast, expression.type.id)
      if (!("primitive" in entry)) return
      const renamed = names_rename_type(atf_source(ast, module, entry.primitive.name.location as Location), names, tags, owners)
      if (renamed === null) return
      if (entry.primitive.optional) return void (entry.primitive.name = atf_add_identifier(ast, module, renamed.join(".")))
      const replacement = ast.data.expressions[atf_add_expression_affix_dot(ast, module, renamed)]
      if (replacement !== undefined) ast.data.expressions[id] = replacement
    }, type: (id) => {
      const entry = atf_type(ast, id)
      if (!("array" in entry)) return
      const element = atf_type(ast, entry.array.element as Id)
      if (!("primitive" in element)) return
      const renamed = names_rename_type(atf_source(ast, module, element.primitive.name.location as Location), names, tags, owners)
      if (renamed !== null) element.primitive.name = atf_add_identifier(ast, module, renamed.join("."))
    }})
  }
}
//__________________
export function names_rename_type (
    source : string,
    names  : Map<string, string[]>,
    tags   : string[],
    owners : Map<string, string[]>,
  ) :string[] | null {
  return names.get(source) ?? names_function(source, tags, owners.get(source) ?? null) ?? (source.startsWith(names_Type) ? names_type(source.replace(names_Bits.type, names_Bits.set), tags) : null)
}


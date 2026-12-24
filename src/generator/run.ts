//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
import { join, dirname } from "node:path"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import type { astTF, Identifier, Location } from "@heysokam/astTF"
import { atf_walk, atf_binding, atf_source, atf_pragma_filter, atf_module } from "@heysokam/astTF/helpers"
import { types_convert, types_strings, types_module } from "./types/base"
import { declare_module, declare_names, declare_submodules } from "./types/declare"
import { handles_convert } from "./types/handles"
import { extensions_add } from "./types/extensions"
import { pointers_convert } from "./types/pointers"
import { defaults_convert } from "./types/defaults"
import { lengths_convert } from "./types/lengths"
import { names_rename, names_owners, names_functions, names_structures, names_platforms, names_Qualifiers, names_Presentation, names_collisions, names_Tagged, names_platform_types, names_Platforms, names_extending, names_Extending } from "./names"
import { object_create, object_declare, object_Pragmas } from "./object/create"
import { header_object, header_module, header_types, module_sections, module_groups, header_members_unresolved } from "./object/header"
import { modules_registry, modules_members, modules_members_submodules, modules_Paths, modules_Submodules, modules_Separator, type modules_Key } from "./modules"
import { instance_Config } from "./object/instance"
import { surface_Config, surface_Key } from "./object/surface"
import { swapchain_Config, swapchain_Key } from "./object/swapchain"
import { image_Config, image_Key, image_view_Config, image_view_Key, image_sampler_Config, image_sampler_Key } from "./object/image"
import { query_pool_Config, query_pool_Key } from "./object/query"
import { semaphore_Config, semaphore_Key, fence_Config, fence_Key, event_Config, event_Key } from "./object/sync"
import { pool_Config, pool_Key, command_buffer_Config, command_buffer_Key } from "./object/command"
import { buffer_Config, buffer_Key } from "./object/buffer"
import { shader_Config, shader_Key } from "./object/shader"
import { pipeline_Config, pipeline_Key, pipeline_layout_Config, pipeline_layout_Key } from "./object/pipeline"
import { descriptor_layout_Config, descriptor_layout_Key, descriptor_pool_Config, descriptor_pool_Key, descriptor_set_Config, descriptor_set_Key } from "./object/descriptor"
import { physical_Config, physical_Key } from "./object/physical"
import { logical_Config, logical_Key } from "./object/logical"
import { queue_Config, queue_Key } from "./object/queue"
import { result_module } from "./object/result"
import { memory_module, memory_Config, memory_Key } from "./object/memory"
import { functions_module, functions_convert } from "./functions"
import { constants_names, constants_declare } from "./constants"
import { defines_names, defines_declare } from "./types/defines"
import { templates_convert } from "./templates"
import { platform_declare } from "./types/platform"
import { nullable_convert } from "./types/nullable"
import { python_find } from "./tools"
import {
  vko_scripts_find,
  vko_run,
} from "./VulkanObjectAST"


//______________________________________
// @section Generator: Configuration
//____________________________
export const dir_bin   = ["bin"]
export const dir_lib   = [...dir_bin, ".lib"]
export const dir_cache = [...dir_bin, ".cache"]

//__________________
export const generator_Prefix = "[mvulkan]"
export const generator_Output = join(...dir_cache, "mvulkan", "vulkan.atf")
export const generator_Declared :(modules_Key)[]= ["application", "result", "validation", "extensions", "allocator"]
export const generator_Listed   :modules_Key[]= ["device", "command", "image", "memory", "pipeline", "shader", "descriptor", "buffer", "attachment", "rendering", "query", "sync"]
//__________________
export function generator_error (...message :string[]) :void { console.error(generator_Prefix, "Error:", ...message) }


//______________________________________
// @section Tags
//____________________________
export const generator_Tags = "vulkan/tags.atf"
export function generator_tags (ast :astTF) :string[] {
  const module = ast.data.modules.findIndex((entry) => entry.path === generator_Tags)
  if (module < 0) return []
  const result :string[]= []
  atf_walk(ast, module, { binding: (id) => {
    const name = atf_binding(ast, id).name as Identifier | undefined
    if (name !== undefined) result.push(atf_source(ast, module, name.location as Location))
  }})
  return result
}


//______________________________________
// @section Generator: Runic Helpers
//____________________________
export const runic_bin = [...dir_lib, "slate", "bin", "runic"]
//__________________
export function runic_run (
    root   : string,
    input  : string,
    output : string,
  ) :number {
  return Bun.spawnSync([join(root, ...runic_bin), input, output, "--lang:minim"], { stdout: "inherit", stderr: "inherit" }).exitCode
}


//______________________________________
// @section Generator: Run
//____________________________
export function generator_run (
    root   : string,
    output : string,
    outdir : string,
    env    : Record<string, string | undefined>,
  ) :number {
  const python = python_find(env)
  if (python === null) {
    generator_error("python binary not found. Install python 3, or set the PYTHON environment variable to its path.")
    return 1
  }
  const scripts = vko_scripts_find(root)
  if (scripts === null) {
    generator_error("VulkanObjectAST scripts not found at:", join(root, ...dir_lib, "VulkanObjectAST"))
    return 1
  }
  const converted = vko_run(python, scripts, output)
  if (converted !== 0) return converted
  const ast = JSON.parse(readFileSync(output, "utf8")) as astTF
  names_Qualifiers[names_Presentation] = names_platforms(ast)
  for (const struct of names_extending(ast)) names_Extending.add(struct)
  const handles = handles_convert(ast)
  nullable_convert(ast)
  types_convert(ast)
  defaults_convert(ast)
  const tags       = generator_tags(ast)
  for (const name of names_collisions(ast, tags)) names_Tagged.add(name)
  for (const [name, platform] of names_platform_types(ast)) names_Platforms.set(name, platform)
  const owners     = new Map([...names_functions(ast, handles, tags), ...names_owners(ast, handles, tags)])
  const constants  = constants_names(ast)
  const defines    = defines_names(ast)
  const structures = names_structures(ast, tags)
  const object     = object_create(ast, tags, instance_Config, handles)
  generator_module_convert(object, handles, tags, owners, constants, defines, structures)
  const surface    = object_create(ast, tags, surface_Config, handles)
  object_declare(surface, declare_module(ast, declare_names(surface_Key), surface_Key, tags, owners, handles))
  generator_module_convert(surface, handles, tags, owners, constants, defines, structures)
  const swapchain  = object_create(ast, tags, swapchain_Config, handles)
  object_declare(swapchain, declare_module(ast, declare_names(swapchain_Key), swapchain_Key, tags, owners, handles))
  generator_module_convert(swapchain, handles, tags, owners, constants, defines, structures)
  const physical   = object_create(ast, tags, physical_Config, handles)
  object_declare(physical, declare_module(ast, [], physical_Key, tags, owners, handles, true))
  generator_module_convert(physical, handles, tags, owners, constants, defines, structures)
  const logical    = object_create(ast, tags, logical_Config, handles)
  object_declare(logical, declare_module(ast, [], logical_Key, tags, owners, handles, true))
  generator_module_convert(logical, handles, tags, owners, constants, defines, structures)
  const queue      = object_create(ast, tags, queue_Config, handles)
  object_declare(queue, declare_module(ast, declare_names(queue_Key).filter((name) => name !== queue_Config.handle), queue_Key, tags, owners, handles, true))
  generator_module_convert(queue, handles, tags, owners, constants, defines, structures)
  const image      = object_create(ast, tags, image_Config, handles)
  object_declare(image, declare_module(ast, declare_names(image_Key), image_Key, tags, owners, handles, true))
  generator_module_convert(image, handles, tags, owners, constants, defines, structures)
  const image_view = object_create(ast, tags, image_view_Config, handles)
  object_declare(image_view, declare_module(ast, [], image_view_Key, tags, owners, handles, true))
  generator_module_convert(image_view, handles, tags, owners, constants, defines, structures)
  const image_sampler = object_create(ast, tags, image_sampler_Config, handles)
  object_declare(image_sampler, declare_module(ast, declare_names(image_sampler_Key), image_sampler_Key, tags, owners, handles, true))
  generator_module_convert(image_sampler, handles, tags, owners, constants, defines, structures)
  const semaphore  = object_create(ast, tags, semaphore_Config, handles)
  object_declare(semaphore, declare_module(ast, [], semaphore_Key, tags, owners, handles, true))
  generator_module_convert(semaphore, handles, tags, owners, constants, defines, structures)
  const fence      = object_create(ast, tags, fence_Config, handles)
  object_declare(fence, declare_module(ast, [], fence_Key, tags, owners, handles, true))
  generator_module_convert(fence, handles, tags, owners, constants, defines, structures)
  const event      = object_create(ast, tags, event_Config, handles)
  object_declare(event, declare_module(ast, [], event_Key, tags, owners, handles, true))
  generator_module_convert(event, handles, tags, owners, constants, defines, structures)
  const pool       = object_create(ast, tags, pool_Config, handles)
  object_declare(pool, declare_module(ast, [], pool_Key, tags, owners, handles, true))
  generator_module_convert(pool, handles, tags, owners, constants, defines, structures)
  const command_buffer = object_create(ast, tags, command_buffer_Config, handles)
  object_declare(command_buffer, declare_module(ast, [], command_buffer_Key, tags, owners, handles, true))
  generator_module_convert(command_buffer, handles, tags, owners, constants, defines, structures)
  const buffer     = object_create(ast, tags, buffer_Config, handles)
  object_declare(buffer, declare_module(ast, declare_names(buffer_Key), buffer_Key, tags, owners, handles, true))
  generator_module_convert(buffer, handles, tags, owners, constants, defines, structures)
  const shader     = object_create(ast, tags, shader_Config, handles)
  object_declare(shader, declare_module(ast, declare_names(shader_Key), shader_Key, tags, owners, handles, true))
  generator_module_convert(shader, handles, tags, owners, constants, defines, structures)
  const pipeline   = object_create(ast, tags, pipeline_Config, handles)
  object_declare(pipeline, declare_module(ast, declare_names(pipeline_Key), pipeline_Key, tags, owners, handles, true))
  generator_module_convert(pipeline, handles, tags, owners, constants, defines, structures)
  const pipeline_layout = object_create(ast, tags, pipeline_layout_Config, handles)
  object_declare(pipeline_layout, declare_module(ast, [], pipeline_layout_Key, tags, owners, handles, true))
  generator_module_convert(pipeline_layout, handles, tags, owners, constants, defines, structures)
  const descriptor_layout = object_create(ast, tags, descriptor_layout_Config, handles)
  object_declare(descriptor_layout, declare_module(ast, [], descriptor_layout_Key, tags, owners, handles, true))
  generator_module_convert(descriptor_layout, handles, tags, owners, constants, defines, structures)
  const descriptor_pool = object_create(ast, tags, descriptor_pool_Config, handles)
  object_declare(descriptor_pool, declare_module(ast, [], descriptor_pool_Key, tags, owners, handles, true))
  generator_module_convert(descriptor_pool, handles, tags, owners, constants, defines, structures)
  const descriptor_set = object_create(ast, tags, descriptor_set_Config, handles)
  object_declare(descriptor_set, declare_module(ast, [], descriptor_set_Key, tags, owners, handles, true))
  generator_module_convert(descriptor_set, handles, tags, owners, constants, defines, structures)
  const query_pool = object_create(ast, tags, query_pool_Config, handles)
  object_declare(query_pool, declare_module(ast, declare_names(query_pool_Key), query_pool_Key, tags, owners, handles, true))
  generator_module_convert(query_pool, handles, tags, owners, constants, defines, structures)
  const memory     = object_create(ast, tags, memory_Config, handles)
  object_declare(memory, declare_module(ast, declare_names(memory_Key), memory_Key, tags, owners, handles, true))
  generator_module_convert(memory, handles, tags, owners, constants, defines, structures)
  memory_module(memory)
  const objects    = { [physical_Key]: physical, [logical_Key]: logical, [queue_Key]: queue, [image_Key]: image, [image_view_Key]: image_view, [image_sampler_Key]: image_sampler, [semaphore_Key]: semaphore, [fence_Key]: fence, [event_Key]: event, [pool_Key]: pool, [command_buffer_Key]: command_buffer, [buffer_Key]: buffer, [shader_Key]: shader, [pipeline_Key]: pipeline, [pipeline_layout_Key]: pipeline_layout, [descriptor_layout_Key]: descriptor_layout, [descriptor_pool_Key]: descriptor_pool, [descriptor_set_Key]: descriptor_set, [query_pool_Key]: query_pool, [memory_Key]: memory }
  const functions  = functions_module(ast, tags, owners)
  generator_module_convert(functions, handles, tags, owners, constants, defines, structures)
  const typesAst   = types_module(ast, tags)
  generator_module_convert(typesAst, handles, tags, owners, constants, defines, structures)
  atf_pragma_filter(typesAst, object_Pragmas)
  const declared   = generator_declare(ast, generator_Declared, tags, owners, handles, constants, defines, structures, objects)
  for (const [key, module] of Object.entries(objects)) if (modules_Submodules[key] !== undefined) declare_submodules(module, key, { ...declared, ...objects })
  for (const module of [typesAst, functions, ...Object.values(declared)]) module_sections(module, 0, module_groups(module, 0))
  const generated  = { types: typesAst, instance: object, surface, swapchain, functions, ...declared, ...objects }
  const registry   = modules_registry(generated)
  const members    = modules_members_submodules(Object.fromEntries(Object.entries(generated).map(([key, module]) => [key, modules_members(module as astTF)])))
  const unresolved = [...new Set([
    ...header_object(object, 0, instance_Config.handle, tags, registry),
    ...header_object(surface, 0, surface_Config.handle, tags, registry),
    ...header_object(swapchain, 0, swapchain_Config.handle, tags, registry),
    ...header_object(physical, 0, physical_Config.handle, tags, registry),
    ...header_object(logical, 0, logical_Config.handle, tags, registry),
    ...header_object(queue, 0, queue_Config.handle, tags, registry),
    ...header_object(image, 0, image_Config.handle, tags, registry),
    ...header_object(image_view, 0, image_view_Config.handle, tags, registry),
    ...header_object(image_sampler, 0, image_sampler_Config.handle, tags, registry),
    ...header_object(semaphore, 0, semaphore_Config.handle, tags, registry),
    ...header_object(fence, 0, fence_Config.handle, tags, registry),
    ...header_object(event, 0, event_Config.handle, tags, registry),
    ...header_object(pool, 0, pool_Config.handle, tags, registry),
    ...header_object(command_buffer, 0, command_buffer_Config.handle, tags, registry),
    ...header_object(buffer, 0, buffer_Config.handle, tags, registry),
    ...header_object(shader, 0, shader_Config.handle, tags, registry),
    ...header_object(pipeline, 0, pipeline_Config.handle, tags, registry),
    ...header_object(pipeline_layout, 0, pipeline_layout_Config.handle, tags, registry),
    ...header_object(descriptor_layout, 0, descriptor_layout_Config.handle, tags, registry),
    ...header_object(descriptor_pool, 0, descriptor_pool_Config.handle, tags, registry),
    ...header_object(descriptor_set, 0, descriptor_set_Config.handle, tags, registry),
    ...header_object(query_pool, 0, query_pool_Config.handle, tags, registry),
    ...header_object(memory, 0, memory_Config.handle, tags, registry),
    ...header_types(typesAst, 0, registry),
    ...[functions, ...Object.values(declared)].flatMap((module) => header_module(module, 0, registry)),
    ...Object.values(generated).flatMap((module) => header_members_unresolved(module, 0, members)),
  ])].sort()
  if (unresolved.length > 0) generator_error("Names that no module declares:", unresolved.join(", "))
  for (const module of [typesAst, functions, ...Object.values(declared), object, surface, swapchain, physical, logical, queue, image, image_view, image_sampler, semaphore, fence, event, pool, command_buffer, buffer, shader, pipeline, pipeline_layout, descriptor_layout, descriptor_pool, descriptor_set, query_pool, memory]) {
    const written = generator_module_write(root, output, outdir, module)
    if (written !== 0) return written
  }
  return 0
}
//__________________
export function generator_expand (keys :modules_Key[]) :modules_Key[] {
  return keys.flatMap((key) => [key, ...(modules_Submodules[key] ?? []).map((child) => key + modules_Separator + child)])
}
//__________________
export function generator_declare (
    ast        : astTF,
    keys       : modules_Key[],
    tags       : string[],
    owners     : Map<string, string[]>,
    handles    : string[],
    constants  : Set<string>,
    defines    : Set<string>,
    structures : Map<string, string>,
    objects    : Partial<Record<modules_Key, astTF>> = {},
  ) :Partial<Record<modules_Key, astTF>> {
  const listed   = generator_expand(generator_Listed)
  const expanded = [...generator_expand(keys), ...listed].filter((key) => objects[key] === undefined)
  const modules  = Object.fromEntries(expanded.map((key) => [key, declare_module(ast, declare_names(key), key, tags, owners, handles)]))
  for (const key of listed) if (modules[key] !== undefined && modules_Submodules[key] === undefined && atf_module(modules[key] as astTF, 0).body === undefined) delete modules[key]
  const declared = defines_declare(ast, tags, constants_declare(ast, tags, modules, Object.keys(objects)))
  for (const module of Object.values(declared)) if (module !== undefined) generator_module_convert(module, handles, tags, owners, constants, defines, structures)
  const children = { ...declared, ...objects }
  for (const key of expanded) {
    const module = declared[key]
    if (module !== undefined && modules_Submodules[key] !== undefined) declare_submodules(module, key, children)
  }
  if (declared.result !== undefined) result_module(declared.result)
  if (declared.extensions !== undefined) extensions_add(ast, tags, declared.extensions)
  return declared
}
//__________________
export function generator_module_convert (
    module     : astTF,
    handles    : string[],
    tags       : string[],
    owners     : Map<string, string[]>,
    constants  : Set<string>,
    defines    : Set<string>,
    structures : Map<string, string>,
  ) :void {
  types_strings(module)
  lengths_convert(module)
  pointers_convert(module)
  templates_convert(module)
  names_rename(module, handles, tags, owners, constants, defines, structures)
  platform_declare(module, 0)
  atf_pragma_filter(module, object_Pragmas)
  functions_convert(module)
}
//__________________
export function generator_module_write (
    root   : string,
    output : string,
    outdir : string,
    ast    : astTF,
  ) :number {
  const path = atf_module(ast, 0).path
  const atf  = join(dirname(output), path)
  const zm   = join(outdir, path.replace(/\.atf$/, ".zm"))
  mkdirSync(dirname(atf), { recursive: true })
  mkdirSync(dirname(zm), { recursive: true })
  writeFileSync(atf, JSON.stringify(ast))
  return runic_run(root, atf, zm)
}


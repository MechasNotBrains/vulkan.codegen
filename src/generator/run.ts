//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
import { join, dirname } from "node:path"
import { readFileSync, writeFileSync } from "node:fs"
import type { astTF, Identifier, Location } from "@heysokam/astTF"
import { atf_walk, atf_binding, atf_source, atf_pragma_filter, atf_module } from "@heysokam/astTF/helpers"
import { types_convert, types_strings, types_module } from "./types/base"
import { declare_module, declare_names } from "./types/declare"
import { handles_convert } from "./types/handles"
import { pointers_convert } from "./types/pointers"
import { defaults_convert } from "./types/defaults"
import { lengths_convert } from "./types/lengths"
import { names_rename, names_owners } from "./names"
import { object_create, object_Pragmas } from "./object/create"
import { object_header, module_header, module_sections, module_groups, header_members_unresolved } from "./object/header"
import { modules_registry, modules_members, modules_Paths } from "./modules"
import { instance_Config } from "./object/instance"
import { result_module } from "./object/result"
import { functions_module, functions_convert } from "./functions"
import { constants_names, constants_declare } from "./constants"
import { python_find } from "./tools"
import {
  vko_scripts_find,
  vko_run,
} from "./VulkanObjectAST"
import { send } from "node:process"


//______________________________________
// @section Generator: Configuration
//____________________________
export const dir_bin   = ["bin"]
export const dir_lib   = [...dir_bin, ".lib"]
export const dir_cache = [...dir_bin, ".cache"]

//__________________
export const generator_Prefix = "[mvulkan]"
export const generator_Output = join(...dir_cache, "mvulkan", "vulkan.atf")
export const generator_Declared :(keyof typeof modules_Paths)[]= ["application", "result", "validation", "extensions", "allocator"]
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
export function runic_run (root :string, input :string, output :string) :number {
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
  const handles = handles_convert(ast)
  types_convert(ast)
  defaults_convert(ast)
  const tags   = generator_tags(ast)
  const owners    = names_owners(ast, handles, tags)
  const constants = constants_names(ast)
  const object    = object_create(ast, tags, instance_Config)
  generator_module_convert(object, handles, tags, owners, constants)
  const functions = functions_module(ast, tags, owners)
  generator_module_convert(functions, handles, tags, owners, constants)
  const declared = constants_declare(ast, tags, Object.fromEntries(generator_Declared.map((key) => [key, declare_module(ast, declare_names(key), key, tags, owners, handles)])))
  for (const module of Object.values(declared)) generator_module_convert(module, handles, tags, owners, constants)
  if (declared.result !== undefined) result_module(declared.result)
  const typesAst   = types_module(ast, tags)
  atf_pragma_filter(typesAst, object_Pragmas)
  for (const module of [typesAst, functions, ...Object.values(declared)]) module_sections(module, 0, module_groups(module, 0))
  const generated  = { types: typesAst, instance: object, functions, ...declared }
  const registry   = modules_registry(generated)
  const members    = Object.fromEntries(Object.entries(generated).map(([key, module]) => [key, modules_members(module)]))
  const unresolved = [...new Set([
    ...object_header(object, 0, instance_Config.handle, tags, registry),
    ...[functions, ...Object.values(declared)].flatMap((module) => module_header(module, 0, registry)),
    ...Object.values(generated).flatMap((module) => header_members_unresolved(module, 0, members)),
  ])].sort()
  if (unresolved.length > 0) generator_error("Names that no module declares:", unresolved.join(", "))
  for (const module of [typesAst, functions, ...Object.values(declared), object]) {
    const written = generator_module_write(root, output, outdir, module)
    if (written !== 0) return written
  }
  return 0
}
//__________________
export function generator_module_convert (module :astTF, handles :string[], tags :string[], owners :Map<string, string[]>, constants :Set<string>) :void {
  types_strings(module)
  lengths_convert(module)
  pointers_convert(module)
  names_rename(module, handles, tags, owners, constants)
  atf_pragma_filter(module, object_Pragmas)
  functions_convert(module)
}
//__________________
export function generator_module_write (root :string, output :string, outdir :string, ast :astTF) :number {
  const path = atf_module(ast, 0).path
  const atf  = join(dirname(output), path)
  writeFileSync(atf, JSON.stringify(ast))
  return runic_run(root, atf, join(outdir, path.replace(/\.atf$/, ".zm")))
}


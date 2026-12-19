//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
import { describe, it, expect, spyOn, beforeAll, afterAll } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { tests_folder_create, tests_folders_remove, tests_Root } from "./tests"
import { generator_run, generator_error, generator_Prefix, generator_expand } from "./run"
import { types_Module } from "./types/base"
import { functions_Module } from "./functions"
import { modules_Paths, modules_Submodules } from "./modules"


//______________________________________
// @section Helpers
//____________________________
const folder_create = tests_folder_create
afterAll(tests_folders_remove)


//______________________________________
// @section Generator: Error
//____________________________
describe("mvulkan.generator | error", () => {
  it("writes the message to stderr after the generator prefix", () => {
    const spy = spyOn(console, "error").mockImplementation(() => {})
    generator_error("something", "failed")
    expect(spy).toHaveBeenCalledWith(generator_Prefix, "Error:", "something", "failed")
    spy.mockRestore()
  })
})


//______________________________________
// @section Generator: Expand
//____________________________
describe("mvulkan.generator | expand", () => {
  it("must list every key followed by the keys of its submodules", () => {
    modules_Submodules.gizmo = ["spin"]
    const keys = generator_expand(["gizmo", "widget"])
    delete modules_Submodules.gizmo
    expect(keys).toEqual(["gizmo", "gizmo/spin", "widget"])
  })
})


//______________________________________
// @section Generator: Run
//____________________________
describe("mvulkan.generator | run", () => {
  const project = tests_Root
  const folder  = folder_create()
  const output  = join(folder, "vulkan.atf")
  let   code    = -1
  const outdir  = folder_create()
  const minim   = (path :string) => join(outdir, path.replace(/\.atf$/, ".zm"))
  beforeAll(() => { code = generator_run(project, output, outdir, {}) }, 120_000)

  it("succeeds", () => {
    expect(code).toBe(0)
  })

  it("writes the atf of the spec to the output path", () => {
    expect(existsSync(output)).toBe(true)
  })

  it("writes the atf of the types module next to the output path, and generates its minim module", () => {
    expect(existsSync(join(folder, types_Module))).toBe(true)
    expect(existsSync(minim(types_Module))).toBe(true)
  })

  it("writes the atf of the functions module next to the output path, and generates its minim module", () => {
    expect(existsSync(join(folder, functions_Module))).toBe(true)
    expect(existsSync(minim(functions_Module))).toBe(true)
  })

  it("generates the minim module of the application", () => {
    expect(existsSync(minim(modules_Paths.application))).toBe(true)
  })

  it("generates the minim module of the result", () => {
    expect(existsSync(minim(modules_Paths.result))).toBe(true)
  })

  it("generates the minim modules of the validation layers and of the extensions", () => {
    expect(existsSync(minim(modules_Paths.validation))).toBe(true)
    expect(existsSync(minim(modules_Paths.extensions))).toBe(true)
  })

  it("declares the type of the allocator in its minim module", () => {
    expect(readFileSync(minim(modules_Paths.allocator), "utf8")).toContain("type Allocator ")
  })

  it("declares the function pointer types held by the allocator inside the Fn namespace of its minim module", () => {
    expect(readFileSync(minim(modules_Paths.allocator), "utf8")).toContain("namespace Fn:\n")
  })

  it("declares the function pointer types as pointers to procedures with the C calling convention", () => {
    expect(readFileSync(minim(functions_Module), "utf8")).toContain("= ptr proc (")
    expect(readFileSync(minim(modules_Paths.allocator), "utf8")).toContain("{.callconv:c.}")
  })

  it("declares the ok and check helpers on the result type", () => {
    const code = readFileSync(minim(modules_Paths.result), "utf8")
    expect(code).toContain("proc ok (")
    expect(code).toContain("proc check (")
  })

  it("generates the logical device and queue files in the device folder", () => {
    expect(readFileSync(minim("device/logical.atf"), "utf8")).toContain("type Logical {.backing:usize.}= enum\n")
    expect(readFileSync(minim("device/queue.atf"), "utf8")).toContain("type Queue {.backing:usize.}= enum\n")
  })

  it("generates the physical device file with its handle", () => {
    expect(readFileSync(minim("device/physical.atf"), "utf8")).toContain("type Physical {.backing:usize.}= enum\n")
  })

  it("generates the physical device commands", () => {
    const code = readFileSync(minim("device/physical.atf"), "utf8")
    expect(code).toContain("proc vkEnumeratePhysicalDevices (")
    expect(code).toContain("proc vkGetPhysicalDeviceProperties (")
    expect(code).toContain("proc vkEnumerateDeviceExtensionProperties (")
  })

  it("generates the physical device types", () => {
    expect(readFileSync(minim("device/physical.atf"), "utf8")).toContain("type Properties {.extern.}= object\n")
  })

  it("generates the surface module with its handle and destroy", () => {
    const code = readFileSync(minim("surface.atf"), "utf8")
    expect(code).toContain("type Surface {.backing:u64.}= enum\n")
    expect(code).toContain("alias destroy = C.vkDestroySurfaceKHR\n")
  })

  it("declares the platform types of the surface inside the namespace of their platform", () => {
    const code = readFileSync(minim("surface.atf"), "utf8")
    expect(code).toContain("\nnamespace ohos:\n")
    expect(code).toContain("\n  type CreateInfo {.extern.}= object\n")
  })

  it("declares the platform types the physical device uses", () => {
    const code = readFileSync(minim("device/physical.atf"), "utf8")
    expect(code).toContain("type Display {.opaque.}= object")
    expect(code).toContain("type VisualID = c_uint")
  })

  it("keeps the vendor tag of a type whose name is taken", () => {
    const code = readFileSync(minim("device/logical.atf"), "utf8")
    expect(code.split("type FaultInfo ").length - 1).toBe(1)
    expect(code).toContain("type FaultInfoEXT ")
  })

  it("generates the queue types", () => {
    const code = readFileSync(minim("device/queue.atf"), "utf8")
    expect(code).toContain("namespace family:\n  type Properties {.extern.}= object\n")
    expect(code).toContain("type Flags = vk.Flags32[vk.device.queue.Flag]\n")
  })

  it("imports the physical device, logical device and queue into the device module", () => {
    const code = readFileSync(minim(modules_Paths.device), "utf8")
    expect(code).toContain("import ./device/logical\n")
    expect(code).toContain("alias Logical = logical.Logical\n")
    expect(code).toContain("import ./device/physical\n")
  })

  it("generates the command module with the command buffer handle", () => {
    expect(readFileSync(minim(modules_Paths.command), "utf8")).toContain("type Buffer {.backing:usize.}= enum\n")
  })

  it("generates the version module", () => {
    const code = readFileSync(minim("version.atf"), "utf8")
    expect(code).toContain("const api_1_4 = vk.version.create_api(")
    expect(code).toContain("proc create_api (variant :any; M :@TypeOf(variant); m :@TypeOf(variant); p :@TypeOf(variant)) {.inline.} :@TypeOf(variant)=\n")
    expect(code).toContain("cast[u32](")
    expect(code).not.toContain("@cast(")
  })

  it("leaves out the spec pragmas of the types module", () => {
    expect(readFileSync(minim(types_Module), "utf8")).not.toContain("{.require")
  })

  it("fails when the root has no VulkanObjectAST scripts", () => {
    expect(generator_run(folder_create(), join(folder_create(), "vulkan.atf"), folder_create(), {})).toBe(1)
  })

  it("fails when no python binary is found", () => {
    expect(generator_run(project, join(folder_create(), "vulkan.atf"), folder_create(), { PYTHON: "mvulkan-python-that-does-not-exist" })).toBe(1)
  })
})


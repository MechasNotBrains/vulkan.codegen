//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
import { describe, it, expect, spyOn, beforeAll, afterAll } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { tests_folder_create, tests_folders_remove, tests_Root } from "./tests"
import { generator_run, generator_error, generator_Prefix } from "./run"
import { types_Module } from "./types/base"
import { functions_Module } from "./functions"
import { modules_Paths } from "./modules"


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


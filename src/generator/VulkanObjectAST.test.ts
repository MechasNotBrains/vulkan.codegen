//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect, afterAll } from "bun:test"
// @deps std
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { tests_folder_create, tests_folders_remove } from "./tests"
// @deps generator
import {
  vko_scripts_find,
  vko_run,
  vko_command,
  vko_Scripts,
  vko_Entry,
} from "./VulkanObjectAST"


//______________________________________
// @section Helpers
//____________________________
const root_create = tests_folder_create
afterAll(tests_folders_remove)
//__________________
function scripts_create (root :string) :string {
  const folder = join(root, vko_Scripts)
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, vko_Entry), "")
  return folder
}


//______________________________________
// @section VulkanObjectAST: Scripts
//____________________________
describe("mvulkan.generator.VulkanObjectAST | scripts_find", () => {
  it("returns the scripts folder inside bin/.lib/VulkanObjectAST of the given root", () => {
    const root   = root_create()
    const folder = scripts_create(root)
    expect(vko_scripts_find(root)).toBe(folder)
  })

  it("returns null when the root has no VulkanObjectAST scripts", () => {
    expect(vko_scripts_find(root_create())).toBeNull()
  })
})


//______________________________________
// @section VulkanObjectAST: Run
//____________________________
describe("mvulkan.generator.VulkanObjectAST | run", () => {
  const python  = Bun.which("python3") ?? Bun.which("python") ?? ""
  const project = join(import.meta.dir, "..", "..", "..")
  const scripts = vko_scripts_find(project) ?? ""
  const spec    = join(scripts, "vulkan_object", "src", "vulkan_object", "vk.xml")

  it("writes the atf of the given spec to the output path, creating its folder", () => {
    const output = join(root_create(), "out", "vulkan.atf")
    expect(vko_run(python, scripts, output, { spec })).toBe(0)
    expect(JSON.parse(readFileSync(output, "utf8")).data.modules.length).toBeGreaterThan(0)
  }, 120_000)

  it("passes the given spec to the scripts", () => {
    expect(vko_command("python", "scripts", "out.atf", { spec: "vk.xml" })).toEqual(["python", join("scripts", vko_Entry), "--output", "out.atf", "--spec", "vk.xml"])
  })

  it("lets the scripts use their bundled spec when no spec is given", () => {
    expect(vko_command("python", "scripts", "out.atf")).toEqual(["python", join("scripts", vko_Entry), "--output", "out.atf"])
  })

  it("returns a failing exit code when the spec does not exist", () => {
    const output = join(root_create(), "vulkan.atf")
    expect(vko_run(python, scripts, output, { spec: join(root_create(), "vk.xml") })).not.toBe(0)
  }, 120_000)
})


//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect, afterAll } from "bun:test"
// @deps std
import { join } from "node:path"
import { writeFileSync } from "node:fs"
// @deps generator
import { python_find } from "./tools"
import { tests_folder_create, tests_folders_remove } from "./tests"


//______________________________________
// @section Helpers
//____________________________
const root_create = tests_folder_create
afterAll(tests_folders_remove)


//______________________________________
// @section VulkanObjectAST: Python
//____________________________
describe("mvulkan.generator.VulkanObjectAST | python_find", () => {
  it("returns the PYTHON override when it is an existing file", () => {
    const root   = root_create()
    const binary = join(root, "python")
    writeFileSync(binary, "")
    expect(python_find({ PYTHON: binary })).toBe(binary)
  })

  it("resolves the PYTHON override from PATH when it is a name", () => {
    expect(python_find({ PYTHON: "python3" })).toBe(Bun.which("python3"))
  })

  it("falls back to python3 from PATH when there is no override", () => {
    expect(python_find({})).toBe(Bun.which("python3") ?? Bun.which("python"))
  })

  it("returns null when the override does not resolve", () => {
    expect(python_find({ PYTHON: "mvulkan-python-that-does-not-exist" })).toBeNull()
  })
})


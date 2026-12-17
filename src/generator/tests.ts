//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps std
import { join } from "node:path"
import { tmpdir } from "node:os"
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs"
// @deps astTF
import type { astTF } from "@heysokam/astTF"
// @deps generator
import { runic_run } from "./run"


//______________________________________
// @section Tests: Folders
//____________________________
export const tests_Prefix  = "mvulkan-"
export const tests_Folders :string[]= []
//__________________
export function tests_folder_create () :string {
  const result = mkdtempSync(join(tmpdir(), tests_Prefix))
  tests_Folders.push(result)
  return result
}
//__________________
export function tests_folders_remove () :void {
  for (const folder of tests_Folders.splice(0)) rmSync(folder, { recursive: true, force: true })
}


//______________________________________
// @section Tests: Render
//____________________________
export const tests_Root = join(import.meta.dir, "..", "..", "..")
//__________________
export function tests_rendered (ast :astTF) :string | null {
  const folder = mkdtempSync(join(tmpdir(), tests_Prefix))
  const input  = join(folder, "module.atf")
  const output = join(folder, "module.zm")
  writeFileSync(input, JSON.stringify(ast))
  const result = runic_run(tests_Root, input, output) === 0 ? readFileSync(output, "utf8") : null
  rmSync(folder, { recursive: true, force: true })
  return result
}

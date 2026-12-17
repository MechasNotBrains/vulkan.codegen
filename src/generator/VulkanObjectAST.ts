//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps std
import { existsSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"


//______________________________________
// @section VulkanObjectAST: Scripts
//____________________________
export const vko_Scripts = join("bin", ".lib", "VulkanObjectAST", "src", "VulkanObjectAST", "python")
export const vko_Entry   = "VulkanObjectAST.py"
//__________________
export function vko_scripts_find (root :string) :string | null {
  const folder = join(root, vko_Scripts)
  if (!existsSync(join(folder, vko_Entry))) return null
  return folder
}


//______________________________________
// @section VulkanObjectAST: Run
//____________________________
export type vko_run_args = {
  spec ?:string
}
//__________________
export function vko_command (
    python  : string,
    scripts : string,
    output  : string,
    args    : vko_run_args= {}
  ) :string[] {
  const options = ["--output", output]
  if (args.spec !== undefined) options.push("--spec", args.spec)
  return [python, join(scripts, vko_Entry), ...options]
}
//__________________
export function vko_run (
    python  : string,
    scripts : string,
    output  : string,
    args    : vko_run_args= {}
  ) :number {
  mkdirSync(dirname(output), { recursive: true })
  return Bun.spawnSync(vko_command(python, scripts, output, args), { stdout: "inherit", stderr: "inherit" }).exitCode
}


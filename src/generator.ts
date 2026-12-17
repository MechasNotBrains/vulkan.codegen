//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps std
import { join } from "node:path"
// @deps generator
import { generator_run, generator_Output } from "./generator/run"


//______________________________________
// @section Generator: Entry Point
//____________________________
if (import.meta.main) {
  process.exit(generator_run(process.cwd(), join(process.cwd(), generator_Output), process.env))
}


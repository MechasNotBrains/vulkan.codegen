//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps std
import { join } from "node:path"
// @deps generator
import { generator_run, generator_error, generator_Output } from "./generator/run"


//______________________________________
// @section Generator: Entry Point
//____________________________
if (import.meta.main) {
  const outdir = process.argv[2]
  if (outdir === undefined) {
    generator_error("missing the folder to write the generated modules into")
    process.exit(1)
  }
  process.exit(generator_run(process.cwd(), join(process.cwd(), generator_Output), outdir, process.env))
}


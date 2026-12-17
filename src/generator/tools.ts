//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps std
import { existsSync } from "node:fs"


//______________________________________
// @section Python Tools
//____________________________
export const python_Binaries = ["python3", "python"]
//__________________
export function python_find (env :Record<string, string | undefined>) :string | null {
  const override = env.PYTHON
  if (override !== undefined && override.length > 0) return existsSync(override) ? override : Bun.which(override)
  for (const name of python_Binaries) {
    const found = Bun.which(name)
    if (found !== null) return found
  }
  return null
}


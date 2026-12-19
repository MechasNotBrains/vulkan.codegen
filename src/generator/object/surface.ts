//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_Paths } from "../modules"


//______________________________________
// @section Surface: Configuration
//____________________________
export const surface_Key    = "surface"
export const surface_Config :object_Config= {
  path   : modules_Paths.surface,
  handle : "VkSurfaceKHR",
  type   : "Surface",
  object : ["surface"],
}

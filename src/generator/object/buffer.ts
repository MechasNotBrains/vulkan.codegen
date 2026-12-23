//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_Paths } from "../modules"


//______________________________________
// @section Buffer: Configuration
//____________________________
export const buffer_Key    = "buffer"
export const buffer_Config :object_Config= {
  path   : modules_Paths.buffer,
  handle : "VkBuffer",
  type   : "Buffer",
  object : ["buffer"],
}

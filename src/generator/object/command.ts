//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_path, modules_Separator } from "../modules"


//______________________________________
// @section Command: Configuration
//____________________________
export const pool_Key    = "command" + modules_Separator + "pool"
export const pool_Config :object_Config= {
  path   : modules_path(pool_Key),
  handle : "VkCommandPool",
  type   : "Pool",
  object : ["command", "pool"],
}
//__________________
export const command_buffer_Key    = "command" + modules_Separator + "buffer"
export const command_buffer_Config :object_Config= {
  path   : modules_path(command_buffer_Key),
  handle : "VkCommandBuffer",
  type   : "Buffer",
  object : ["command", "buffer"],
}

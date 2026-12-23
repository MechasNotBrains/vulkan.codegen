//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_path, modules_Separator } from "../modules"


//______________________________________
// @section Queue: Configuration
//____________________________
export const queue_Key    = "device" + modules_Separator + "queue"
export const queue_Config :object_Config= {
  path   : modules_path(queue_Key),
  handle : "VkQueue",
  type   : "Queue",
  object : ["device", "queue"],
}

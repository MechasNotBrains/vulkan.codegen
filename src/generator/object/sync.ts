//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_path, modules_Separator } from "../modules"


//______________________________________
// @section Sync: Configuration
//____________________________
export const semaphore_Key    = "sync" + modules_Separator + "semaphore"
export const semaphore_Config :object_Config= {
  path   : modules_path(semaphore_Key),
  handle : "VkSemaphore",
  type   : "Semaphore",
  object : ["sync", "semaphore"],
}
//__________________
export const fence_Key    = "sync" + modules_Separator + "fence"
export const fence_Config :object_Config= {
  path   : modules_path(fence_Key),
  handle : "VkFence",
  type   : "Fence",
  object : ["sync", "fence"],
}
//__________________
export const event_Key    = "sync" + modules_Separator + "event"
export const event_Config :object_Config= {
  path   : modules_path(event_Key),
  handle : "VkEvent",
  type   : "Event",
  object : ["sync", "event"],
}

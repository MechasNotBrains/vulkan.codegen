//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_path, modules_Separator } from "../modules"


//______________________________________
// @section Physical Device: Configuration
//____________________________
export const physical_Key    = "device" + modules_Separator + "physical"
export const physical_Config :object_Config= {
  path   : modules_path(physical_Key),
  handle : "VkPhysicalDevice",
  type   : "Physical",
  object : ["device", "physical"],
}

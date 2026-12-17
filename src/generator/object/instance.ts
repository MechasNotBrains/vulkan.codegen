//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_Paths } from "../modules"


//______________________________________
// @section Instance: Configuration
//____________________________
export const instance_Config :object_Config= {
  path   : modules_Paths.instance,
  handle : "VkInstance",
  type   : "Instance",
  object : ["instance"],
}

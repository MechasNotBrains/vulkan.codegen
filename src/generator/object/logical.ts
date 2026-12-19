//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_path, modules_Separator } from "../modules"


//______________________________________
// @section Logical Device: Configuration
//____________________________
export const logical_Key    = "device" + modules_Separator + "logical"
export const logical_Config :object_Config= {
  path   : modules_path(logical_Key),
  handle : "VkDevice",
  type   : "Logical",
  object : ["device", "logical"],
}

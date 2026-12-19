//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_Paths } from "../modules"


//______________________________________
// @section Image: Configuration
//____________________________
export const image_Key    = "image"
export const image_Config :object_Config= {
  path   : modules_Paths.image,
  handle : "VkImage",
  type   : "Image",
  object : ["image"],
}

//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_Paths, modules_path, modules_Separator } from "../modules"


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
//__________________
export const image_view_Key    = "image" + modules_Separator + "view"
export const image_view_Config :object_Config= {
  path   : modules_path(image_view_Key),
  handle : "VkImageView",
  type   : "View",
  object : ["image", "view"],
}
export const image_sampler_Key    = "image" + modules_Separator + "sampler"
export const image_sampler_Config :object_Config= {
  path   : modules_path(image_sampler_Key),
  handle : "VkSampler",
  type   : "Sampler",
  object : ["image", "sampler"],
}

//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_path, modules_Separator } from "../modules"


//______________________________________
// @section Descriptor: Configuration
//____________________________
export const descriptor_layout_Key    = "descriptor" + modules_Separator + "layout"
export const descriptor_layout_Config :object_Config= {
  path   : modules_path(descriptor_layout_Key),
  handle : "VkDescriptorSetLayout",
  type   : "Layout",
  object : ["descriptor", "layout"],
}
//__________________
export const descriptor_pool_Key    = "descriptor" + modules_Separator + "pool"
export const descriptor_pool_Config :object_Config= {
  path   : modules_path(descriptor_pool_Key),
  handle : "VkDescriptorPool",
  type   : "Pool",
  object : ["descriptor", "pool"],
}
//__________________
export const descriptor_set_Key    = "descriptor" + modules_Separator + "set"
export const descriptor_set_Config :object_Config= {
  path   : modules_path(descriptor_set_Key),
  handle : "VkDescriptorSet",
  type   : "Set",
  object : ["descriptor", "set"],
}

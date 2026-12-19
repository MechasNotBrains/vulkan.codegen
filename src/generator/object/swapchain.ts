//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_Paths } from "../modules"


//______________________________________
// @section Swapchain: Configuration
//____________________________
export const swapchain_Key    = "swapchain"
export const swapchain_Config :object_Config= {
  path   : modules_Paths.swapchain,
  handle : "VkSwapchainKHR",
  type   : "Swapchain",
  object : ["swapchain"],
}

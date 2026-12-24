//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_Paths } from "../modules"


//______________________________________
// @section Shader: Configuration
//____________________________
export const shader_Key    = "shader"
export const shader_Config :object_Config= {
  path   : modules_Paths.shader,
  handle : "VkShaderModule",
  type   : "Shader",
  object : ["shader"],
}

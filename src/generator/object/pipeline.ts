//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_Paths, modules_path, modules_Separator } from "../modules"


//______________________________________
// @section Pipeline: Configuration
//____________________________
export const pipeline_Key    = "pipeline"
export const pipeline_Config :object_Config= {
  path   : modules_Paths.pipeline,
  handle : "VkPipeline",
  type   : "Pipeline",
  object : ["pipeline"],
}
//__________________
export const pipeline_layout_Key    = "pipeline" + modules_Separator + "layout"
export const pipeline_layout_Config :object_Config= {
  path   : modules_path(pipeline_layout_Key),
  handle : "VkPipelineLayout",
  type   : "Layout",
  object : ["pipeline", "layout"],
}

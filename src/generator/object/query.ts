//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps generator
import type { object_Config } from "./create"
import { modules_path, modules_Separator } from "../modules"


export const query_pool_Key    = "query" + modules_Separator + "pool"
export const query_pool_Config :object_Config= {
  path   : modules_path(query_pool_Key),
  handle : "VkQueryPool",
  type   : "Pool",
  object : ["query", "pool"],
}

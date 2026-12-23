//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Location } from "@heysokam/astTF"
import {
  atf_walk, atf_type, atf_source, atf_module, atf_statement_next, atf_add_statement, atf_add_type, atf_add_identifier,
  atf_add_pragma_key, atf_add_expression_type_primitive, atf_add_expression_type, atf_statement_chain,
} from "@heysokam/astTF/helpers"


//______________________________________
// @section Platform: Configuration
//____________________________
export const platform_Opaque  = "opaque"
export const platform_Pointer = "ptr any"
export const platform_Any     = "any"
export const platform_Types :Record<string, string | null>= {
  HMONITOR         : platform_Pointer,
  HANDLE           : platform_Pointer,
  OHNativeWindow   : null,
  Display          : null,
  VisualID         : "c_uint",
  Window           : "c_ulong",
  RROutput         : "c_ulong",
  wl_display       : null,
  wl_surface       : null,
  xcb_connection_t : null,
  xcb_visualid_t   : "u32",
  xcb_window_t     : "u32",
  zx_handle_t      : "u32",
  _screen_context  : null,
  _screen_window   : null,
  IDirectFB        : null,
  IDirectFBSurface : null,
  ubm_device       : null,
  AHardwareBuffer  : null,
  OH_NativeBuffer  : null,
}


//______________________________________
// @section Platform: Used
//____________________________
export function platform_used (
    ast    : astTF,
    module : Id,
  ) :string[] {
  const result :string[]= []
  atf_walk(ast, module, { type: (id) => {
    const entry = atf_type(ast, id)
    if (!("primitive" in entry)) return
    const name = atf_source(ast, module, entry.primitive.name.location as Location)
    if (name in platform_Types && !result.includes(name)) result.push(name)
  }})
  return result
}


//______________________________________
// @section Platform: Declare
//____________________________
export function platform_declare (
    ast    : astTF,
    module : Id,
  ) :void {
  const declared = platform_used(ast, module).map((name) => {
    const value  = platform_Types[name] ?? null
    const target = value === platform_Pointer
      ? atf_add_expression_type(ast, atf_add_type(ast, { ptr: { target: atf_add_expression_type_primitive(ast, module, platform_Any) } }))
      : value === null ? null : atf_add_expression_type_primitive(ast, module, value)
    const type   = target === null
      ? atf_add_type(ast, { object: { name: atf_add_identifier(ast, module, name), pragmas: atf_add_pragma_key(ast, module, platform_Opaque) } })
      : atf_add_type(ast, { alias: { name: atf_add_identifier(ast, module, name), target } })
    return atf_add_statement(ast, { type: { id: type } })
  })
  if (declared.length === 0) return
  const body :Id[]= []
  for (let current = atf_module(ast, module).body; current !== undefined; current = atf_statement_next(ast, current)) body.push(current)
  atf_module(ast, module).body = atf_statement_chain(ast, [...declared, ...body])
}

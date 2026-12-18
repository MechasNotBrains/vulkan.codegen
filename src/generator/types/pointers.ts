//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id } from "@heysokam/astTF"
import { atf_type, atf_expression, atf_walk, atf_binding, atf_pragma, atf_add_pragma_key, atf_procedure } from "@heysokam/astTF/helpers"


//______________________________________
// @section Pointers: Configuration
//____________________________
export const pointers_Nullable = "nullable"


//______________________________________
// @section Pointers: Helpers
//____________________________
type pointers_Mutable = { mutable ?:boolean }
//__________________
export function pointers_pointee (ast :astTF, target :Id) :pointers_Mutable | null {
  const expression = atf_expression(ast, target)
  if (!("type" in expression)) return null
  const variant = Object.values(atf_type(ast, (expression.type as { id :Id }).id))[0]
  if (typeof variant !== "object" || variant === null) return null
  return variant as pointers_Mutable
}


//__________________
export function pointers_returns (ast :astTF, module :Id) :Set<Id> {
  const result = new Set<Id>()
  atf_walk(ast, module, { procedure: (id) => {
    const returned = atf_procedure(ast, id).returnType as Id | undefined
    if (returned === undefined) return
    const expression = atf_expression(ast, returned)
    if ("type" in expression) result.add((expression.type as { id :Id }).id)
  }})
  return result
}


//______________________________________
// @section Pointers: Convert
//____________________________
export function pointers_convert (ast :astTF) :void {
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, { type: (id) => {
      const entry = atf_type(ast, id)
      if (!("ptr" in entry)) return
      const pointer = entry.ptr as pointers_Mutable & { target :Id }
      const pointee = pointers_pointee(ast, pointer.target)
      pointer.mutable = pointee?.mutable === true
    }})
  }
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, { binding: (id) => {
      const binding = atf_binding(ast, id)
      if (binding.dataType === undefined) return
      const expression = atf_expression(ast, binding.dataType)
      if (!("type" in expression)) return
      const entry = atf_type(ast, (expression.type as { id :Id }).id)
      if ("ptr" in entry) return
      if ((Object.values(entry)[0] as { optional ?:boolean } | undefined)?.optional !== true) return
      const nullable = atf_add_pragma_key(ast, module, pointers_Nullable)
      atf_pragma(ast, nullable).next = binding.pragmas
      binding.pragmas = nullable
    }})
  }
  for (let module = 0; module < ast.data.modules.length; module++) {
    const returns = pointers_returns(ast, module)
    atf_walk(ast, module, { type: (id) => {
      const entry = atf_type(ast, id)
      if ("ptr" in entry) return
      const variant = Object.values(entry)[0] as (pointers_Mutable & { optional ?:boolean }) | undefined
      if (variant === undefined) return
      if ("mutable" in variant) variant.mutable = false
      if ("optional" in variant && !returns.has(id)) variant.optional = false
    }})
  }
}

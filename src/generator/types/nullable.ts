//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import { atf_walk, atf_procedure, atf_binding, atf_source, atf_expression_type, atf_pragma_find, atf_add_expression_literal } from "@heysokam/astTF/helpers"


//______________________________________
// @section Nullable: Configuration
//____________________________
export const nullable_Return     = "return"
export const nullable_Unvalidated = "noautovalidity"
export const nullable_Nil         = { kind: 5, value: "nil" }
export const nullable_Symbols :Record<string, string[]>= {
  PFN_vkDebugUtilsMessengerCallbackEXT : ["pUserData"],
  vkGetInstanceProcAddr                : [nullable_Return],
}


//______________________________________
// @section Nullable: Convert
//____________________________
export function nullable_type (ast :astTF, expression :Id) :void {
  const variant = Object.values(atf_expression_type(ast, expression))[0] as { optional ?:boolean } | undefined
  if (variant !== undefined) variant.optional = true
}
//__________________
export function nullable_unvalidated (ast :astTF) :void {
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, { binding: (id) => {
      const binding = atf_binding(ast, id)
      if (binding.field !== true || binding.dataType === undefined || binding.pragmas === undefined) return
      if (atf_pragma_find(ast, module, binding.pragmas, nullable_Unvalidated) === null) return
      const entry = atf_expression_type(ast, binding.dataType)
      if (!("ptr" in entry)) return
      entry.ptr.optional = true
      if (binding.value === undefined) binding.value = atf_add_expression_literal(ast, module, nullable_Nil.kind, nullable_Nil.value)
    }})
  }
}
//__________________
export function nullable_convert (ast :astTF) :void {
  nullable_unvalidated(ast)
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, { procedure: (id) => {
      const procedure = atf_procedure(ast, id)
      if (procedure.name === undefined) return
      const listed = nullable_Symbols[atf_source(ast, module, (procedure.name as Identifier).location as Location)]
      if (listed === undefined) return
      if (listed.includes(nullable_Return) && procedure.returnType !== undefined) nullable_type(ast, procedure.returnType as Id)
      for (let current = procedure.arguments as Id | undefined; current !== undefined; current = atf_binding(ast, current).next) {
        const argument = atf_binding(ast, current)
        if (argument.name === undefined || argument.dataType === undefined) continue
        if (listed.includes(atf_source(ast, module, argument.name.location as Location))) nullable_type(ast, argument.dataType)
      }
    }})
  }
}

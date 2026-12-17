//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_walk, atf_binding, atf_expression, atf_type, atf_source, atf_module, atf_statement,
  atf_add_expression, atf_add_expression_literal, atf_add_expression_identifier, atf_add_identifier,
} from "@heysokam/astTF/helpers"


//______________________________________
// @section Defaults: Configuration
//____________________________
export const defaults_Integers = ["u8", "u16", "u32", "u64", "i8", "i16", "i32", "i64", "usize", "f32", "f64"]
export const defaults_Integer  = 0
export const defaults_Null     = "Null"
export const defaults_Flags    = ["VkFlags", "VkFlags64"]
export const defaults_None     = "none"
export type  defaults_Kind     = "integer" | "handle" | "flags"


//______________________________________
// @section Defaults: Declarations
//____________________________
type defaults_Declaration = { module :Id, type :Id }
//__________________
export function defaults_declarations (ast :astTF) :Map<string, defaults_Declaration> {
  const result = new Map<string, defaults_Declaration>()
  for (let module = 0; module < ast.data.modules.length; module++) {
    let current = atf_module(ast, module).body
    while (current !== undefined) {
      const statement = atf_statement(ast, current)
      if ("type" in statement) {
        const variant = Object.values(atf_type(ast, statement.type.id))[0] as { name ?:Identifier } | undefined
        if (variant?.name !== undefined) result.set(atf_source(ast, module, variant.name.location as Location), { module, type: statement.type.id })
      }
      current = (Object.values(statement)[0] as { next ?:Id } | undefined)?.next
    }
  }
  return result
}
//__________________
export function defaults_kind (ast :astTF, declarations :Map<string, defaults_Declaration>, name :string, visited :Set<string>) :defaults_Kind | null {
  if (defaults_Integers.includes(name)) return "integer"
  if (defaults_Flags.includes(name)) return "flags"
  if (visited.has(name)) return null
  visited.add(name)
  const declaration = declarations.get(name)
  if (declaration === undefined) return null
  const entry = atf_type(ast, declaration.type)
  if ("object" in entry) return entry.object.link === undefined ? null : "handle"
  if (!("alias" in entry)) return null
  const target = atf_expression(ast, entry.alias.target as Id)
  if ("identifier" in target) return defaults_kind(ast, declarations, atf_source(ast, declaration.module, (target.identifier.name as Identifier).location as Location), visited)
  if (!("type" in target)) return null
  const aliased = atf_type(ast, target.type.id)
  if (!("primitive" in aliased)) return null
  return defaults_kind(ast, declarations, atf_source(ast, declaration.module, aliased.primitive.name.location as Location), visited)
}


//______________________________________
// @section Defaults: Values
//____________________________
export function defaults_value (ast :astTF, module :Id, kind :defaults_Kind) :Id {
  if (kind === "integer") return atf_add_expression_literal(ast, module, defaults_Integer, "0")
  return atf_add_expression(ast, { affix: {
    operator : { name: atf_add_identifier(ast, module, ".") },
    right    : atf_add_expression_identifier(ast, module, kind === "flags" ? defaults_None : defaults_Null),
  }})
}


//______________________________________
// @section Defaults: Convert
//____________________________
export function defaults_convert (ast :astTF) :void {
  const declarations = defaults_declarations(ast)
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, { binding: (id) => {
      const binding = atf_binding(ast, id)
      if (binding.field !== true || binding.value !== undefined || binding.dataType === undefined) return
      const expression = atf_expression(ast, binding.dataType)
      if (!("type" in expression)) return
      const entry = atf_type(ast, expression.type.id)
      if (!("primitive" in entry) || entry.primitive.optional !== true) return
      const kind = defaults_kind(ast, declarations, atf_source(ast, module, entry.primitive.name.location as Location), new Set())
      if (kind !== null) binding.value = defaults_value(ast, module, kind)
    }})
  }
}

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
export const defaults_Union    = "union"
export type  defaults_Kind     = "integer" | "handle" | "flags" | "object"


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
  if (name === defaults_Bool) return "object"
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
  if (kind === "object") return atf_add_expression(ast, { call: { name: atf_add_expression_identifier(ast, module, defaults_Object) } })
  return atf_add_expression(ast, { affix: {
    operator : { name: atf_add_identifier(ast, module, ".") },
    right    : atf_add_expression_identifier(ast, module, kind === "flags" ? defaults_None : defaults_Null),
  }})
}


//______________________________________
// @section Defaults: Convert
//____________________________
export const defaults_Structs = [
  "VkPhysicalDeviceFeatures",
  "VkPhysicalDeviceFeatures2",
  "VkPhysicalDeviceVulkan11Features",
  "VkPhysicalDeviceVulkan12Features",
  "VkPhysicalDeviceVulkan13Features",
  "VkPhysicalDeviceVulkan14Features",
]
export const defaults_Bool   = "VkBool32"
export const defaults_Object = "_"
//__________________
export function defaults_structs (ast :astTF) :void {
  for (let module = 0; module < ast.data.modules.length; module++) {
    let current = atf_module(ast, module).body
    while (current !== undefined) {
      const statement = atf_statement(ast, current)
      current = (Object.values(statement)[0] as { next ?:Id } | undefined)?.next
      if (!("type" in statement)) continue
      const entry = atf_type(ast, statement.type.id)
      if (!("object" in entry) || entry.object.name === undefined) continue
      if (!defaults_Structs.includes(atf_source(ast, module, (entry.object.name as Identifier).location as Location))) continue
      let field = entry.object.fields
      while (field !== undefined) {
        const member = atf_statement(ast, field)
        field = (Object.values(member)[0] as { next ?:Id } | undefined)?.next
        if (!("variable" in member)) continue
        const binding = atf_binding(ast, member.variable.id)
        if (binding.value !== undefined || binding.dataType === undefined) continue
        const expression = atf_expression(ast, binding.dataType)
        if (!("type" in expression)) continue
        const used = atf_type(ast, expression.type.id)
        if (!("primitive" in used)) continue
        const name = atf_source(ast, module, used.primitive.name.location as Location)
        if (name !== defaults_Bool && !defaults_Structs.includes(name)) continue
        binding.value = atf_add_expression(ast, { call: { name: atf_add_expression_identifier(ast, module, defaults_Object) } })
      }
    }
  }
}
//__________________
export function defaults_unions (ast :astTF) :Set<Id> {
  const result = new Set<Id>()
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, { type: (id) => {
      const entry = atf_type(ast, id)
      if (!("object" in entry) || entry.object.keyword === undefined) return
      if (atf_source(ast, module, (entry.object.keyword as Identifier).location as Location) !== defaults_Union) return
      for (let field = entry.object.fields as Id | undefined; field !== undefined; field = (Object.values(atf_statement(ast, field))[0] as { next ?:Id } | undefined)?.next) {
        const member = atf_statement(ast, field)
        if ("variable" in member) result.add(member.variable.id)
      }
    }})
  }
  return result
}
//__________________
export function defaults_convert (ast :astTF) :void {
  defaults_structs(ast)
  const declarations = defaults_declarations(ast)
  const unions       = defaults_unions(ast)
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, { binding: (id) => {
      const binding = atf_binding(ast, id)
      if (unions.has(id)) return void (binding.value = undefined)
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

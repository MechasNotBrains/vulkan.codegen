//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_walk, atf_binding, atf_expression, atf_type, atf_pragma, atf_pragma_find, atf_procedure, atf_statement,
  atf_source, atf_add_pragma_key, atf_add_expression_literal, atf_array_element,
} from "@heysokam/astTF/helpers"
// @deps generator
import { types_Many } from "./base"


//______________________________________
// @section Lengths: Configuration
//____________________________
export const lengths_Length = "length"
export const lengths_Name   = "name"
export const lengths_List   = "list"
export const lengths_Nil    = 5


//______________________________________
// @section Lengths: Helpers
//____________________________
export function lengths_name (ast :astTF, module :Id, identifier :unknown) :string {
  return atf_source(ast, module, (identifier as Identifier).location as Location)
}
//__________________
export function lengths_field (ast :astTF, module :Id, object :Id, key :string) :Id | null {
  const entry = atf_expression(ast, object)
  if (!("object" in entry)) return null
  let current = entry.object.fields as Id | undefined
  while (current !== undefined) {
    const binding = atf_binding(ast, current)
    if (binding.name !== undefined && lengths_name(ast, module, binding.name) === key) return binding.value ?? null
    current = binding.next
  }
  return null
}
//__________________
export function lengths_sibling (ast :astTF, module :Id, value :Id) :string | null {
  const list = lengths_field(ast, module, value, lengths_List)
  if (list !== null) {
    const array = atf_expression(ast, list)
    if (!("array" in array) || array.array.elements === undefined) return null
    return lengths_sibling(ast, module, atf_array_element(ast, array.array.elements).element)
  }
  const name = lengths_field(ast, module, value, lengths_Name)
  if (name === null) return null
  const identifier = atf_expression(ast, name)
  return "identifier" in identifier ? lengths_name(ast, module, identifier.identifier.name) : null
}
//__________________
export function lengths_optional (ast :astTF, binding :Id) :boolean {
  const dataType = atf_binding(ast, binding).dataType
  if (dataType === undefined) return false
  const expression = atf_expression(ast, dataType)
  if (!("type" in expression)) return false
  return (Object.values(atf_type(ast, expression.type.id))[0] as { optional ?:boolean } | undefined)?.optional === true
}


//______________________________________
// @section Lengths: Convert
//____________________________
export function lengths_binding (ast :astTF, module :Id, id :Id, siblings :Map<string, Id>) :void {
  const binding = atf_binding(ast, id)
  if (binding.dataType === undefined || binding.pragmas === undefined) return
  const length = atf_pragma_find(ast, module, binding.pragmas, lengths_Length)
  if (length === null) return
  const expression = atf_expression(ast, binding.dataType)
  if (!("type" in expression)) return
  const entry = atf_type(ast, expression.type.id)
  if (!("ptr" in entry)) return
  const pointer = entry.ptr as { pragmas ?:Id, optional ?:boolean }
  if (pointer.pragmas === undefined || atf_pragma_find(ast, module, pointer.pragmas, types_Many) === null) {
    const many = atf_add_pragma_key(ast, module, types_Many)
    atf_pragma(ast, many).next = pointer.pragmas
    pointer.pragmas = many
  }
  const value   = atf_pragma(ast, length).value
  const name    = value === undefined ? null : lengths_sibling(ast, module, value)
  const sibling = name === null ? undefined : siblings.get(name)
  if (sibling === undefined || !lengths_optional(ast, sibling)) return
  pointer.optional = true
  if (binding.field === true && binding.value === undefined) binding.value = atf_add_expression_literal(ast, module, lengths_Nil, "nil")
}
//__________________
export function lengths_group (ast :astTF, module :Id, bindings :Id[]) :void {
  const siblings = new Map<string, Id>()
  for (const id of bindings) {
    const name = atf_binding(ast, id).name
    if (name !== undefined) siblings.set(lengths_name(ast, module, name), id)
  }
  for (const id of bindings) lengths_binding(ast, module, id, siblings)
}
//__________________
export function lengths_convert (ast :astTF) :void {
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, {
      type: (id) => {
        const entry = atf_type(ast, id)
        if (!("object" in entry)) return
        const bindings :Id[]= []
        let current = entry.object.fields as Id | undefined
        while (current !== undefined) {
          const statement = atf_statement(ast, current)
          if ("variable" in statement) bindings.push(statement.variable.id)
          current = (Object.values(statement)[0] as { next ?:Id } | undefined)?.next
        }
        lengths_group(ast, module, bindings)
      },
      procedure: (id) => {
        const bindings :Id[]= []
        let current = atf_procedure(ast, id).arguments as Id | undefined
        while (current !== undefined) {
          bindings.push(current)
          current = atf_binding(ast, current).next
        }
        lengths_group(ast, module, bindings)
      },
    })
  }
}

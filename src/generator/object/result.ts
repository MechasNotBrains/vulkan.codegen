//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import { Id_none } from "@heysokam/astTF"
import {
  atf_add_statement, atf_add_procedure, atf_add_binding, atf_add_identifier, atf_add_expression, atf_add_expression_identifier,
  atf_add_expression_affix, atf_add_expression_affix_dot, atf_add_expression_keyword,
  atf_add_expression_type_ptr, atf_add_expression_type_primitive, atf_add_depth, atf_statement_depth_set, atf_binding_chain,
  atf_statement, atf_type, atf_statement_chain, atf_source, atf_module,
} from "@heysokam/astTF/helpers"
// @deps generator
import { names_Types } from "../names"


//______________________________________
// @section Result: Configuration
//____________________________
export const result_Success  = "success"
export const result_Argument = "R"
export const result_Return   = "return"
export const result_Ok       = { name: "ok", returns: "bool" }
export const result_Check    = { name: "check", error: "E", errors: "anyerror", returns: "void", fails: "!", not: "not" }


//______________________________________
// @section Result: Helpers
//____________________________
export function result_depth (ast :astTF, id :Id, indent :number) :Id {
  atf_statement_depth_set(ast, id, atf_add_depth(ast, { line: 0, column: 0, indent, scope: Id_none }))
  return id
}
//__________________
export function result_return (ast :astTF, module :Id, value :Id, indent :number) :Id {
  return result_depth(ast, atf_add_statement(ast, { expression: { id: atf_add_expression_keyword(ast, module, result_Return, value) } }), indent)
}
//__________________
export function result_ok (ast :astTF, module :Id, type :string, indent :number) :Id {
  const argument = atf_add_binding(ast, { name: atf_add_identifier(ast, module, result_Argument), dataType: atf_add_expression_type_ptr(ast, module, type) })
  const deref    = atf_add_expression(ast, { affix: { left: atf_add_expression_identifier(ast, module, result_Argument), operator: { name: atf_add_identifier(ast, module, "[]") } } })
  const success  = atf_add_expression(ast, { affix: { operator: { name: atf_add_identifier(ast, module, ".") }, right: atf_add_expression_identifier(ast, module, result_Success) } })
  const body     = result_return(ast, module, atf_add_expression_affix(ast, module, deref, "==", success), indent + 1)
  return atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, {
    name       : atf_add_identifier(ast, module, result_Ok.name),
    arguments  : argument,
    returnType : atf_add_expression_type_primitive(ast, module, result_Ok.returns),
    body,
    impure     : true,
  }) } })
}
//__________________
export function result_check (ast :astTF, module :Id, type :string, indent :number) :Id {
  const argument  = atf_add_binding(ast, { name: atf_add_identifier(ast, module, result_Argument), dataType: atf_add_expression_type_primitive(ast, module, type) })
  const error     = atf_add_binding(ast, { name: atf_add_identifier(ast, module, result_Check.error), dataType: atf_add_expression_type_primitive(ast, module, result_Check.errors) })
  const returns   = atf_add_expression(ast, { affix: { operator: { name: atf_add_identifier(ast, module, result_Check.fails) }, right: atf_add_expression_type_primitive(ast, module, result_Check.returns) } })
  const ok        = atf_add_expression(ast, { call: { name: atf_add_expression_affix_dot(ast, module, [result_Argument, result_Ok.name]) } })
  const condition = atf_add_expression(ast, { affix: { operator: { name: atf_add_identifier(ast, module, result_Check.not) }, right: ok } })
  const failure   = result_return(ast, module, atf_add_expression_identifier(ast, module, result_Check.error), indent + 2)
  const branch    = atf_add_expression(ast, { conditional: { condition, body: failure, runtime: true } })
  const body      = result_depth(ast, atf_add_statement(ast, { expression: { id: branch } }), indent + 1)
  return atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, {
    name       : atf_add_identifier(ast, module, result_Check.name),
    arguments  : atf_binding_chain(ast, [argument, error]),
    returnType : returns,
    body,
    impure     : true,
  }) } })
}
//__________________
export const result_Type = names_Types.VkResult?.at(-1) ?? ""
//__________________
export function result_module (ast :astTF) :void {
  let current = atf_module(ast, 0).body
  while (current !== undefined) {
    const statement = atf_statement(ast, current)
    if ("type" in statement) {
      const type = atf_type(ast, statement.type.id)
      if ("object" in type && type.object.name !== undefined && atf_source(ast, 0, (type.object.name as Identifier).location as Location) === result_Type) result_helpers(ast, 0, current)
    }
    current = (Object.values(statement)[0] as { next ?:Id }).next
  }
}
//__________________
export function result_helpers (ast :astTF, module :Id, statement :Id) :void {
  const entry = atf_statement(ast, statement)
  if (!("type" in entry)) return
  const type = atf_type(ast, entry.type.id)
  if (!("object" in type) || type.object.name === undefined) return
  const name  = atf_source(ast, module, (type.object.name as Identifier).location as Location)
  const added = atf_statement_chain(ast, [result_ok(ast, module, name, 1), result_check(ast, module, name, 1)])
  let last = type.object.fields
  while (last !== undefined && (Object.values(atf_statement(ast, last))[0] as { next ?:Id }).next !== undefined) last = (Object.values(atf_statement(ast, last))[0] as { next ?:Id }).next
  if (last === undefined) type.object.fields = added
  else (Object.values(atf_statement(ast, last))[0] as { next ?:Id }).next = added
}

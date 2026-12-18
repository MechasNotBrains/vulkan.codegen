//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_module, atf_statement, atf_statement_next, atf_statement_expression, atf_procedure, atf_binding, atf_source,
  atf_add_expression_call, atf_add_binding_value, atf_add_expression_identifier, atf_add_expression_type_primitive, atf_add_pragma_key,
} from "@heysokam/astTF/helpers"
// @deps generator
import { result_return } from "./object/result"


//______________________________________
// @section Templates: Configuration
//____________________________
export const templates_Callable = "template"
export const templates_Inline   = "inline"
export const templates_Argument = "any"
export const templates_Typeof   = "@TypeOf"


//______________________________________
// @section Templates: Convert
//____________________________
export function templates_convert (ast :astTF) :void {
  for (let current = atf_module(ast, 0).body; current !== undefined; current = atf_statement_next(ast, current)) {
    const statement = atf_statement(ast, current)
    if (!("procedure" in statement)) continue
    const procedure = atf_procedure(ast, statement.procedure.id)
    if (procedure.callable === undefined || atf_source(ast, 0, (procedure.callable as Identifier).location as Location) !== templates_Callable) continue
    if (procedure.arguments === undefined) continue
    const first  = atf_source(ast, 0, (atf_binding(ast, procedure.arguments).name as Identifier).location as Location)
    const typeof_first = () => atf_add_expression_call(ast, atf_add_expression_identifier(ast, 0, templates_Typeof), [atf_add_binding_value(ast, atf_add_expression_identifier(ast, 0, first))])
    procedure.callable = undefined
    procedure.impure   = true
    procedure.pragmas  = atf_add_pragma_key(ast, 0, templates_Inline)
    for (let argument :Id | undefined = procedure.arguments; argument !== undefined; argument = atf_binding(ast, argument).next) {
      atf_binding(ast, argument).dataType = argument === procedure.arguments ? atf_add_expression_type_primitive(ast, 0, templates_Argument) : typeof_first()
    }
    procedure.returnType = typeof_first()
    if (procedure.body !== undefined) procedure.body = result_return(ast, 0, atf_statement_expression(ast, procedure.body).id, 1)
  }
}

//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_module, atf_statement, atf_type, atf_source, atf_add_statement, atf_add_procedure, atf_add_binding, atf_add_binding_value,
  atf_add_identifier, atf_add_name, atf_add_expression, atf_add_expression_identifier, atf_add_expression_literal, atf_add_expression_call,
  atf_add_expression_affix_dot, atf_add_expression_type_ptr, atf_add_expression_type_primitive, atf_statement_chain, atf_statement_next,
} from "@heysokam/astTF/helpers"
// @deps generator
import type { object_Config } from "./create"
import { result_return } from "./result"
import { modules_Paths } from "../modules"


//______________________________________
// @section Memory: Configuration
//____________________________
export const memory_Key    = "memory"
export const memory_Config :object_Config= {
  path   : modules_Paths.memory,
  handle : "VkDeviceMemory",
  type   : "Memory",
  object : ["memory"],
}
//__________________
export const memory_Import       = { keyword: "import", path: "std" }
export const memory_Requirements = {
  type     : "Requirements",
  supports : { name: "supports", argument: "R", id: "id", index: "usize", returns: "bool" },
  set      : { path: ["std", "bit_set", "IntegerBitSet"], size: "32", lookup: "isSet", object: "_", field: "mask", bits: "memory_type_bits" },
}


//______________________________________
// @section Memory: Requirements
//____________________________
export function memory_requirements_supports (ast :astTF, module :Id) :Id {
  const set     = memory_Requirements.set
  const type    = atf_add_expression_call(ast, atf_add_expression_affix_dot(ast, module, set.path), [atf_add_binding_value(ast, atf_add_expression_literal(ast, module, 0, set.size))])
  const lookup  = atf_add_expression(ast, { affix: { left: type, operator: { name: atf_add_identifier(ast, module, ".") }, right: atf_add_expression_identifier(ast, module, set.lookup) } })
  const mask    = atf_add_expression_call(ast, atf_add_expression_identifier(ast, module, set.object), [atf_add_binding(ast, {
    name  : atf_add_identifier(ast, module, set.field),
    value : atf_add_expression_affix_dot(ast, module, [memory_Requirements.supports.argument, set.bits]),
  })])
  const value   = atf_add_expression_call(ast, lookup, [atf_add_binding_value(ast, mask), atf_add_binding_value(ast, atf_add_expression_identifier(ast, module, memory_Requirements.supports.id))])
  const supports = memory_Requirements.supports
  const id       = atf_add_binding(ast, { name: atf_add_identifier(ast, module, supports.id), dataType: atf_add_expression_type_primitive(ast, module, supports.index) })
  return atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, {
    name       : atf_add_identifier(ast, module, supports.name),
    arguments  : atf_add_binding(ast, { name: atf_add_identifier(ast, module, supports.argument), dataType: atf_add_expression_type_ptr(ast, module, memory_Requirements.type), next: id }),
    returnType : atf_add_expression_type_primitive(ast, module, supports.returns),
    body       : result_return(ast, module, value, 2),
    impure     : true,
  }) } })
}
//__________________
export function memory_module (ast :astTF) :void {
  const module = 0
  for (let current = atf_module(ast, module).body; current !== undefined; current = atf_statement_next(ast, current)) {
    const statement = atf_statement(ast, current)
    if (!("type" in statement)) continue
    const type = atf_type(ast, statement.type.id)
    if (!("object" in type) || type.object.name === undefined) continue
    if (atf_source(ast, module, (type.object.name as Identifier).location as Location) !== memory_Requirements.type) continue
    const added = memory_requirements_supports(ast, module)
    let last = type.object.fields
    while (last !== undefined && atf_statement_next(ast, last) !== undefined) last = atf_statement_next(ast, last)
    if (last === undefined) type.object.fields = added
    else (Object.values(atf_statement(ast, last))[0] as { next ?:Id }).next = added
  }
  const imported = atf_add_statement(ast, { import: {
    keyword : atf_add_identifier(ast, module, memory_Import.keyword),
    path    : atf_add_name(ast, module, memory_Import.path),
    global  : true,
    private : true,
  } })
  const body = atf_module(ast, module).body
  atf_module(ast, module).body = atf_statement_chain(ast, body === undefined ? [imported] : [imported, body])
}

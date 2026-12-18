//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_module, atf_statement, atf_binding, atf_expression, atf_source, atf_copy_statement, atf_statement_chain,
  atf_add_statement, atf_add_binding, atf_add_identifier, atf_add_type, atf_add_procedure, atf_add_expression,
  atf_add_expression_type, atf_add_expression_identifier, atf_add_expression_literal, atf_add_expression_affix_dot,
  atf_add_expression_keyword, atf_add_expression_type_primitive, atf_add_type_primitive, atf_add_link, atf_add_pragma_key,
} from "@heysokam/astTF/helpers"
// @deps generator
import { names_Subject, names_Enum } from "../names"
import { constants_chain } from "../constants"
import { declare_Backing } from "./declare"
import { functions_namespaces } from "../functions"
import { result_depth, result_Return } from "../object/result"
import { flags_Integer } from "./flags"


//______________________________________
// @section Extensions: Configuration
//____________________________
export const extensions_Spec    = "vulkan/extensions.atf"
export const extensions_Module  = "extensions"
export const extensions_Prefix  = "VK_"
export const extensions_Suffix  = "_EXTENSION_NAME"
export const extensions_Literal = 2
export const extensions_Enum    = "Name"
export const extensions_Cstring = { name: "cstring", argument: "N", returns: "u8", many: "many", keyword: "case" }
//__________________
export const extensions_Dropped = ["extension", "spec"]
export function extensions_constant (rest :string) :string {
  return rest.toLowerCase().split("_").filter((word) => word.length > 0 && !extensions_Dropped.includes(word)).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("")
}
//__________________
export const extensions_Name = extensions_constant(extensions_Suffix)


//______________________________________
// @section Extensions: Value
//____________________________
export type extensions_Value = { name :string, vendor :string | null }
export function extensions_value (value :string, tags :string[]) :extensions_Value {
  const rest   = value.startsWith(extensions_Prefix) ? value.slice(extensions_Prefix.length) : value
  const first  = rest.split("_")[0] ?? ""
  const vendor = tags.includes(first) ? first.toLowerCase() : null
  const name   = vendor === null ? rest : rest.slice(first.length + 1)
  return { name: (/^[0-9]/.test(name) ? rest : name).toLowerCase(), vendor }
}


//______________________________________
// @section Extensions: List
//____________________________
export type extensions_Constant = { name :string, statement :Id }
export type extensions_Entry    = { name :string, value :string, source :Id, constants :extensions_Constant[] }
type extensions_Binding = { name :string, statement :Id, value :string | null }
//__________________
export function extensions_bindings (spec :astTF, source :Id) :extensions_Binding[] {
  const result :extensions_Binding[]= []
  let current = source < 0 ? undefined : atf_module(spec, source).body
  while (current !== undefined) {
    const id        = current
    const statement = atf_statement(spec, id)
    current = (Object.values(statement)[0] as { next ?:Id }).next
    if (!("variable" in statement)) continue
    const binding = atf_binding(spec, statement.variable.id)
    if (binding.name === undefined || binding.value === undefined) continue
    const literal = atf_expression(spec, binding.value)
    const value   = "literal" in literal && literal.literal.kind === extensions_Literal ? atf_source(spec, source, literal.literal.value as Location) : null
    result.push({ name: atf_source(spec, source, (binding.name as Identifier).location as Location), statement: id, value })
  }
  return result
}
//__________________
export function extensions_list (spec :astTF, tags :string[]) :extensions_Entry[] {
  const source   = spec.data.modules.findIndex((entry) => entry.path === extensions_Spec)
  const bindings = extensions_bindings(spec, source)
  const found    = bindings.flatMap((binding) => binding.value === null || !binding.name.endsWith(extensions_Suffix) ? [] : [{
    ...extensions_value(binding.value, tags),
    value     : binding.value,
    prefix    : binding.name.slice(0, binding.name.length - extensions_Suffix.length) + "_",
    constants : [] as extensions_Constant[],
  }])
  for (const binding of bindings) {
    const owner = found.filter((entry) => binding.name.startsWith(entry.prefix)).sort((left, right) => right.prefix.length - left.prefix.length)[0]
    if (owner === undefined) continue
    owner.constants.push({ name: extensions_constant(binding.name.slice(owner.prefix.length)), statement: binding.statement })
  }
  return found.map((entry) => {
    const collides = found.some((other) => other !== entry && other.name === entry.name)
    return { name: collides && entry.vendor !== null ? entry.name + "_" + entry.vendor : entry.name, value: entry.value, source, constants: entry.constants }
  })
}


//______________________________________
// @section Extensions: Declarations
//____________________________
export function extensions_constants (spec :astTF, list :extensions_Entry[], ast :astTF, module :Id) :Id[] {
  return functions_namespaces(ast, module, list.flatMap((entry) => entry.constants.map((constant) => {
    const copied = atf_copy_statement(spec, entry.source, ast, module, constant.statement)
    atf_binding(ast, (atf_statement(ast, copied).variable as { id :Id }).id).name = atf_add_identifier(ast, module, constant.name)
    return { path: [entry.name], id: copied }
  })), 0)
}
//__________________
export function extensions_cstring (ast :astTF, module :Id, list :extensions_Entry[], indent :number) :Id {
  const branches = list.map((entry) => {
    const value = atf_add_expression(ast, { affix: { operator: { name: atf_add_identifier(ast, module, ".") }, right: atf_add_expression_identifier(ast, module, entry.name) } })
    const body  = result_depth(ast, atf_add_statement(ast, { expression: { id: atf_add_expression_keyword(ast, module, result_Return,
      atf_add_expression_affix_dot(ast, module, [names_Subject, extensions_Module, entry.name, extensions_Name])) } }), indent + 3)
    return result_depth(ast, atf_add_statement(ast, { branch: { condition: value, body } }), indent + 2)
  })
  const condition = atf_add_expression_identifier(ast, module, extensions_Cstring.argument)
  const keyword   = atf_add_identifier(ast, module, extensions_Cstring.keyword).location
  const choice    = atf_add_expression(ast, { conditional: { keyword, condition, branches: branches.length === 0 ? undefined : atf_statement_chain(ast, branches), runtime: true } })
  const body      = result_depth(ast, atf_add_statement(ast, { expression: { id: choice } }), indent + 1)
  const returns   = atf_add_expression_type(ast, atf_add_type(ast, { ptr: {
    target    : atf_add_expression_type_primitive(ast, module, extensions_Cstring.returns),
    reference : false,
    mutable   : false,
    optional  : false,
    pragmas   : atf_add_pragma_key(ast, module, extensions_Cstring.many),
  } }))
  return atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, {
    name       : atf_add_identifier(ast, module, extensions_Cstring.name),
    arguments  : atf_add_binding(ast, { name: atf_add_identifier(ast, module, extensions_Cstring.argument), dataType: atf_add_expression_type_primitive(ast, module, extensions_Enum) }),
    returnType : returns,
    body,
    impure     : true,
  }) } })
}
//__________________
export function extensions_enum (ast :astTF, module :Id, list :extensions_Entry[]) :Id {
  const values = list.map((entry, index) => atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
    name  : atf_add_identifier(ast, module, entry.name),
    value : atf_add_expression_literal(ast, module, flags_Integer, String(index)),
    field : true,
  }) } }))
  const link = atf_add_link(ast, { type: atf_add_type_primitive(ast, module, declare_Backing) })
  return atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: {
    name    : atf_add_identifier(ast, module, extensions_Enum),
    keyword : atf_add_identifier(ast, module, names_Enum),
    fields  : atf_statement_chain(ast, [...values, extensions_cstring(ast, module, list, 1)]),
    link    : { start: link, end: link },
  } }) } })
}
//__________________
export function extensions_module (spec :astTF, tags :string[], ast :astTF, module :Id) :Id[] {
  const list = extensions_list(spec, tags)
  if (list.length === 0) return []
  return [extensions_enum(ast, module, list), ...extensions_constants(spec, list, ast, module)]
}
//__________________
export function extensions_add (spec :astTF, tags :string[], ast :astTF) :void {
  const body = atf_module(ast, 0).body
  atf_module(ast, 0).body = atf_statement_chain(ast, [...(body === undefined ? [] : constants_chain(ast, body)), ...extensions_module(spec, tags, ast, 0)])
}

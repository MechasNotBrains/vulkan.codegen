//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps astTF
import type { astTF, Id, Identifier } from "@heysokam/astTF"
import { Id_none } from "@heysokam/astTF"
import {
  atf_add_depth, atf_statement_depth_set,
  atf_source, atf_type, atf_expression, atf_add_name, atf_walk,
  atf_add_type_primitive, atf_add_expression_type, atf_add_pragma_key, atf_add_pragma, atf_pragma, atf_add_expression_identifier, atf_add_expression_literal,
  atf_create, atf_add_module, atf_module, atf_add_statement, atf_add_identifier, atf_add_binding, atf_add_type,
  atf_add_expression, atf_add_expression_identifier, atf_expression_chain, atf_expression_type, atf_type_name,
  atf_statement_chain, atf_add_expression_call, atf_add_procedure, atf_add_expression_type_ptr, atf_add_expression_type_primitive, atf_add_expression_affix_dot,
} from "@heysokam/astTF/helpers"
// @deps generator
import { header_comment, header_License } from "../object/header"
import { result_return } from "../object/result"
import { modules_Paths } from "../modules"
import { declare_names, declare_name, declare_listed } from "./declare"
import { functions_namespaces } from "../functions"


//______________________________________
// @section Types: Names
//____________________________
export const types_C :Record<string, string>= {
  uint8_t  : "u8",
  uint16_t : "u16",
  uint32_t : "u32",
  uint64_t : "u64",
  int8_t   : "i8",
  int16_t  : "i16",
  int32_t  : "i32",
  int64_t  : "i64",
  size_t   : "usize",
  float    : "f32",
  double   : "f64",
  char     : "u8",
  int      : "i32",
}


export const types_Strings :Record<string, boolean>= {
  cstring : false,
  mstring : true,
}
export const types_Char = "u8"
export const types_Many = "many"
export const types_Sentinel = { key: "sentinel", value: "0" }


//______________________________________
// @section Types: Strings
//____________________________
export function types_string (ast :astTF, module :Id, id :Id) :void {
  const entry = atf_type(ast, id)
  if (!("primitive" in entry)) return
  const mutable = types_Strings[atf_source(ast, module, entry.primitive.name.location)]
  if (mutable === undefined) return
  const char = atf_add_type_primitive(ast, module, types_Char)
  const data = atf_type(ast, char)
  if ("primitive" in data) data.primitive.mutable = mutable
  const many     = atf_add_pragma_key(ast, module, types_Many)
  const sentinel = atf_add_pragma(ast, { key: atf_add_expression_identifier(ast, module, types_Sentinel.key), value: atf_add_expression_literal(ast, module, 0, types_Sentinel.value) })
  atf_pragma(ast, many).next = sentinel
  ast.data.types[id] = { ptr: {
    target   : atf_add_expression_type(ast, char),
    optional : entry.primitive.optional,
    pragmas  : many,
  }}
}
//__________________
export function types_strings (ast :astTF) :void {
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, { type: (id) => types_string(ast, module, id) })
  }
}


//______________________________________
// @section Types: Rename
//____________________________
export function types_rename (ast :astTF, module :Id, name :Identifier | undefined) :void {
  if (name === undefined || name.synthetic === true) return
  const renamed = types_C[atf_source(ast, module, name.location)]
  if (renamed === undefined) return
  name.location = atf_add_name(ast, module, renamed)
}


//______________________________________
// @section Types: Convert
//____________________________
export function types_convert (ast :astTF) :void {
  for (let module = 0; module < ast.data.modules.length; module++) {
    atf_walk(ast, module, {
      type       : (id) => { const entry = atf_type(ast, id); if ("primitive" in entry) types_rename(ast, module, entry.primitive.name) },
      expression : (id) => { const entry = atf_expression(ast, id); if ("literal" in entry) types_rename(ast, module, entry.literal.variant) },
    })
  }
}


//______________________________________
// @section Types: Module
//____________________________
export const types_Module  = modules_Paths.types
export const types_Import  = "import"
export const types_Std     = "mstd"
export const types_Set     = "EnumSet"
export const types_Generic = "Flag"
export const types_Flags :Record<string, string>= {
  VkFlags   : "Flags32",
  VkFlags64 : "Flags64",
}
export const types_Bools :Record<string, string>= {
  VkBool32 : "Bool",
}
export const types_Bool = {
  packed  : "packed",
  backing : "u32",
  data    : { name: "data", type: "bool", value: "false" },
  unused  : { name: "unused_bits_1_31", type: "u31", value: "0" },
  object  : "_",
  set     : { name: "data", value: "true" },
  values  : { True: true, False: false, true: true, false: false } as Record<string, boolean>,
  ok      : { name: "ok", argument: "B", returns: "bool" },
  from    : { name: "from", argument: "value", type: "bool" },
}
//__________________
export function types_bool (ast :astTF, module :Id, name :string) :Id {
  const data   = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
    name     : atf_add_identifier(ast, module, types_Bool.data.name),
    dataType : atf_add_expression_type(ast, atf_add_type_primitive(ast, module, types_Bool.data.type)),
    value    : atf_add_expression_identifier(ast, module, types_Bool.data.value),
    field    : true,
  }) } })
  const unused = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
    name     : atf_add_identifier(ast, module, types_Bool.unused.name),
    dataType : atf_add_expression_type(ast, atf_add_type_primitive(ast, module, types_Bool.unused.type)),
    value    : atf_add_expression_literal(ast, module, 0, types_Bool.unused.value),
    field    : true,
  }) } })
  const values = Object.entries(types_Bool.values).map(([constant, set]) => {
    const object = atf_add_expression_identifier(ast, module, types_Bool.object)
    const value  = set
      ? atf_add_expression_call(ast, object, [atf_add_binding(ast, {
          name  : atf_add_identifier(ast, module, types_Bool.set.name),
          value : atf_add_expression_identifier(ast, module, types_Bool.set.value),
        })])
      : atf_add_expression(ast, { call: { name: object } })
    const statement = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
      name     : atf_add_identifier(ast, module, constant),
      dataType : atf_add_expression_type(ast, atf_add_type_primitive(ast, module, name)),
      value,
    }) } })
    atf_statement_depth_set(ast, statement, atf_add_depth(ast, { line: 0, column: 0, indent: 1, scope: Id_none }))
    return statement
  })
  const ok     = atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, {
    name       : atf_add_identifier(ast, module, types_Bool.ok.name),
    arguments  : atf_add_binding(ast, { name: atf_add_identifier(ast, module, types_Bool.ok.argument), dataType: atf_add_expression_type_ptr(ast, module, name) }),
    returnType : atf_add_expression_type_primitive(ast, module, types_Bool.ok.returns),
    body       : result_return(ast, module, atf_add_expression_affix_dot(ast, module, [types_Bool.ok.argument, types_Bool.data.name]), 2),
    impure     : true,
  }) } })
  const created = atf_add_expression_call(ast, atf_add_expression_identifier(ast, module, types_Bool.object), [atf_add_binding(ast, {
    name  : atf_add_identifier(ast, module, types_Bool.data.name),
    value : atf_add_expression_identifier(ast, module, types_Bool.from.argument),
  })])
  const from   = atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, {
    name       : atf_add_identifier(ast, module, types_Bool.from.name),
    arguments  : atf_add_binding(ast, { name: atf_add_identifier(ast, module, types_Bool.from.argument), dataType: atf_add_expression_type_primitive(ast, module, types_Bool.from.type) }),
    returnType : atf_add_expression_type_primitive(ast, module, name),
    body       : result_return(ast, module, created, 2),
    impure     : true,
  }) } })
  const pragma = atf_add_pragma(ast, { key: atf_add_expression_identifier(ast, module, types_Bool.packed), value: atf_add_expression_identifier(ast, module, types_Bool.backing) })
  return atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: {
    name    : atf_add_identifier(ast, module, name),
    keyword : atf_add_identifier(ast, module, "object"),
    fields  : atf_statement_chain(ast, [data, unused, ...values, ok, from]),
    pragmas : pragma,
  } }) } })
}
//__________________
export function types_flags (result :astTF, module :Id, name :string, integer :string) :Id {
  const instantiation = atf_expression_chain(result, [
    atf_add_expression_identifier(result, module, types_Generic),
    atf_add_expression_identifier(result, module, integer),
  ])
  const set    = atf_add_type(result, { primitive: { name: atf_add_identifier(result, module, types_Set), instantiation } })
  const target = atf_add_expression(result, { affix: {
    left     : atf_add_expression_identifier(result, module, types_Std),
    operator : { name: atf_add_identifier(result, module, ".") },
    right    : atf_add_expression_type(result, set),
  } })
  const generics = atf_add_binding(result, { name: atf_add_identifier(result, module, types_Generic) })
  return atf_add_statement(result, { type: { id: atf_add_type(result, { alias: { name: atf_add_identifier(result, module, name), target, generics } }) } })
}
//__________________
export function types_module (spec :astTF, tags :string[]) :astTF {
  const result = atf_create()
  const module = atf_add_module(result, { path: types_Module, source: "" })
  const flags  :Id[]= []
  for (let specModule = 0; specModule < spec.data.modules.length; specModule++) {
    atf_walk(spec, specModule, { type: (id) => {
      const entry = atf_type(spec, id)
      if (!("alias" in entry) || entry.alias.name === undefined) return
      const name = types_Flags[atf_source(spec, specModule, (entry.alias.name as Identifier).location)]
      if (name === undefined) return
      flags.push(types_flags(result, module, name, atf_type_name(spec, specModule, atf_expression_type(spec, entry.alias.target))))
    }})
  }
  const mstd = atf_add_statement(result, { import: {
    keyword : atf_add_identifier(result, module, types_Import),
    path    : atf_add_name(result, module, types_Std),
    global  : true,
    private : true,
  } })
  const built    = [...Object.values(types_Flags), ...Object.values(types_Bools)]
  const bools    = Object.values(types_Bools).map((name) => types_bool(result, module, name))
  const declared = functions_namespaces(result, module, declare_listed(spec, declare_names("types").filter((name) => !built.includes(declare_name(name, tags))), tags, result, module), 0)
  atf_module(result, module).body = atf_statement_chain(result, [header_comment(result, module, header_License), mstd, ...flags, ...bools, ...declared])
  return result
}

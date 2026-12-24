//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id } from "@heysokam/astTF"
import {
  atf_pragma_find, atf_create, atf_add_module, atf_add_statement, atf_add_type, atf_add_identifier, atf_add_expression_type,
  atf_add_type_primitive, atf_statement_chain, atf_module, atf_add_binding,
} from "@heysokam/astTF/helpers"
// @deps generator
import { types_convert, types_strings, types_module, types_Module } from "./base"
import { names_Types } from "../names"
import { modules_Declared } from "../modules"
import { tests_rendered } from "../tests"
import { header_License } from "../object/header"


//______________________________________
// @section Helpers
//____________________________
function ast_create (source :string, names :{ start :number, end :number }[]) :astTF {
  const types       = names.map((location) => ({ primitive: { name: { location } } }))
  const expressions = names.map((_, id) => ({ type: { id } }))
  const bindings    = names.map((_, id) => ({ dataType: id, ...(id + 1 < names.length ? { next: id + 1 } : {}) }))
  const data        = { modules: [{ path: "test.atf", source, body: 0 }], types, expressions, bindings, statements: [{ variable: { id: 0 } }] }
  return JSON.parse(JSON.stringify({ data })) as astTF
}
//__________________
function names (ast :astTF) :string[] {
  const source = ast.data.modules[0]?.source ?? ""
  return ast.data.types.map((entry) => "primitive" in entry ? source.slice(entry.primitive.name.location.start, entry.primitive.name.location.end + 1) : "")
}
//__________________
function spec_create () :astTF {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: "vulkan/basetypes.atf", source: "" })
  const alias  = (name :string, target :string) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: {
    name   : atf_add_identifier(ast, module, name),
    target : atf_add_expression_type(ast, atf_add_type_primitive(ast, module, target)),
  } }) } })
  atf_module(ast, module).body = atf_statement_chain(ast, [alias("VkBool32", "u32"), alias("VkFlags", "u32"), alias("VkFlags64", "u64")])
  return ast
}


//______________________________________
// @section Types: Convert
//____________________________
describe("mvulkan.generator.types | convert", () => {
  it("renames every C primitive type reached from a module to its minim name", () => {
    const ast = ast_create("uint32_tcharint", [{ start: 0, end: 7 }, { start: 8, end: 11 }, { start: 12, end: 14 }])
    types_convert(ast)
    expect(names(ast)).toEqual(["u32", "u8", "i32"])
  })

  it("keeps the names of types that are not C primitives", () => {
    const ast = ast_create("VkResult", [{ start: 0, end: 7 }])
    types_convert(ast)
    expect(names(ast)).toEqual(["VkResult"])
  })

  it("must turn a cstring into a pointer to many immutable u8", () => {
    const ast = ast_create("cstring", [{ start: 0, end: 6 }])
    ast.data.pragmas = []
    types_strings(ast)
    const pointer = ast.data.types[0] as { ptr :{ target :number, pragmas :number, mutable ?:boolean } }
    const target  = (ast.data.expressions[pointer.ptr.target] as { type :{ id :number } }).type.id
    expect(names(ast)[target]).toBe("u8")
    expect((ast.data.types[target] as { primitive :{ mutable ?:boolean } }).primitive.mutable).not.toBe(true)
    expect(atf_pragma_find(ast, 0, pointer.ptr.pragmas, "many")).not.toBeNull()
  })

  it("must mark a cstring as terminated by 0", () => {
    const ast = ast_create("cstring", [{ start: 0, end: 6 }])
    ast.data.pragmas = []
    types_strings(ast)
    const pointer = ast.data.types[0] as { ptr :{ pragmas :number } }
    expect(atf_pragma_find(ast, 0, pointer.ptr.pragmas, "sentinel")).not.toBeNull()
  })

  it("must turn an mstring into a pointer to many mutable u8", () => {
    const ast = ast_create("mstring", [{ start: 0, end: 6 }])
    ast.data.pragmas = []
    types_strings(ast)
    const pointer = ast.data.types[0] as { ptr :{ target :number } }
    const target  = (ast.data.expressions[pointer.ptr.target] as { type :{ id :number } }).type.id
    expect(names(ast)[target]).toBe("u8")
    expect((ast.data.types[target] as { primitive :{ mutable ?:boolean } }).primitive.mutable).toBe(true)
  })
})


//______________________________________
// @section Types: Module
//____________________________
describe("mvulkan.generator.types | module", () => {
  it("must create the types module in a new ast", () => {
    const ast = types_module(spec_create(), ["KHR"])
    expect(ast.data.modules.length).toBe(1)
    expect(atf_module(ast, 0).path).toBe(types_Module)
  })

  it("must declare the types module types that it does not build itself", () => {
    const spec   = spec_create()
    const module = 0
    const value  = atf_add_statement(spec, { variable: { id: atf_add_binding(spec, { name: atf_add_identifier(spec, module, "VK_GIZMO_KIND_SPIN"), field: true }) } })
    const kind   = atf_add_statement(spec, { type: { id: atf_add_type(spec, { object: { name: atf_add_identifier(spec, module, "VkGizmoKind"), keyword: atf_add_identifier(spec, module, "enum"), fields: value } }) } })
    atf_module(spec, module).body = atf_statement_chain(spec, [kind, atf_module(spec, module).body as Id])
    names_Types.VkGizmoKind = ["Gizmo"]
    modules_Declared.Gizmo  = "types"
    const code = tests_rendered(types_module(spec, ["KHR"]))
    delete names_Types.VkGizmoKind
    delete modules_Declared.Gizmo
    expect(code).toContain("type Gizmo {.backing:i32.}= enum\n  spin\n")
    expect(code.split("type Flags32").length - 1).toBe(1)
  })

  it("must start the types module with the license header", () => {
    expect(tests_rendered(types_module(spec_create(), ["KHR"]))).toStartWith(header_License.split("\n").map((line) => "#" + line).join("\n") + "\n")
  })

  it("must declare each flags type as an mstd.EnumSet", () => {
    const code = tests_rendered(types_module(spec_create(), ["KHR"]))
    expect(code).toContain("import @mstd {.private.}\n")
    expect(code).toContain("type Flags32 [Flag]= mstd.EnumSet[Flag, u32]\n")
    expect(code).toContain("type Flags64 [Flag]= mstd.EnumSet[Flag, u64]\n")
  })

  it("must declare Bool as a packed object with a bool data field and true/false helpers", () => {
    const code = tests_rendered(types_module(spec_create(), ["KHR"]))
    expect(code).toContain(
      "type Bool {.packed:u32.}= object\n" +
      "  data :bool= false\n" +
      "  unused_bits_1_31 :u31= 0\n" +
      "  const True :Bool= (data: true)\n" +
      "  const False :Bool= ()\n" +
      "  const true :Bool= (data: true)\n" +
      "  const false :Bool= ()\n"
    )
  })

  it("must declare ok on Bool, returning its data", () => {
    const code = tests_rendered(types_module(spec_create(), ["KHR"]))
    expect(code).toContain("  proc ok (B :ptr Bool) :bool=\n    return B.data\n")
  })

  it("must declare from on Bool, creating it from a bool", () => {
    const code = tests_rendered(types_module(spec_create(), ["KHR"]))
    expect(code).toContain("  proc from (value :bool) :Bool=\n    return (data: value)\n")
  })
})

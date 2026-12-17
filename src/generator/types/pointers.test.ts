//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_add_type, atf_add_expression_type,
  atf_add_binding, atf_add_statement, atf_module, atf_type, atf_pragma_find,
} from "@heysokam/astTF/helpers"
// @deps generator
import { pointers_convert } from "./pointers"


//______________________________________
// @section Helpers
//____________________________
type Pointer = { ptr :{ target :Id, mutable ?:boolean } }
type Primitive = { primitive :{ mutable ?:boolean } }
//__________________
function ast_create (pointee :boolean, pointers :boolean[]) :{ ast :astTF, types :Id[] } {
  const ast    = atf_create()
  const module = atf_add_module(ast, { path: "test.atf", source: "" })
  const types  :Id[]= [atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, module, "T"), mutable: pointee } })]
  for (const mutable of pointers) {
    types.push(atf_add_type(ast, { ptr: { target: atf_add_expression_type(ast, types[types.length - 1] ?? 0), mutable } }))
  }
  const binding = atf_add_binding(ast, { name: atf_add_identifier(ast, module, "value"), dataType: atf_add_expression_type(ast, types[types.length - 1] ?? 0) })
  atf_module(ast, module).body = atf_add_statement(ast, { variable: { id: binding } })
  return { ast, types }
}


//______________________________________
// @section Pointers: Convert
//____________________________
describe("mvulkan.generator.types.pointers | convert", () => {
  it("must mark a pointer to immutable data as immutable", () => {
    const { ast, types } = ast_create(false, [true])
    pointers_convert(ast)
    expect((atf_type(ast, types[1] ?? 0) as Pointer).ptr.mutable).toBe(false)
  })

  it("must mark a pointer to mutable data as mutable, and clear the mutability of the data", () => {
    const { ast, types } = ast_create(true, [true])
    pointers_convert(ast)
    expect((atf_type(ast, types[1] ?? 0) as Pointer).ptr.mutable).toBe(true)
    expect((atf_type(ast, types[0] ?? 0) as Primitive).primitive.mutable).toBe(false)
  })

  it("must mark each pointer of a pointer chain with the mutability of what it points to", () => {
    const { ast, types } = ast_create(false, [false, true])
    pointers_convert(ast)
    expect((atf_type(ast, types[2] ?? 0) as Pointer).ptr.mutable).toBe(false)
    expect((atf_type(ast, types[1] ?? 0) as Pointer).ptr.mutable).toBe(false)
  })

  it("must clear the mutability of every type that is not a pointer", () => {
    const { ast, types } = ast_create(true, [])
    pointers_convert(ast)
    expect((atf_type(ast, types[0] ?? 0) as Primitive).primitive.mutable).toBe(false)
  })

  it("must clear the optional marker of every type that is not a pointer, and keep it on pointers", () => {
    const { ast, types } = ast_create(false, [true])
    ;(atf_type(ast, types[0] ?? 0) as Primitive & { primitive :{ optional ?:boolean } }).primitive.optional = true
    ;(atf_type(ast, types[1] ?? 0) as Pointer & { ptr :{ optional ?:boolean } }).ptr.optional = true
    pointers_convert(ast)
    expect((atf_type(ast, types[0] ?? 0) as { primitive :{ optional ?:boolean } }).primitive.optional).toBe(false)
    expect((atf_type(ast, types[1] ?? 0) as { ptr :{ optional ?:boolean } }).ptr.optional).toBe(true)
  })

  it("must mark the binding of an optional type that is not a pointer as nullable", () => {
    const { ast, types } = ast_create(false, [])
    ;(atf_type(ast, types[0] ?? 0) as { primitive :{ optional ?:boolean } }).primitive.optional = true
    pointers_convert(ast)
    const pragmas = ast.data.bindings[0]?.pragmas as Id | undefined
    expect(pragmas === undefined ? null : atf_pragma_find(ast, 0, pragmas, "nullable")).not.toBeNull()
  })

  it("must not mark the binding of an optional pointer as nullable", () => {
    const { ast, types } = ast_create(false, [true])
    ;(atf_type(ast, types[1] ?? 0) as { ptr :{ optional ?:boolean } }).ptr.optional = true
    pointers_convert(ast)
    expect(ast.data.bindings[0]?.pragmas).toBeUndefined()
  })

  it("must read the mutability of a pointee before any type is cleared", () => {
    const { ast, types } = ast_create(true, [true])
    const shared  = atf_add_binding(ast, { name: atf_add_identifier(ast, 0, "other"), dataType: atf_add_expression_type(ast, types[0] ?? 0) })
    const first   = atf_add_statement(ast, { variable: { id: shared, next: atf_module(ast, 0).body } as { id :Id } })
    atf_module(ast, 0).body = first
    pointers_convert(ast)
    expect((atf_type(ast, types[1] ?? 0) as Pointer).ptr.mutable).toBe(true)
  })

  it("must read the mutability of an inner pointer before that pointer is converted", () => {
    const { ast, types } = ast_create(false, [true, true])
    pointers_convert(ast)
    expect((atf_type(ast, types[2] ?? 0) as Pointer).ptr.mutable).toBe(true)
    expect((atf_type(ast, types[1] ?? 0) as Pointer).ptr.mutable).toBe(false)
  })
})

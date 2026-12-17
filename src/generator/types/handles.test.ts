//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF } from "@heysokam/astTF"
// @deps generator
import { handles_convert } from "./handles"


//______________________________________
// @section Helpers
//____________________________
function ast_create (dispatchable :string) :astTF {
  const source = "VkThing_T" + "opaque" + "VkThing" + "dispatchable" + dispatchable
  const data = {
    modules     : [{ path: "test.atf", source, body: 0 }],
    types       : [
      { object: { name: { location: { start: 0, end: 8 } } , pragmas: 0 } },
      { alias : { name: { location: { start: 15, end: 21 } }, target: 1, pragmas: 1 } },
    ],
    expressions : [
      { identifier: { name: { location: { start: 9, end: 14 } } } },
      { type: { id: 0 } },
      { identifier: { name: { location: { start: 22, end: 33 } } } },
      { literal: { kind: "bool", value: { start: 34, end: 34 + dispatchable.length - 1 } } },
    ],
    pragmas     : [{ key: 0 }, { key: 2, value: 3 }],
    bindings    : [],
    links       : [],
    statements  : [{ type: { id: 0, next: 1 } }, { type: { id: 1 } }],
  }
  return JSON.parse(JSON.stringify({ data })) as astTF
}
//__________________
function text (ast :astTF, location :{ start :number, end :number }) :string {
  return (ast.data.modules[0]?.source ?? "").slice(location.start, location.end + 1)
}


//______________________________________
// @section Handles: Convert
//____________________________
describe("mvulkan.generator.handles | convert", () => {
  it("turns a dispatchable handle into an open enum of usize with a Null value", () => {
    const ast = ast_create("true")
    handles_convert(ast)
    const entry = ast.data.types[1]
    if (entry === undefined || !("object" in entry)) throw new Error("the handle is not an object type")
    const object = entry.object
    expect(text(ast, object.keyword?.location ?? { start: 0, end: -1 })).toBe("enum")
    const link    = ast.data.links?.[object.link?.start ?? -1]
    const backing = ast.data.types[link?.type ?? -1]
    expect(backing !== undefined && "primitive" in backing ? text(ast, backing.primitive.name.location) : "").toBe("usize")
    const first  = ast.data.statements[object.fields ?? -1]
    const fields = first !== undefined && "variable" in first ? [first.variable.id, (ast.data.statements[first.variable.next ?? -1] as { variable :{ id :number } }).variable.id] : []
    expect(fields.map((id) => text(ast, ast.data.bindings[id]?.name?.location ?? { start: 0, end: -1 }))).toEqual(["Null", "_"])
  })

  it("uses u64 as the enum type of a non-dispatchable handle", () => {
    const ast = ast_create("false")
    handles_convert(ast)
    const entry = ast.data.types[1]
    const object = entry !== undefined && "object" in entry ? entry.object : undefined
    const link    = ast.data.links?.[object?.link?.start ?? -1]
    const backing = ast.data.types[link?.type ?? -1]
    expect(backing !== undefined && "primitive" in backing ? text(ast, backing.primitive.name.location) : "").toBe("u64")
  })

  it("must return the name of every handle it converts", () => {
    expect(handles_convert(ast_create("true"))).toEqual(["VkThing"])
  })

  it("removes the opaque declaration of the handle from its module", () => {
    const ast = ast_create("true")
    handles_convert(ast)
    expect(ast.data.modules[0]?.body).toBe(1)
  })
})

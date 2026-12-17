//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
// @deps tests
import { describe, it, expect } from "bun:test"
// @deps astTF
import type { astTF, Id, Identifier, Location } from "@heysokam/astTF"
import {
  atf_create, atf_add_module, atf_add_identifier, atf_add_type, atf_add_procedure, atf_add_statement,
  atf_add_binding, atf_statement_chain, atf_source, atf_statement, atf_type, atf_alias, atf_expression, atf_module,
  atf_pragma_find, atf_pragma, atf_add_pragma_key, atf_add_expression_identifier, atf_pragma_filter, atf_comment,
  atf_add_pragma, atf_add_expression_literal, atf_add_expression_type, atf_source,
} from "@heysokam/astTF/helpers"
// @deps generator
import { object_create, object_Pragmas, object_member, object_category } from "./create"
import { names_path } from "../names"
import { tests_rendered } from "../tests"
import { instance_Config } from "./instance"


//______________________________________
// @section Helpers
//____________________________
const Tags = ["KHR"]
//__________________
function spec_create (extra :string[] = [], pointers :string[] = []) :astTF {
  const ast      = atf_create()
  const handles  = atf_add_module(ast, { path: "vulkan/handles.atf", source: "" })
  const commands = atf_add_module(ast, { path: "vulkan/commands.atf", source: "" })
  const open     = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, handles, "_"), field: true }) } })
  const handle   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, handles, "VkInstance"), keyword: atf_add_identifier(ast, handles, "enum"), fields: open } }) } })
  atf_module(ast, handles).body = handle
  const command = (name :string) => atf_add_statement(ast, { procedure: { id: atf_add_procedure(ast, { name: atf_add_identifier(ast, commands, name), impure: true }) } })
  const pointer = (name :string) => atf_add_statement(ast, { type: { id: atf_add_type(ast, { procedure: {
    id       : atf_add_procedure(ast, { name: atf_add_identifier(ast, commands, name), impure: true }),
    mutable  : false,
    optional : false,
  } }) } })
  atf_module(ast, commands).body = atf_statement_chain(ast, [command("vkCreateInstance"), command("vkDestroyInstance"), command("vkCreateDevice"), ...extra.map(command), ...pointers.map(pointer)])
  const structs = atf_add_module(ast, { path: "vulkan/structs.atf", source: "" })
  const field   = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, { name: atf_add_identifier(ast, structs, "flags"), field: true }) } })
  const info    = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, structs, "VkInstanceCreateInfo"), keyword: atf_add_identifier(ast, structs, "struct"), fields: field } }) } })
  const flags   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, structs, "VkInstanceCreateFlags"), target: atf_add_expression_identifier(ast, structs, "VkFlags") } }) } })
  const other   = atf_add_statement(ast, { type: { id: atf_add_type(ast, { object: { name: atf_add_identifier(ast, structs, "VkDeviceCreateInfo"), keyword: atf_add_identifier(ast, structs, "struct") } }) } })
  const bits    = atf_add_statement(ast, { type: { id: atf_add_type(ast, { alias: { name: atf_add_identifier(ast, structs, "VkInstanceCreateFlagBits"), target: atf_add_expression_identifier(ast, structs, "VkInstanceCreateFlags") } }) } })
  const bitpos  = atf_add_pragma(ast, { key: atf_add_expression_identifier(ast, structs, "bitpos"), value: atf_add_expression_literal(ast, structs, 0, "0") })
  const bit     = atf_add_statement(ast, { variable: { id: atf_add_binding(ast, {
    name     : atf_add_identifier(ast, structs, "VK_INSTANCE_CREATE_ENUMERATE_PORTABILITY_BIT_KHR"),
    dataType : atf_add_expression_type(ast, atf_add_type(ast, { primitive: { name: atf_add_identifier(ast, structs, "VkInstanceCreateFlagBits") } })),
    value    : atf_add_expression_literal(ast, structs, 0, "0x00000001"),
    pragmas  : bitpos,
  }) } })
  atf_module(ast, structs).body = atf_statement_chain(ast, [flags, info, other, bits, bit])
  return ast
}
//__________________
function members (ast :astTF) :string[] {
  const handle = chain(ast, atf_module(ast, 0).body).map((id) => atf_statement(ast, id)).find((statement) => "type" in statement)
  const object = atf_type(ast, (handle?.type as { id :Id }).id).object as { fields :Id }
  return chain(ast, object.fields)
    .map((id) => atf_statement(ast, id))
    .filter((statement) => "alias" in statement)
    .map((statement) => {
      const alias = atf_alias(ast, (statement.alias as { id :Id }).id)
      return `${name(ast, 0, alias.name)}=${dotted(ast, alias.target as Id)}`
    })
}
//__________________
function chain (ast :astTF, first :Id | undefined) :Id[] {
  const result :Id[]= []
  let current = first
  while (current !== undefined) {
    result.push(current)
    current = (Object.values(atf_statement(ast, current))[0] as { next ?:Id }).next
  }
  return result
}
//__________________
function name (ast :astTF, module :Id, identifier :unknown) :string {
  return atf_source(ast, module, (identifier as Identifier).location as Location)
}
//__________________
function commands (ast :astTF) :Id[] {
  const namespace = chain(ast, atf_module(ast, 0).body)
    .map((id) => atf_statement(ast, id))
    .find((statement) => "expression" in statement)
  const keyword = atf_expression(ast, (namespace?.expression as { id :Id }).id).keyword as { value :Id }
  return chain(ast, (atf_expression(ast, keyword.value).block as { body :Id }).body)
    .map((id) => atf_statement(ast, id))
    .filter((statement) => "procedure" in statement)
    .map((statement) => (statement.procedure as { id :Id }).id)
}
//__________________
function dotted (ast :astTF, id :Id) :string {
  const entry = atf_expression(ast, id)
  if ("identifier" in entry) return name(ast, 0, (entry.identifier as { name :Identifier }).name)
  const affix = entry.affix as { left :Id, right :Id }
  return `${dotted(ast, affix.left)}.${dotted(ast, affix.right)}`
}
//__________________
function flags_target (ast :astTF) :string {
  const flags = ast.data.types.find((entry) => "alias" in entry && name(ast, 0, (entry.alias as { name :Identifier }).name) === "Flags")
  const affix = atf_expression(ast, (flags?.alias as { target :Id }).target).affix as { left :Id, right :Id }
  const set   = atf_type(ast, (atf_expression(ast, affix.right).type as { id :Id }).id).primitive as { name :Identifier, instantiation :Id }
  const first = atf_expression(ast, set.instantiation).identifier as { name :Identifier, next ?:Id }
  expect(first.next).toBeUndefined()
  return `${dotted(ast, affix.left)}.${name(ast, 0, set.name)}[${name(ast, 0, first.name)}]`
}


//______________________________________
// @section Instance: Build
//____________________________
describe("mvulkan.generator.object | create", () => {
  it("must create the module of the object in a new ast", () => {
    const ast = object_create(spec_create(), Tags, instance_Config)
    expect(ast.data.modules.map((module) => module.path)).toEqual(["instance.atf"])
  })

  it("must copy every command whose object is the instance, and no other, into the C namespace", () => {
    const ast   = object_create(spec_create(), Tags, instance_Config)
    const names = commands(ast).map((id) => name(ast, 0, ast.data.procedures[id]?.name))
    expect(names).toEqual(["vkCreateInstance", "vkDestroyInstance"])
  })

  it("must add the section marker of the C namespace right before it", () => {
    const ast        = object_create(spec_create(), Tags, instance_Config)
    const statements = chain(ast, atf_module(ast, 0).body).map((id) => atf_statement(ast, id))
    const namespace  = statements.findIndex((statement) => "expression" in statement)
    const marker     = statements[namespace - 1]
    const comment    = marker !== undefined && "comment" in marker ? atf_comment(ast, marker.comment.id) : undefined
    expect(comment === undefined ? null : atf_source(ast, 0, comment.text as Location)).toBe(
      "_______________________________________\n" +
      " @section C Functions\n" +
      "_____________________________"
    )
  })

  it("must add the type declaration section marker right before the type declaration", () => {
    const ast        = object_create(spec_create(), Tags, instance_Config)
    const statements = chain(ast, atf_module(ast, 0).body).map((id) => atf_statement(ast, id))
    const declaration = statements.findIndex((statement) => "type" in statement)
    const marker     = statements[declaration - 1]
    const comment    = marker !== undefined && "comment" in marker ? atf_comment(ast, marker.comment.id) : undefined
    expect(comment === undefined ? null : atf_source(ast, 0, comment.text as Location).split("\n")[1]).toBe(" @section Type Declaration")
  })

  it("must put two empty lines before every section marker", () => {
    const ast = object_create(spec_create(), Tags, instance_Config)
    const markers = chain(ast, atf_module(ast, 0).body)
      .map((id) => atf_statement(ast, id))
      .filter((statement) => "comment" in statement && atf_source(ast, 0, atf_comment(ast, (statement.comment as { id :Id }).id).text as Location).includes("@section"))
    expect(markers.length).toBe(4)
    for (const marker of markers) {
      const comment = atf_comment(ast, (marker.comment as { id :Id }).id)
      expect(ast.data.formats[comment.fmt as Id]?.newlines).toBe(2)
    }
  })

  it("must alias every command member of the type at the module level", () => {
    const ast     = object_create(spec_create(), Tags, instance_Config)
    const aliases = chain(ast, atf_module(ast, 0).body)
      .map((id) => atf_statement(ast, id))
      .filter((statement) => "alias" in statement)
      .map((statement) => {
        const alias = atf_alias(ast, (statement.alias as { id :Id }).id)
        return `${name(ast, 0, alias.name)}=${dotted(ast, alias.target as Id)}`
      })
    expect(aliases).toEqual(["create=Instance.create", "destroy=Instance.destroy"])
  })

  it("must mark every object type declared as a member as extern", () => {
    const ast = object_create(spec_create(), Tags, instance_Config)
    const args = ast.data.types.find((entry) => "object" in entry && name(ast, 0, (entry.object as { name :Identifier }).name) === "create_args")
    const pragmas = (args?.object as { pragmas ?:Id } | undefined)?.pragmas
    expect(pragmas === undefined ? null : atf_pragma_find(ast, 0, pragmas, "extern")).not.toBeNull()
  })

  it("must mark every command of the C namespace as extern", () => {
    const ast = object_create(spec_create(), Tags, instance_Config)
    for (const id of commands(ast)) {
      const first = ast.data.procedures[id]?.pragmas as Id | undefined
      expect(first === undefined ? null : atf_pragma_find(ast, 0, first, "extern")).not.toBeNull()
    }
  })

  it("must leave out the spec pragmas of every copied declaration after filtering by the generator pragmas", () => {
    const spec = spec_create()
    for (const procedure of spec.data.procedures) procedure.pragmas = atf_add_pragma_key(spec, 1, "successcodes")
    const handle = spec.data.types.find((entry) => "object" in entry)?.object as { pragmas ?:Id }
    handle.pragmas = atf_add_pragma_key(spec, 0, "dispatchable")
    const ast = object_create(spec, Tags, instance_Config)
    atf_pragma_filter(ast, object_Pragmas)
    for (const id of commands(ast)) {
      const first = ast.data.procedures[id]?.pragmas as Id
      expect(atf_pragma(ast, first).next).toBeUndefined()
    }
    const type = ast.data.types.find((entry) => "object" in entry)?.object as { pragmas ?:Id }
    expect(type.pragmas).toBeUndefined()
  })

  it("must alias each type of the object inside its type, under its remapped name, from the module", () => {
    const ast = object_create(spec_create(), Tags, instance_Config)
    expect(members(ast).slice(0, 3)).toEqual(["Flag=vk.instance.Flag", "Flags=vk.instance.Flags", "create_args=vk.instance.create_args"])
  })

  it("must declare the function pointer type of every command member inside the Fn namespace of its own section, named after its member path", () => {
    const code = tests_rendered(object_create(spec_create(["vkGetInstanceProcAddr"], ["PFN_vkCreateInstance", "PFN_vkGetInstanceProcAddr", "PFN_vkCreateDevice"]), Tags, instance_Config))
    expect(code).toContain(
      "#_______________________________________\n" +
      "# @section Fn\n" +
      "#_____________________________\n" +
      "namespace Fn:\n" +
      "  type Create = proc () :void\n" +
      "  type ProcGet = proc () :void\n"
    )
    expect(code).not.toContain("type CreateDevice")
  })

  it("must leave out a function pointer type whose command is not one of the commands of the object", () => {
    const code = tests_rendered(object_create(spec_create(["vkGetInstanceProcAddr"], ["PFN_vkGetInstanceProcAddr", "PFN_vkGetInstanceProcAddrKHR"]), Tags, instance_Config))
    expect(code.split("type ProcGet").length - 1).toBe(1)
  })

  it("must alias the Fn namespace of the module inside its type", () => {
    const ast = object_create(spec_create([], ["PFN_vkCreateInstance"]), Tags, instance_Config)
    expect(members(ast)).toContain("Fn=vk.instance.Fn")
  })

  it("must separate each type of the subtypes section from the type before it", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain(
      "type Flag {.backing:i32.}= enum\n" +
      "  enumerate_portability = 0\n" +
      "#___________________\n" +
      "type Flags = vk.Flags32[Flag]\n" +
      "#___________________\n" +
      "type create_args {.extern.}= object\n"
    )
  })

  it("must back the flag bits enum with i32", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain("type Flag {.backing:i32.}= enum\n")
  })

  it("must declare the types of the object under their own section after the type", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain(
      "#_______________________________________\n" +
      "# @section Subtypes\n" +
      "#_____________________________\n" +
      "type Flag {.backing:i32.}= enum\n"
    )
  })

  it("must declare the flag bits of the object as an enum of bit positions, without the prefix and suffix of their names", () => {
    const ast    = object_create(spec_create(), Tags, instance_Config)
    const flag   = ast.data.types.find((entry) => "object" in entry && name(ast, 0, (entry.object as { name :Identifier }).name) === "Flag")
    const fields = chain(ast, (flag?.object as { fields :Id }).fields).map((id) => {
      const binding = ast.data.bindings[(atf_statement(ast, id).variable as { id :Id }).id]
      const value   = atf_expression(ast, binding?.value as Id).literal as { value :Location }
      return `${name(ast, 0, binding?.name)}=${atf_source(ast, 0, value.value)}`
    })
    expect(fields).toEqual(["enumerate_portability=0"])
  })

  it("must declare the flags of the object as the Flags32 generic of its flag bits", () => {
    const ast   = object_create(spec_create(), Tags, instance_Config)
    expect(flags_target(ast)).toBe("vk.Flags32[Flag]")
  })

  it("must declare the flags of a 64-bit mask as the Flags64 generic of its flag bits", () => {
    const spec  = spec_create()
    const mask  = spec.data.types.find((entry) => "alias" in entry && name(spec, 2, (entry.alias as { name :Identifier }).name) === "VkInstanceCreateFlags")
    ;(mask?.alias as { pragmas ?:Id }).pragmas = atf_add_pragma_key(spec, 2, "bitwidth")
    const ast   = object_create(spec, Tags, instance_Config)
    expect(flags_target(ast)).toBe("vk.Flags64[Flag]")
  })

  it("must name the member of a command whose object is the object of the config after its verb", () => {
    expect(object_member(instance_Config, names_path("vkCreateInstance", Tags))).toEqual(["create"])
  })

  it("must name the member of a command whose object starts with the object of the config after the rest of its object and its verb", () => {
    expect(object_member(instance_Config, names_path("vkEnumerateInstanceLayerProperties", Tags))).toEqual(["properties", "layer", "enumerate"])
    expect(object_member(instance_Config, names_path("vkGetInstanceProcAddr", Tags))).toEqual(["proc", "get"])
  })

  it("must declare the members of a longer path inside nested namespaces, in the type and in the module, sharing their common words", () => {
    const code = tests_rendered(object_create(spec_create(["vkEnumerateInstanceExtensionProperties", "vkEnumerateInstanceLayerProperties"]), Tags, instance_Config))
    expect(code).toContain(
      "  namespace properties:\n" +
      "    namespace extension:\n" +
      "      alias enumerate = C.vkEnumerateInstanceExtensionProperties\n" +
      "    namespace layer:\n" +
      "      alias enumerate = C.vkEnumerateInstanceLayerProperties\n"
    )
    expect(code).toContain(
      "namespace properties:\n" +
      "  namespace extension:\n" +
      "    alias enumerate = Instance.properties.extension.enumerate\n" +
      "  namespace layer:\n" +
      "    alias enumerate = Instance.properties.layer.enumerate\n"
    )
  })

  it("must categorize a member by its verb", () => {
    expect(object_category(["create"])).toBe("Create/Destroy")
    expect(object_category(["destroy"])).toBe("Create/Destroy")
    expect(object_category(["proc", "get"])).toBe("Access Helpers")
    expect(object_category(["properties", "layer", "enumerate"])).toBe("Access Helpers")
  })

  it("must categorize a member whose verb has no category as process", () => {
    expect(object_category(["submit"])).toBe("Process")
  })

  it("must label the section of the C namespace as C Functions", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain(
      "#_______________________________________\n" +
      "# @section C Functions\n" +
      "#_____________________________\n" +
      "namespace C:\n"
    )
  })

  it("must declare the aliases of the module under their own section", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain(
      "#_______________________________________\n" +
      "# @section Aliases\n" +
      "#_____________________________\n" +
      "alias create = Instance.create\n"
    )
  })

  it("must label the member types of the type as its subtypes", () => {
    expect(tests_rendered(object_create(spec_create(), Tags, instance_Config))).toContain("\n  _\n  # Subtypes\n  alias Flag = vk.instance.Flag\n")
  })

  it("must label the member aliases of the type with the category of their verb", () => {
    const code = tests_rendered(object_create(spec_create(["vkGetInstanceProcAddr"]), Tags, instance_Config))
    expect(code).toContain("\n  # Create/Destroy\n  alias create = C.vkCreateInstance\n  alias destroy = C.vkDestroyInstance\n")
    expect(code).toContain("\n  # Access Helpers\n  namespace proc:\n")
  })

  it("must not name a member for a command whose object does not start with the object of the config", () => {
    expect(object_member(instance_Config, names_path("vkCreateDevice", Tags))).toBeNull()
    expect(object_member(instance_Config, names_path("vkEnumeratePhysicalDevices", Tags))).toBeNull()
  })

  it("must declare the Instance type with a member alias for each of its commands", () => {
    const ast    = object_create(spec_create(), Tags, instance_Config)
    const handle = chain(ast, atf_module(ast, 0).body).map((id) => atf_statement(ast, id)).find((statement) => "type" in statement)
    const entry  = atf_type(ast, (handle?.type as { id :Id }).id)
    const object = entry.object as { name :Identifier, fields :Id }
    expect(name(ast, 0, object.name)).toBe("Instance")
    const members = chain(ast, object.fields)
      .map((id) => atf_statement(ast, id))
      .filter((statement) => "alias" in statement)
      .map((statement) => {
        const alias = atf_alias(ast, (statement.alias as { id :Id }).id)
        return `${name(ast, 0, alias.name)}=${dotted(ast, alias.target as Id)}`
      })
    expect(members).toEqual([
      "Flag=vk.instance.Flag", "Flags=vk.instance.Flags", "create_args=vk.instance.create_args",
      "create=C.vkCreateInstance", "destroy=C.vkDestroyInstance",
    ])
  })
})

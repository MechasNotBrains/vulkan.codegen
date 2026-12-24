//:___________________________________________________________________________
//  vulkan.codegen  |  Copyright (C) Ivan Mar (sOkam!)  |  GPL-3.0-or-later  :
//:___________________________________________________________________________
import { describe, it, expect, spyOn, beforeAll, afterAll } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { tests_folder_create, tests_folders_remove, tests_Root } from "./tests"
import { generator_run, generator_error, generator_Prefix, generator_expand } from "./run"
import { types_Module } from "./types/base"
import { functions_Module } from "./functions"
import { modules_Paths, modules_Submodules } from "./modules"


//______________________________________
// @section Helpers
//____________________________
const folder_create = tests_folder_create
afterAll(tests_folders_remove)


//______________________________________
// @section Generator: Error
//____________________________
describe("mvulkan.generator | error", () => {
  it("writes the message to stderr after the generator prefix", () => {
    const spy = spyOn(console, "error").mockImplementation(() => {})
    generator_error("something", "failed")
    expect(spy).toHaveBeenCalledWith(generator_Prefix, "Error:", "something", "failed")
    spy.mockRestore()
  })
})


//______________________________________
// @section Generator: Expand
//____________________________
describe("mvulkan.generator | expand", () => {
  it("must list every key followed by the keys of its submodules", () => {
    modules_Submodules.gizmo = ["spin"]
    const keys = generator_expand(["gizmo", "widget"])
    delete modules_Submodules.gizmo
    expect(keys).toEqual(["gizmo", "gizmo/spin", "widget"])
  })
})


//______________________________________
// @section Generator: Run
//____________________________
describe("mvulkan.generator | run", () => {
  const project = tests_Root
  const folder  = folder_create()
  const output  = join(folder, "vulkan.atf")
  let   code    = -1
  const outdir  = folder_create()
  const minim   = (path :string) => join(outdir, path.replace(/\.atf$/, ".zm"))
  beforeAll(() => { code = generator_run(project, output, outdir, {}) }, 120_000)

  it("succeeds", () => {
    expect(code).toBe(0)
  })

  it("writes the atf of the spec to the output path", () => {
    expect(existsSync(output)).toBe(true)
  })

  it("writes the atf of the types module next to the output path, and generates its minim module", () => {
    expect(existsSync(join(folder, types_Module))).toBe(true)
    expect(existsSync(minim(types_Module))).toBe(true)
  })

  it("writes the atf of the functions module next to the output path, and generates its minim module", () => {
    expect(existsSync(join(folder, functions_Module))).toBe(true)
    expect(existsSync(minim(functions_Module))).toBe(true)
  })

  it("generates the minim module of the application", () => {
    expect(existsSync(minim(modules_Paths.application))).toBe(true)
  })

  it("generates the minim module of the result", () => {
    expect(existsSync(minim(modules_Paths.result))).toBe(true)
  })

  it("generates the minim modules of the validation layers and of the extensions", () => {
    expect(existsSync(minim(modules_Paths.validation))).toBe(true)
    expect(existsSync(minim(modules_Paths.extensions))).toBe(true)
  })

  it("declares the type of the allocator in its minim module", () => {
    expect(readFileSync(minim(modules_Paths.allocator), "utf8")).toContain("type Allocator ")
  })

  it("declares the function pointer types held by the allocator inside the Fn namespace of its minim module", () => {
    expect(readFileSync(minim(modules_Paths.allocator), "utf8")).toContain("namespace Fn:\n")
  })

  it("declares the function pointer types as pointers to procedures with the C calling convention", () => {
    expect(readFileSync(minim(functions_Module), "utf8")).toContain("= ptr proc (")
    expect(readFileSync(minim(modules_Paths.allocator), "utf8")).toContain("{.callconv:c.}")
  })

  it("declares the ok and check helpers on the result type", () => {
    const code = readFileSync(minim(modules_Paths.result), "utf8")
    expect(code).toContain("proc ok (")
    expect(code).toContain("proc check (")
  })

  it("generates the logical device and queue files in the device folder", () => {
    expect(readFileSync(minim("device/logical.atf"), "utf8")).toContain("type Logical {.backing:usize.}= enum\n")
    expect(readFileSync(minim("device/queue.atf"), "utf8")).toContain("type Queue {.backing:usize.}= enum\n")
  })

  it("generates the physical device file with its handle", () => {
    expect(readFileSync(minim("device/physical.atf"), "utf8")).toContain("type Physical {.backing:usize.}= enum\n")
  })

  it("generates the physical device functions", () => {
    const code = readFileSync(minim("device/physical.atf"), "utf8")
    expect(code).toContain("proc vkEnumeratePhysicalDevices (")
    expect(code).toContain("proc vkGetPhysicalDeviceProperties (")
    expect(code).toContain("proc vkEnumerateDeviceExtensionProperties (")
  })

  it("generates the physical device types", () => {
    expect(readFileSync(minim("device/physical.atf"), "utf8")).toContain("type Properties {.extern.}= object\n")
  })

  it("generates the surface module with its handle and destroy", () => {
    const code = readFileSync(minim("surface.atf"), "utf8")
    expect(code).toContain("type Surface {.backing:u64.}= enum\n")
    expect(code).toContain("alias destroy = C.vkDestroySurfaceKHR\n")
  })

  it("generates the image module with SampleCountFlag and SampleCount", () => {
    const code = readFileSync(minim("image.atf"), "utf8")
    expect(code).toContain("type SampleCountFlag {.backing:i32.}= enum\n")
    expect(code).toContain("type SampleCount = vk.Flags32[vk.image.SampleCountFlag]\n")
  })

  it("declares the query result flags in the query module with the b prefix on their digit value", () => {
    const code = readFileSync(minim("query.atf"), "utf8")
    expect(code).toContain("type ResultFlag {.backing:i32.}= enum\n")
    expect(code).toContain("  b64 = 0,\n")
    expect(code).toContain("type Result = vk.Flags32[vk.query.ResultFlag]\n")
  })

  it("declares CompressionRateFixedFlag and CompressionRateFixed in the image module", () => {
    const code = readFileSync(minim("image.atf"), "utf8")
    expect(code).toContain("type CompressionRateFixedFlag {.backing:i32.}= enum\n")
    expect(code).toContain("type CompressionRateFixed = vk.Flags32[vk.image.CompressionRateFixedFlag]\n")
  })

  it("prefixes compression rate fixed values with b", () => {
    expect(readFileSync(minim("image.atf"), "utf8")).toContain("  b1bpc = 0")
  })

  it("remaps the image create flags that start with a digit", () => {
    const code = readFileSync(minim("image.atf"), "utf8")
    expect(code).toContain("  array2d_compatible = ")
    expect(code).toContain("  view2d_compatible = ")
  })

  it("declares ColorSpace in the surface module", () => {
    expect(readFileSync(minim("surface.atf"), "utf8")).toContain("type ColorSpace {.backing:i32.}= enum\n")
  })

  it("declares Format in the image module", () => {
    expect(readFileSync(minim("image.atf"), "utf8")).toContain("type Format {.backing:i32.}= enum\n")
  })

  it("declares AlphaFlag and Alpha in the surface module", () => {
    const code = readFileSync(minim("surface.atf"), "utf8")
    expect(code).toContain("type AlphaFlag {.backing:i32.}= enum\n")
    expect(code).toContain("type Alpha = vk.Flags32[vk.surface.AlphaFlag]\n")
  })

  it("declares Mode in the surface module", () => {
    expect(readFileSync(minim("surface.atf"), "utf8")).toContain("type Mode {.backing:i32.}= enum\n")
  })

  it("generates the swapchain object with its handle, create args, create and destroy", () => {
    const code = readFileSync(minim("swapchain.atf"), "utf8")
    expect(code).toContain("type Swapchain {.backing:u64.}= enum\n")
    expect(code).toContain("alias create_args = ")
    expect(code).toContain("  alias create = C.vkCreateSwapchainKHR\n")
    expect(code).toContain("  alias destroy = C.vkDestroySwapchainKHR\n")
  })

  it("generates the semaphore object in the sync module with its handle, create args, create and destroy", () => {
    const code = readFileSync(minim("sync/semaphore.atf"), "utf8")
    expect(code).toContain("type Semaphore {.backing:u64.}= enum\n")
    expect(code).toContain("alias create_args = ")
    expect(code).toContain("  alias create = C.vkCreateSemaphore\n")
    expect(code).toContain("  alias destroy = C.vkDestroySemaphore\n")
    expect(readFileSync(minim("sync.atf"), "utf8")).toContain("alias Semaphore = semaphore.Semaphore\n")
  })

  it("generates the command pool object in the command module with its handle, create args, create and destroy", () => {
    const code = readFileSync(minim("command/pool.atf"), "utf8")
    expect(code).toContain("type Pool {.backing:u64.}= enum\n")
    expect(code).toContain("alias create_args = ")
    expect(code).toContain("  alias create = C.vkCreateCommandPool\n")
    expect(code).toContain("  alias destroy = C.vkDestroyCommandPool\n")
    expect(readFileSync(minim("command.atf"), "utf8")).toContain("alias Pool = pool.Pool\n")
  })

  it("generates the command buffer object in the command module with its handle, begin, end and reset", () => {
    const code = readFileSync(minim("command/buffer.atf"), "utf8")
    expect(code).toContain("type Buffer {.backing:usize.}= enum\n")
    expect(code).toContain("  alias begin = C.vkBeginCommandBuffer\n")
    expect(code).toContain("  alias end = C.vkEndCommandBuffer\n")
    expect(code).toContain("  alias reset = C.vkResetCommandBuffer\n")
    expect(readFileSync(minim("command.atf"), "utf8")).toContain("alias Buffer = buffer.Buffer\n")
  })

  it("generates the Cmd functions on the command buffer object", () => {
    const code = readFileSync(minim("command/buffer.atf"), "utf8")
    expect(code).toContain(" = C.vkCmdClearColorImage\n")
    expect(code).toContain(" = C.vkCmdPipelineBarrier\n")
  })

  it("generates the image object with its handle, create args, create and destroy", () => {
    const code = readFileSync(minim("image.atf"), "utf8")
    expect(code).toContain("type Image {.backing:u64.}= enum\n")
    expect(code).toContain("alias create_args = ")
    expect(code).toContain("  alias create = C.vkCreateImage\n")
    expect(code).toContain("  alias destroy = C.vkDestroyImage\n")
  })

  it("generates the image view object in the image module with its handle, create and destroy", () => {
    const code = readFileSync(minim("image/view.atf"), "utf8")
    expect(code).toContain("type View {.backing:u64.}= enum\n")
    expect(code).toContain("  alias create = C.vkCreateImageView\n")
    expect(code).toContain("  alias destroy = C.vkDestroyImageView\n")
    expect(readFileSync(minim("image.atf"), "utf8")).toContain("alias View = view.View\n")
  })

  it("generates the query pool object in the query module with its handle, create, destroy, results and reset", () => {
    const code = readFileSync(minim("query/pool.atf"), "utf8")
    expect(code).toContain("type Pool {.backing:u64.}= enum\n")
    expect(code).toContain("  alias create = C.vkCreateQueryPool\n")
    expect(code).toContain("  alias destroy = C.vkDestroyQueryPool\n")
    expect(code).toContain("  alias results = C.vkGetQueryPoolResults\n")
    expect(code).toContain("  alias reset = C.vkResetQueryPool\n")
    expect(readFileSync(minim("query.atf"), "utf8")).toContain("alias Pool = pool.Pool\n")
  })

  it("generates the image sampler object in the image module with its handle, create and destroy", () => {
    const code = readFileSync(minim("image/sampler.atf"), "utf8")
    expect(code).toContain("type Sampler {.backing:u64.}= enum\n")
    expect(code).toContain("  alias create = C.vkCreateSampler\n")
    expect(code).toContain("  alias destroy = C.vkDestroySampler\n")
    expect(code).toContain("type BorderColor {.backing:i32.}= enum\n")
    expect(readFileSync(minim("image.atf"), "utf8")).toContain("alias Sampler = sampler.Sampler\n")
  })

  it("generates the logical device object with create, destroy, queue and queue2", () => {
    const code = readFileSync(minim("device/logical.atf"), "utf8")
    expect(code).toContain("  alias create = C.vkCreateDevice\n")
    expect(code).toContain("  alias destroy = C.vkDestroyDevice\n")
    expect(code).toContain("  alias queue = C.vkGetDeviceQueue\n")
    expect(code).toContain("  alias queue2 = C.vkGetDeviceQueue2\n")
  })

  it("generates the queue object with submit and present", () => {
    const code = readFileSync(minim("device/queue.atf"), "utf8")
    expect(code).toContain("  alias submit = C.vkQueueSubmit\n")
    expect(code).toContain("  alias present = C.vkQueuePresentKHR\n")
    expect(code).toContain("type SharingMode {.backing:i32.}= enum\n")
    expect(code.match(/^type Queue /gm)?.length).toBe(1)
  })

  it("leaves the queue debug label functions in the validation module", () => {
    expect(readFileSync(minim("device/queue.atf"), "utf8")).not.toContain("vkQueueBeginDebugUtilsLabelEXT")
    expect(readFileSync(minim("validation.atf"), "utf8")).toContain("type QueueLabelBegin = ")
  })

  it("leaves True and False out of the base module", () => {
    const code = readFileSync(minim(modules_Paths.base), "utf8")
    expect(code).not.toContain("const True")
    expect(code).not.toContain("const False")
  })

  it("declares Bool as a packed object in the types module", () => {
    expect(readFileSync(minim(modules_Paths.types), "utf8")).toContain("type Bool {.packed:u32.}= object\n")
  })

  it("keeps the B argument of Bool.ok", () => {
    expect(readFileSync(minim(modules_Paths.types), "utf8")).toContain("proc ok (B :ptr Bool) :bool=\n    return B.data\n")
  })

  it("declares the clear namespace in the types module", () => {
    const code = readFileSync(minim(modules_Paths.types), "utf8")
    expect(code).toContain("namespace clear:\n")
    expect(code).toContain("  type Value {.extern.}= union\n    color :vk.clear.Color\n    depth_stencil :vk.clear.DepthStencil\n")
    expect(code).toContain("  type Color {.extern.}= union\n")
    expect(code).toContain("  type DepthStencil {.extern.}= object\n")
  })

  it("aliases the clear namespace in the header of the types module", () => {
    const code = readFileSync(minim(modules_Paths.types), "utf8")
    expect(code).toContain("namespace vk {.private.}:\n")
    expect(code).toContain("\n  alias clear = This.clear\n")
  })

  it("imports the clear namespace from the types module", () => {
    expect(readFileSync(minim("command/buffer.atf"), "utf8")).toContain("from ../types import clear\n")
  })

  it("declares Size and Size3 in the types module", () => {
    const code = readFileSync(minim(modules_Paths.types), "utf8")
    expect(code).toContain("type Size {.extern.}= object\n")
    expect(code).toContain("type Size3 {.extern.}= object\n")
  })

  it("declares ISize and ISize3 in the types module", () => {
    const code = readFileSync(minim(modules_Paths.types), "utf8")
    expect(code).toContain("type ISize {.extern.}= object\n")
    expect(code).toContain("type ISize3 {.extern.}= object\n")
  })

  it("declares the render pass handle in the pass submodule of the rendering module", () => {
    expect(readFileSync(minim("rendering/pass.atf"), "utf8")).toContain("type Pass {.backing:u64.}= enum\n")
    expect(readFileSync(minim("rendering.atf"), "utf8")).toContain("import ./rendering/pass\n")
  })

  it("declares Area in the types module", () => {
    expect(readFileSync(minim(modules_Paths.types), "utf8")).toContain("type Area {.extern.}= object\n")
  })

  it("declares the queue family constants in the family namespace of the queue module", () => {
    expect(readFileSync(minim("device/queue.atf"), "utf8")).toMatch(/namespace family:\n(  .*\n)*  const Ignored :u32= 4294967295\n/)
    expect(readFileSync(minim(modules_Paths.base), "utf8")).not.toContain("queue_family_ignored")
  })

  it("declares the submit and present args in the queue module", () => {
    const code = readFileSync(minim("device/queue.atf"), "utf8")
    expect(code).toContain("type submit_args {.extern.}= object\n")
    expect(code).toContain("type submit_args2 {.extern.}= object\n")
    expect(code).toContain("type present_args {.extern.}= object\n")
    expect(code).not.toContain("import SubmitInfo")
  })

  it("renames the Info members of the command buffer to args", () => {
    const code = readFileSync(minim("command/buffer.atf"), "utf8")
    expect(code).toContain("type begin_args {.extern.}= object\n")
    expect(code).toContain("type allocate_args {.extern.}= object\n")
    expect(code).not.toContain("type BeginInfo")
  })

  it("declares the barriers in the image module", () => {
    const code = readFileSync(minim("image.atf"), "utf8")
    expect(code).toContain("type Barrier {.extern.}= object\n")
    expect(code).toContain("type Barrier2 {.extern.}= object\n")
  })

  it("generates the buffer object", () => {
    const code = readFileSync(minim("buffer.atf"), "utf8")
    expect(code).toContain("type Buffer {.backing:u64.}= enum\n")
    expect(code).toContain(" = C.vkCreateBuffer\n")
    expect(code).toContain(" = C.vkBindBufferMemory\n")
  })

  it("declares the barriers in the buffer module", () => {
    const code = readFileSync(minim("buffer.atf"), "utf8")
    expect(code).toContain("type Barrier {.extern.}= object\n")
    expect(code).toContain("type Barrier2 {.extern.}= object\n")
  })

  it("declares the dependency flags in the sync module", () => {
    const code = readFileSync(minim("sync.atf"), "utf8")
    expect(code).toContain("type DependencyFlag {.backing:i32.}= enum\n")
    expect(code).toContain("type Dependency = vk.Flags32[vk.sync.DependencyFlag]\n")
  })

  it("declares the shader stage args in the shader module", () => {
    expect(readFileSync(minim("shader.atf"), "utf8")).toContain("type stage_args {.extern.}= object\n")
    expect(readFileSync(minim("pipeline.atf"), "utf8")).not.toContain("shaderStageCreate_args")
  })

  it("declares the stage flags in the pipeline module", () => {
    const code = readFileSync(minim("pipeline.atf"), "utf8")
    expect(code).toContain("type StageFlag {.backing:i32.}= enum\n")
    expect(code).toContain("type Stage = vk.Flags32[vk.pipeline.StageFlag]\n")
  })

  it("names the extending structs of an object as types", () => {
    const code = readFileSync(minim("image.atf"), "utf8")
    expect(code).toContain("alias FormatListCreate = vk.image.FormatListCreate\n")
    expect(code).not.toContain("formatListCreate_args")
  })

  it("declares the specialization entry inside the specialization type of the shader module", () => {
    const code = readFileSync(minim("shader.atf"), "utf8")
    expect(code).toContain("type Specialization {.extern.}= object\n")
    expect(code).toContain("  type Entry {.extern.}= object\n")
    expect(code).not.toContain("namespace Specialization:")
  })

  it("generates the pipeline object with create_compute, create_graphics and destroy", () => {
    const code = readFileSync(minim("pipeline.atf"), "utf8")
    expect(code).toContain("type Pipeline {.backing:u64.}= enum\n")
    expect(code).toContain("  alias create_compute = C.vkCreateComputePipelines\n")
    expect(code).toContain("  alias create_graphics = C.vkCreateGraphicsPipelines\n")
    expect(code).toContain("  alias destroy = C.vkDestroyPipeline\n")
  })

  it("declares the pipeline create args in the pipeline module", () => {
    const code = readFileSync(minim("pipeline.atf"), "utf8")
    expect(code).toContain("type create_compute_args {.extern.}= object\n")
    expect(code).toContain("type create_graphics_args {.extern.}= object\n")
    expect(code).toContain("  alias create_compute_args = vk.pipeline.create_compute_args\n")
    expect(code).toContain("  alias create_graphics_args = vk.pipeline.create_graphics_args\n")
  })

  it("declares the rendering types in the rendering module", () => {
    expect(readFileSync(minim("rendering.atf"), "utf8")).toContain("type Rendering {.extern.}= object\n")
  })

  it("declares the pipeline state types in the state submodule of the pipeline module", () => {
    expect(readFileSync(minim("pipeline/state.atf"), "utf8")).toContain("type Dynamic {.backing:i32.}= enum\n")
    expect(readFileSync(minim("pipeline.atf"), "utf8")).toContain("import ./pipeline/state\n")
  })

  it("generates the pipeline layout object in the pipeline module", () => {
    const code = readFileSync(minim("pipeline/layout.atf"), "utf8")
    expect(code).toContain("  alias Constants = vk.pipeline.layout.Constants\n")
    expect(code).toContain("type Layout {.backing:u64.}= enum\n")
    expect(code).toContain("  alias create = C.vkCreatePipelineLayout\n")
    expect(code).toContain("  alias destroy = C.vkDestroyPipelineLayout\n")
    expect(readFileSync(minim("pipeline.atf"), "utf8")).toContain("alias Layout = layout.Layout\n")
  })

  it("generates the descriptor layout object in the descriptor module", () => {
    const code = readFileSync(minim("descriptor/layout.atf"), "utf8")
    expect(code).toContain("type Layout {.backing:u64.}= enum\n")
    expect(code).toContain("  alias create = C.vkCreateDescriptorSetLayout\n")
    expect(code).toContain("  alias destroy = C.vkDestroyDescriptorSetLayout\n")
    expect(readFileSync(minim("descriptor.atf"), "utf8")).toContain("alias Layout = layout.Layout\n")
  })

  it("generates the descriptor pool and set objects in the descriptor module", () => {
    const pool = readFileSync(minim("descriptor/pool.atf"), "utf8")
    expect(pool).toContain("type Pool {.backing:u64.}= enum\n")
    expect(pool).toContain("  alias create = C.vkCreateDescriptorPool\n")
    expect(pool).toContain("  alias destroy = C.vkDestroyDescriptorPool\n")
    expect(pool).toContain("  alias Size = vk.descriptor.pool.Size\n")
    const set = readFileSync(minim("descriptor/set.atf"), "utf8")
    expect(set).toContain("type Set {.backing:u64.}= enum\n")
    expect(set).toContain("  alias allocate = C.vkAllocateDescriptorSets\n")
    expect(set).toContain("  alias update = C.vkUpdateDescriptorSets\n")
    const descriptor = readFileSync(minim("descriptor.atf"), "utf8")
    expect(descriptor).toContain("alias Pool = pool.Pool\n")
    expect(descriptor).toContain("alias Set = set.Set\n")
  })

  it("declares the descriptor types in the descriptor module", () => {
    const code = readFileSync(minim("descriptor.atf"), "utf8")
    expect(code).toContain("type Type {.backing:i32.}= enum\n")
    expect(code).toContain("type Binding {.extern.}= object\n")
    expect(code).toContain("type Image {.extern.}= object\n")
    expect(code).toContain("type Buffer {.extern.}= object\n")
    expect(code).toContain("type WriteSet {.extern.}= object\n")
  })

  it("generates the shader object", () => {
    const code = readFileSync(minim("shader.atf"), "utf8")
    expect(code).toContain("type Shader {.backing:u64.}= enum\n")
    expect(code).toContain("  alias create = C.vkCreateShaderModule\n")
    expect(code).toContain("  alias destroy = C.vkDestroyShaderModule\n")
  })

  it("declares the stage masks inside the stage flag enum of the shader module", () => {
    expect(readFileSync(minim("shader.atf"), "utf8")).toContain("  const all_graphics :Stage= .create([.vertex, .tessellation_control, .tessellation_evaluation, .geometry, .fragment])\n")
  })

  it("declares the stage flags in the shader module", () => {
    const code = readFileSync(minim("shader.atf"), "utf8")
    expect(code).toContain("type StageFlag {.backing:i32.}= enum\n")
    expect(code).toContain("type Stage = vk.Flags32[vk.shader.StageFlag]\n")
  })

  it("generates the memory object", () => {
    const code = readFileSync(minim("memory.atf"), "utf8")
    expect(code).toContain(" = C.vkAllocateMemory\n")
    expect(code).toContain(" = C.vkFreeMemory\n")
    expect(code).toContain(" = C.vkMapMemory\n")
    expect(code).toContain("type allocate_args {.extern.}= object\n")
  })

  it("adds supports to the requirements of the memory module", () => {
    const code = readFileSync(minim("memory.atf"), "utf8")
    expect(code).toContain("import @std {.private.}\n")
    expect(code).toContain("  proc supports (R :ptr Requirements; id :usize) :bool=\n")
  })

  it("declares the access flags in the memory module", () => {
    const code = readFileSync(minim("memory.atf"), "utf8")
    expect(code).toContain("type AccessFlag {.backing:i32.}= enum\n")
    expect(code).toContain("type Access = vk.Flags32[vk.memory.AccessFlag]\n")
  })

  it("generates the memory module with its handle and types", () => {
    const code = readFileSync(minim("memory.atf"), "utf8")
    expect(code).toContain("type Memory {.backing:u64.}= enum\n")
    expect(code).toContain("type Type {.extern.}= object\n")
    expect(code).toContain("const types_max ")
  })

  it("aliases the image module to itself inside vk", () => {
    expect(readFileSync(minim("image.atf"), "utf8")).toContain("  alias image = This\n")
  })

  it("declares the platform types of the surface inside the namespace of their platform", () => {
    const code = readFileSync(minim("surface.atf"), "utf8")
    expect(code).toContain("\nnamespace ohos:\n")
    expect(code).toContain("\n  type CreateInfo {.extern.}= object\n")
  })

  it("declares the platform types the physical device uses", () => {
    const code = readFileSync(minim("device/physical.atf"), "utf8")
    expect(code).toContain("type Display {.opaque.}= object")
    expect(code).toContain("type VisualID = c_uint")
  })

  it("keeps the vendor tag of a type whose name is taken", () => {
    const code = readFileSync(minim("device/logical.atf"), "utf8")
    expect(code.split("type FaultInfo ").length - 1).toBe(1)
    expect(code).toContain("type FaultInfoEXT ")
  })

  it("generates the queue types", () => {
    const code = readFileSync(minim("device/queue.atf"), "utf8")
    expect(code).toContain("namespace family:\n  type Properties {.extern.}= object\n")
    expect(code).toContain("type Flags = vk.Flags32[vk.device.queue.Flag]\n")
  })

  it("imports the physical device, logical device and queue into the device module", () => {
    const code = readFileSync(minim(modules_Paths.device), "utf8")
    expect(code).toContain("import ./device/logical\n")
    expect(code).toContain("alias Logical = logical.Logical\n")
    expect(code).toContain("import ./device/physical\n")
  })

  it("generates the command module with the command buffer handle", () => {
    expect(readFileSync(minim(modules_Paths.command), "utf8")).toContain("alias Buffer = buffer.Buffer\n")
  })

  it("generates the version module", () => {
    const code = readFileSync(minim("version.atf"), "utf8")
    expect(code).toContain("const api_1_4 = vk.version.create_api(")
    expect(code).toContain("proc create_api (variant :any; M :@TypeOf(variant); m :@TypeOf(variant); p :@TypeOf(variant)) {.inline.} :@TypeOf(variant)=\n")
    expect(code).toContain("cast[u32](")
    expect(code).not.toContain("@cast(")
  })

  it("leaves out the spec pragmas of the types module", () => {
    expect(readFileSync(minim(types_Module), "utf8")).not.toContain("{.require")
  })

  it("fails when the root has no VulkanObjectAST scripts", () => {
    expect(generator_run(folder_create(), join(folder_create(), "vulkan.atf"), folder_create(), {})).toBe(1)
  })

  it("fails when no python binary is found", () => {
    expect(generator_run(project, join(folder_create(), "vulkan.atf"), folder_create(), { PYTHON: "mvulkan-python-that-does-not-exist" })).toBe(1)
  })
})


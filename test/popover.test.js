const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const Vue = require('vue')
const compiler = require('vue/compiler-sfc')

const filename = path.join(__dirname, '../global-components/Popover.vue')
const descriptor = compiler.parse({ source: fs.readFileSync(filename, 'utf8'), filename })
const script = compiler.compileScript(descriptor, { id: 'Popover' })
const body = script.content
  .replace(/import\s+\{([^}]+)\}\s+from 'vue'/g, 'const {$1} = require("vue")')
  .replace("import { usePopoverDirective } from '../util'", 'const usePopoverDirective = () => ({ mouseEnter() {}, directive: {} })')
  .replace('export default', 'return')
const component = new Function('require', body)(require)
const template = compiler.compileTemplate({ source: descriptor.template.content, filename, bindings: script.bindings })
assert.deepEqual(template.errors, [])
Object.assign(component, new Function(`${template.code}; return { render, staticRenderFns }`)())

function mount() {
  const events = []
  const vm = new Vue({ ...component, scopedSlots: { reference: () => [] } })
  vm.$on('show', () => events.push('show'))
  vm.$on('hide', () => events.push('hide'))
  const content = vm._render().children.find(node => node.componentOptions)?.componentOptions.children
    .find(node => node.data?.staticClass === 'popover-content-wrapper')
  assert.ok(content?.data.on.mouseenter)
  assert.ok(content?.data.on.mouseleave)
  return { vm, events, content }
}

const waitForClose = () => new Promise(resolve => setTimeout(resolve, 220))

test('entering the floating content cancels closing and leaving it closes the popover', async () => {
  const { vm, events, content } = mount()
  try {
    vm._setupState.wrapperMouseEnter({})
    vm._setupState.mouseLeave()
    assert.equal(vm._setupState.infoHover.value, true)
    assert.deepEqual(events, ['show'])
    content.data.on.mouseenter()
    await waitForClose()
    assert.equal(vm._setupState.infoHover.value, true)
    assert.ok(!events.includes('hide'))
    content.data.on.mouseleave()
    await waitForClose()
    assert.equal(vm._setupState.infoHover.value, false)
    assert.equal(events.at(-1), 'hide')
  } finally { vm.$destroy() }
})

test('returning to the reference cancels closing and unmount clears pending timers', async () => {
  const { vm, events } = mount()
  try {
    vm._setupState.wrapperMouseEnter({})
    vm._setupState.mouseLeave()
    vm._setupState.wrapperMouseEnter({})
    await waitForClose()
    assert.equal(vm._setupState.infoHover.value, true)
    assert.ok(!events.includes('hide'))
    vm._setupState.mouseLeave()
    vm.$destroy()
    await waitForClose()
    assert.ok(!events.includes('hide'))
  } finally { vm.$destroy() }
})

test('click toggles a pinned popup despite touch hover emulation and mouseleave', async () => {
  const { vm, events } = mount()
  try {
    const reference = vm._render().children.find(node => node.tag === 'span').children
      .find(node => node.data?.staticClass === 'popover-reference-wrapper')
    assert.equal(reference.data.attrs.role, 'button')
    assert.equal(reference.data.attrs.tabindex, '0')
    assert.ok(reference.data.on.click)
    assert.ok(reference.data.on.keydown)
    vm._setupState.wrapperMouseEnter({})
    vm._setupState.toggle({})
    vm._setupState.mouseLeave()
    await waitForClose()
    assert.equal(vm._setupState.infoHover.value, true)
    assert.ok(!events.includes('hide'))
    vm._setupState.toggle({})
    assert.equal(vm._setupState.infoHover.value, false)
    assert.equal(events.at(-1), 'hide')
  } finally { vm.$destroy() }
})

test('outside clicks and Escape dismiss a clicked popup while content links remain usable', () => {
  const { vm } = mount()
  const referenceTarget = {}
  const contentTarget = {}
  vm._setupState.reference.value = { contains: target => target === referenceTarget }
  vm._setupState.content.value = { contains: target => target === contentTarget }
  try {
    vm._setupState.toggle({})
    vm._setupState.outsideClick({ target: referenceTarget })
    vm._setupState.outsideClick({ target: contentTarget })
    assert.equal(vm._setupState.infoHover.value, true)
    vm._setupState.outsideClick({ target: {} })
    assert.equal(vm._setupState.infoHover.value, false)
    vm._setupState.toggle({})
    vm._setupState.escape({ key: 'Enter' })
    assert.equal(vm._setupState.infoHover.value, true)
    vm._setupState.escape({ key: 'Escape' })
    assert.equal(vm._setupState.infoHover.value, false)
  } finally { vm.$destroy() }
})

test('document dismissal listeners are present only while open and are cleaned up on destruction', async () => {
  const originalDocument = global.document
  const listeners = new Map()
  global.document = {
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: (name, handler) => { if (listeners.get(name) === handler) listeners.delete(name) }
  }
  const { vm } = mount()
  try {
    vm.$options.mounted.forEach(hook => hook.call(vm))
    assert.equal(listeners.size, 0)
    vm._setupState.toggle({})
    await Vue.nextTick()
    assert.deepEqual([...listeners.keys()], ['click', 'keydown'])
    listeners.get('keydown')({ key: 'Escape' })
    await Vue.nextTick()
    assert.equal(listeners.size, 0)
    vm._setupState.toggle({})
    await Vue.nextTick()
    assert.equal(listeners.size, 2)
    vm.$destroy()
    assert.equal(listeners.size, 0)
  } finally {
    vm.$destroy()
    if (originalDocument === undefined) delete global.document
    else global.document = originalDocument
  }
})

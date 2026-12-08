<script setup>
import { ref, useSlots, watch, onMounted, onBeforeUnmount } from 'vue'
import { usePopoverDirective } from '../util'

const emit = defineEmits(['show', 'hide'])

const { mouseEnter, directive: vPopover } = usePopoverDirective('.theme-default-content')

const props = defineProps({
  table: String,
  label: { type: String, default: 'Details' }
})

const infoHover = ref(false)
const reference = ref(null)
const content = ref(null)
const slots = useSlots()
let hideTimer = null
let openedByClick = false

const clearHideTimer = () => {
  clearTimeout(hideTimer)
  hideTimer = null
}

const show = () => {
  clearHideTimer()
  infoHover.value = true
  emit('show')
}

const wrapperMouseEnter = (e) => {
  mouseEnter({ target: e.currentTarget || e.target })
  show()
}

const close = () => {
  clearHideTimer()
  openedByClick = false
  infoHover.value = false
  emit('hide')
}

const toggle = e => {
  if (openedByClick) close()
  else {
    openedByClick = true
    wrapperMouseEnter(e)
  }
}

const mouseLeave = () => {
  if (openedByClick) return
  clearHideTimer()
  hideTimer = setTimeout(close, 180)
}

const outsideClick = e => {
  if (!(reference.value && reference.value.contains(e.target)) && !(content.value && content.value.contains(e.target))) close()
}
const escape = e => {
  if (e.key === 'Escape') close()
}
const removeDismissListeners = () => {
  if (typeof document === 'undefined') return
  document.removeEventListener('click', outsideClick)
  document.removeEventListener('keydown', escape)
}

onMounted(() => {
  watch(infoHover, visible => {
    removeDismissListeners()
    if (visible) {
      document.addEventListener('click', outsideClick)
      document.addEventListener('keydown', escape)
    }
  }, { immediate: true })
})

onBeforeUnmount(() => {
  clearHideTimer()
  removeDismissListeners()
})
</script>

<template>
  <div class="popover">
    <span>
      <div ref="reference" class="popover-reference-wrapper" role="button" tabindex="0" :aria-label="label" :aria-expanded="infoHover"
        @mouseleave="mouseLeave" @mouseenter="wrapperMouseEnter" @click="toggle"
        @keydown.enter.prevent="toggle" @keydown.space.prevent="toggle">
        <slot name="reference"></slot>
        <svg v-if="!slots.reference" width="20" height="20" t="1715917545486" class="icon" viewBox="0 0 1024 1024"
          version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="10306" fill="#2c3e50">
          <path
            d="M512 958.016C266.08 958.016 65.984 757.952 65.984 512 65.984 266.08 266.08 65.984 512 65.984c245.952 0 446.016 200.064 446.016 446.016 0 245.952-200.064 446.016-446.016 446.016z m0-828.032c-210.656 0-382.016 171.36-382.016 382.016 0 210.624 171.36 382.016 382.016 382.016 210.624 0 382.016-171.36 382.016-382.016S722.624 129.984 512 129.984z"
            p-id="10307"></path>
          <path
            d="M464 304a1.5 1.5 0 1 0 96 0 1.5 1.5 0 1 0-96 0zM512 768c-17.664 0-32-14.304-32-32V448c0-17.664 14.336-32 32-32s32 14.336 32 32v288c0 17.696-14.336 32-32 32z"
            p-id="10308"></path>
        </svg>
      </div>
    </span>
    <transition name="fade-in">
      <div ref="content" class="popover-content-wrapper" v-show="infoHover" v-popover @mouseenter="show" @mouseleave="mouseLeave">
        <slot></slot>
      </div>
    </transition>
  </div>
</template>

<style lang="stylus" scoped>
.popover {
  display: inline-block;
  position: relative;
}

.popover-content-wrapper {
  position: absolute;
  background-color: #fff;
  z-index: 601;
  border-radius: 5px;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
  transition: opacity .1s cubic-bezier(0.57, 0.85, 0.85, 0.57);
  box-sizing: border-box;
  padding: 10px;
}

.popover-reference-wrapper {
  display: inline-block;
}

.fade-in-enter-active,.fade-in-leave-active {
    transition: opacity .15s cubic-bezier(.55,0,.1,1)
}

.fade-in-enter,.fade-in-leave-active {
    opacity: 0
}

</style>

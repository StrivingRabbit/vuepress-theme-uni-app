<script setup>
import { computed } from 'vue'

const props = defineProps({ options: { type: Object, required: true } })
const hasGroupedHeader = computed(() => props.options.headers.some(header => header.group))
const primaryHeaders = computed(() => {
  if (!hasGroupedHeader.value) return props.options.headers
  return props.options.headers.reduce((headers, header, index, allHeaders) => {
    if (!header.group) {
      headers.push({ ...header, rowspan: 2 })
    } else if (allHeaders[index - 1] && allHeaders[index - 1].group === header.group) {
      headers[headers.length - 1].colspan++
    } else {
      headers.push({ title: header.group, href: header.href, colspan: 1 })
    }
    return headers
  }, [])
})
const secondaryHeaders = computed(() => props.options.headers
  .filter(header => header.group)
  .map(header => ({ ...header, title: header.subtitle || header.title })))
const displayRows = computed(() => {
  const { rows, headers, rowMetadata } = props.options
  let groupEnd = 0
  return rows.map((row, index) => {
    const meta = rowMetadata && rowMetadata[index]
    const first = index >= groupEnd
    if (first) {
      groupEnd = index + 1
      if (meta) {
        while (groupEnd < rows.length && rowMetadata[groupEnd] && rowMetadata[groupEnd].group === meta.group) groupEnd++
      }
    }
    return {
      environment: meta && meta.environment,
      cells: headers.flatMap((header, column) => {
        if (meta && header.role === 'context' && !first) return []
        let rowspan = meta && header.role === 'context' ? groupEnd - index : undefined
        if (meta && meta.sharedColumns && meta.sharedColumns.indexOf(column) !== -1) {
          const previous = index > 0 && rowMetadata[index - 1]
          if (previous && previous.group === meta.group && previous.sharedColumns && previous.sharedColumns.indexOf(column) !== -1) return []
          let end = index + 1
          while (end < groupEnd && rowMetadata[end].sharedColumns && rowMetadata[end].sharedColumns.indexOf(column) !== -1) end++
          rowspan = end - index
        }
        return [{ column, content: row[column] == null ? '' : row[column],
          rowspan }]
      })
    }
  })
})
const resolveCellContent = content => typeof content === 'string'
  ? content.replace(/~~([^~]+)~~/g, '<s>$1</s>')
  : content
</script>

<template>
  <table>
    <thead>
      <tr>
        <th v-for="(header, index) in primaryHeaders" :key="index" :colspan="header.colspan" :rowspan="header.rowspan"
          :style="header.align ? { textAlign: header.align } : ''">
          <a v-if="header.href" :href="header.href" style="color:unset;" target="_blank" rel="noopener noreferrer">{{ header.title }}</a>
          <template v-else>{{ header.title }}</template>
        </th>
      </tr>
      <tr v-if="hasGroupedHeader">
        <th v-for="(header, index) in secondaryHeaders" :key="index"
          :style="header.align ? { textAlign: header.align } : ''">
          {{ header.title }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(row, rowIndex) in displayRows" :key="rowIndex" :data-environment="row.environment">
        <td v-for="cell in row.cells" :key="cell.column" :rowspan="cell.rowspan"
          :class="{ 'compatibility-context': options.headers[cell.column].role === 'context' }"
          :style="options.headers[cell.column].align ? { textAlign: options.headers[cell.column].align } : ''">
          <span v-html="resolveCellContent(cell.content)" />
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
table {
  margin: 0;
}
.compatibility-context {
  vertical-align: middle;
}
</style>

<script setup lang="ts">
import { computed } from 'vue'
import type { SheetingPlan } from '../domain/sheeting'

const props = defineProps<{ plan: SheetingPlan; laid: Set<string> }>()

const pad = 9
const view = computed(() => {
  const xs = [props.plan.template.x, props.plan.template.x + props.plan.template.width, ...props.plan.sheets.flatMap(sheet => [sheet.x, sheet.x + sheet.width])]
  const ys = [props.plan.template.y, props.plan.template.y + props.plan.template.height, ...props.plan.sheets.flatMap(sheet => [sheet.y, sheet.y + sheet.height])]
  const left = Math.min(...xs) - pad
  const top = Math.min(...ys) - pad
  return { x: left, y: top, width: Math.max(...xs) - left + pad, height: Math.max(...ys) - top + pad }
})
const fontSize = computed(() => view.value.width / 43)
const holeRadius = computed(() => view.value.width / 110)
</script>

<template>
  <svg class="sheet-map" :viewBox="`${view.x} ${view.y} ${view.width} ${view.height}`" role="img" aria-label="纸样分张图">
    <rect class="template-range" :x="plan.template.x" :y="plan.template.y" :width="plan.template.width" :height="plan.template.height" />
    <g v-for="sheet in plan.sheets" :key="sheet.key">
      <rect class="sheet-rect" :data-laid="laid.has(sheet.key)" :x="sheet.x" :y="sheet.y" :width="sheet.width" :height="sheet.height" />
      <text class="sheet-name" :x="sheet.x + sheet.width / 2" :y="sheet.y + sheet.height / 2" :font-size="fontSize" text-anchor="middle" dominant-baseline="central">
        第{{ sheet.index }}张{{ laid.has(sheet.key) ? ' ✓已铺' : '' }}
      </text>
    </g>
    <rect v-for="(seam, index) in plan.seams" :key="'seam-' + index" class="seam-band" :x="seam.x" :y="seam.y" :width="seam.width" :height="seam.height" />
    <polyline v-for="(quad, index) in plan.outline" :key="'outline-' + index" class="panel-outline"
      :points="[...quad, quad[0]].map(point => point.join(',')).join(' ')" />
    <g v-for="sheet in plan.sheets" :key="'holes-' + sheet.key">
      <g v-for="hole in sheet.holes" :key="hole.short + '-' + sheet.index">
        <circle class="hole" :data-master="hole.master" :cx="hole.x" :cy="hole.y" :r="holeRadius" />
        <text v-if="hole.master" class="hole-name" :x="hole.x" :y="hole.y - holeRadius * 1.9" :font-size="fontSize * 0.62" text-anchor="middle">{{ hole.short }}</text>
      </g>
    </g>
  </svg>
</template>

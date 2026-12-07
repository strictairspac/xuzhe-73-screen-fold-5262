<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { evaluate } from '../domain/analysis'
import { scenarios } from '../domain/controls'
import { paper, planSheeting, type PlanSheet } from '../domain/sheeting'
import { useWorkspace, workspace } from '../store'
import PlotPanel from '../components/PlotPanel.vue'
import SheetMap from '../components/SheetMap.vue'
import MetricsStrip from '../components/MetricsStrip.vue'

const app = useWorkspace()
const error = ref('')
const current = computed(() => app.state.runs[0]?.result ?? evaluate(app.state.items, scenarios[0].values))
const sheetParameters = computed(() => app.state.runs[0]?.parameters ?? scenarios[0].values)
const plan = computed(() => planSheeting(app.state.items, sheetParameters.value))
const laidKeys = computed(() => new Set(app.state.laid.map(mark => mark.key)))
const nextSheet = computed(() => plan.value?.sheets.find(sheet => !laidKeys.value.has(sheet.key)))
const staleCount = computed(() => app.state.laid.filter(mark => !plan.value?.sheets.some(sheet => sheet.key === mark.key)).length)
const spareText = computed(() => {
  if (!plan.value) return ''
  const spare = plan.value.stock - plan.value.used
  return spare >= plan.value.reserve ? `留 ${spare} 张给下一场备用` : '本场不留备用纸'
})
const sheetMetrics = computed(() => plan.value ? [
  { label: '用纸 / 库存', value: `${plan.value.used} / ${plan.value.stock} 张`, detail: spareText.value },
  { label: '单张铺幅', value: `${plan.value.printable.width} × ${plan.value.printable.height} cm`, detail: `纸边留白 ${paper.margin} cm 不计铺幅` },
  { label: '拼缝搭边', value: `${paper.overlap} cm`, detail: '搭边内孔位两张各印一份' },
] : [])

function holeText(sheet: PlanSheet) {
  if (!sheet.holes.length) return '无孔位'
  return sheet.holes.map(hole => {
    const role = hole.master ? '打孔基准' : hole.usable ? '校对' : '纸边切断，勿用'
    return `${hole.label}(${role}，距纸边 ${hole.edge.toFixed(1)} cm)`
  }).join('；')
}
function joinText(sheet: PlanSheet) {
  if (!sheet.joins.length) return '四边无搭接'
  return sheet.joins.map(join => `${join.side}侧 ${paper.overlap} cm 搭边与第 ${join.neighbor} 张相搭`).join('；')
}
function toggle(key: string) {
  error.value = workspace.toggleLaid(key)
}
function prune() {
  error.value = workspace.pruneLaid(plan.value?.sheets.map(sheet => sheet.key) ?? [])
}
</script>

<template>
  <main>
    <section class="hero">
      <div class="hero-copy">
        <span class="hero-kicker">{{ meta.direction }}</span>
        <h1>{{ meta.title.split('·').at(-1) }}</h1><p>{{ meta.intro }}</p>
        <div class="actions"><RouterLink class="app-link" to="/workbench">{{ meta.modules[2] }} →</RouterLink><RouterLink to="/records">{{ meta.modules[1] }}</RouterLink></div>
      </div>
      <div class="hero-figure"><PlotPanel :plot="current.plot" /></div>
    </section>
    <section v-if="plan" class="panel sheeting-panel">
      <div class="actions sheeting-head">
        <h2>纸样分张</h2>
        <StatusPill :tone="nextSheet ? 'neutral' : 'good'">{{ nextSheet ? `第 ${nextSheet.index} 张待铺` : '全部铺完' }}</StatusPill>
      </div>
      <p>{{ plan.recommendation }}按实物大小 1:1 分张，孔位、轮廓与搭边以场地坐标标注。</p>
      <MetricsStrip :metrics="sheetMetrics" />
      <SheetMap :plan="plan" :laid="laidKeys" />
      <ul class="findings">
        <li v-for="sheet in plan.sheets" :key="sheet.key">
          <div>
            <h3>第 {{ sheet.index }} 张 · 原点 ({{ sheet.x.toFixed(1) }}, {{ sheet.y.toFixed(1) }}) · 指纹 {{ sheet.key }}</h3>
            <p>{{ holeText(sheet) }}。{{ joinText(sheet) }}。</p>
          </div>
          <div class="actions">
            <StatusPill :tone="laidKeys.has(sheet.key) ? 'good' : 'neutral'">{{ laidKeys.has(sheet.key) ? '已铺' : '待铺' }}</StatusPill>
            <AppButton :disabled="app.state.role === 'reader'" @click="toggle(sheet.key)">{{ laidKeys.has(sheet.key) ? '撤销已铺' : '标为已铺' }}</AppButton>
          </div>
        </li>
      </ul>
      <p class="muted">中断恢复：{{ nextSheet ? `下一张铺第 ${nextSheet.index} 张，原点 (${nextSheet.x.toFixed(1)}, ${nextSheet.y.toFixed(1)})，从未铺处继续。` : '全部纸张已铺完。' }}</p>
      <div v-if="staleCount" class="actions">
        <p class="feedback">折角或输入已改，{{ staleCount }} 条旧纸样标记的孔位、轮廓或搭边对不上当前纸样，按失效处理。</p>
        <AppButton @click="prune">清除失效标记</AppButton>
      </div>
      <p v-if="error" class="feedback" role="alert">{{ error }}</p>
    </section>
    <section v-else class="panel"><h2>纸样分张</h2><p>需要唯一的首屏、中屏和尾屏记录后才能分张打样。</p></section>
    <div class="overview-grid">
      <section class="panel"><h2>今日工作</h2><p>{{ meta.scenario }}</p><ol class="inline-list"><li v-for="step in meta.playbook.slice(0, 3)" :key="step">{{ step }}</li></ol></section>
      <section class="panel"><h2>工作区进度</h2><p>{{ app.state.items.length }} 条{{ meta.unit }} · {{ app.state.runs.length }} 份演算 · {{ app.state.handoffs.length }} 份已签发交接凭证</p>
        <RouterLink class="app-link" to="/handoff">查看{{ meta.modules[3] }}</RouterLink>
      </section>
    </div>
  </main>
</template>

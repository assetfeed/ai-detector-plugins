<script setup>
import { useApi, useStores } from '@directus/extensions-sdk'
import { inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { DetectorError } from '../../../packages/core/src/api.js'
import { createController } from '../../../packages/core/src/controller.js'
import { collectBlocks } from '../../../packages/core/src/marks.js'
import { TEXT_INTERFACES, collectLines } from './text.js'

const props = defineProps({ collection: { type: String, default: null }, primaryKey: { type: [String, Number], default: null } })

const api = useApi()
const { useFieldsStore } = useStores()
const values = inject('values', ref({}))
const preview = ref(null)
const barSlot = ref(null)
const unsaved = () => props.primaryKey === null || props.primaryKey === '+'
let controller = null
let shown = ''

/** The text now: the saved item's fields, with what is typed in the form on top. */
let saved = {}
const lines = () => collectLines(useFieldsStore().getFieldsForCollection(props.collection), { ...saved, ...values.value })

/** The preview shows the checked text in a box of its own; the form's fields are never touched. */
function renderPreview() {
    const current = lines()
    const joined = current.join('\n')

    if (joined === shown || !preview.value) return

    shown = joined
    preview.value.replaceChildren(...current.map((text) => Object.assign(document.createElement('p'), { textContent: text })))
    controller?.refresh()
}

async function request({ text }) {
    try {
        const { data } = await api.post('/ai-detector/check', { collection: props.collection, primaryKey: props.primaryKey, text })

        return data.data
    } catch (e) {
        throw new DetectorError(e?.response?.status ?? 0, e?.response?.data?.error?.message || e?.response?.data?.errors?.[0]?.message)
    }
}

onMounted(async () => {
    if (unsaved()) return

    try {
        const fields = useFieldsStore().getFieldsForCollection(props.collection).filter((f) => TEXT_INTERFACES.includes(f.meta?.interface)).map((f) => f.field)
        const { data } = await api.get(`/items/${props.collection}/${props.primaryKey}`, { params: { fields } })

        saved = data.data ?? {}
    } catch {}

    controller = createController({
        source: 'directus-ai-detector',
        options: { request },
        root: () => preview.value,
        blocks: () => {
            renderPreview()

            return collectBlocks(preview.value)
        },
        placeBar: (bar) => barSlot.value?.append(bar),
    })
    renderPreview()
})

watch(values, renderPreview, { deep: true })
onBeforeUnmount(() => controller?.destroy())
</script>

<template>
    <div class="aid-directus">
        <p v-if="unsaved()" class="aid-directus__hint">Save the item once, then check its text here.</p>
        <template v-else>
            <div ref="barSlot" />
            <div ref="preview" class="aid-directus__preview" />
        </template>
    </div>
</template>

<style scoped>
.aid-directus { color: var(--theme--foreground); font-family: var(--theme--fonts--sans--font-family); }
.aid-directus__hint { color: var(--theme--foreground-subdued); }
.aid-directus__preview { position: relative; margin-top: 8px; padding: 12px 16px; border: var(--theme--border-width) solid var(--theme--form--field--input--border-color); border-radius: var(--theme--border-radius); max-height: 480px; overflow: auto; line-height: 1.6; }
.aid-directus__preview :deep(p) { margin: 0 0 0.8em; }
</style>

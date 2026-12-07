import { defineInterface } from '@directus/extensions-sdk'
import Interface from './interface.vue'

export default defineInterface({
    id: 'ai-detector',
    name: 'AI detector',
    description: 'A button that checks the text fields of this item for AI writing.',
    icon: 'fact_check',
    component: Interface,
    hideLabel: true,
    hideLoader: true,
    autoKey: true,
    types: ['alias'],
    localTypes: ['presentation'],
    group: 'presentation',
    options: [],
})

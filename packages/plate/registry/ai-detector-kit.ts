'use client'

// Plate kit for the AssetFeed AI detector. Add it to your plugins: usePlateEditor({ plugins: [...EditorKit, ...AiDetectorKit] }).
// For a staff-only editor you can set apiKey here; on a public page set endpoint to a route on your server that adds the key.
import { AiDetectorPlugin } from '@/lib/assetfeed-ai-detector'

export const AiDetectorKit = [
    AiDetectorPlugin.configure({
        options: {
            endpoint: '/api/ai-check',
        },
    }),
]

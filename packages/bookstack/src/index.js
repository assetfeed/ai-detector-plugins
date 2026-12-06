/**
 * The AI detector bar on a BookStack page. It reads the text from the page as shown, posts it to the theme's route (which adds
 * the API key on the server) and draws the marks beside the content. The page and its revisions are never changed.
 */

import { DetectorError } from '@assetfeed/ai-detector-core/api.js'
import { createController } from '@assetfeed/ai-detector-core/controller.js'
import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'

const TITLE = 'bkmrk-page-title'

/** The lines of the page's text: the page title is not part of it. */
export const pageBlocks = (root) => collectBlocks(root).filter((block) => block.el.id !== TITLE)

/** The check as a POST to the theme's route, with BookStack's CSRF token. Resolves with the API's data object. */
export function makeRequest({ endpoint, token, fetchFn = fetch }) {
    return async ({ text }) => {
        let response

        try {
            response = await fetchFn(endpoint, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': token },
                body: JSON.stringify({ text }),
            })
        } catch (e) {
            throw new DetectorError(0, 'Could not reach the AI detector.')
        }

        const body = await response.json().catch(() => null)

        if (!response.ok || !body?.success) {
            throw new DetectorError(response.status, body?.error?.message || body?.message)
        }

        return body.data
    }
}

export function init(doc, script) {
    const root = doc.querySelector('.page-content')
    const endpoint = script?.dataset?.endpoint

    if (!root || !endpoint) {
        return null
    }

    return createController({
        source: 'bookstack-ai-detector',
        options: { request: makeRequest({ endpoint, token: doc.querySelector('meta[name="token"]')?.content ?? '' }) },
        root: () => root,
        blocks: () => pageBlocks(root),
        placeBar: (bar) => root.after(bar),
    })
}

if (typeof document !== 'undefined' && document.currentScript) {
    const script = document.currentScript

    // The script sits inside the page content, so wait until the page is parsed.
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => init(document, script))
    } else {
        init(document, script)
    }
}

/**
 * Moodle adapter for the AI detector in TinyMCE. The editor behaviour is the plugin of packages/tinymce, unchanged; this module
 * registers it with Moodle's Tiny loader, puts the buttons in the toolbar and sends the text through core/ajax to the
 * tiny_aidetector_check_text web service, which adds the API key on the server.
 */

import { call } from 'core/ajax'
import { getTinyMCE } from 'editor_tiny/loader'
import { getContextId } from 'editor_tiny/options'
import { addToolbarButton, getPluginMetadata } from 'editor_tiny/utils'
import { DetectorError } from '@assetfeed/ai-detector-core/api.js'
import plugin from '../../tinymce/src/index.js'

const component = 'tiny_aidetector'
const name = `${component}/plugin`
const METHOD = 'tiny_aidetector_check_text'

/** The answer of the web service: { error, message, json }. A failure carries a fixed message from the server. */
export const makeRequest = (editor, ajax = call) => async ({ text }) => {
    let answer

    try {
        answer = await ajax([{ methodname: METHOD, args: { contextid: getContextId(editor), text } }], true, true, true)[0]
    } catch (e) {
        // A Moodle exception (no capability, expired session): its text is not shown.
        throw new DetectorError(403, 'You are not allowed to check texts here, or your session has expired.')
    }

    if (answer.error) {
        throw new DetectorError(answer.error, answer.message)
    }

    return JSON.parse(answer.json)
}

export const configure = (instanceConfig) => ({
    toolbar: addToolbarButton(addToolbarButton(instanceConfig.toolbar, 'content', 'aidetector'), 'content', 'aidetectormarks'),
})

const load = async () => {
    const [tinyMCE, metadata] = await Promise.all([getTinyMCE(), getPluginMetadata(component, name)])

    tinyMCE.PluginManager.add(name, (editor) => {
        plugin(editor)
        editor.options.set('aidetector_request', makeRequest(editor))

        return metadata
    })

    return [name, { configure }]
}

export default load()

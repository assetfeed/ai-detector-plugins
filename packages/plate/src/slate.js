/**
 * AI writing check for plain Slate (slate-react), by AssetFeed (https://assetfeed.com/ai-content-detector).
 *
 *   useEffect(() => {
 *       const detector = attachAiDetector(editor, { endpoint: '/my-proxy/ai-check' })
 *       return () => detector.destroy()
 *   }, [editor])
 */
export { DEFAULT_ENDPOINT } from '@assetfeed/ai-detector-core/controller.js'
export { attachAiDetector } from './attach.js'

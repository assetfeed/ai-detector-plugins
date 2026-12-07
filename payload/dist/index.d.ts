import type { PayloadRequest, Plugin } from 'payload'

export interface AiDetectorOptions {
  /** Slugs of the collections that get the "Check for AI writing" box. */
  collections: string[]
  /** Who may run a check. Default: update access on a saved document. A request without an id is refused unless this allows it. */
  access?: (args: { req: PayloadRequest; collection: string; id?: string | number }) => boolean | Promise<boolean>
  /** Checks per user per minute (in memory, per process). Default 10. */
  rateLimit?: number
  /** Only for tests: a stub of the detector. https, or http on localhost. */
  endpoint?: string
}

export declare const aiDetectorPlugin: (options: AiDetectorOptions) => Plugin

import type { Plugin } from 'payload'

export interface AiDetectorOptions {
  /** Slugs of the collections that get the "Check for AI writing" box. */
  collections: string[]
  /** Only for tests: a stub of the detector. https, or http on localhost. */
  endpoint?: string
}

export declare const aiDetectorPlugin: (options: AiDetectorOptions) => Plugin

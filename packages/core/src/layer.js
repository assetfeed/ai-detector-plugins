/**
 * The layer the AI marks are drawn into, behind the text. The text is never touched: the caret, undo and paste stay as they
 * are, and nothing reaches getContent(), the undo levels or the saved HTML. Three kinds of shapes, redrawn once per frame after
 * a change of the text or the marks, on resize and on font load:
 * - a side bar per group (neighbouring blocks of one window): a 4px pill on one vertical line left of the text whatever the
 *   block's indent, 2px shorter at both ends so neighbouring windows read apart (<i>);
 * - a tint behind each line of a strong passage (human windows and AI windows from STRONG_AI_SCORE), one rounded box per
 *   visual line from the block's Range.getClientRects() (<b>);
 * - a thin underline under each line of the window under the mouse (<u>).
 * A mouse resting on a marked block for 300ms opens the hover card (onCard); any key, scroll or press closes it.
 *
 * The layer is a child of the iframe's <html> next to <body>, which the editor never serialises. The text sits at z-index 1:
 * the tints go under it, the bars and underlines over it.
 */

import { MAX_DRAWN } from './flags.js'
import { flagCard, innerBlock, isTinted, markCard } from './marks.js'

// The colours of the marks (orange AI, amber unsure, green human), light and dark.
const PALETTE = {
    light: {
        ai: { accent: 'oklch(64.6% 0.222 41.116)', bar: 'color-mix(in oklab, oklch(70.5% 0.213 47.604) 85%, #fff)', tint: 'color-mix(in srgb, oklch(64.6% 0.222 41.116) 15%, transparent)' },
        unsure: { accent: 'oklch(82.8% 0.189 84.429)', bar: 'oklch(87.9% 0.169 91.605)', tint: 'color-mix(in srgb, oklch(82.8% 0.189 84.429) 22%, transparent)' },
        human: { accent: 'oklch(62.7% 0.194 149.214)', bar: 'color-mix(in oklab, oklch(72.3% 0.219 149.579) 75%, #fff)', tint: 'color-mix(in srgb, oklch(72.3% 0.219 149.579) 12%, transparent)' },
        flag: { accent: 'oklch(57.7% 0.245 27.325)', tint: 'color-mix(in srgb, oklch(57.7% 0.245 27.325) 14%, transparent)' },
    },
    dark: {
        ai: { accent: 'oklch(75% 0.183 55.934)', bar: 'color-mix(in oklab, oklch(75% 0.183 55.934) 85%, transparent)', tint: 'color-mix(in srgb, oklch(75% 0.183 55.934) 17%, transparent)' },
        unsure: { accent: 'oklch(82.8% 0.189 84.429)', bar: 'color-mix(in oklab, oklch(87.9% 0.169 91.605) 80%, transparent)', tint: 'color-mix(in srgb, oklch(82.8% 0.189 84.429) 16%, transparent)' },
        human: { accent: 'oklch(79.2% 0.209 151.711)', bar: 'color-mix(in oklab, oklch(79.2% 0.209 151.711) 80%, transparent)', tint: 'color-mix(in srgb, oklch(79.2% 0.209 151.711) 13%, transparent)' },
        flag: { accent: 'oklch(70.4% 0.191 22.216)', tint: 'color-mix(in srgb, oklch(70.4% 0.191 22.216) 20%, transparent)' },
    },
}

/** The layer's rules, in the editor's iframe. */
export function layerCss(dark) {
    const s = '.aid-marks'
    const p = dark ? PALETTE.dark : PALETTE.light

    return `
${s} { position: absolute; top: 0; left: 0; width: 0; height: 0; pointer-events: none; }
${s} > * { position: absolute; display: block; margin: 0; padding: 0; }
${s} > b { z-index: 0; border-radius: 4px; }
${s} > i { z-index: 2; width: 4px; border-radius: 999px; }
${s} > u { z-index: 2; height: 1.5px; border-radius: 1px; text-decoration: none; }
${s} > s { z-index: 3; text-decoration: none; }
${s} > s[data-zero] { width: 2px; border-radius: 1px; background: ${p.flag.accent}; }
${s} > s[data-zero]::before { content: ''; position: absolute; top: -3px; left: -2px; width: 6px; height: 6px; border-radius: 50%; background: ${p.flag.accent}; }
${s} > s[data-box] { border-radius: 3px; background: ${p.flag.tint}; box-shadow: inset 0 0 0 1px ${p.flag.accent}; }
${s} > s[data-box][data-kind="homoglyph"] { box-shadow: inset 0 -2px 0 ${p.flag.accent}; }` + ['ai', 'unsure', 'human'].map((kind) => `
${s} > i[data-kind="${kind}"] { background: ${p[kind].bar}; }
${s} > b[data-kind="${kind}"] { background: ${p[kind].tint}; }
${s} > u[data-kind="${kind}"] { background: ${p[kind].accent}; }`).join('')
}

/**
 * One box per visual line from a range's client rects: a line split by inline formatting (bold, a link) gives several rects
 * that overlap vertically; they are joined into one. Empty rects (collapsed spaces, a <br>) are dropped.
 */
export function mergeLineRects(rects) {
    const list = Array.from(rects)
        .filter((r) => r.right - r.left >= 1 && r.bottom - r.top >= 1)
        .map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom }))
        .sort((a, b) => a.top - b.top || a.left - b.left)
    const out = []

    for (const r of list) {
        const line = out.find((l) => Math.min(l.bottom, r.bottom) - Math.max(l.top, r.top) > Math.min(l.bottom - l.top, r.bottom - r.top) / 2)

        if (!line) {
            out.push(r)
            continue
        }

        line.left = Math.min(line.left, r.left)
        line.right = Math.max(line.right, r.right)
        line.top = Math.min(line.top, r.top)
        line.bottom = Math.max(line.bottom, r.bottom)
    }

    return out
}

const CARD_WIDTH = 224
const FLAG_CARD_WIDTH = 272
const CARD_HEIGHT = 96
const CARD_GAP = 8
const px = (n) => `${n.toFixed(1)}px`

export class MarkPainter {
    /**
     * @param {object} o
     * @param {Element} o.root  the element holding the marked blocks; gets the pointer (an editor's body, the article)
     * @param {Element} o.layer  the absolutely positioned layer behind the root
     * @param {() => {dx: number, dy: number, barX: number}} o.place  client coordinates of the root's window to the layer's, and the bars' x
     * @param {() => {x: number, y: number}} [o.offset]  where the root's window sits in the page (an iframe's box)
     * @param {(card: object|null) => void} [o.onCard]  the hover card to show, in page coordinates, or null
     * @param {(text: string, ...args: any[]) => string} [o.t]  the editor's translate
     */
    constructor({ root, layer, place, offset, onCard, t }) {
        this.root = root
        this.layer = layer
        this.place = place
        this.offset = offset || (() => ({ x: 0, y: 0 }))
        this.onCard = onCard || (() => {})
        this.t = t || ((text) => text)
        this.doc = root.ownerDocument
        this.win = this.doc.defaultView
        this.marks = []
        this.windows = []
        this.view = 'highlight'
        this.markOf = new Map()
        this.flags = []
        this.flagBoxes = []
        this.hoverFlag = null
        this.revealed = -1
        this.revealTimer = null
        this.hoverWindow = -1
        this.hoverEl = null
        this.hoverTimer = null
        this.cardOpen = false
        this.pointer = { x: 0, y: 0 }
        this.frame = 0
        this.fine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null

        this.schedule = this.schedule.bind(this)
        this.closeCard = this.closeCard.bind(this)
        this.endHover = this.endHover.bind(this)
        this.onMove = this.onMove.bind(this)

        // In an editor's iframe the pointer is followed over the whole page, margins included, so crossing the body's
        // margin or the gap between two paragraphs does not end the hover.
        this.area = root.tagName === 'BODY' ? this.doc.documentElement : root
        this.area.addEventListener('pointermove', this.onMove)
        this.area.addEventListener('pointerleave', this.endHover)
        this.area.addEventListener('pointerdown', this.closeCard)
        root.addEventListener('input', this.closeCard)
        this.listen(true)

        const Observer = this.win.ResizeObserver || window.ResizeObserver
        this.resize = Observer ? new Observer(this.schedule) : null
        this.resize?.observe(root)
        // An editable element that scrolls itself moves its text under the layer: the marks are drawn again.
        root.addEventListener('scroll', this.schedule, { passive: true })
    }

    listen(on) {
        const method = on ? 'addEventListener' : 'removeEventListener'
        const wins = this.win === window ? [window] : [this.win, window]

        for (const win of wins) {
            win[method]('keydown', this.closeCard, true)
            win[method]('scroll', this.closeCard, { capture: true, passive: true })
            win[method]('resize', this.schedule)
        }
        // The line boxes move when a web font replaces the fallback.
        this.doc.fonts?.[method]?.('loadingdone', this.schedule)
    }

    /**
     * marks: [{ el, kind, window, index }] in document order; windows: the stored answer's windows; view: highlight | bars | off;
     * flags: the hidden characters and look-alike letters of scanFlags(), drawn in every view but off.
     */
    update({ marks, windows, view, flags }) {
        this.marks = marks || []
        this.windows = windows || []
        this.view = view || 'highlight'
        this.flags = flags || []
        this.markOf = new Map(this.marks.map((mark) => [mark.el, mark]))

        if (this.view === 'off' || (this.hoverEl && !this.markOf.has(this.hoverEl))) {
            this.endHover()
        }

        if (this.view === 'off' || (this.hoverFlag && !this.flags.includes(this.hoverFlag))) {
            this.hoverFlag = null
            this.closeCard()
        }

        this.schedule()
    }

    schedule() {
        if (this.frame || !this.win) {
            return
        }

        this.frame = this.win.requestAnimationFrame(() => {
            this.frame = 0
            this.draw()
        })
    }

    /** A root that scrolls inside its own box cuts the marks off at that box, as it cuts its text. */
    clip(dx, dy) {
        const scrolls = this.root.tagName !== 'BODY' && /auto|scroll/.test(this.win.getComputedStyle(this.root).overflowY)
        const r = this.root.getBoundingClientRect()
        const [l, t, rt, b] = [r.left + dx, r.top + dy, r.right + dx, r.bottom + dy].map(px)

        this.layer.style.clipPath = scrolls ? `polygon(${l} ${t}, ${rt} ${t}, ${rt} ${b}, ${l} ${b})` : ''
    }

    ownLineBoxes(el) {
        const range = this.doc.createRange()

        range.selectNodeContents(el)

        const inner = innerBlock(el)

        if (inner) {
            range.setEndBefore(inner)
        }

        return mergeLineRects(range.getClientRects())
    }

    /** The client rects of a flag's character, or none when the text moved on since the scan. */
    flagRects(flag) {
        const { node, offset, length } = flag

        if (!node.isConnected || offset + length > node.data.length || node.data.codePointAt(offset) !== flag.cp) {
            return []
        }

        const range = this.doc.createRange()

        range.setStart(node, offset)
        range.setEnd(node, offset + length)

        return Array.from(range.getClientRects()).filter((r) => r.bottom - r.top >= 1)
    }

    /** The shapes of the hidden characters and look-alikes; fills flagBoxes for the pointer and the card. */
    drawFlags(out, dx, dy) {
        const boxes = []
        let drawn = 0
        let last = null

        for (const flag of this.flags) {
            if (drawn >= MAX_DRAWN) {
                break
            }

            for (const r of this.flagRects(flag)) {
                const zero = r.right - r.left < 1
                // In the layer's coordinates, so they stay true when the page scrolls without a redraw.
                const box = { flag, left: r.left + dx, top: r.top + dy, right: r.right + dx, bottom: r.bottom + dy }

                boxes.push(box)

                // Zero width characters side by side (a run of tag characters) get one caret.
                if (zero && last && Math.abs(last.left - box.left) < 1 && Math.abs(last.top - box.top) < 1) {
                    continue
                }

                last = zero ? box : null
                drawn++
                out.push(zero
                    ? `<s data-zero data-kind="${flag.kind}" style="left:${px(r.left + dx - 1)};top:${px(r.top + dy)};height:${px(Math.max(r.bottom - r.top, 8))}"></s>`
                    : `<s data-box data-kind="${flag.kind}" style="left:${px(r.left + dx - 1)};top:${px(r.top + dy)};width:${px(r.right - r.left + 2)};height:${px(r.bottom - r.top)}"></s>`)
            }
        }

        this.flagBoxes = boxes
    }

    draw() {
        const out = []

        this.flagBoxes = []

        if (this.view !== 'off' && this.flags.length > 0 && this.root.isConnected) {
            const { dx, dy } = this.place()

            this.clip(dx, dy)
            this.drawFlags(out, dx, dy)
        }

        if (this.view !== 'off' && this.marks.length > 0 && this.root.isConnected) {
            const { dx, dy, barX } = this.place()

            this.clip(dx, dy)
            const tints = this.view === 'highlight'
            let group = null
            const flush = () => {
                if (group && group.bottom - group.top > 6) {
                    out.push(`<i data-kind="${group.kind}" style="left:${px(barX)};top:${px(group.top + 2)};height:${px(group.bottom - group.top - 4)}"></i>`)
                }
                group = null
            }

            for (const { el, kind, window: wi, index } of this.marks) {
                if (!el.isConnected) {
                    continue
                }

                const box = el.getBoundingClientRect()
                const inner = innerBlock(el)
                const bottom = inner ? inner.getBoundingClientRect().top : box.bottom

                if (bottom - box.top <= 0) {
                    continue
                }

                if (group && group.window === wi && group.index === index - 1) {
                    group.bottom = bottom + dy
                    group.index = index
                } else {
                    flush()
                    group = { kind, window: wi, index, top: box.top + dy, bottom: bottom + dy }
                }

                const tinted = tints && isTinted(kind, this.windows[wi]?.score)
                const hovered = wi === this.hoverWindow

                if (!tinted && !hovered) {
                    continue
                }

                for (const line of this.ownLineBoxes(el)) {
                    if (tinted) {
                        out.push(`<b data-kind="${kind}" style="left:${px(line.left + dx - 3)};top:${px(line.top + dy - 1)};width:${px(line.right - line.left + 6)};height:${px(line.bottom - line.top + 2)}"></b>`)
                    }
                    if (hovered) {
                        out.push(`<u data-kind="${kind}" style="left:${px(line.left + dx)};top:${px(line.bottom + dy + 1)};width:${px(line.right - line.left)}"></u>`)
                    }
                }
            }

            flush()
        }

        this.layer.innerHTML = out.join('')
    }

    markAt(target) {
        for (let node = target; node && node !== this.root; node = node.parentNode) {
            const mark = this.markOf.get(node)

            if (mark) {
                return mark
            }
        }

        return null
    }

    /**
     * The mark at a height of the page, for a pointer that is not over a marked block: in the margin beside one, or in the gap
     * between two neighbouring blocks of one window (the gap belongs to the window, so its underline does not blink off and on
     * as the pointer moves from one paragraph to the next).
     */
    markAtY(y) {
        let previous = null

        for (const mark of this.marks) {
            if (!mark.el.isConnected) {
                continue
            }

            const box = mark.el.getBoundingClientRect()

            if (y >= box.top && y <= box.bottom) {
                return mark
            }

            if (previous && y > previous.bottom && y < box.top) {
                return previous.mark.window === mark.window && previous.mark.index === mark.index - 1 ? previous.mark : null
            }

            previous = { mark, bottom: box.bottom }
        }

        return null
    }

    onMove(event) {
        if (event.pointerType !== 'mouse' || event.buttons !== 0 || this.view === 'off' || (this.fine && !this.fine.matches)) {
            this.endHover()
            return
        }

        this.pointer = { x: event.clientX, y: event.clientY }

        // A hidden character or a look-alike letter under the pointer: its own card, and the marked passage stays quiet.
        const hit = this.flagAt(event.clientX, event.clientY)

        if (hit?.flag !== this.hoverFlag) {
            this.hoverFlag = hit?.flag ?? null
            this.closeCard()

            if (hit) {
                this.hoverTimer = setTimeout(() => this.openFlagCard(hit), 250)
            }
        }

        if (hit) {
            return
        }

        const mark = this.markAt(event.target) ?? this.markAtY(event.clientY)

        // Off a marked block (a gap, a margin, a short unmarked line) the window under the pointer stays as it was: the
        // underline changes only when the pointer reaches a block of another window, and goes when it leaves the editor.
        if (!mark) {
            clearTimeout(this.hoverTimer)
            this.hoverTimer = null

            return
        }

        const next = mark.window

        if (next !== this.hoverWindow) {
            this.hoverWindow = next
            this.closeCard()
            this.schedule()
        }

        this.hoverEl = mark.el

        if (this.cardOpen) {
            return
        }

        clearTimeout(this.hoverTimer)
        this.hoverTimer = setTimeout(() => this.openCard(), 300)
    }

    closeCard() {
        clearTimeout(this.hoverTimer)
        this.hoverTimer = null

        if (this.cardOpen) {
            this.cardOpen = false
            this.onCard(null)
        }
    }

    endHover() {
        this.closeCard()
        this.hoverEl = null
        this.hoverFlag = null

        if (this.hoverWindow !== -1) {
            this.hoverWindow = -1
            this.schedule()
        }
    }

    // The caret in page coordinates, if it is in the root: the card does not cover it.
    caretBox(off) {
        const selection = this.win.getSelection?.()

        if (!selection || !selection.rangeCount || !this.root.contains(selection.anchorNode)) {
            return null
        }

        const range = selection.getRangeAt(0)
        const box = range.getClientRects()[0] ?? range.getBoundingClientRect()

        return box.width === 0 && box.height === 0 ? null : { top: box.top + off.y, bottom: box.bottom + off.y }
    }

    /** Where a card goes for a line (page coordinates): above it unless there is no room, out of the caret's way. */
    cardSpot(found, width = CARD_WIDTH) {
        const off = this.offset()
        const line = { top: found.top + off.y, bottom: found.bottom + off.y }
        const roomAbove = line.top - CARD_GAP - CARD_HEIGHT >= 8
        const roomBelow = line.bottom + CARD_GAP + CARD_HEIGHT <= window.innerHeight - 8
        let above = roomAbove || !roomBelow
        const caret = this.caretBox(off)

        if (caret) {
            const coversAbove = caret.bottom > line.top - CARD_GAP - CARD_HEIGHT && caret.top < line.top
            const coversBelow = caret.top < line.bottom + CARD_GAP + CARD_HEIGHT && caret.bottom > line.bottom

            if (above && coversAbove && roomBelow) {
                above = false
            } else if (!above && coversBelow && roomAbove) {
                above = true
            }
        }

        const left = Math.min(Math.max(this.pointer.x + off.x - 28, 8), window.innerWidth - width - 8)

        return { left, top: above ? line.top - CARD_GAP : line.bottom + CARD_GAP, above }
    }

    /** The drawn box of a flag under a point of the root's window; a caret is narrow, so it is a few pixels wider to hit. */
    flagAt(x, y) {
        if (this.flagBoxes.length === 0) {
            return null
        }

        const { dx, dy } = this.place()

        for (let i = this.flagBoxes.length - 1; i >= 0; i--) {
            const b = this.flagBoxes[i]

            if (x + dx >= b.left - 4 && x + dx <= b.right + 4 && y + dy >= b.top - 1 && y + dy <= b.bottom + 1) {
                return b
            }
        }

        return null
    }

    /** A flag's box in the root window's client coordinates now. */
    clientBox(box) {
        const { dx, dy } = this.place()

        return { left: box.left - dx, top: box.top - dy, right: box.right - dx, bottom: box.bottom - dy }
    }

    openFlagCard(box) {
        this.hoverTimer = null

        if (!box.flag.node.isConnected || this.view === 'off') {
            return
        }

        this.cardOpen = true
        this.onCard({ ...flagCard(box.flag, this.t), ...this.cardSpot(this.clientBox(box), FLAG_CARD_WIDTH) })
    }

    /** Brings the next hidden character or look-alike letter into view and shows its card (the first one the first time). */
    reveal() {
        const live = this.flags.filter((flag) => flag.node.isConnected)

        if (live.length === 0) {
            return
        }

        this.revealed = (this.revealed + 1) % live.length

        const flag = live[this.revealed]

        flag.node.parentElement?.scrollIntoView?.({ block: 'center', inline: 'nearest' })
        clearTimeout(this.revealTimer)
        // The scroll closes cards, so the card opens once the page has settled.
        this.revealTimer = setTimeout(() => {
            this.schedule()
            this.win.requestAnimationFrame(() => {
                const box = this.flagBoxes.find((b) => b.flag === flag)

                if (box) {
                    const c = this.clientBox(box)

                    this.pointer = { x: (c.left + c.right) / 2, y: (c.top + c.bottom) / 2 }
                    this.hoverFlag = flag
                    this.openFlagCard(box)
                }
            })
        }, 160)
    }

    openCard() {
        this.hoverTimer = null

        const mark = this.hoverEl ? this.markOf.get(this.hoverEl) : null
        const win = mark ? this.windows[mark.window] : null

        if (!mark || !win || !mark.el.isConnected) {
            return
        }

        const lines = this.ownLineBoxes(mark.el)
        const found = lines.find((l) => this.pointer.y >= l.top - 4 && this.pointer.y <= l.bottom + 4) ?? lines[0]

        if (!found) {
            return
        }

        this.cardOpen = true
        this.onCard({ ...markCard(mark.kind, win, this.t), ...this.cardSpot(found) })
    }

    destroy() {
        clearTimeout(this.revealTimer)
        this.closeCard()
        this.area.removeEventListener('pointermove', this.onMove)
        this.area.removeEventListener('pointerleave', this.endHover)
        this.area.removeEventListener('pointerdown', this.closeCard)
        this.root.removeEventListener('input', this.closeCard)
        this.root.removeEventListener('scroll', this.schedule)
        this.listen(false)
        this.resize?.disconnect()

        if (this.frame) {
            this.win?.cancelAnimationFrame(this.frame)
            this.frame = 0
        }

        this.layer.innerHTML = ''
    }
}

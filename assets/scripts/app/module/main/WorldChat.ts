import {uiCopy,formatCopy} from "../pve/ModuTables"
import PlayerManager from "../../manager/PlayerManager"
import ChatSession, { ChatMessage } from "./ChatSession"

const ink = "#FFF9D8", jade = "moonTab", paper = "moonTab"

function box(parent: cc.Node, name: string, x: number, y: number, w: number, h: number, fill?: string) {
    const node = new cc.Node(name)
    parent.addChild(node)
    node.setPosition(x, y)
    node.setContentSize(w, h)
    if (fill) {
        const sprite = node.addComponent(cc.Sprite)
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM
        sprite.type = cc.Sprite.Type.SLICED
        cc.resources.load("inkStage/" + fill, cc.SpriteFrame, (err, frame) => {
            if (!err && cc.isValid(sprite)) sprite.spriteFrame = frame as cc.SpriteFrame
        })
    }
    return node
}

function label(parent: cc.Node, text: string, x: number, y: number, w: number, size: number, color = ink) {
    const node = box(parent, "label", x, y, w, size + 10)
    node.color = new cc.Color().fromHEX(color)
    const l = node.addComponent(cc.Label)
    l.fontFamily = "Kaiti SC, KaiTi, serif"
    l.fontSize = size
    l.lineHeight = size + 6
    l.overflow = cc.Label.Overflow.SHRINK
    node.setContentSize(w, size + 12)
    l.enableWrapText = false
    l.horizontalAlign = cc.Label.HorizontalAlign.CENTER
    l.verticalAlign = cc.Label.VerticalAlign.CENTER
    l.string = text
    return l
}

function button(parent: cc.Node, text: string, x: number, y: number, w: number, action: () => void, fill = jade) {
    const node = box(parent, text, x, y, w, 58, fill)
    node.addComponent(cc.Button)
    node.on("click", action)
    const title = label(node, text, 0, 0, w - 12, 28)
    title.enableBold = true
    return title
}

function timestamp(time: number) {
    const d = new Date(time)
    const pad = (n: number) => ("0" + n).slice(-2)
    return (d.getMonth() + 1) + "/" + d.getDate() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes())
}

export default class WorldChat {
    private chat = new ChatSession(() => this.render())
    private badge: cc.Label
    private preview: cc.Label
    private compact = false
    private empty: cc.Node
    private panel: cc.Node
    private status: cc.Label
    private older: cc.Label
    private retry: cc.Label
    private latest: cc.Label
    private submit: cc.Label
    private input: cc.EditBox
    private scroll: cc.ScrollView
    private rows = new Map<string, cc.Node>()
    private first = ""
    private last = ""

    constructor(private root: cc.Node) {
        const strip = root.getChildByName("chatPanel")
        const entry = box(strip, uiCopy.WorldChat.create, 0, 0, strip.width, strip.height)
        entry.addComponent(cc.Button)
        entry.on("click", () => this.open())
        this.compact = strip.width < 220
        this.preview = this.compact ? label(entry, uiCopy.WorldChat.chat, 0, -27, 96, 27, "#172341")
            : label(entry, "", 42, 0, strip.width - 188, 26)
        if (!this.compact) this.preview.horizontalAlign = cc.Label.HorizontalAlign.LEFT
        this.badge = label(box(entry, "unread", this.compact ? 27 : -180, 31, 53, 36, "confirm"), "", 0, 0, 46, 22, "#FFFFFF")
        this.chat.connect()
    }

    stop() { this.chat.stop() }

    private open() {
        if (!this.panel) this.createPanel()
        this.panel.active = true
        this.chat.opened = true
        this.bottom()
        this.render()
    }

    private createPanel() {
        const mask = this.panel = box(this.root, "WorldChat", 0, 0, 5000, 5000)
        mask.addComponent(cc.BlockInputEvents)
        const shade = mask.addComponent(cc.Graphics)
        shade.fillColor = cc.color(8, 19, 18, 190)
        shade.rect(-2500, -2500, 5000, 5000)
        shade.fill()
        const panel = box(mask, "panel", 0, 0, 1000, 672, paper)
        this.empty = box(panel, "empty", 0, -18, 613, 212, "boat")
        this.empty.opacity = 90
        label(panel, uiCopy.WorldChat.create, -385, 286, 185, 38).enableBold = true
        this.status = label(panel, "", -53, 286, 450, 24, "#FFCF84")
        this.retry = button(panel, uiCopy.WorldChat.createPanel, 245, 286, 112, () => this.chat.connect())
        button(panel, uiCopy.WorldChat.createPanel2, 412, 286, 126, () => {
            this.chat.opened = this.chat.reading = false
            mask.active = false
        }, "moonSeal")

        this.older = button(panel, uiCopy.WorldChat.createPanel3, -348, 212, 244, () => this.chat.older(), jade)
        this.latest = button(panel, uiCopy.WorldChat.createPanel4, 347, 212, 244, () => this.bottom())
        const viewport = box(panel, "viewport", 0, -27, 940, 398)
        viewport.addComponent(cc.Mask)
        const content = box(viewport, "messages", 0, 199, 940, 398)
        content.anchorY = 1
        this.scroll = viewport.addComponent(cc.ScrollView)
        this.scroll.horizontal = false
        this.scroll.elastic = false
        this.scroll.content = content
        viewport.on("scrolling", () => {
            if (!this.chat.opened) return
            this.chat.reading = this.scroll.getMaxScrollOffset().y - this.scroll.getScrollOffset().y < 12
            if (this.chat.reading) this.chat.unread = 0
            this.indicators()
        })

        const field = box(panel, "input", -95, -280, 750, 70, jade)
        const edit = box(field, "editor", 0, 0, 720, 58)
        this.input = edit.addComponent(cc.EditBox)
        this.input.inputMode = cc.EditBox.InputMode.SINGLE_LINE
        this.input.returnType = cc.EditBox.KeyboardReturnType.SEND
        this.input.maxLength = 401
        this.input.placeholder = uiCopy.WorldChat.createPanel5
        for (const l of [this.input.textLabel, this.input.placeholderLabel]) {
            l.fontSize = 28
            l.lineHeight = 34
            l.node.setContentSize(720, 58)
            l.node.setPosition(-360, 29)
        }
        this.input.placeholderLabel.node.color = new cc.Color().fromHEX("#94A9BD")
        this.input.textLabel.node.color = new cc.Color().fromHEX(ink)
        edit.on("editing-return", () => this.send())
        this.submit = button(panel, uiCopy.WorldChat.createPanel6, 385, -280, 170, () => this.send())
    }

    private async send() {
        const raw = this.input.string
        if (await this.chat.send(raw) && cc.isValid(this.panel)) {
            if (this.input.string === raw) this.input.string = ""
            if (this.chat.opened) this.bottom()
        }
    }

    private bottom() {
        this.chat.reading = true
        this.chat.unread = 0
        this.scroll.stopAutoScroll()
        this.scroll.scrollToBottom()
        this.indicators()
    }

    private indicators() {
        const count = this.chat.unread
        this.badge.node.parent.active = count > 0
        this.badge.string = count > 99 ? "99+" : String(count)
        if (this.latest) {
            this.latest.node.parent.active = !this.chat.reading
            this.latest.string = count ? formatCopy(uiCopy.WorldChat.indicators, count) : uiCopy.WorldChat.indicators2
        }
    }

    private render() {
        this.indicators()
        const c = this.chat
        if (!this.compact) this.refreshPreview()
        if (!c.opened) return
        this.renderPanel(c)
    }

    private refreshPreview() {
        const c = this.chat
        const latest = c.messages[c.messages.length - 1]
        const text = latest ? latest.name + "  " + latest.text.replace(/[\r\n]+/g, " ")
            : PlayerManager.isOutLine ? uiCopy.WorldChat.refreshPreview : formatCopy(uiCopy.WorldChat.refreshPreview2, c.status)
        const chars = Array.from(text)
        this.preview.string = chars.length > 18 ? chars.slice(0, 17).join("") + "…" : text
    }

    private renderPanel(c: ChatSession) {
        this.empty.active = !c.messages.length
        this.status.string = !c.online ? c.status : c.error || (c.messages.length ? c.status : uiCopy.WorldChat.renderPanel)
        this.retry.node.parent.active = !c.online && !PlayerManager.isOutLine
        this.older.node.parent.active = c.hasMore && c.online
        this.older.string = c.loading ? uiCopy.WorldChat.renderPanel2 : uiCopy.WorldChat.renderPanel3
        this.submit.string = c.sending ? uiCopy.WorldChat.renderPanel4 : uiCopy.WorldChat.createPanel6
        this.submit.node.parent.getComponent(cc.Button).interactable = c.online && !c.sending
        this.submit.node.parent.opacity = c.online && !c.sending ? 255 : 130
        const first = c.messages.length ? c.messages[0].id : ""
        const last = c.messages.length ? c.messages[c.messages.length - 1].id : ""
        if (first === this.first && last === this.last && this.rows.size === c.messages.length) return
        const offset = this.scroll.getScrollOffset().y
        const content = this.scroll.content
        const next = new Map<string, cc.Node>()
        let height = 0, added = 0
        for (const m of c.messages) {
            if (m.id === this.first) added = height
            const row = this.rows.get(m.id) || this.row(content, m)
            next.set(m.id, row)
            row.y = -height
            height += row.height
        }
        this.rows.forEach((row, id) => { if (!next.has(id)) row.destroy() })
        this.rows = next
        this.first = first
        this.last = last
        content.height = Math.max(398, height)
        if (c.reading && !added) this.bottom()
        else {
            this.scroll.stopAutoScroll()
            this.scroll.scrollToOffset(cc.v2(0, offset + added))
            c.reading = this.scroll.getMaxScrollOffset().y - this.scroll.getScrollOffset().y < 12
            this.indicators()
        }
    }

    private row(parent: cc.Node, m: ChatMessage) {
        const mine = m.uid === PlayerManager.uid
        const row = box(parent, m.id, 0, 0, 930, 0)
        const align = mine ? cc.Label.HorizontalAlign.RIGHT : cc.Label.HorizontalAlign.LEFT
        const who = (mine ? uiCopy.WorldChat.row : "") + m.name + "  #" + m.uid.slice(-6) + "    " + timestamp(m.time)
        const title = label(row, who, 0, -20, 920, 24, mine ? "#67F3DB" : "#FFD58B")
        title.horizontalAlign = align
        title.enableBold = true
        const body = label(row, m.text, 0, -39, 920, 30, mine ? "#BDFFF3" : ink)
        body.node.anchorY = 1
        body.horizontalAlign = align
        body.enableWrapText = true
        body.overflow = cc.Label.Overflow.RESIZE_HEIGHT
        // Creator 2.4.6 normally measures wrapped labels at frame end. Measure before placing the next row.
        body["_forceUpdateRenderData"]()
        row.height = body.node.height + 56
        return row
    }
}

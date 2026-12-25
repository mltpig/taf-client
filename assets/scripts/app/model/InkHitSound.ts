// One contact per rendered frame, shared by skill damage and follow-up attacks.
enum Beat { None, Light, Critical, Heavy, Pierce, Vow }
const light = ["light", "a", "e", "b", "c", "d"]
const heavy = ["heavy", "finish"]
const pierce = ["b", "c", "d", "finish"]

export default class InkHitSound {
    private clips = new Map<string, cc.AudioClip>()
    private voices: number[] = []
    private pending = Beat.None
    private last = -Infinity
    private lastHeavy = -Infinity
    private lastPierce = -Infinity
    private lastVow = -Infinity
    private row = 0
    private normal = 0
    private strong = 0
    private closed = false

    constructor () {
        cc.resources.loadDir<cc.AudioClip>("inkHit", cc.AudioClip, (err, clips) => {
            if (err || this.closed) return
            for (const clip of clips) {
                clip.addRef()
                this.clips.set(clip.name, clip)
            }
        })
        cc.game.on(cc.game.EVENT_HIDE, this.stop, this)
        if (cc.sys.isBrowser) {
            cc.game.canvas.addEventListener("touchend", this.unlock, true)
            cc.game.canvas.addEventListener("mousedown", this.unlock, true)
        }
    }

    // Resume Creator's own Web Audio context on a gesture, never on a hit.
    private get context (): AudioContext {
        return cc.sys["__audioSupport"]?.context
    }
    private unlock = () => {
        const ctx = this.context
        if (ctx && ctx.state !== "running" && ctx.resume) ctx.resume().catch(() => {})
    }

    hit (id = 0, major = false, critical = false) {
        const beat = id % 900000000 === 100022 ? Beat.Vow : id % 900000000 === 100012 ? Beat.Pierce :
            major ? Beat.Heavy : critical ? Beat.Critical : Beat.Light
        this.pending = Math.max(this.pending, beat)
    }

    tick (paused: boolean) {
        if (paused) return this.stop()
        const beat = this.pending
        if (!beat) return
        this.pending = Beat.None
        const volume = cc.audioEngine.getEffectsVolume()
        const ctx = this.context
        if (!volume || !this.clips.size || (ctx?.state && ctx.state !== "running")) return

        // Use wall time even at double speed. Never queue dropped contacts.
        const now = cc.director.getTotalTime()
        const gap = now - this.last
        let key: string
        // Keep a simultaneous basic attack from swallowing the impact. Several
        // monsters inside the same field still produce a single accent.
        if (beat === Beat.Vow) {
            if (now - this.lastVow < 100) return
            this.lastVow = this.lastHeavy = now
            key = "finish"
        } else if (gap < (beat === Beat.Pierce ? 55 : beat === Beat.Heavy ? 100 : 150)) return
        else if (beat === Beat.Pierce) {
            // 血雨万剑 shares one accent per wave across all its victims.
            if (now - this.lastPierce > 410) this.row = 0
            key = pierce[this.row++ % pierce.length]
            this.lastPierce = now
        } else if (beat === Beat.Heavy && now - this.lastHeavy >= 540) {
            // Rapid pulses of one ultimate share a single strong accent.
            key = heavy[this.strong++ % heavy.length]
            this.lastHeavy = now
        } else {
            key = light[this.normal++ % light.length]
        }
        const clip = this.clips.get("fist-" + key)
        if (!clip?.loaded) return
        if (this.voices.length >= 3) cc.audioEngine.stop(this.voices.shift())
        const gain = beat === Beat.Vow ? 1 : gap < 160 ? .68 : gap < 280 ? .82 : beat === Beat.Light ? .90 : 1
        const voice = cc.audioEngine.play(clip, false, gain * volume)
        if (voice == null || voice < 0) return
        this.last = now
        this.voices.push(voice)
        cc.audioEngine.setFinishCallback(voice, () => {
            const i = this.voices.indexOf(voice)
            if (i >= 0) this.voices.splice(i, 1)
        })
    }

    private stop () {
        this.pending = Beat.None
        this.last = this.lastHeavy = this.lastPierce = this.lastVow = -Infinity
        while (this.voices.length) cc.audioEngine.stop(this.voices.pop())
    }

    close () {
        if (this.closed) return
        this.closed = true
        this.stop()
        cc.game.off(cc.game.EVENT_HIDE, this.stop, this)
        if (cc.sys.isBrowser) {
            cc.game.canvas.removeEventListener("touchend", this.unlock, true)
            cc.game.canvas.removeEventListener("mousedown", this.unlock, true)
        }
        this.clips.forEach(clip => clip.decRef())
        this.clips.clear()
    }
}

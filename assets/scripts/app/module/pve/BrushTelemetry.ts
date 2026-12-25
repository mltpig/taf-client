// No renderer or wall clock here. Admission, first positive damage and
// confirmed death are separate events. A reused actor starts a fresh visit.
type Visit={opening:boolean,first:number}
const windowSeconds=30
export default class BrushTelemetry {
    private now=0
    private active=new Map<object,Visit>()
    private arrivals:number[]=[]
    private kills:number[]=[]
    private busy:{start:number,end:number}[]=[]
    private engaged=0
    private sample:number[]=[]
    private gain=-1
    private lastPrune=0
    private initialStrike=false
    spawn(actor:object,openingNormal:boolean){
        this.gone(actor)
        this.active.set(actor,{opening:openingNormal,first:-1})
        this.arrivals.push(this.now)
    }
    hit(actor:object){
        const v=this.active.get(actor)
        if(!v||v.first>=0)return
        v.first=this.now
        this.engaged++
    }
    gone(actor:object){
        const v=this.active.get(actor)
        if(!v)return
        if(v.first>=0)this.engaged--
        this.active.delete(actor)
    }
    killed(actor:object){
        const v=this.active.get(actor)
        if(!v)return
        this.kills.push(this.now)
        if(v.first>=0){
            if(v.opening)this.sample.push(this.now-v.first)
            if(!this.now)this.initialStrike=true
            else if(v.first===this.now)this.work(Math.max(0,this.now-.05),this.now)
        }
        this.gone(actor)
    }
    private work(start:number,end:number){
        const last=this.busy[this.busy.length-1]
        if(last&&last.end>=start)last.end=Math.max(last.end,end)
        else this.busy.push({start,end})
    }
    advance(dt:number){
        if(!(dt>0)||!Number.isFinite(dt))return
        if(this.engaged)this.work(this.now,this.now+dt)
        if(this.initialStrike){this.work(0,Math.min(.05,dt));this.initialStrike=false}
        this.now+=dt
        if(this.now-this.lastPrune>2)this.prune()
    }
    private prune(){
        this.lastPrune=this.now
        const cut=this.now-windowSeconds
        if(cut<=0)return
        while(this.arrivals.length&&this.arrivals[0]<=cut)this.arrivals.shift()
        while(this.kills.length&&this.kills[0]<=cut)this.kills.shift()
        while(this.busy.length&&this.busy[0].end<=cut)this.busy.shift()
    }
    upgrade(before:number,after:number){
        if(before>0&&after>before&&Number.isFinite(after))this.gain=after/before-1
    }
    read(){
        this.prune()
        const duration=Math.min(this.now,windowSeconds)
        const work=this.busy.reduce((total,v)=>total+v.end-Math.max(this.now-duration,v.start),0)
        const lambda=duration?this.arrivals.length/duration:-1
        const mu=work>0?this.kills.length/work:-1
        const n=this.sample.length
        const values=this.sample.slice().sort((a,b)=>a-b)
        const ttk=n?(values[n>>1]+values[(n-1)>>1])/2:-1
        return {lambda,mu,rho:lambda>=0&&mu>0?lambda/mu:-1,ttk,samples:n,upgrade:this.gain,alive:this.active.size}
    }
}

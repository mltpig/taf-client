// Exercise the same observer as the HUD without a renderer or browser clock.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const ts=require('typescript')
const source=fs.readFileSync(__dirname+'/../assets/scripts/app/module/pve/BrushTelemetry.ts','utf8')
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES5,module:ts.ModuleKind.CommonJS}}).outputText
const moduleExports={}
new Function('exports',js)(moduleExports)
const Telemetry=moduleExports.default
const approx=(actual,expected)=>assert(Math.abs(actual-expected)<1e-8,`expected ${expected}, got ${actual}`)

{
    const t=new Telemetry(),a={}
    const empty={lambda:-1,mu:-1,rho:-1,alive:0,samples:0,ttk:-1,upgrade:-1}
    t.hit(a);t.killed(a);t.gone(a)
    for(const dt of [0,-1,NaN,Infinity])t.advance(dt)
    assert.deepEqual(t.read(),empty)
    t.spawn(a,true)
    t.advance(2)
    assert.equal(t.read().mu,-1,'unengaged travel is not service time')
    t.hit(a);t.advance(.6);t.hit(a);t.advance(.7)
    assert.equal(t.read().mu,0,'engaged but no kills yet')
    assert.equal(t.read().rho,-1,'no throughput estimate yet')
    t.killed(a);t.killed(a);t.gone(a)
    const d=t.read()
    approx(d.ttk,1.3)
    approx(d.lambda,1/3.3)
    approx(d.mu,1/1.3)
    approx(d.rho,1.3/3.3)
    assert.equal(d.alive,0)
    assert.equal(d.samples,1)
    t.upgrade(100,112)
    approx(t.read().upgrade,.12)
    t.upgrade(0,20);t.upgrade(120,120);t.upgrade(10,Infinity)
    approx(t.read().upgrade,.12)
    t.upgrade(40,50)
    approx(t.read().upgrade,.25)
}
{
    // Overlapping occupations count once. Escapes add arrivals, never kills.
    const t=new Telemetry(),a={},b={},escape={}
    t.spawn(a,true);t.hit(a);t.advance(.5)
    t.spawn(b,true);t.hit(b);t.advance(.5)
    t.killed(a)
    t.spawn(escape,true);t.hit(escape);t.advance(.25)
    t.gone(escape);t.killed(escape);t.advance(.75)
    t.killed(b)
    const d=t.read()
    approx(d.lambda,3/2);approx(d.mu,2/2);approx(d.rho,1.5)
    assert.equal(d.samples,2)
    approx(d.ttk,1.25)
    t.spawn(a,false);t.hit(a);t.advance(.4);t.killed(a)
    assert.equal(t.read().samples,2,'later enemies cannot rewrite the opening TTK')
    t.spawn(b,true);t.hit(b);t.advance(.5)
    t.spawn(b,true);t.advance(2);t.hit(b);t.advance(1.3);t.killed(b)
    const result=t.read()
    approx(result.ttk,1.3)
    assert.equal(result.samples,3)
    assert.equal(result.alive,0)
    approx(result.mu,4/(2+.4+.5+1.3))
}
{
    // Two same-frame executions occupy one combat tick, even when at t=0.
    for(const offset of [0,1]){
        const t=new Telemetry()
        t.advance(offset)
        for(const a of [{},{}]){t.spawn(a,true);t.hit(a);t.killed(a)}
        t.advance(.05)
        approx(t.read().mu,2/.05)
        assert.equal(t.read().samples,2)
        assert.equal(t.read().ttk,0)
    }
}
{
    // Execution at t=0 must not truncate a longer overlapping engagement.
    const t=new Telemetry(),a={},b={}
    t.spawn(a,true);t.hit(a);t.killed(a)
    t.spawn(b,false);t.hit(b)
    t.advance(1);t.killed(b)
    approx(t.read().mu,2)
}
{
    const t=new Telemetry(),a={}
    t.advance(1)
    t.spawn(a,true);t.hit(a);t.advance(2);t.killed(a)
    t.advance(26)
    t.spawn(a,false);t.hit(a);t.advance(4);t.killed(a)
    const d=t.read()
    // The first kill is exactly 30s old. Do not count its numerator while
    // discarding its entire occupation interval from the denominator.
    approx(d.lambda,1/30)
    approx(d.mu,1/4)
    approx(d.rho,4/30)
    t.advance(28)
    approx(t.read().mu,1/2)
    assert.equal(t.read().lambda,0)
    assert.equal(t.read().rho,0)
    t.advance(3)
    const idle=t.read()
    assert.equal(idle.mu,-1)
    assert.equal(idle.rho,-1)
    assert.equal(idle.ttk,2)
    assert.equal(idle.samples,1)
}
console.log('Telemetry passed: first hit, pooled visits, median, escapes, burst load, idle gaps, 30s window and upgrades.')

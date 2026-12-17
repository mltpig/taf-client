// Run with TypeScript available via NODE_PATH, like due-client.cjs.
const fs = require('node:fs')
const ts = require('typescript')
const assert = require('node:assert/strict')
const player = {uid:'A', playerData:{name:' 玩家 '}, isOutLine:true}
const sockets = [], calls = [], timers = new Map()
let ticket = 0
const msg = (id, uid='B') => ({id:String(id), uid, name:'玩家', text:'<b>你好</b>', time:1})
class Socket {
    constructor(url) { this.url = url; sockets.push(this) }
    close() { this.closed = true }
    push(frame) { this.onmessage({data:JSON.stringify(frame)}) }
}
let response
async function request(path, body) {
    calls.push([path,body])
    if (path === 'chat/ticket') return {ticket:'+' + ++ticket}
    return response()
}
const code = ts.transpileModule(fs.readFileSync('assets/scripts/app/module/main/ChatSession.ts','utf8'),
    {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES5}}).outputText
const mod = {}
new Function('require','exports','WebSocket','setTimeout','clearTimeout',code)(
    name=>name.endsWith('PlayerManager') ? {default:player} : {apiBase:'https://game/api/v1',request},
    mod,Socket,(fn,ms)=>{timers.set(fn,ms);return fn},fn=>timers.delete(fn))
async function run() {
    const chat = new mod.default(()=>{})
    await chat.connect()
    assert.match(chat.status,/离线/)
    assert.equal(calls.length,0)
    player.isOutLine=false
    await chat.connect()
    const s=sockets[0]
    assert.equal(s.url,'wss://game/api/v1/chat/ws?ticket=%2B1')
    s.push({type:'history',list:[msg(9)],hasMore:true})
    assert.equal(chat.unread,0)
    for (const id of ['9007199254740993','9007199254740993']) s.push({type:'message',message:msg(id)})
    assert.equal(chat.unread,1)
    response=()=>({list:[msg(8),msg(9)],hasMore:false})
    await chat.older()
    assert.deepEqual(calls.at(-1),['chat/history',{beforeId:'9',limit:50}])
    assert.deepEqual(chat.messages.map(m=>m.id),['8','9','9007199254740993'])
    for(const bad of [' ','a\nb','🐱'.repeat(201)]) assert.equal(await chat.send(bad),false)
    assert.equal(calls.length,2)
    const text='🐱'.repeat(200)
    response=()=>{throw {status:429}}
    await chat.send(text)
    assert.match(chat.error,/每秒/)
    const body=calls.at(-1)[1]
    assert.equal(body.name,'玩家')
    assert.match(body.requestId,/^[\w-]{16,64}$/)
    const own=msg('9007199254740994','A')
    response=()=>({message:own})
    await chat.send(text)
    assert.deepEqual(calls.at(-1),['chat/send',body])
    s.push({type:'message',message:own})
    assert.equal(chat.messages.length,4)
    assert.equal(chat.unread,1)
    s.onerror()
    s.onclose()
    assert.deepEqual([...timers.values()],[1000])
    await [...timers.keys()][0]()
    assert.equal(sockets[1].url,'wss://game/api/v1/chat/ws?ticket=%2B2')
    sockets[1].push({type:'history',list:[own,msg('9007199254740995')],hasMore:true})
    s.push({type:'message',message:msg('9007199254740996')})
    assert.equal(chat.unread,2)
    assert.equal(chat.messages.length,2)
    chat.stop()
    sockets[1].onclose()
    assert.equal(timers.size,0)
    console.log('world-chat mock passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})

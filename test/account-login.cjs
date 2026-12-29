// A fresh identity per browser page. A prepared API fixture can supply its
// account and uid. On reload, exercise the actual prefill and session renewal.
const assert=require('node:assert/strict')
const {randomBytes}=require('node:crypto')
const sessions=new WeakMap()

function freshAccount(){
    return 'Qa0'+randomBytes(9).toString('hex')
}

async function loginPage(page,fixture){
    const previous=sessions.get(page)
    const {account,uid}=previous||fixture||{account:freshAccount()}
    await page.waitForFunction(()=>window.cc?.find?.('Canvas/lineBtn')?.activeInHierarchy&&
        window.__require&&__require('AssetManager').default.getPrefab('awardPanel'))
    const {api,x,y}=await page.evaluate(({account,reload})=>{
        function find(key,node=cc.find('Canvas')){
            if(!node?.activeInHierarchy)return
            if(node.name===key)return node
            for(const child of node.children){const hit=find(key,child);if(hit)return hit}
        }
        const field=find('accountInput')?.getComponent(cc.EditBox)
        if(!field)throw Error('Missing account input')
        if(reload){
            if(field.string!==account)throw Error('Previous account not prefilled')
        }else{
            if(field.string)throw Error('Expected an unused browser profile')
            field.string=account
        }
        const pos=find('loginBtn').convertToWorldSpaceAR(cc.v2())
        return {api:__require('CloudCommand').apiBase,x:innerWidth*pos.x/cc.winSize.width,y:innerHeight*(1-pos.y/cc.winSize.height)}
    },{account,reload:!!previous})
    assert.match(api,/^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):\d+\/api\/v1$/)
    const [response]=await Promise.all([
        page.waitForResponse(r=>r.url()===api+'/login'&&r.request().method()==='POST'),
        page.touchscreen.tap(x,y)
    ])
    assert.equal(response.status(),200,'Account login failed')
    assert.deepEqual(response.request().postDataJSON(),{account})
    const {data,status}=await response.json()
    assert.equal(status,0)
    assert.equal(data.account,account.toLowerCase())
    assert(data.uid)
    if(uid)assert.equal(data.uid,uid,'Login switched identities')
    await page.waitForFunction(()=>cc.director.getScene()?.name==='main'&&__require('RosterService').rosterReady()&&
        __require('InkEvolution').onlineJade()&&!!__require('ShanhaiService').currentStory()?.data)
    assert.equal(await page.evaluate(()=>__require('PlayerManager').default.uid),data.uid)
    sessions.set(page,{account,uid:data.uid})
    return data.uid
}

module.exports={freshAccount,loginPage}

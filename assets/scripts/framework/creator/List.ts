// Virtual list for the horizontal bars, vertical books and row-major grids
// in the shipped scenes. Keep the original prefab fields and event signature.
// Based on the list by kL <klk0@qq.com>, 2019/6/6.
import ListItem from "./ListItem"

const {ccclass, property, disallowMultiple, menu, executionOrder, requireComponent}=cc._decorator
enum Selection { NONE, SINGLE, MULT }

@ccclass
@disallowMultiple()
@menu("creator/List")
@requireComponent(cc.ScrollView)
@executionOrder(-5000)
export default class List extends cc.Component {
    @property(cc.Prefab) tmpPrefab:cc.Prefab=null
    @property(cc.Component.EventHandler) renderEvent:cc.Component.EventHandler=null
    @property(cc.Component.EventHandler) selectedEvent:cc.Component.EventHandler=null
    @property({type:cc.Enum(Selection)}) selectedMode=Selection.NONE
    @property() repeatEventSingle=false
    @property() lackSlide=false
    content:cc.Node
    scrollView:cc.ScrollView
    customCallBack:Function
    private layout:cc.Layout
    private count=0
    private current=-1
    multSelected:number[]=[]
    private pool=new cc.NodePool()
    private visible=new Map<number,cc.Node>()
    private size:cc.Size
    private columns=1
    private horizontal=false
    private adaptive=false
    private offsets:number[]=[]
    private heights=new Map<number,number>()
    private redraw=false
    private resizing=false

    onLoad(){
        this.scrollView=this.getComponent(cc.ScrollView)
        this.content=this.scrollView.content
        this.layout=this.content.getComponent(cc.Layout)
        this.layout.enabled=false
        this.horizontal=this.layout.type===cc.Layout.Type.HORIZONTAL
        const template=this.tmpPrefab.data as cc.Node
        this.size=template.getContentSize()
        this.adaptive=!!template.getComponent(ListItem)?.adaptiveSize
        this.content.removeAllChildren()
        this.node.on("scrolling",this.draw,this)
        this.node.on(cc.Node.EventType.SIZE_CHANGED,this.measure,this)
    }

    onEnable(){this.measure()}
    onDestroy(){
        this.node.targetOff(this)
        this.pool.clear()
        this.visible.clear()
    }
    get numItems(){return this.count}
    set numItems(n:number){
        if(!Number.isInteger(n)||n<0)return
        this.count=n
        this.heights.clear()
        this.redraw=true
        this.measure()
    }
    get selectedId(){return this.current}
    set selectedId(id:number){
        const item=this.visible.get(id)?.getComponent(ListItem),last=this.current>=0?this.current:null
        if(this.selectedMode===Selection.NONE)return
        if(this.selectedMode===Selection.SINGLE){
            if(!this.repeatEventSingle&&this.current===id)return
            const old=this.visible.get(this.current)?.getComponent(ListItem)
            if(old&&old!==item)old.selected=false
            if(item)item.selected=true
        }else{
            if(!item)return
            item.selected=!item.selected
            if(item.selected)this.multSelected.push(id)
            else this.multSelected.splice(this.multSelected.indexOf(id),1)
        }
        this.current=id
        if(this.selectedEvent)cc.Component.EventHandler.emitEvents([this.selectedEvent],item?.node,id,last,
            this.selectedMode===Selection.MULT?item.selected:undefined)
    }

    private measure(){
        if(!this.layout||!this.node.activeInHierarchy)return
        const l=this.layout,w=this.size.width,h=this.size.height
        this.columns=l.type===cc.Layout.Type.GRID
            ?Math.max(1,Math.floor((this.content.width-l.paddingLeft-l.paddingRight+l.spacingX)/(w+l.spacingX))):1
        const rows=Math.ceil(this.count/this.columns),gap=this.horizontal?l.spacingX:l.spacingY
        let extent=this.horizontal?l.paddingLeft:l.paddingTop
        if(this.adaptive){
            // Section headings in the book have a different height from the entries.
            this.offsets.length=rows+1
            for(let i=0;i<rows;i++){
                this.offsets[i]=extent
                extent+=(this.heights.get(i)||h)+gap
            }
            this.offsets[rows]=extent
        }else extent+=rows*((this.horizontal?w:h)+gap)
        extent+=(this.horizontal?l.paddingRight:l.paddingBottom)-(rows?gap:0)
        const minimum=(this.horizontal?this.node.width:this.node.height)-(this.lackSlide?0:.1)
        this.resizing=true
        if(this.horizontal)this.content.width=Math.max(extent,minimum)
        else this.content.height=Math.max(extent,minimum)
        this.resizing=false
        this.draw()
    }

    private row(offset:number,upper=false){
        const l=this.layout
        if(!this.adaptive){
            const pos=this.horizontal?(offset-l.paddingLeft)/(this.size.width+l.spacingX)
                :(offset-l.paddingTop)/(this.size.height+l.spacingY)
            return upper?Math.ceil(pos):Math.floor(pos)
        }
        let lo=0,hi=this.count
        while(lo<hi){
            const mid=(lo+hi)>>1
            if(upper?this.offsets[mid]<offset:this.offsets[mid+1]<=offset)lo=mid+1
            else hi=mid
        }
        return lo
    }
    private draw(){
        if(this.resizing||!this.node.activeInHierarchy)return
        const offset=this.scrollView.getScrollOffset()
        const start=this.horizontal?-offset.x:offset.y,end=start+(this.horizontal?this.node.width:this.node.height)
        const first=Math.max(0,this.row(start))*this.columns
        const last=Math.min(this.count,this.row(end,true)*this.columns)
        this.visible.forEach((item,id)=>{
            if(id>=first&&id<last)return
            this.visible.delete(id)
            this.pool.put(item)
        })
        const l=this.layout
        this.resizing=true
        for(let id=first;id<last;id++){
            let n=this.visible.get(id)
            const fresh=!n
            if(fresh){
                n=this.pool.get()||cc.instantiate(this.tmpPrefab)
                this.content.addChild(n)
                this.visible.set(id,n)
            }
            if(fresh||this.redraw){
                const item=n.getComponent(ListItem)
                if(item&&fresh){
                    item.listId=id
                    item.list=this
                    item._registerEvent()
                }
                if(this.adaptive)n.height=this.size.height
                if(this.renderEvent)cc.Component.EventHandler.emitEvents([this.renderEvent],n,id)
                if(this.adaptive)this.heights.set(id,n.height)
                if(item&&this.selectedMode!==Selection.NONE)item.selected=this.selectedMode===Selection.SINGLE?this.current===id:this.multSelected.indexOf(id)>=0
            }
            const col=this.horizontal?id:id%this.columns
            const y=this.adaptive?this.offsets[id]:l.paddingTop+(this.horizontal?0:Math.floor(id/this.columns)*(this.size.height+l.spacingY))
            n.setPosition(l.paddingLeft+col*(this.size.width+l.spacingX)+n.anchorX*n.width,-y-(1-n.anchorY)*n.height)
        }
        this.redraw=false
        this.resizing=false
    }

    _onItemAdaptive(n:cc.Node){
        if(!this.adaptive)return
        const id=n.getComponent(ListItem).listId
        if(this.heights.get(id)===n.height)return
        this.heights.set(id,n.height)
        this.unschedule(this.measure)
        this.scheduleOnce(this.measure)
    }

    updateAll(){this.numItems=this.count}
}

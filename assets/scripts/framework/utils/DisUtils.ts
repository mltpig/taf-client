import AssetManager from "../../app/manager/AssetManager";
import ResUtils from "./ResUtils";

// 基础管理类
export default class DisUtils {

    // 替换sprite资源
    static replaceSprite(url: string, node: cc.Node, callback: Function = null, sizeMode: cc.Sprite.SizeMode = null) {
        var tmpSprite: cc.Sprite = node.getComponent(cc.Sprite);

        if (tmpSprite == null) {
            tmpSprite = node.addComponent(cc.Sprite);
        }

        let loadSpriteFrame = (result: cc.SpriteFrame) => {
            if (result && cc.isValid(node)) {
                if (sizeMode) {
                    tmpSprite.sizeMode = sizeMode;
                }
                tmpSprite.spriteFrame = result;
                if (callback) {
                    callback();
                }
            }
        }

        let spriteFrame = AssetManager.getIconSpriteFrame(url)
        if (spriteFrame) {
            loadSpriteFrame(spriteFrame)
        } else {
            ResUtils.loadSpriteFrame(url, (result: cc.SpriteFrame) => {
                AssetManager.addIconSpriteFrame(url, result)
                loadSpriteFrame(result)
            });
        }
    }
    
    static createMaskBg(target: any, callback: Function = null, opacity: number = 180): cc.Node {
        // 单色图片
        let texture = new cc.Texture2D;
        let spriteFrame = new cc.SpriteFrame;
        texture.initWithData(new Uint8Array([0, 0, 0]), cc.Texture2D.PixelFormat.RGB888, 1, 1);
        spriteFrame.setTexture(texture);
        spriteFrame.setRect(cc.rect(0, 0, cc.winSize.width * 2, cc.winSize.width * 2));

        let node = new cc.Node("maskBg_")
        node.color = cc.Color.BLACK
        node.opacity = opacity
        node.setContentSize(cc.winSize.width, cc.winSize.height)
        node.addComponent(cc.Sprite).spriteFrame = spriteFrame;
        node.addComponent(cc.Button)
        node.addComponent(cc.BlockInputEvents)
        if (target && callback) {
            node.on(cc.Node.EventType.TOUCH_END, callback, target);
        }
        return node
    }

    // sprite
    static getPositionInNode(sourceTarget: cc.Node, pos: cc.Vec2, targetContainer: cc.Node) {
        pos = sourceTarget.convertToWorldSpaceAR(pos);
        pos = targetContainer.convertToNodeSpaceAR(pos);
        return pos;
    }   

    // 移动客户端
    static gray (sp: cc.Sprite) {
        sp.getComponent(cc.Sprite).setMaterial(0, cc.Material.getBuiltinMaterial('2d-gray-sprite'));
    }
    
    // 恢复
    static noGray (sp: cc.Sprite) {
        sp.setMaterial(0, cc.Material.getBuiltinMaterial('2d-sprite'));
    }

};
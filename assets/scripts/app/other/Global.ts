import Base64 from "../../framework/utils/Base64";
import MD5 from "../../framework/utils/MD5";

/**
 * 深度拷贝
 * @param {any} sObj 拷贝的对象
 * @returns 
 */
 export function clone (sObj: any) {
    if (sObj === null || typeof sObj !== "object") {
        return sObj;
    }

    let s: {[key: string]: any} = {};
    if (sObj.constructor === Array) {
        s = [];
    }

    for (let i in sObj) {
        if (sObj.hasOwnProperty(i)) {
            s[i] = clone(sObj[i]);
        }
    }
    
    return s;
}

/**
 * 数组排序
 * @param t 数组
 * @param key 
 * @param up 从小到大
 * @returns 
 */
export function sortByKey(t, key, up: string = "up") {
    let comepare = function (a, b) {
        if (up == "up") {
            return Number(a[key]) - Number(b[key])
        } else {
            return Number(b[key]) - Number(a[key])
        }
    }
    return t.sort(comepare)
}

/**
 * 根据函数删除指定元素
 * @param t 
 * @param f 
 */
export function splice(t, f: Function) {
    for (let i = 0; i < t.length; i++) {
        if (f(t[i], i)) {
            t.splice(i,1)
            i--;
        }
    }
}

/**
 * 根据value删除指定元素
 * @param t 
 * @param value 
 * @returns 
 */
export function spliceByValue(t, value) {
    for (let i = 0; i < t.length; i++) {
        if (t[i] == value) {
            t.splice(i,1)
            return
        }
    }
}

/**
 * 合并自然数组
 * @param t 
 * @param t1 
 */
export function mergeArray(t, t1) {
    return t.concat(t1)
}

export function checkArrayIn(t, value) {
    for (let i = 0; i < t.length; i++) {
        if (t[i] == value) {
            return true
        }
    }
    return false
}

export function checkArrayInKey(t, key, value) {
    for (let i = 0; i < t.length; i++) {
        if (t[i][key] == value) {
            return true
        }
    }
    return false
}

// The saved format reverses only the odd-indexed characters. Applying it twice
// gives the original string, including a sign, decimal point or exponent.
const valueScale = 21534
function flipOdd (text: string) {
    const end = text.length & ~1
    let result = ""
    for (let i = 0; i < text.length; i++) result += text[i & 1 ? end - i : i]
    return result
}

export function ES(value: number): string {
    return !value || value == 0 ? "" : flipOdd(String(value * valueScale))
}

// Many actors read the same HP, speed and cooldown every frame. Bound the cache
// because continuously changing timers also use this format.
const decoded = new Map<string, number>()
export function DS(value: string): number {
    if (!value || !value.length) return 0
    const hit = decoded.get(value)
    if (hit !== undefined) return hit
    const number = Number(flipOdd(value)) / valueScale
    if (decoded.size >= 1024) decoded.clear()
    decoded.set(value, number)
    return number
}

/**
 * 产生随机整数，包含下限值，但不包括上限值
 * @param {Number} lower 下限
 * @param {Number} upper 上限
 * @return {Number} 返回在下限到上限之间的一个随机整数
 */
 export function random1(lower, upper) {
	return Math.floor(Math.random() * (upper - lower)) + lower;
}
 
/**
 * 产生随机整数，包含下限值，包括上限值
 * @param {Number} lower 下限
 * @param {Number} upper 上限
 * @return {Number} 返回在下限到上限之间的一个随机整数
 */
 export function random2(lower, upper) {
	return Math.floor(Math.random() * (upper - lower+1)) + lower;
}  

/**
 * 解决运算结果出现多位小数的问题
 * @param x
 * @param length
 * @returns {number}
 */
export function toDecimal (x, length) {
    if(!length){
        length = 2;
    }
    let val = Number(x);
    if(!isNaN(parseFloat(x))) {
        val = Number(val.toFixed(length))
    }
    return val;
}

/**
 * 本地数据记录
 * 加密
 * @param data 
 * @returns 
 */
let SIGN_KEY = "_-()+15ebf9&$a59893!fucka34009c3^*573b7051f678"
export function packageData(data): string {
    // 加密
    var strData: string = JSON.stringify( data );
    var signData = strData + "{" + SIGN_KEY + "}"
    var sign: string = MD5.Instance.hex_md5(signData)

    var d = Base64.encode( strData )
    var o: any = {}
    o.sign = sign
    o.data = d

    return JSON.stringify(o);
}

/**
 * 本地数据揭秘
 * 判断是否揭秘有效
 * @param data 
 * @returns 
 */
export function decodeData (data: string) {
    let d = JSON.parse(data)
    let rd = Base64.decode(d.data)
    let ld = JSON.parse(rd)
    return ld
}

/**
 * 数字转化 仅作为显示使用
 * 1000 => 1k
 * 1000 000 => 1m 
 * 1000 000 000 => 1b
 * @param num 
 * @returns 
 */
export function numStr (num: number, value: number = 2): string {
    let change = function (num: number, per: number, key: string) {
        let m = doDemical(num / per)
        let s = m.toString() + key
        return s
    }
    
    if (num >= 1000000000000) {
        return change(num, 1000000000000, "t")
    } else if (num >= 1000000000) {
        return change(num, 1000000000, "b")
    } else if (num >= 1000000) {
        return change(num, 1000000, "m")
    } else if (num >= 1000) {
        return change(num, 1000, "k")
    } else {
        return Math.floor(num).toString()
    }
}

/**
 * 保留多位小数
 * @param num 
 * @param value 
 * @returns 
 */
export function doDemical (num: number, value: number = 2): number {
    let m = num.toFixed(value)
    return Number(m)
}

/**
 * 随机字符串
 */
export function randString (index: number): string {
    let outString: string = '';
    let inOptions: string = 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < index; i++) {
        outString += inOptions.charAt(Math.floor(Math.random() * inOptions.length))
    }
    return outString
}
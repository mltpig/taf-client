export default class TimeUtils {
    static getTimerDes(time:number) {
        const two=(value:number)=>("0"+value).slice(-2)
        return two(Math.floor(time/60))+":"+two(time%60)
    }
}

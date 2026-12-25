// nameFilter.json is a sorted list of exact names. Use the same UTF-16
// ordering as Array.sort(), preserving whitespace and case in every entry.
export function checkTouchyWord(str: string, words: readonly string[]): boolean {
    let lo = 0, hi = words.length
    while (lo < hi) {
        const mid = (lo + hi) >>> 1
        const word = words[mid]
        if (word === str) return false
        if (word < str) lo = mid + 1
        else hi = mid
    }
    return true
}

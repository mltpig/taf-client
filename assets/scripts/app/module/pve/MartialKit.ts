import {tables} from "./ModuTables"

// Tower combat reads only the roster and the baseline martial abilities.
// Learned schools and fusions live in Voyage for the duration of a run.
export function evolutionOf(id:number){return tables.roster[id]?.evolution}
export function rankOf(id:number){return evolutionOf(id)?tables.martial.baseKit:0}
export function pathOf(id:number){return 0}
export function heroStory(id:number,old:string){
    const kit=evolutionOf(id)
    return kit?[old.split("\n")[0],kit.base,kit.first,kit.second].join("\n"):old
}

// Sync the exact JSON embedded by the server, after generate-medium.sh.
const fs=require("node:fs"),path=require("node:path")
const src=path.resolve(__dirname,"../../due-server/internal/pvp/luban")
const dest=path.resolve(__dirname,"../assets/resources/json")
for(const name of ["channel","medium","field","spread"]){
    const source=fs.readFileSync(path.join(src,"tb"+name+".json"))
    const target=path.join(dest,"modu_"+name+".json")
    if(process.argv.includes("--check")){
        if(!fs.readFileSync(target).equals(source))throw Error("Outdated: "+target)
    }else fs.writeFileSync(target,source)
}

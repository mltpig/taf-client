// Prefer workspace packages; the Codex runtime ships the same offline tools.
const {homedir} = require('node:os')
const alternatives = [__dirname, homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node']
module.exports = name=>require(require.resolve(name,{paths:alternatives}))

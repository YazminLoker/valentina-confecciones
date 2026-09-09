const path = require('path')
require('electron-builder').build({config:{electronDist:path.resolve('node_modules/electron/dist'),directories:{output:'release/cliente-1.0.3'}}}).catch(error=>{console.error(error);process.exitCode=1})

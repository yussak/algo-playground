import {readFileSync} from 'node:fs'
import {viteSingleFile} from 'vite-plugin-singlefile'

// Keep the optional Ruby VM outside the standalone HTML.
const runtime = 'node_modules/@ruby/3.4-wasm-wasi/dist/'
export default { plugins:[viteSingleFile(), {
  name: 'ruby-runtime',
  configureServer(server) {
    server.middlewares.use('/ruby.wasm', (_, res)=>{
      res.setHeader('Content-Type','application/wasm')
      res.end(readFileSync(runtime+'ruby.wasm'))
    })
  },
  generateBundle(){
    for(const name of ['ruby.wasm','LICENSE','NOTICE']){
      const fileName = name==='ruby.wasm' ? name : 'ruby-'+name+'.txt'
      const source = name==='LICENSE'
        ? [runtime+name, 'node_modules/@bjorn3/browser_wasi_shim/LICENSE-MIT'].map(path=>readFileSync(path,'utf8')).join('\n')
        : readFileSync(runtime+name)
      this.emitFile({type:'asset',fileName,source})
    }
  }
}] }

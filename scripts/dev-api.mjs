import {createServer} from 'node:http';
import handler from '../server/handler.mjs';
createServer((req,res)=>{if(req.url==='/api/analyze')void handler(req,res);else{res.statusCode=404;res.end('Not found');}}).listen(8787,'127.0.0.1',()=>console.log('FanInstinct API on http://127.0.0.1:8787'));

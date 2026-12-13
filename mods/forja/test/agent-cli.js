const net=require('net'),fs=require('fs');
const [,,act,json,tok]=process.argv;
const c=net.connect('/state/forja/agent.sock');let b='';
c.on('data',d=>b+=d);c.on('end',()=>console.log(b.trim()));c.on('error',e=>console.log('ERR',e.message));
c.write(JSON.stringify({token: tok||fs.readFileSync('/state/forja/agent.token','utf8').trim(), actiune:act, ...JSON.parse(json||'{}')})+'\n');

// Print only the connector entry. Never read or overwrite an existing client profile.
import {fileURLToPath} from 'node:url';

export function configuration(client,command=process.execPath,script=fileURLToPath(new URL('./mcp.mjs',import.meta.url))) {
  const server={command,args:[script]};
  switch (client) {
    case 'claude':
    case 'cursor':
    case 'json': return JSON.stringify({mcpServers:{sparring:server}},null,2);
    case 'codex': return '[mcp_servers.sparring]\ncommand = '+JSON.stringify(command)+'\nargs = '+JSON.stringify(server.args);
    case 'openbot': return JSON.stringify({name:'sparring',transport:'stdio',...server},null,2);
    default: throw new Error('Choose claude, cursor, codex or openbot.');
  }
}
if (import.meta.main) {
  try { console.log(configuration(process.argv[2] ?? 'json')); }
  catch (error) { console.error(error.message); process.exitCode=1; }
}

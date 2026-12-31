// Hook PreToolUse: trava ações que só o RG pode fazer. Sai com 2 para bloquear.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PROTEGIDOS = ['main', 'master'];
const { tool_name, tool_input: t = {} } = JSON.parse(readFileSync(0, 'utf8'));
const travar = (m) => { console.error(m); process.exit(2); };

if (tool_name === 'Bash') {
  for (const c of (t.command ?? '').split(/&&|\|\||[;\n|]/)) {
    if (/\bgit\b.*\bpush\b/.test(c)) {
      const palavras = c.trim().split(/[\s:]+/).map((p) => p.replace(/^\+/, '').replace(/^refs\/heads\//, '').replace(/["']/g, ''));
      if (palavras.some((p) => PROTEGIDOS.includes(p))) travar('Push para o ramo principal: usar um ramo novo e um PR.');
      let ramo = '';
      try { ramo = execFileSync('git', ['branch', '--show-current'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* fora de um repositório */ }
      if (PROTEGIDOS.includes(ramo)) travar('Está no ramo principal: criar um ramo antes do push.');
    }
    if (/\bgh\s+pr\s+merge\b/.test(c) && !/--auto\b/.test(c)) travar('Merge manual: é o RG que integra os PRs.');
  }
}

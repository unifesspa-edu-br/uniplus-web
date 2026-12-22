// Só módulos do Node: o teste desta trava a carrega num processo à parte, sem o empacotador.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Executa a ação com exclusividade entre processos da mesma máquina: o Playwright roda os arquivos
 * em processos separados sobre a mesma base, e a preparação feita por dois ao mesmo tempo é recusada
 * pela API. A trava é do sistema (`flock`), que a libera quando o processo dono termina, mesmo à
 * força; a espera por ela é limitada pelo prazo do próprio teste. Não é reentrante: a ação não pode
 * pedir a mesma chave.
 */
export async function comTrava<T>(chave: string, acao: () => Promise<T>): Promise<T> {
  const trava = pedirPosse(chave);
  try {
    await aguardarPosse(trava);
    return await acao();
  } finally {
    trava.stdin.end();
  }
}

/** O processo que segura a trava enquanto a entrada dele estiver aberta. */
function pedirPosse(chave: string) {
  const enquantoAberta = 'printf "pronto\\n"; cat >/dev/null';
  return spawn('flock', ['-x', arquivoDaTrava(chave), 'sh', '-c', enquantoAberta], {
    stdio: ['pipe', 'pipe', 'ignore'],
  });
}

function aguardarPosse(trava: ReturnType<typeof pedirPosse>): Promise<void> {
  return new Promise((resolver, rejeitar) => {
    trava.once('error', (erro) =>
      rejeitar(new Error(`A trava da preparação exige o comando flock: ${erro.message}`)),
    );
    trava.once('exit', (codigo) => rejeitar(new Error(`Trava da preparação terminou: ${codigo}`)));
    trava.stdout.once('data', () => resolver());
  });
}

/** O arquivo nunca é apagado: apagá-lo deixaria dois processos donos da mesma chave. */
export function arquivoDaTrava(chave: string): string {
  const resumo = createHash('sha256').update(chave).digest('hex').slice(0, 16);
  return join(tmpdir(), `uniplus-e2e-${resumo}.lock`);
}

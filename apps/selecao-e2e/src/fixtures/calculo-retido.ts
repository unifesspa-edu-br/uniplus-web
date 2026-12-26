import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { API_URL } from '@uniplus/shared-e2e';

const PSQL = 'exec psql -U "$POSTGRES_USER" -d uniplus -v ON_ERROR_STOP=1 -qtA';

/** Deixa ler e impede gravar; a transação ociosa se encerra sozinha se o teste cair no meio. */
const RETER = `SET idle_in_transaction_session_timeout = '90s';
BEGIN;
LOCK TABLE selecao.calculos_da_classificacao IN EXCLUSIVE MODE;
SELECT 'retido';
`;

function conteinerDoBanco(): string {
  const nome = process.env['E2E_POSTGRES_DESCARTAVEL'];
  if (!nome) {
    throw new Error('Defina E2E_POSTGRES_DESCARTAVEL com o contêiner postgres da pilha.');
  }
  if (!['localhost', '127.0.0.1'].includes(new URL(API_URL).hostname)) {
    throw new Error('Só retém o cálculo quando a API é local.');
  }
  return nome;
}

/**
 * Segura, por uma transação aberta no banco da pilha descartável, a gravação do cálculo da
 * classificação, para a tela poder ser conferida com ele em andamento. Nenhum dado é alterado.
 * Devolve quem libera a gravação.
 */
export async function reterCalculoDaClassificacao(): Promise<() => Promise<void>> {
  const psql = spawn('docker', ['exec', '-i', conteinerDoBanco(), 'sh', '-c', PSQL]);
  const encerrado = once(psql, 'close');
  psql.stdin.write(RETER);
  const [saida] = (await Promise.race([once(psql.stdout, 'data'), encerrado])) as [unknown];
  if (!String(saida).includes('retido')) {
    throw new Error('Não foi possível reter a gravação do cálculo no banco.');
  }
  return async () => {
    psql.stdin.end('COMMIT;\n');
    await encerrado;
  };
}

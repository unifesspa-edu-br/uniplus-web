import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { describe, expect, it } from 'vitest';
import { arquivoDaTrava, comTrava } from './trava-entre-processos';

/** Tenta tomar a trava de fora, sem esperar: 0 quando está livre, 1 quando outro processo a tem. */
const tentarTomar = (chave: string) =>
  spawnSync('flock', ['-n', arquivoDaTrava(chave), 'true']).status;

/** Outro processo que toma a trava e nunca a devolve por conta própria. */
const DONO_DA_TRAVA = `
  const { comTrava } = await import(process.argv[1]);
  setInterval(() => {}, 1000);
  await comTrava(process.argv[2], () => new Promise(() => console.log('dentro')));
`;

function iniciarDono(chave: string) {
  const modulo = new URL('./trava-entre-processos.ts', import.meta.url).href;
  const argumentos = ['--experimental-strip-types', '--input-type=module', '-e', DONO_DA_TRAVA];
  return spawn(process.execPath, [...argumentos, modulo, chave], {
    stdio: ['ignore', 'pipe', 'ignore'],
  });
}

describe('comTrava', () => {
  it('mantém a chave tomada para os outros processos enquanto a ação roda', async () => {
    const chave = 'spec-da-trava|mesma';
    const durante = await comTrava(chave, async () => tentarTomar(chave));

    expect(durante).toBe(1);
  });

  it('não faz uma chave esperar pela outra', async () => {
    let liberar = (): void => undefined;
    const liberada = new Promise<void>((resolver) => (liberar = resolver));

    await Promise.all([
      comTrava('spec-da-trava|uma', () => liberada),
      comTrava('spec-da-trava|outra', async () => liberar()),
    ]);
  });

  it('libera a trava quando a ação falha', async () => {
    const falha = comTrava('spec-da-trava|erro', () => Promise.reject(new Error('recusado')));

    await expect(falha).rejects.toThrow('recusado');
    await expect(comTrava('spec-da-trava|erro', async () => 'entrou')).resolves.toBe('entrou');
  });

  it('libera a trava quando o processo dono é encerrado à força', async () => {
    const dono = iniciarDono('spec-da-trava|dono-encerrado');
    await once(dono.stdout, 'data');
    expect(tentarTomar('spec-da-trava|dono-encerrado')).toBe(1);
    dono.kill('SIGKILL');

    await expect(comTrava('spec-da-trava|dono-encerrado', async () => 'entrou')).resolves.toBe(
      'entrou',
    );
  });
});

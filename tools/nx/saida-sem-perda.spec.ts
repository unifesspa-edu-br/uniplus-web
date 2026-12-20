import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import deixarSaidaSemPerda from './saida-sem-perda.cjs';

function scriptDoFilhoQueEscreveMuitoETermina(): string {
  return `
    for (let escrita = 0; escrita < 300; escrita++) {
      process.stdout.write('x'.repeat(1024));
    }
    process.stdout.write('RESUMO FINAL\\n');
    process.exit(3);
  `;
}

function lerSaidaComAtraso(): Promise<{ saida: Buffer; codigo: number | null }> {
  const filho = spawn(process.execPath, [
    '--require',
    resolve(__dirname, 'saida-sem-perda.cjs'),
    '-e',
    scriptDoFilhoQueEscreveMuitoETermina(),
  ]);
  const partes: Buffer[] = [];
  return new Promise((aceitar, rejeitar) => {
    filho.on('error', rejeitar);
    filho.stdout.on('error', rejeitar);
    filho.on('close', (codigo) => aceitar({ saida: Buffer.concat(partes), codigo }));
    setTimeout(() => filho.stdout.on('data', (parte: Buffer) => partes.push(parte)), 500);
  });
}

describe('saída sem perda', () => {
  it('preserva toda a saída e o código de saída quando a leitura demora', async () => {
    const { saida, codigo } = await lerSaidaComAtraso();
    expect(saida.length).toBe(300 * 1024 + Buffer.byteLength('RESUMO FINAL\n'));
    expect(saida.toString().endsWith('RESUMO FINAL\n')).toBe(true);
    expect(codigo).toBe(3);
  }, 15000);

  it('ativa o bloqueio do fluxo que permite alterar o bloqueio', () => {
    const setBlocking = vi.fn();
    deixarSaidaSemPerda([{ _handle: { setBlocking } }]);
    expect(setBlocking).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('ignora fluxo nulo ou sem controle de bloqueio', () => {
    expect(() => deixarSaidaSemPerda([null, {}])).not.toThrow();
  });

  it('ignora controle sem função de bloqueio', () => {
    expect(() => deixarSaidaSemPerda([{ _handle: {} }])).not.toThrow();
  });

  it('ativa o bloqueio apenas nos fluxos que o permitem', () => {
    const primeiro = vi.fn();
    const segundo = vi.fn();
    deixarSaidaSemPerda([
      { _handle: { setBlocking: primeiro } },
      null,
      {},
      { _handle: { setBlocking: segundo } },
    ]);
    expect(primeiro).toHaveBeenCalledExactlyOnceWith(true);
    expect(segundo).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('continua quando um fluxo recusa alterar o bloqueio', () => {
    const outro = vi.fn();
    const recusar = () => {
      throw new Error('recusado');
    };
    expect(() =>
      deixarSaidaSemPerda([
        { _handle: { setBlocking: recusar } },
        { _handle: { setBlocking: outro } },
      ]),
    ).not.toThrow();
    expect(outro).toHaveBeenCalledExactlyOnceWith(true);
  });
});

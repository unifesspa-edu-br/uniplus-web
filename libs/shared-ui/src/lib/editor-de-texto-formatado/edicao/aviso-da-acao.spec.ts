import { TestBed } from '@angular/core/testing';
import { AvisoDaAcao } from './aviso-da-acao';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';
import { RELOGIO_DO_EDITOR } from './relogio-do-editor';

function montar() {
  const relogio = { instante: 0 };
  const tarefas: { executar: () => void; ms: number; cancelada: boolean }[] = [];
  const agendar = (executar: () => void, ms: number) => {
    const tarefa = { executar, ms, cancelada: false };
    tarefas.push(tarefa);
    return () => {
      tarefa.cancelada = true;
    };
  };
  TestBed.configureTestingModule({
    providers: [
      AvisoDaAcao,
      { provide: AGENDADOR_DO_EDITOR, useValue: { agendar } },
      { provide: RELOGIO_DO_EDITOR, useValue: () => relogio.instante },
    ],
  });
  return { aviso: TestBed.inject(AvisoDaAcao), tarefas, relogio };
}

const faixaPadrao = { inicio: 0, fim: 0 };

it('mostra imediatamente mensagens diferentes', () => {
  const { aviso, tarefas } = montar();
  aviso.informar('Primeiro', faixaPadrao);
  expect(aviso.mensagem()).toBe('Primeiro');
  aviso.informar('Segundo', faixaPadrao);
  expect(aviso.mensagem()).toBe('Segundo');
  expect(tarefas).toHaveLength(0);
});

it('esvazia e reapresenta a mesma mensagem após 100 ms', () => {
  const { aviso, tarefas } = montar();
  aviso.informar('Aviso', faixaPadrao);
  aviso.informar('Aviso', faixaPadrao);
  expect(aviso.mensagem()).toBe('');
  expect(tarefas).toHaveLength(1);
  expect(tarefas[0].ms).toBe(100);
  tarefas[0].executar();
  expect(aviso.mensagem()).toBe('Aviso');
});

it('reapresenta após 100 ms a mensagem removida em outra tarefa', async () => {
  const { aviso, tarefas } = montar();
  aviso.informar('Aviso', faixaPadrao);
  aviso.limpar();
  await new Promise<void>((resolver) => setTimeout(resolver, 0));
  aviso.informar('Aviso', faixaPadrao);
  expect(aviso.mensagem()).toBe('');
  expect(tarefas).toHaveLength(1);
  expect(tarefas[0].ms).toBe(100);
  tarefas[0].executar();
  expect(aviso.mensagem()).toBe('Aviso');
});

it('mostra imediatamente a mensagem removida há 500 ms', () => {
  const { aviso, tarefas, relogio } = montar();
  aviso.informar('Aviso', faixaPadrao);
  aviso.limpar();
  relogio.instante = 500;
  aviso.informar('Aviso', faixaPadrao);
  expect(aviso.mensagem()).toBe('Aviso');
  expect(tarefas).toHaveLength(0);
});

it('mostra imediatamente uma mensagem diferente da removida', () => {
  const { aviso, tarefas } = montar();
  aviso.informar('Aviso', faixaPadrao);
  aviso.limpar();
  aviso.informar('Outro', faixaPadrao);
  expect(aviso.mensagem()).toBe('Outro');
  expect(tarefas).toHaveLength(0);
});

it.each(['limpar', 'destruir'] as const)('%s cancela a repetição pendente', (metodo) => {
  const { aviso, tarefas } = montar();
  aviso.informar('Aviso', faixaPadrao);
  aviso.informar('Aviso', faixaPadrao);
  aviso[metodo]();
  expect(tarefas[0].cancelada).toBe(true);
  expect(aviso.mensagem()).toBe('');
});

it('cancela a repetição pendente ao informar outra mensagem', () => {
  const { aviso, tarefas } = montar();
  aviso.informar('Aviso', faixaPadrao);
  aviso.informar('Aviso', faixaPadrao);
  aviso.informar('Outro', faixaPadrao);
  expect(tarefas[0].cancelada).toBe(true);
  expect(aviso.mensagem()).toBe('Outro');
});

it('esquece a faixa ao limpar ou substituir o aviso', () => {
  const { aviso } = montar();
  const faixa = { inicio: 1, fim: 3 };
  aviso.informar('Aviso', faixa);
  expect(aviso.correspondeARecusa(faixa)).toBe(true);
  aviso.limpar();
  expect(aviso.correspondeARecusa(faixa)).toBe(false);
  aviso.informar('Aviso', faixa);
  aviso.informar('Outro', faixaPadrao);
  expect(aviso.correspondeARecusa(faixa)).toBe(false);
});

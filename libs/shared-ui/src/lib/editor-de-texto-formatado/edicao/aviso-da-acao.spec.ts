import { TestBed } from '@angular/core/testing';
import { AvisoDaAcao } from './aviso-da-acao';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';

function montar() {
  const tarefas: { executar: () => void; ms: number; cancelada: boolean }[] = [];
  const agendar = (executar: () => void, ms: number) => {
    const tarefa = { executar, ms, cancelada: false };
    tarefas.push(tarefa);
    return () => {
      tarefa.cancelada = true;
    };
  };
  TestBed.configureTestingModule({
    providers: [AvisoDaAcao, { provide: AGENDADOR_DO_EDITOR, useValue: { agendar } }],
  });
  return { aviso: TestBed.inject(AvisoDaAcao), tarefas };
}

it('mostra imediatamente mensagens diferentes', () => {
  const { aviso, tarefas } = montar();
  aviso.informar('Primeiro');
  expect(aviso.mensagem()).toBe('Primeiro');
  aviso.informar('Segundo');
  expect(aviso.mensagem()).toBe('Segundo');
  expect(tarefas).toHaveLength(0);
});

it('esvazia e reapresenta a mesma mensagem após 100 ms', () => {
  const { aviso, tarefas } = montar();
  aviso.informar('Aviso');
  aviso.informar('Aviso');
  expect(aviso.mensagem()).toBe('');
  expect(tarefas).toHaveLength(1);
  expect(tarefas[0].ms).toBe(100);
  tarefas[0].executar();
  expect(aviso.mensagem()).toBe('Aviso');
});

it.each(['limpar', 'destruir'] as const)('%s cancela a repetição pendente', (metodo) => {
  const { aviso, tarefas } = montar();
  aviso.informar('Aviso');
  aviso.informar('Aviso');
  aviso[metodo]();
  expect(tarefas[0].cancelada).toBe(true);
  expect(aviso.mensagem()).toBe('');
});

it('cancela a repetição pendente ao informar outra mensagem', () => {
  const { aviso, tarefas } = montar();
  aviso.informar('Aviso');
  aviso.informar('Aviso');
  aviso.informar('Outro');
  expect(tarefas[0].cancelada).toBe(true);
  expect(aviso.mensagem()).toBe('Outro');
});

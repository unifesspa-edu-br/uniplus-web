import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../../../processo-seletivo.store';
import { FormularioDoCronograma } from '../../../cronograma/servicos/formulario-do-cronograma.service';
import { FaseEmEdicao } from '../../fase-em-edicao';
import { SEM_REPETICAO, type RepeticaoDoDocumento } from '../../tipos-da-conferencia';
import { ExigenciasDaFaseStore } from '../exigencias-da-fase.store';
import { GatilhoDasExigenciasStore } from '../gatilho-das-exigencias.store';
import { EixoRepeticaoComponent } from './eixo-repeticao.component';

function montar(repeticao: RepeticaoDoDocumento): HTMLSelectElement | null {
  TestBed.configureTestingModule({
    providers: [
      { provide: ProcessoSeletivoStore, useValue: {} },
      { provide: FormularioDoCronograma, useValue: { edicaoLiberada: () => true } },
      { provide: ExigenciasDaFaseStore, useValue: {} },
      { provide: FaseEmEdicao, useValue: { idDaFase: (sufixo: string) => `fase-${sufixo}` } },
      {
        provide: GatilhoDasExigenciasStore,
        useValue: { repeticaoDoDocumento: () => repeticao, escolherRepeticao: vi.fn() },
      },
    ],
  });
  const tela = TestBed.createComponent(EixoRepeticaoComponent);
  tela.componentRef.setInput('documentoId', 'cpf');
  tela.detectChanges();
  return (tela.nativeElement as HTMLElement).querySelector('select');
}

describe('EixoRepeticaoComponent: ids que descrevem o campo "Repetir por"', () => {
  it('cita só a ajuda quando a repetição vale', () => {
    const seletor = montar({ ...SEM_REPETICAO, semGrupo: false });
    expect(seletor?.getAttribute('aria-describedby')).toBe('fase-doc-repeticao-ajuda-cpf');
    const ajuda = seletor?.parentElement?.querySelector('#fase-doc-repeticao-ajuda-cpf');
    expect(ajuda?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Cobra o documento uma vez para cada item do grupo, como cada membro da composição familiar, e permite que o campo «Exigido de» use os dados desse item.',
    );
  });

  it('cita o erro e depois a ajuda quando a repetição deixou de valer', () => {
    const seletor = montar({
      ...SEM_REPETICAO,
      semGrupo: false,
      erro: 'O grupo saiu dos formulários.',
    });
    expect(seletor?.getAttribute('aria-describedby')).toBe(
      'fase-doc-repeticao-erro-cpf fase-doc-repeticao-ajuda-cpf',
    );
  });
});

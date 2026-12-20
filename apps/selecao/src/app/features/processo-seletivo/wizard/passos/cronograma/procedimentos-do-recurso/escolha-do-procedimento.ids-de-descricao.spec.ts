import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { EscolhaDoProcedimentoComponent } from './escolha-do-procedimento.component';
import type { LinhaDoProcedimento } from './procedimentos-na-tela';
import { procedimentoDoDocumento, regraDoCatalogo } from './procedimentos.testing';

const LINHA_DECLARADA: LinhaDoProcedimento = {
  chave: 'tipo-inteiro',
  alvo: null,
  rotulo: 'Nota da etapa',
  declarado: procedimentoDoDocumento({
    regra: { codigo: 'PROCEDIMENTO_RECURSO_RECORRECAO', versao: 'v1' },
  }),
  foraDoOferecido: false,
  soRemove: false,
  ocorrencia: 0,
};
const RECUSA = { codigo: 'PROCEDIMENTO', mensagem: 'Corrija o procedimento.', pagina: null };

function descricaoDo(entradas: Record<string, unknown>): string | null {
  const fixture = TestBed.createComponent(EscolhaDoProcedimentoComponent);
  const padrao = {
    idBase: 'linha',
    linha: LINHA_DECLARADA,
    regrasDoCatalogo: [regraDoCatalogo('PROCEDIMENTO_RECURSO_RECORRECAO', 'Referência')],
    nomeDoTipo: 'Nota da etapa',
  };
  for (const [nome, valor] of Object.entries({ ...padrao, ...entradas })) {
    fixture.componentRef.setInput(nome, valor);
  }
  fixture.detectChanges();
  const seletor = (fixture.nativeElement as HTMLElement).querySelector('select');
  expect(seletor).not.toBeNull();
  return seletor?.getAttribute('aria-describedby') ?? null;
}

describe('EscolhaDoProcedimentoComponent: ids que descrevem o seletor', () => {
  it('não cita nada quando não há aviso, repetição, sugestão nem recusa', () => {
    expect(descricaoDo({})).toBeNull();
  });

  it('cita só o aviso do tipo de decisão', () => {
    expect(descricaoDo({ idDoAvisoDoTipo: 'tipo-falta' })).toBe('tipo-falta');
  });

  it('cita só o aviso de que o procedimento saiu do que a tela oferece', () => {
    expect(descricaoDo({ linha: { ...LINHA_DECLARADA, foraDoOferecido: true } })).toBe(
      'linha-fora',
    );
  });

  it('cita só o aviso de repetição', () => {
    expect(descricaoDo({ linha: { ...LINHA_DECLARADA, ocorrencia: 1 } })).toBe('linha-repetido');
  });

  it('cita só a recusa do servidor', () => {
    expect(descricaoDo({ recusas: [RECUSA] })).toBe('linha-recusa');
  });

  it('cita o aviso do tipo, o de fora, o de repetição e a recusa, nessa ordem', () => {
    expect(
      descricaoDo({
        idDoAvisoDoTipo: 'tipo-falta',
        linha: { ...LINHA_DECLARADA, foraDoOferecido: true, ocorrencia: 1 },
        recusas: [RECUSA],
      }),
    ).toBe('tipo-falta linha-fora linha-repetido linha-recusa');
  });

  it('cita a sugestão quando a linha ainda não tem procedimento declarado', () => {
    expect(
      descricaoDo({
        linha: { ...LINHA_DECLARADA, declarado: null },
        sugestao: { codigo: 'PROCEDIMENTO_RECURSO_RECORRECAO', versao: 'v1' },
      }),
    ).toBe('linha-sugestao');
  });
});

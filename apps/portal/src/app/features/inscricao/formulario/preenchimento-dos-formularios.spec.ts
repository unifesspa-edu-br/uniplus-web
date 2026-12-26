import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ErroDoServidor } from '@uniplus/shared-inscricao/formulario';

import { AvaliacaoDaInscricaoEstado } from './avaliacao-da-inscricao.estado';
import { EscolhaDoCurso } from './escolha-do-curso';
import { DOIS_FORMULARIOS } from './formularios-da-inscricao.testing';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import { PreenchimentoDosFormularios } from './preenchimento-dos-formularios';

const FORMULARIOS = [...DOIS_FORMULARIOS, { ...DOIS_FORMULARIOS[0], codigo: 'EXTRA' }];
const RECUSA_DO_NOME: Pick<ErroDoServidor, 'campo' | 'mensagem'> = {
  campo: 'NOME',
  mensagem: 'Informe o nome completo.',
};

function montar() {
  const errosDoServidor = signal<readonly Pick<ErroDoServidor, 'campo' | 'mensagem'>[]>([]);
  const naTela = signal<unknown>(null);
  TestBed.configureTestingModule({ providers: provedores(errosDoServidor, naTela) });
  return { preenchimento: TestBed.inject(PreenchimentoDosFormularios), errosDoServidor, naTela };
}

function provedores(
  errosDoServidor: ReturnType<typeof signal<readonly Pick<ErroDoServidor, 'campo' | 'mensagem'>[]>>,
  naTela: ReturnType<typeof signal<unknown>>,
) {
  return [
    PreenchimentoDosFormularios,
    provedorDeLeitura(),
    { provide: GravacaoDaInscricao, useValue: { errosDoServidor } },
    { provide: AvaliacaoDaInscricaoEstado, useValue: { naTela } },
    provedorDeCurso(),
  ];
}

function provedorDeLeitura() {
  return {
    provide: LeituraDaInscricao,
    useValue: { formularios: signal(FORMULARIOS.map((formulario) => ({ formulario }))) },
  };
}

function provedorDeCurso() {
  return {
    provide: EscolhaDoCurso,
    useValue: { erroDaOferta: signal(null), erroDaSegundaOferta: signal(null) },
  };
}

function avaliacaoComDocumento(nome: string, formularioCodigo: string) {
  return {
    documentos: {
      fases: [{ documentos: [{ exigenciaId: 'exigencia-1', nome, formularioCodigo, grupos: [] }] }],
    },
  };
}

describe('PreenchimentoDosFormularios — recusas do envio', () => {
  let cenario: ReturnType<typeof montar>;

  beforeEach(() => {
    cenario = montar();
    cenario.errosDoServidor.set([RECUSA_DO_NOME]);
    TestBed.tick();
  });

  it('mantém a mesma lista de recusas do formulário quando só a avaliação muda', () => {
    const antes = cenario.preenchimento.recusasDe('INSCRICAO');

    cenario.naTela.set({ documentos: { fases: [] }, calculando: false });
    cenario.naTela.set({ documentos: { fases: [] }, calculando: true });

    expect(antes).toEqual([{ ...RECUSA_DO_NOME, destino: { tipo: 'campo' } }]);
    expect(cenario.preenchimento.recusasDe('INSCRICAO')).toBe(antes);
  });

  it('mantém a lista quando a avaliação só muda o nome do documento recusado', () => {
    cenario.errosDoServidor.set([
      { campo: 'documentos.exigencia-1.ocorrencia-1', mensagem: 'Envie.' },
    ]);
    cenario.naTela.set(avaliacaoComDocumento('Histórico escolar', 'INSCRICAO'));
    TestBed.tick();
    const antes = cenario.preenchimento.recusasDe('INSCRICAO');

    cenario.naTela.set(avaliacaoComDocumento('Histórico escolar completo', 'INSCRICAO'));

    expect(antes).toHaveLength(1);
    expect(cenario.preenchimento.recusasDe('INSCRICAO')).toBe(antes);
  });

  it('mantém a lista de um formulário quando a recusa de outro muda de lugar', () => {
    cenario.errosDoServidor.set([
      RECUSA_DO_NOME,
      { campo: 'documentos.exigencia-1.ocorrencia-1', mensagem: 'Envie.' },
    ]);
    cenario.naTela.set(avaliacaoComDocumento('Histórico', 'DADOS_ACADEMICOS'));
    TestBed.tick();
    const doNome = cenario.preenchimento.recusasDe('INSCRICAO');

    cenario.naTela.set(avaliacaoComDocumento('Histórico', 'EXTRA'));

    expect(cenario.preenchimento.recusasDe('INSCRICAO')).toBe(doNome);
  });

  it('entrega uma lista nova quando o servidor recusa de novo', () => {
    const antes = cenario.preenchimento.recusasDe('INSCRICAO');

    cenario.errosDoServidor.set([{ ...RECUSA_DO_NOME }]);
    TestBed.tick();

    expect(cenario.preenchimento.recusasDe('INSCRICAO')).not.toBe(antes);
    expect(cenario.preenchimento.recusasDe('INSCRICAO')).toEqual([
      { ...RECUSA_DO_NOME, destino: { tipo: 'campo' } },
    ]);
  });
});

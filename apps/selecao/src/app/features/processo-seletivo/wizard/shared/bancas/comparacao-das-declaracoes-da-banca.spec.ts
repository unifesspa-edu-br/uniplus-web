import {
  ConsequenciaDoDescumprimentoCodigo,
  FormaDaSessaoCodigo,
  FormaDeAtribuicaoAosAvaliadoresCodigo,
  PapelDaBancaCodigo,
  TipoDeBancaCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import type { BancaDeclarada } from '../../modelos/banca.models';
import {
  ITENS_DE_CONFERENCIA,
  bancaDaEtapaDoServidor,
  bancaDoServidor,
} from '../bancas-do-servidor.testing';
import { bancaDaEtapaDe, bancaRequeridaDe } from '../hidratacao/hidratacao-das-bancas';
import { type CampoDaBanca, mesmasDeclaracoes } from './comparacao-das-declaracoes-da-banca';

type BancaDaFaseDto = ProcessoSeletivoDto['cronogramaFases'][number]['bancasRequeridas'][number];
type BancaDaEtapaDto = ProcessoSeletivoDto['etapas'][number]['bancas'][number];

const CATEGORIA_RENDA = {
  id: 'categoria-1',
  categoriaDocumentoOrigemId: 'renda',
  codigo: 'RENDA',
};
const CATEGORIA_RACA = {
  id: 'categoria-2',
  categoriaDocumentoOrigemId: 'raca',
  codigo: 'RACA',
};

const MUDANCAS: Record<CampoDaBanca, Partial<BancaDaFaseDto>> = {
  tipoBancaId: { tipoBancaOrigemId: 'outro-tipo' },
  categoriasDocumentoIds: { candidatosAtendidos: [] },
  consequenciaDaAusencia: {
    consequenciaDaAusencia: {
      codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
      rotulo: 'Elimina do processo',
    },
  },
  regraDeDeliberacao: { regraDeDeliberacao: null },
  modalidadesDaConvocacao: { modalidadesDaConvocacao: ['LB_PPI'] },
  limiteDeCadastrosPorAvaliador: { limiteDeCadastrosPorAvaliador: 20 },
  formaDeAtribuicaoAosAvaliadores: {
    formaDeAtribuicaoAosAvaliadores: {
      codigo: FormaDeAtribuicaoAosAvaliadoresCodigo.AUTOMATICA,
      rotulo: 'Automática',
    },
  },
  formaDaSessao: {
    formaDaSessao: {
      forma: { codigo: FormaDaSessaoCodigo.VIDEOCONFERENCIA, rotulo: 'Videoconferência' },
      local: null,
      enderecoInstitucional: 'https://sala.exemplo.br/banca',
    },
  },
  declaracaoDeParticipacao: { declaracaoDeParticipacao: null },
  impedeQuemAvaliouDeJulgarORecurso: { impedeQuemAvaliouDeJulgarORecurso: false },
  criterioDeAtribuicaoDoRecurso: { criterioDeAtribuicaoDoRecurso: 'QUEM_AVALIOU' },
  presidenciaPodeRedesignarAnalise: { presidenciaPodeRedesignarAnalise: false },
  presidenciaPodeRedesignarRecurso: { presidenciaPodeRedesignarRecurso: null },
  bancaQueJulgaORecurso: { bancaQueJulgaORecurso: 'PROPRIA_BANCA' },
  itensDeConferencia: { itensDeConferencia: [] },
};

const SEM_DECLARACOES: Partial<BancaDaFaseDto> = {
  regraDeDeliberacao: null,
  consequenciaDaAusencia: null,
  limiteDeCadastrosPorAvaliador: null,
  formaDeAtribuicaoAosAvaliadores: null,
  modalidadesDaConvocacao: null,
  itensDeConferencia: null,
  formaDaSessao: null,
  declaracaoDeParticipacao: null,
  impedeQuemAvaliouDeJulgarORecurso: null,
  criterioDeAtribuicaoDoRecurso: null,
  presidenciaPodeRedesignarAnalise: null,
  presidenciaPodeRedesignarRecurso: null,
  bancaQueJulgaORecurso: null,
};

const CAMPOS_OBRIGATORIOS = {
  id: 'banca-antiga',
  chave: 'banca-antiga',
  tipoBancaOrigemId: 'tipo-antigo',
  codigo: { codigo: TipoDeBancaCodigo.BANCA_ANALISE_RECURSOS, rotulo: 'Análise de recursos' },
  posicaoNoTipo: 1,
  nome: 'Análise de recursos',
  papel: { codigo: PapelDaBancaCodigo.AVALIA_O_MERITO, rotulo: 'Avalia o mérito' },
  exigeDuasOuMaisBancas: false,
  encerraRecursoNaPrimeiraInstancia: false,
  tiposDeDecisaoJulgados: [],
  regraDeDeliberacao: null,
};

function bancaAntigaDaFase() {
  return bancaRequeridaDe({ ...CAMPOS_OBRIGATORIOS, candidatosAtendidos: [CATEGORIA_RENDA] });
}

function bancaAntigaDaEtapa() {
  return bancaDaEtapaDe(CAMPOS_OBRIGATORIOS);
}

function regraDoServidor() {
  const regra = bancaDoServidor().regraDeDeliberacao;
  if (regra === null) throw new Error('Regra ausente');
  return regra;
}

describe('mesmasDeclaracoes', () => {
  it.each(Object.entries(MUDANCAS))(
    'percebe a mudança de %s na banca da fase',
    (_campo, mudanca) => {
      const declarada = bancaRequeridaDe(bancaDoServidor());
      const lida = bancaRequeridaDe(bancaDoServidor(mudanca));
      expect(mesmasDeclaracoes(declarada, lida)).toBe(false);
    },
  );

  it.each(Object.entries(MUDANCAS).filter(([campo]) => campo !== 'categoriasDocumentoIds'))(
    'percebe a mudança de %s na banca da etapa',
    (_campo, mudanca) => {
      const declarada = bancaDaEtapaDe(bancaDaEtapaDoServidor());
      const lida = bancaDaEtapaDe(bancaDaEtapaDoServidor(mudanca));
      expect(mesmasDeclaracoes(declarada, lida)).toBe(false);
    },
  );

  it('aceita a banca completa sem mudança', () => {
    expect(
      mesmasDeclaracoes(bancaRequeridaDe(bancaDoServidor()), bancaRequeridaDe(bancaDoServidor())),
    ).toBe(true);
    expect(
      mesmasDeclaracoes(
        bancaDaEtapaDe(bancaDaEtapaDoServidor()),
        bancaDaEtapaDe(bancaDaEtapaDoServidor()),
      ),
    ).toBe(true);
  });

  it('aceita a banca antiga só com os campos obrigatórios', () => {
    expect(mesmasDeclaracoes(bancaAntigaDaFase(), bancaAntigaDaFase())).toBe(true);
    expect(mesmasDeclaracoes(bancaAntigaDaEtapa(), bancaAntigaDaEtapa())).toBe(true);
    const comNulos = bancaRequeridaDe(
      bancaDoServidor({
        ...SEM_DECLARACOES,
        tipoBancaOrigemId: CAMPOS_OBRIGATORIOS.tipoBancaOrigemId,
        candidatosAtendidos: [CATEGORIA_RENDA],
      }),
    );
    expect(mesmasDeclaracoes(bancaAntigaDaFase(), comNulos)).toBe(true);
  });

  it('não percebe modalidades e categorias em outra ordem', () => {
    const declarada = bancaRequeridaDe(
      bancaDoServidor({
        modalidadesDaConvocacao: ['AC', 'LB_PPI'],
        candidatosAtendidos: [CATEGORIA_RENDA, CATEGORIA_RACA],
      }),
    );
    const lida = bancaRequeridaDe(
      bancaDoServidor({
        modalidadesDaConvocacao: ['LB_PPI', 'AC'],
        candidatosAtendidos: [CATEGORIA_RACA, CATEGORIA_RENDA],
      }),
    );
    expect(mesmasDeclaracoes(declarada, lida)).toBe(true);
  });

  it('percebe itens de conferência em outra ordem', () => {
    const declarada = bancaRequeridaDe(bancaDoServidor());
    const lida = bancaRequeridaDe(
      bancaDoServidor({ itensDeConferencia: [...ITENS_DE_CONFERENCIA].reverse() }),
    );
    expect(mesmasDeclaracoes(declarada, lida)).toBe(false);
  });

  it('iguala itens, participação e modalidades vazios aos ausentes', () => {
    const declarada = bancaRequeridaDe(
      bancaDoServidor({
        itensDeConferencia: [],
        declaracaoDeParticipacao: { liberacao: null },
        modalidadesDaConvocacao: [],
      }),
    );
    const lida = bancaRequeridaDe(
      bancaDoServidor({
        itensDeConferencia: null,
        declaracaoDeParticipacao: null,
        modalidadesDaConvocacao: null,
      }),
    );
    expect(mesmasDeclaracoes(declarada, lida)).toBe(true);
  });

  it.each([
    [
      'impedeQuemAvaliouDeJulgarORecurso',
      { impedeQuemAvaliouDeJulgarORecurso: false },
      { impedeQuemAvaliouDeJulgarORecurso: null },
    ],
    [
      'presidenciaPodeRedesignarAnalise',
      { presidenciaPodeRedesignarAnalise: false },
      { presidenciaPodeRedesignarAnalise: null },
    ],
    [
      'presidenciaPodeRedesignarRecurso',
      { presidenciaPodeRedesignarRecurso: false },
      { presidenciaPodeRedesignarRecurso: null },
    ],
  ] as [string, Partial<BancaDaEtapaDto>, Partial<BancaDaEtapaDto>][])(
    'distingue false de ausente em %s',
    (_campo, comFalse, ausente) => {
      const declarada = bancaDaEtapaDe(bancaDaEtapaDoServidor(comFalse));
      const lida = bancaDaEtapaDe(bancaDaEtapaDoServidor(ausente));
      expect(mesmasDeclaracoes(declarada, lida)).toBe(false);
    },
  );

  it('percebe mudança na faixa de integrantes e na vice-presidência', () => {
    const declarada = bancaRequeridaDe(bancaDoServidor());
    const regra = regraDoServidor();
    const comFaixa = bancaRequeridaDe(
      bancaDoServidor({
        regraDeDeliberacao: { ...regra, faixaDeIntegrantes: { minimo: 2, maximo: 5 } },
      }),
    );
    const comVice = bancaRequeridaDe(
      bancaDoServidor({ regraDeDeliberacao: { ...regra, temVicePresidente: false } }),
    );
    expect(mesmasDeclaracoes(declarada, comFaixa)).toBe(false);
    expect(mesmasDeclaracoes(declarada, comVice)).toBe(false);
  });

  it('ignora id, identificadorLocal, copiaDoTipo, posicaoNoTipo e rótulos', () => {
    const base = bancaRequeridaDe(bancaDoServidor());
    const comConsequencia = bancaDoServidor({
      consequenciaDaAusencia: {
        codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
        rotulo: 'Elimina do processo',
      },
    });
    const outroRotulo = bancaDoServidor({
      consequenciaDaAusencia: {
        codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
        rotulo: 'Outro rótulo',
      },
      formaDeAtribuicaoAosAvaliadores: {
        codigo: FormaDeAtribuicaoAosAvaliadoresCodigo.MANUAL,
        rotulo: 'Outro rótulo',
      },
      regraDeDeliberacao: {
        ...regraDoServidor(),
        modo: { ...regraDoServidor().modo, rotulo: 'Outro modo' },
      },
    });
    const copiaDoTipo: NonNullable<BancaDeclarada['copiaDoTipo']> = {
      rotulo: 'Outro rótulo',
      papel: null,
      exigeDuasOuMaisBancas: true,
      encerraRecursoNaPrimeiraInstancia: true,
    };
    expect(
      mesmasDeclaracoes(bancaRequeridaDe(comConsequencia), bancaRequeridaDe(outroRotulo)),
    ).toBe(true);
    expect(mesmasDeclaracoes({ ...base, id: null }, { ...base, id: 'gravado' })).toBe(true);
    expect(mesmasDeclaracoes({ ...base, identificadorLocal: 'outro' }, base)).toBe(true);
    expect(mesmasDeclaracoes({ ...base, copiaDoTipo }, base)).toBe(true);
    expect(mesmasDeclaracoes({ ...base, posicaoNoTipo: 5 }, base)).toBe(true);
  });
});

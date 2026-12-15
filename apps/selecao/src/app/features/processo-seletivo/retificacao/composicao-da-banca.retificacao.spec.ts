import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { baseDaRetificacao } from './retificacao.testing';
import { semCamposSomenteDeLeitura } from './configuracao-preparada/sem-campos-somente-de-leitura';
import { alterarBanca } from '../wizard/documento/edicoes/bancas.edicao';
import {
  definirLimiteDeCadastrosPorAvaliador,
  definirModalidadesDaConvocacao,
} from '../wizard/documento/edicoes/composicao-da-banca.edicao';
import { configuracaoDoEnvio } from './configuracao-do-envio';

const lugar = { tipo: 'fase', chave: 'fase' } as const;
function base() {
  const original = baseDaRetificacao();
  return {
    ...original,
    documento: {
      ...original.documento,
      cronograma: {
        fases: [
          {
            chave: 'fase',
            tipoFaseCodigo: 'TIPO',
            noMesmoMomentoDaAnterior: false,
            bancasRequeridas: [
              {
                chave: 'banca',
                tipoBancaCodigo: 'TIPO',
                limiteDeCadastrosPorAvaliador: 2,
                regraDeDeliberacao: { minimoDeIntegrantesExigido: 3, futuro: 4 },
              },
            ],
          },
        ],
      },
    },
  };
}
function mudar(valor: number) {
  return (documento: DocumentoDaConfiguracao) =>
    alterarBanca(
      documento,
      lugar,
      'banca',
      (banca) => definirLimiteDeCadastrosPorAvaliador(banca, valor).banca,
    );
}
function mudarModalidades(valores: readonly string[] | undefined) {
  return (documento: DocumentoDaConfiguracao) =>
    alterarBanca(documento, lugar, 'banca', (banca) =>
      definirModalidadesDaConvocacao(banca, valores),
    );
}

function conferirEnvio(edicao: RetificacaoEmEdicao, modalidades: string[] | undefined) {
  const documento = edicao.documento();
  if (!documento) throw new Error('Documento não encontrado.');
  const configuracao = configuracaoDoEnvio(documento);
  const banca = configuracao.cronograma?.fases?.[0].bancasRequeridas?.[0];
  if (modalidades === undefined) expect(banca).not.toHaveProperty('modalidadesDaConvocacao');
  else expect(banca).toHaveProperty('modalidadesDaConvocacao', modalidades);
  expect(JSON.stringify(configuracao).includes('"modalidadesDaConvocacao":[]')).toBe(
    modalidades?.length === 0,
  );
}

describe('composicao na retificacao', () => {
  it('preserva as modalidades no documento enviado e reconhece a edição desfeita', () => {
    TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
    const edicao = TestBed.inject(RetificacaoEmEdicao);
    edicao.abrir(base());
    conferirEnvio(edicao, undefined);
    edicao.aplicar(mudarModalidades(['A']));
    conferirEnvio(edicao, ['A']);
    edicao.aplicar(mudarModalidades([]));
    conferirEnvio(edicao, []);
    expect(edicao.alterada()).toBe(true);
    edicao.aplicar(mudarModalidades(undefined));
    conferirEnvio(edicao, undefined);
    expect(edicao.alterada()).toBe(false);
  });
  it('retira o minimo somente de leitura nas duas posicoes', () => {
    const documento = base().documento;
    const banca = documento.cronograma.fases[0].bancasRequeridas[0];
    const limpo = semCamposSomenteDeLeitura({
      ...documento,
      etapas: [{ chave: 'etapa', bancas: [banca] }],
    });
    expect(limpo.cronograma?.fases?.[0].bancasRequeridas?.[0].regraDeDeliberacao).toEqual({
      futuro: 4,
    });
    expect(limpo.etapas?.[0].bancas?.[0].regraDeDeliberacao).toEqual({ futuro: 4 });
  });
  it('desfaz e reaplica no 412, com conflito quando a mesma banca mudou', () => {
    TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
    const edicao = TestBed.inject(RetificacaoEmEdicao);
    const original = base();
    edicao.abrir(original);
    edicao.aplicar(mudar(5));
    edicao.aplicar(mudar(2));
    expect(edicao.alterada()).toBe(false);
    edicao.aplicar(mudar(5));
    expect(edicao.trocarBase(base()).inclusoesEmConflito).toEqual([]);
    expect(
      edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0]
        .limiteDeCadastrosPorAvaliador,
    ).toBe(5);
    const nova = { ...original, documento: mudar(7)(original.documento) };
    expect(edicao.trocarBase(nova).inclusoesEmConflito).toEqual([
      { parte: 'banca', chave: 'banca', nome: 'Banca sem nome informado', tipoBancaCodigo: 'TIPO' },
    ]);
  });
});

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  TipoRegraCodigo,
  type DocumentoDaConfiguracao,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { ConfirmacaoDeSaida } from '../../wizard/shared/saida-com-ato-digitado.guard';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { SaidaDaRetificacao } from '../saida-da-retificacao.guard';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';

const regra = (codigo: string, tipo: TipoRegraCodigo, valores: object) =>
  ({ codigo, versao: '1', tipo: { codigo: tipo }, ...valores }) as unknown as RegraCatalogoDto;
const ocupacao = (codigo: string) =>
  regra(codigo, TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, { ordemDeOcupacao: ['A'] });
const quadro = (codigo: string) =>
  regra(codigo, TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO, {
    quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
  });
const regras = signal<readonly RegraCatalogoDto[]>([]);

describe('Configuração alterada pela pessoa', () => {
  let edicao: RetificacaoEmEdicao;
  let servico: PreenchimentoDasVagasDaRetificacao;
  let saida: SaidaDaRetificacao;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        RetificacaoEmEdicao,
        PreenchimentoDasVagasDaRetificacao,
        SaidaDaRetificacao,
        { provide: ConfirmacaoDeSaida, useValue: { confirmar: () => false } },
        { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: () => true } },
        {
          provide: PublicacaoDaRetificacao,
          useFactory: () => ({ edicao: TestBed.inject(RetificacaoEmEdicao) }),
        },
        {
          provide: CatalogoDasRegrasDoPreenchimento,
          useValue: { regras, situacao: signal('pronta') },
        },
        {
          provide: RegrasDeDistribuicaoDoDocumento,
          useValue: {
            conjunto: signal(['A']),
            temOfertaAberta: signal(false),
            situacao: signal('pronta'),
          },
        },
      ],
    });
  });

  function abrir(disponiveis: readonly RegraCatalogoDto[], publicado: object = {}): void {
    regras.set(disponiveis);
    const base = baseDaRetificacao();
    edicao = TestBed.inject(RetificacaoEmEdicao);
    edicao.abrir({
      ...base,
      documento: { ...base.documento, ...publicado } as DocumentoDaConfiguracao,
    });
    servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
    saida = TestBed.inject(SaidaDaRetificacao);
    TestBed.tick();
  }

  it('não conta o preenchimento que a tela propôs sozinha', () => {
    abrir([ocupacao('O'), quadro('Q')], { ordemDeRemanejamento: {} });
    expect(edicao.documento()?.preenchimentoDasVagas?.ordemDeOcupacao).toEqual(['A']);
    expect(edicao.alterada()).toBe(true);
    expect(saida.configuracaoAlteradaPelaPessoa()).toBe(false);
  });

  it('não conta a proposta incompleta, mas conta a parte que a pessoa escolheu', () => {
    abrir([ocupacao('O'), quadro('Q'), quadro('R')]);
    expect(servico.temEscolhaEmAndamento()).toBe(true);
    expect(saida.configuracaoAlteradaPelaPessoa()).toBe(false);

    abrir([ocupacao('O'), ocupacao('P'), quadro('Q'), quadro('R')]);
    servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
    expect(edicao.alterada()).toBe(false);
    expect(saida.configuracaoAlteradaPelaPessoa()).toBe(true);
  });

  it('conta a escolha da pessoa que a tela completou depois', () => {
    abrir([ocupacao('O'), ocupacao('P'), quadro('Q'), quadro('R')]);
    servico.escolher('ocupacao', { codigo: 'P', versao: '1' });
    regras.set([ocupacao('O'), ocupacao('P'), quadro('Q')]);
    TestBed.tick();
    expect(edicao.documento()?.preenchimentoDasVagas?.regraDeOcupacao?.codigo).toBe('P');
    expect(saida.configuracaoAlteradaPelaPessoa()).toBe(true);
  });

  it('conta a mudança feita sobre a proposta da tela, até a pessoa a desfazer', () => {
    abrir([ocupacao('O'), quadro('Q')], { etapas: [] });
    edicao.aplicar((documento) => ({ ...documento, etapas: [{ chave: 'nova' }] }));
    expect(saida.configuracaoAlteradaPelaPessoa()).toBe(true);
    edicao.aplicar((documento) => ({ ...documento, etapas: [] }));
    expect(saida.configuracaoAlteradaPelaPessoa()).toBe(false);
  });

  it('conta a troca da regra que a tela propôs', () => {
    abrir([ocupacao('O'), quadro('Q')]);
    regras.set([ocupacao('O'), ocupacao('P'), quadro('Q')]);
    TestBed.tick();
    servico.escolher('ocupacao', { codigo: 'P', versao: '1' });
    expect(saida.configuracaoAlteradaPelaPessoa()).toBe(true);
  });
});

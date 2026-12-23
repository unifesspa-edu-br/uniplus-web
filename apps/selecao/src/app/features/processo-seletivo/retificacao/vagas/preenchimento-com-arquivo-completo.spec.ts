import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  TipoRegraCodigo,
  type DocumentoDaConfiguracao,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { beforeEach, expect, it } from 'vitest';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';

const regra = (codigo: string, tipo: TipoRegraCodigo, valores: object = {}) =>
  ({ codigo, versao: '1', tipo: { codigo: tipo }, ...valores }) as unknown as RegraCatalogoDto;
const ocupacao = regra('OCUPACAO', TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, {
  ordemDeOcupacao: ['A'],
});
const quadro = regra('QUADRO', TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO, {
  quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
});
const regras = signal<readonly RegraCatalogoDto[]>([]);
const cabecalho = { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 } as const;

let edicao: RetificacaoEmEdicao;
let servico: PreenchimentoDasVagasDaRetificacao;

beforeEach(() => {
  regras.set([ocupacao]);
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      PreenchimentoDasVagasDaRetificacao,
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
  edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir(baseDaRetificacao());
  servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
});

it('esquece a escolha incompleta quando o arquivo traz o preenchimento das vagas', () => {
  servico.escolher('ocupacao', { codigo: 'OCUPACAO', versao: '1' });
  expect(servico.temEscolhaEmAndamento()).toBe(true);
  const arquivo = {
    ...cabecalho,
    preenchimentoDasVagas: { ordemDeOcupacao: ['B'] },
  } as DocumentoDaConfiguracao;

  edicao.usarArquivoCompleto(arquivo);
  TestBed.tick();

  expect(servico.temEscolhaEmAndamento()).toBe(false);
  expect(edicao.documento()).toBe(arquivo);
});

it('não acrescenta o preenchimento das vagas que o arquivo não traz', () => {
  const arquivo: DocumentoDaConfiguracao = { ...cabecalho, etapas: [] };
  edicao.usarArquivoCompleto(arquivo);
  regras.set([ocupacao, quadro]);
  TestBed.tick();
  expect(edicao.documento()).toBe(arquivo);

  edicao.descartar();
  TestBed.tick();
  expect(edicao.documento()?.preenchimentoDasVagas?.ordemDeOcupacao).toEqual(['A']);
});

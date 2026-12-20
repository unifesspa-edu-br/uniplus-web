import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  TipoRegraCodigo,
  type DocumentoDaConfiguracao,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { beforeEach, expect, it, vi } from 'vitest';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';
import { conjuntoDoDocumentoParaTeste } from './conjunto-do-documento.testing';

const ocupacao = {
  codigo: 'O',
  versao: '1',
  tipo: { codigo: TipoRegraCodigo.REGRA_OCUPACAO_VAGAS },
  ordemDeOcupacao: ['A'],
} as unknown as RegraCatalogoDto;
const quadro = {
  codigo: 'Q',
  versao: '1',
  tipo: { codigo: TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO },
  quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
} as unknown as RegraCatalogoDto;
const regras = signal<readonly RegraCatalogoDto[]>([]);
const aberta = signal(false);
const outraOcupacao = { ...ocupacao, codigo: 'P' } as RegraCatalogoDto;
const outroQuadro = { ...quadro, codigo: 'R' } as RegraCatalogoDto;
const ocupacaoB = { ...ocupacao, codigo: 'B', ordemDeOcupacao: ['B'] } as RegraCatalogoDto;
const bloco = {
  regraDeOcupacao: { codigo: 'O', versao: '1' },
  regraDoQuadroDeRemanejamento: { codigo: 'Q', versao: '1' },
  ordemDeOcupacao: ['A'],
  quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
};
const escolhaDoBloco = {
  regraDeOcupacao: bloco.regraDeOcupacao,
  regraDoQuadro: bloco.regraDoQuadroDeRemanejamento,
  regraDoMomento: null,
  ordemDeOcupacao: bloco.ordemDeOcupacao,
};
const documento = {
  distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
} as unknown as DocumentoDaConfiguracao;
const vazia = {
  regraDeOcupacao: null,
  regraDoQuadro: null,
  regraDoMomento: null,
  ordemDeOcupacao: [],
};

function abrir(edicao: RetificacaoEmEdicao, doc: DocumentoDaConfiguracao, id = 'processo'): void {
  edicao.abrir({ id, versao: 1, etag: 'versao', documento: doc });
}

function comBloco(): DocumentoDaConfiguracao {
  return { ...documento, preenchimentoDasVagas: bloco } as DocumentoDaConfiguracao;
}

function documentoB(): DocumentoDaConfiguracao {
  return {
    distribuicaoVagas: [{ modalidades: [{ codigo: 'B' }] }],
  } as unknown as DocumentoDaConfiguracao;
}

beforeEach(() => {
  regras.set([ocupacao]);
  aberta.set(false);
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
        useFactory: () => ({
          conjunto: conjuntoDoDocumentoParaTeste(),
          temOfertaAberta: aberta,
          situacao: signal('pronta'),
        }),
      },
    ],
  });
});

it('ao trocar o momento preserva a ordem e o quadro gravados', () => {
  const momento = {
    codigo: 'M',
    versao: '1',
    tipo: { codigo: TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO },
  } as RegraCatalogoDto;
  regras.set([ocupacao, quadro, momento]);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const gravado = {
    ...bloco,
    ordemDeOcupacao: ['B'],
    quadroDeRemanejamento: [{ modalidadeCodigo: 'B', destinos: [] }],
  };
  abrir(edicao, { ...documento, preenchimentoDasVagas: gravado } as DocumentoDaConfiguracao);
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  expect(servico.escolher('momento', { codigo: 'M', versao: '1' })).toEqual(['momento']);
  expect(edicao.documento()?.preenchimentoDasVagas).toEqual({
    ...gravado,
    regraDoMomentoDoRemanejamento: { codigo: 'M', versao: '1' },
  });
});

it.each(['ocupacao', 'quadro'] as const)(
  'ao trocar %s recalcula somente os dados dependentes',
  (parte) => {
    regras.set([ocupacao, outraOcupacao, quadro, outroQuadro]);
    const edicao = TestBed.inject(RetificacaoEmEdicao);
    const gravado = {
      ...bloco,
      ordemDeOcupacao: ['B'],
      quadroDeRemanejamento: [{ modalidadeCodigo: 'B', destinos: [] }],
    };
    abrir(edicao, { ...documento, preenchimentoDasVagas: gravado } as DocumentoDaConfiguracao);
    const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
    servico.escolher(parte, { codigo: parte === 'ocupacao' ? 'P' : 'R', versao: '1' });
    const resultado = edicao.documento()?.preenchimentoDasVagas;
    expect(resultado?.ordemDeOcupacao).toEqual(parte === 'ocupacao' ? ['A'] : ['B']);
    expect(resultado?.quadroDeRemanejamento).toEqual(
      parte === 'quadro' ? bloco.quadroDeRemanejamento : gravado.quadroDeRemanejamento,
    );
  },
);

it('mantém a escolha do documento quando a escolha não forma bloco', () => {
  regras.set([ocupacao, quadro, outroQuadro]);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  abrir(edicao, comBloco());
  const aplicar = vi.spyOn(edicao, 'aplicar');
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
  const anterior = servico.escolha();
  servico.escolher('quadro', null);
  expect(servico.escolha()).toEqual(anterior);
  expect(aplicar).not.toHaveBeenCalled();
});

it('descarta a escolha parcial junto com a edição', () => {
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  edicao.descartar();
  TestBed.tick();
  expect(servico.escolha()).toEqual(vazia);
});

it('preenchimento automático depois de trocar a base não gera aviso falso', () => {
  regras.set([ocupacao, ocupacaoB]);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  abrir(edicao, documento, 'A');
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
  expect(servico.escolha().regraDeOcupacao?.codigo).toBe('O');
  expect(servico.aviso()).toBeNull();
  abrir(edicao, documentoB(), 'B');
  TestBed.tick();
  expect(servico.escolha().regraDeOcupacao?.codigo).toBe('B');
  expect(servico.aviso()).toBeNull();
});

it('deriva a escolha do bloco e mantém os campos quando não forma outro bloco', () => {
  regras.set([ocupacao, quadro, outroQuadro]);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  abrir(edicao, comBloco());
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
  expect(servico.escolha()).toEqual(escolhaDoBloco);
  servico.escolher('quadro', null);
  expect(edicao.documento()?.preenchimentoDasVagas).toEqual(bloco);
  expect(servico.escolha()).toEqual(escolhaDoBloco);
});

it('remove a escolha explícita indisponível e anuncia uma vez', () => {
  regras.set([ocupacao, outraOcupacao]);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  abrir(edicao, documento);
  const anuncio = vi.spyOn(TestBed.inject(AnuncioDaConclusao), 'anunciar');
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  edicao.aplicar(() => documentoB());
  TestBed.tick();
  expect(servico.escolha().regraDeOcupacao).toBeNull();
  expect(servico.aviso()).toBeTruthy();
  expect(anuncio).toHaveBeenCalledOnce();
});

function escolherOcupacaoInicial(): {
  edicao: RetificacaoEmEdicao;
  servico: PreenchimentoDasVagasDaRetificacao;
} {
  regras.set([ocupacao, outraOcupacao]);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  abrir(edicao, documento);
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  return { edicao, servico };
}

it('anuncia uma escolha explícita perdida mesmo quando a substituição forma bloco', () => {
  const anuncio = vi.spyOn(TestBed.inject(AnuncioDaConclusao), 'anunciar');
  const { edicao, servico } = escolherOcupacaoInicial();
  regras.set([
    ocupacaoB,
    { ...quadro, quadroDeRemanejamento: [{ modalidadeCodigo: 'B', destinos: [] }] },
  ]);
  edicao.aplicar(() => documentoB());
  TestBed.tick();
  expect(edicao.documento()?.preenchimentoDasVagas?.regraDeOcupacao?.codigo).toBe('B');
  expect(servico.aviso()).toBeTruthy();
  expect(anuncio).toHaveBeenCalledOnce();
});

it.each(['descartar', 'fechar', 'trocar'] as const)('limpa o aviso ao %s a edição', (acao) => {
  const { edicao, servico } = escolherOcupacaoInicial();
  edicao.aplicar(() => documentoB());
  TestBed.tick();
  expect(servico.aviso()).toBeTruthy();
  if (acao === 'trocar') abrir(edicao, documentoB(), 'nova');
  else edicao[acao]();
  TestBed.tick();
  expect(servico.aviso()).toBeNull();
});

it('com oferta aberta não grava e lê a escolha somente do bloco', () => {
  aberta.set(true);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  abrir(edicao, documento);
  const aplicar = vi.spyOn(edicao, 'aplicar');
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  expect(servico.escolha()).toEqual(vazia);
  abrir(edicao, comBloco(), 'B');
  TestBed.tick();
  servico.escolher('quadro', null);
  expect(servico.escolha()).toEqual(escolhaDoBloco);
  expect(aplicar).not.toHaveBeenCalled();
});

it('oculta a escolha parcial quando a distribuição passa a ser aberta', () => {
  const { servico } = escolherOcupacaoInicial();
  expect(servico.escolha().regraDeOcupacao?.codigo).toBe('O');
  aberta.set(true);
  expect(servico.escolha()).toEqual(vazia);
});

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  TipoRegraCodigo,
  type DocumentoDaConfiguracao,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';
import { SaidaDaRetificacao } from '../saida-da-retificacao.guard';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { ConfirmacaoDeSaida } from '../../wizard/shared/saida-com-ato-digitado.guard';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { ConversaoDasExigenciasNovas } from '../exigencias/conversao-das-exigencias-novas.service';
import { AtoDaRetificacaoEmEdicao } from '../ato-da-retificacao-em-edicao';
import { ArquivosDaRetificacao } from '../arquivos-da-retificacao';
import { EnvioDaRetificacao } from '../envio-da-retificacao.service';
import { AnaliseDaRetificacao } from '../analise-da-retificacao.service';
import { CiclosNovosDaRetificacao } from '../ciclos-novos-da-retificacao';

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
const antigo = {
  regraDeOcupacao: { codigo: 'X', versao: '1' },
  regraDoQuadroDeRemanejamento: { codigo: 'Y', versao: '1' },
  ordemDeOcupacao: ['A'],
  quadroDeRemanejamento: [],
};

const providers = [
  RetificacaoEmEdicao,
  PreenchimentoDasVagasDaRetificacao,
  SaidaDaRetificacao,
  PublicacaoDaRetificacao,
  { provide: ConfirmacaoDeSaida, useValue: { confirmar: () => false } },
  { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: () => true } },
  { provide: CatalogoDeDocumentos, useValue: {} },
  { provide: CatalogoDeFases, useValue: { fases: () => [] } },
  { provide: LeituraDaVersaoVigente, useValue: { estado: () => ({ estado: 'fechada' }) } },
  { provide: ConversaoDasExigenciasNovas, useValue: { faltas: () => [] } },
  {
    provide: AtoDaRetificacaoEmEdicao,
    useValue: { faltas: () => [], faltasDoPeriodo: () => [], preenchido: () => false },
  },
  { provide: ArquivosDaRetificacao, useValue: { faltas: () => [], preenchido: () => false } },
  { provide: EnvioDaRetificacao, useValue: { estado: () => ({ estado: 'parado' }) } },
  { provide: AnaliseDaRetificacao, useValue: {} },
  { provide: CiclosNovosDaRetificacao, useValue: { marcados: () => [] } },
  {
    provide: CatalogoDasRegrasDoPreenchimento,
    useValue: { regras: signal([ocupacao, quadro]), situacao: signal('pronta') },
  },
  {
    provide: RegrasDeDistribuicaoDoDocumento,
    useValue: {
      conjunto: signal(['A']),
      temOfertaAberta: signal(false),
      situacao: signal('pronta'),
    },
  },
];

function preparar() {
  TestBed.configureTestingModule({ providers });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const documento = { preenchimentoDasVagas: antigo } as unknown as DocumentoDaConfiguracao;
  edicao.abrir({ id: 'processo', versao: 1, etag: 'v', documento });
  return { edicao, servico: TestBed.inject(PreenchimentoDasVagasDaRetificacao) };
}

it('guarda a primeira regra e grava ambas após a segunda escolha', () => {
  const { edicao, servico } = preparar();
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  expect(edicao.documento()?.preenchimentoDasVagas).toEqual(antigo);
  expect(servico.temEscolhaEmAndamento()).toBe(true);
  expect(servico.escolha().regraDeOcupacao?.codigo).toBe('O');
  expect(servico.aviso()).toBeNull();
  servico.escolher('quadro', { codigo: 'Q', versao: '1' });
  expect(edicao.documento()?.preenchimentoDasVagas?.regraDeOcupacao?.codigo).toBe('O');
  expect(edicao.documento()?.preenchimentoDasVagas?.regraDoQuadroDeRemanejamento?.codigo).toBe('Q');
  expect(servico.temEscolhaEmAndamento()).toBe(false);
});

it('considera a escolha parcial pendente ao sair', () => {
  const { servico } = preparar();
  const saida = TestBed.inject(SaidaDaRetificacao);
  expect(saida.preenchido()).toBe(false);
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  expect(saida.preenchido()).toBe(true);
  expect(saida.pendente()).toBe(true);
});

it('impede o envio enquanto falta concluir a escolha', () => {
  const { servico } = preparar();
  const publicacao = TestBed.inject(PublicacaoDaRetificacao);
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  expect(publicacao.faltas()).toContainEqual({
    campo: 'preenchimentoDasVagas',
    mensagem: 'Conclua a escolha das regras de preenchimento das vagas.',
    mostraAntesDoEnvio: true,
  });
  expect(publicacao.faltas().length).toBeGreaterThan(0);
});

it('remove a falta ao concluir as duas escolhas', () => {
  const { edicao, servico } = preparar();
  const publicacao = TestBed.inject(PublicacaoDaRetificacao);
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  expect(publicacao.faltas().some((f) => f.campo === 'preenchimentoDasVagas')).toBe(true);
  servico.escolher('quadro', { codigo: 'Q', versao: '1' });
  expect(edicao.documento()?.preenchimentoDasVagas?.regraDoQuadroDeRemanejamento?.codigo).toBe('Q');
  expect(servico.temEscolhaEmAndamento()).toBe(false);
  expect(publicacao.faltas().some((f) => f.campo === 'preenchimentoDasVagas')).toBe(false);
});

it('remove a falta e restaura a saída ao descartar a escolha parcial', () => {
  const { edicao, servico } = preparar();
  const saida = TestBed.inject(SaidaDaRetificacao);
  const publicacao = TestBed.inject(PublicacaoDaRetificacao);
  expect(saida.preenchido()).toBe(false);
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  expect(publicacao.faltas().some((f) => f.campo === 'preenchimentoDasVagas')).toBe(true);
  edicao.descartar();
  expect(publicacao.faltas().some((f) => f.campo === 'preenchimentoDasVagas')).toBe(false);
  expect(saida.preenchido()).toBe(false);
});

it('descartar elimina a escolha parcial e conserva o documento', () => {
  const { edicao, servico } = preparar();
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  edicao.descartar();
  expect(servico.temEscolhaEmAndamento()).toBe(false);
  expect(edicao.documento()?.preenchimentoDasVagas).toEqual(antigo);
});

it('troca diretamente quando apenas uma regra gravada está fora do catálogo', () => {
  const { edicao, servico } = preparar();
  const bloco = { ...antigo, regraDoQuadroDeRemanejamento: { codigo: 'Q', versao: '1' } };
  edicao.abrir({
    id: 'processo',
    versao: 1,
    etag: 'v',
    documento: { preenchimentoDasVagas: bloco } as unknown as DocumentoDaConfiguracao,
  });
  expect(servico.escolher('ocupacao', { codigo: 'O', versao: '1' })).toBe(true);
  expect(edicao.documento()?.preenchimentoDasVagas?.regraDeOcupacao?.codigo).toBe('O');
  expect(servico.temEscolhaEmAndamento()).toBe(false);
});

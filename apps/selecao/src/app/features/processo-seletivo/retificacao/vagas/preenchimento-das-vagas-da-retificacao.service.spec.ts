import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  TipoRegraCodigo,
  type DocumentoDaConfiguracao,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { beforeEach, expect, it, vi } from 'vitest';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';
import { conjuntoDoDocumentoParaTeste } from './conjunto-do-documento.testing';
import { SaidaDaRetificacao } from '../saida-da-retificacao.guard';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { ConfirmacaoDeSaida } from '../../wizard/shared/saida-com-ato-digitado.guard';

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
const documento = {
  distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
} as unknown as DocumentoDaConfiguracao;
const regras = signal<readonly RegraCatalogoDto[]>([]);
function abrir(edicao: RetificacaoEmEdicao): void {
  edicao.abrir({ id: 'processo', versao: 1, etag: 'v', documento });
}
beforeEach(() => {
  regras.set([ocupacao, quadro]);
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      PreenchimentoDasVagasDaRetificacao,
      SaidaDaRetificacao,
      { provide: ConfirmacaoDeSaida, useValue: { confirmar: () => false } },
      { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: () => true } },
      {
        provide: PublicacaoDaRetificacao,
        useFactory: () => ({
          edicao: TestBed.inject(RetificacaoEmEdicao),
          envio: { estado: () => ({ estado: 'parado' }) },
          ato: { preenchido: () => false },
          arquivos: { preenchido: () => false },
          ciclos: { marcados: () => [] },
        }),
      },
      {
        provide: CatalogoDasRegrasDoPreenchimento,
        useValue: { regras, situacao: signal('pronta') },
      },
      {
        provide: RegrasDeDistribuicaoDoDocumento,
        useFactory: () => ({
          conjunto: conjuntoDoDocumentoParaTeste(),
          temOfertaAberta: signal(false),
          situacao: signal('pronta'),
        }),
      },
    ],
  });
});
it('avisa sobre escolha parcial e deixa de avisar depois do descarte', () => {
  regras.set([ocupacao, { ...ocupacao, codigo: 'P' }, quadro, { ...quadro, codigo: 'R' }]);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  abrir(edicao);
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  const saida = TestBed.inject(SaidaDaRetificacao);
  TestBed.tick();
  expect(saida.preenchido()).toBe(false);
  expect(saida.pendente()).toBe(false);
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  expect(saida.preenchido()).toBe(true);
  expect(saida.pendente()).toBe(true);
  edicao.descartar();
  expect(saida.preenchido()).toBe(false);
  expect(saida.pendente()).toBe(false);
});
it('aplica opções únicas uma vez e preserva o bloco existente', () => {
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  abrir(edicao);
  const aplicar = vi.spyOn(edicao, 'aplicar');
  TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
  expect(edicao.documento()?.preenchimentoDasVagas).toBeTruthy();
  expect(aplicar).toHaveBeenCalledOnce();
  regras.set([...regras()]);
  TestBed.tick();
  expect(aplicar).toHaveBeenCalledOnce();
});
it('descarta a escolha em andamento ao trocar de base e fechar', () => {
  regras.set([ocupacao, { ...ocupacao, codigo: 'P' }]);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  abrir(edicao);
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  abrir(edicao);
  expect(servico.escolha().regraDeOcupacao).toBeNull();
  servico.escolher('ocupacao', { codigo: 'O', versao: '1' });
  edicao.fechar();
  expect(servico.escolha().regraDeOcupacao).toBeNull();
});

it('ao escolher o momento preserva o restante do bloco publicado', () => {
  const momento = {
    codigo: 'M',
    versao: '1',
    tipo: { codigo: TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO },
  } as unknown as RegraCatalogoDto;
  regras.set([ocupacao, quadro, momento]);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const bloco = {
    regraDeOcupacao: { codigo: 'O', versao: '1' },
    regraDoQuadroDeRemanejamento: { codigo: 'Q', versao: '1' },
    ordemDeOcupacao: ['A'],
    quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
  };
  edicao.abrir({
    id: 'processo',
    versao: 1,
    etag: 'v',
    documento: { ...documento, preenchimentoDasVagas: bloco },
  });
  const servico = TestBed.inject(PreenchimentoDasVagasDaRetificacao);
  TestBed.tick();
  servico.escolher('momento', { codigo: 'M', versao: '1' });
  expect(edicao.documento()?.preenchimentoDasVagas).toEqual({
    ...bloco,
    regraDoMomentoDoRemanejamento: { codigo: 'M', versao: '1' },
  });
});

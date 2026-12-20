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
const momento = {
  codigo: 'M',
  versao: '1',
  tipo: { codigo: TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO },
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
    useValue: { regras: signal([ocupacao, quadro, momento]), situacao: signal('pronta') },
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

function preparar(semQuadro = false) {
  TestBed.configureTestingModule({ providers });
  if (semQuadro)
    TestBed.overrideProvider(CatalogoDasRegrasDoPreenchimento, {
      useValue: { regras: signal([ocupacao, momento]), situacao: signal('pronta') },
    });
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
  expect(servico.escolher('ocupacao', { codigo: 'O', versao: '1' })).toEqual(['ocupacao']);
  expect(edicao.documento()?.preenchimentoDasVagas?.regraDeOcupacao?.codigo).toBe('O');
  expect(servico.temEscolhaEmAndamento()).toBe(false);
});

const campos = {
  ocupacao: 'regraDeOcupacao',
  quadro: 'regraDoQuadroDeRemanejamento',
  momento: 'regraDoMomentoDoRemanejamento',
} as const;
type Parte = keyof typeof campos;
const novas = {
  ocupacao: { codigo: 'O', versao: '1' },
  quadro: { codigo: 'Q', versao: '1' },
  momento: null,
};

function blocoComPartesIndisponiveis(partes: readonly Parte[]) {
  const bloco = {
    ...antigo,
    regraDeOcupacao: novas.ocupacao,
    regraDoQuadroDeRemanejamento: novas.quadro,
    regraDoMomentoDoRemanejamento: { codigo: 'M', versao: '1' },
  };
  for (const parte of partes)
    Object.assign(bloco, { [campos[parte]]: { codigo: 'X', versao: '1' } });
  return bloco;
}

function abrirComPartesIndisponiveis(partes: readonly Parte[], semQuadro = false) {
  const contexto = preparar(semQuadro);
  const bloco = blocoComPartesIndisponiveis(partes);
  contexto.edicao.abrir({
    id: 'processo',
    versao: 1,
    etag: 'v',
    documento: { preenchimentoDasVagas: bloco } as unknown as DocumentoDaConfiguracao,
  });
  return { ...contexto, bloco };
}

it.each([[['ocupacao', 'quadro']], [['ocupacao', 'quadro', 'momento']]] as const)(
  'recusa a troca quando não há substituta para o quadro: %s',
  (partes) => {
    const contexto = abrirComPartesIndisponiveis(partes, true);
    expect(contexto.servico.escolher('ocupacao', novas.ocupacao)).toEqual([]);
    expect(contexto.servico.aviso()).toContain('não pôde ser gravada');
    expect(contexto.servico.temEscolhaEmAndamento()).toBe(false);
    expect(contexto.edicao.documento()?.preenchimentoDasVagas).toEqual(contexto.bloco);
  },
);

function verificarParcial(contexto: ReturnType<typeof abrirComPartesIndisponiveis>) {
  expect(contexto.edicao.documento()?.preenchimentoDasVagas).toEqual(contexto.bloco);
  expect(contexto.servico.temEscolhaEmAndamento()).toBe(true);
  expect(TestBed.inject(SaidaDaRetificacao).preenchido()).toBe(true);
  expect(
    TestBed.inject(PublicacaoDaRetificacao)
      .faltas()
      .some((f) => f.campo === 'preenchimentoDasVagas'),
  ).toBe(true);
}

function verificarConclusao(
  contexto: ReturnType<typeof abrirComPartesIndisponiveis>,
  partes: readonly Parte[],
) {
  const resultado = contexto.edicao.documento()?.preenchimentoDasVagas;
  expect(resultado?.regraDeOcupacao).toEqual(novas.ocupacao);
  expect(resultado?.regraDoQuadroDeRemanejamento).toEqual(novas.quadro);
  expect(resultado?.regraDoMomentoDoRemanejamento ?? null).toEqual(
    partes.includes('momento') ? null : contexto.bloco.regraDoMomentoDoRemanejamento,
  );
  expect(contexto.servico.temEscolhaEmAndamento()).toBe(false);
  expect(
    TestBed.inject(PublicacaoDaRetificacao)
      .faltas()
      .some((f) => f.campo === 'preenchimentoDasVagas'),
  ).toBe(false);
}

it.each([
  ['ocupacao', 'quadro'],
  ['quadro', 'ocupacao'],
  ['ocupacao', 'momento'],
  ['momento', 'ocupacao'],
  ['quadro', 'momento'],
  ['momento', 'quadro'],
  ['ocupacao', 'quadro', 'momento'],
  ['momento', 'ocupacao', 'quadro'],
  ['quadro', 'momento', 'ocupacao'],
] as const)('guarda as trocas em ordem %s %s', (...partes) => {
  const contexto = abrirComPartesIndisponiveis(partes);
  for (const parte of partes.slice(0, -1)) {
    contexto.servico.escolher(parte, novas[parte]);
    verificarParcial(contexto);
  }
  const ultima: Parte = partes[partes.length - 1];
  contexto.servico.escolher(ultima, novas[ultima]);
  verificarConclusao(contexto, partes);
});

it('recusa regra não oferecida quando há outras partes indisponíveis', () => {
  const contexto = abrirComPartesIndisponiveis(['ocupacao', 'momento']);
  expect(contexto.servico.escolher('ocupacao', { codigo: 'inexistente', versao: '1' })).toEqual([]);
  expect(contexto.edicao.documento()?.preenchimentoDasVagas).toEqual(contexto.bloco);
  expect(contexto.servico.temEscolhaEmAndamento()).toBe(false);
  expect(contexto.servico.aviso()).toContain('não pôde ser gravada');
});

it('guarda a regra de momento oferecida até trocar a ocupação indisponível', () => {
  const contexto = abrirComPartesIndisponiveis(['ocupacao', 'momento']);
  contexto.servico.escolher('momento', { codigo: 'M', versao: '1' });
  verificarParcial(contexto);
  contexto.servico.escolher('ocupacao', novas.ocupacao);
  expect(contexto.edicao.documento()?.preenchimentoDasVagas?.regraDoMomentoDoRemanejamento).toEqual(
    { codigo: 'M', versao: '1' },
  );
  expect(contexto.servico.temEscolhaEmAndamento()).toBe(false);
});

it.each([
  ['ocupacao', 'momento'],
  ['momento', 'ocupacao'],
] as const)('preserva o quadro gravado ao trocar %s e %s', (primeira, segunda) => {
  const contexto = abrirComPartesIndisponiveis(['ocupacao', 'momento']);
  const bloco = {
    ...contexto.bloco,
    quadroDeRemanejamento: [{ modalidadeCodigo: 'Z', destinos: ['Z'] }],
  };
  contexto.edicao.abrir({
    id: 'processo',
    versao: 1,
    etag: 'v',
    documento: { preenchimentoDasVagas: bloco } as unknown as DocumentoDaConfiguracao,
  });
  contexto.servico.escolher(
    primeira,
    primeira === 'momento' ? { codigo: 'M', versao: '1' } : novas.ocupacao,
  );
  contexto.servico.escolher(
    segunda,
    segunda === 'momento' ? { codigo: 'M', versao: '1' } : novas.ocupacao,
  );
  const resultado = contexto.edicao.documento()?.preenchimentoDasVagas;
  expect(resultado?.quadroDeRemanejamento).toEqual(bloco.quadroDeRemanejamento);
  expect(resultado?.regraDoQuadroDeRemanejamento).toEqual(bloco.regraDoQuadroDeRemanejamento);
  expect(resultado?.ordemDeOcupacao).toEqual(['A']);
  expect(resultado?.regraDoMomentoDoRemanejamento).toEqual({ codigo: 'M', versao: '1' });
});

it('preserva o momento gravado ao trocar ocupação e quadro', () => {
  const contexto = abrirComPartesIndisponiveis(['ocupacao', 'quadro']);
  contexto.servico.escolher('ocupacao', novas.ocupacao);
  contexto.servico.escolher('quadro', novas.quadro);
  expect(contexto.edicao.documento()?.preenchimentoDasVagas?.regraDoMomentoDoRemanejamento).toEqual(
    contexto.bloco.regraDoMomentoDoRemanejamento,
  );
});

it('informa as duas regras gravadas ao concluir escolhas pendentes', () => {
  const contexto = abrirComPartesIndisponiveis(['ocupacao', 'quadro']);
  expect(contexto.servico.escolher('ocupacao', novas.ocupacao)).toEqual([]);
  expect(contexto.servico.escolher('quadro', novas.quadro).sort()).toEqual(['ocupacao', 'quadro']);
});

function carregarRecusas(publicacao: PublicacaoDaRetificacao): void {
  publicacao.recusas.set(
    ['regraDeOcupacao', 'regraDoQuadroDeRemanejamento'].map((campo, ordem) => ({
      campo: `/preenchimentoDasVagas/${campo}`,
      ordem,
      codigo: 'erro',
      mensagem: 'Recusa',
      pagina: null,
      identificadores: [],
    })),
  );
}

it('retira as recusas dos dois grupos ao gravar as duas regras', () => {
  const contexto = abrirComPartesIndisponiveis(['ocupacao', 'quadro']);
  const publicacao = TestBed.inject(PublicacaoDaRetificacao);
  carregarRecusas(publicacao);
  contexto.servico
    .escolher('ocupacao', novas.ocupacao)
    .forEach((parte) => publicacao.retirarRecusasDoPreenchimento(parte));
  expect(publicacao.recusasDoPreenchimento()).toHaveLength(2);
  contexto.servico
    .escolher('quadro', novas.quadro)
    .forEach((parte) => publicacao.retirarRecusasDoPreenchimento(parte));
  expect(publicacao.recusasDoPreenchimento()).toHaveLength(0);
});

it('substitui todas as partes quando as três regras são trocadas', () => {
  const contexto = abrirComPartesIndisponiveis(['ocupacao', 'quadro', 'momento']);
  contexto.servico.escolher('ocupacao', novas.ocupacao);
  contexto.servico.escolher('quadro', novas.quadro);
  contexto.servico.escolher('momento', { codigo: 'M', versao: '1' });
  expect(contexto.edicao.documento()?.preenchimentoDasVagas).toEqual({
    regraDeOcupacao: novas.ocupacao,
    regraDoQuadroDeRemanejamento: novas.quadro,
    regraDoMomentoDoRemanejamento: { codigo: 'M', versao: '1' },
    ordemDeOcupacao: ['A'],
    quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
  });
});

it('grava o bloco calculado inteiro quando o documento não tem bloco', () => {
  const contexto = preparar();
  contexto.edicao.abrir({
    id: 'processo',
    versao: 1,
    etag: 'v',
    documento: {} as DocumentoDaConfiguracao,
  });
  contexto.servico.escolher('ocupacao', novas.ocupacao);
  contexto.servico.escolher('quadro', novas.quadro);
  expect(contexto.edicao.documento()?.preenchimentoDasVagas).toMatchObject({
    regraDeOcupacao: novas.ocupacao,
    regraDoQuadroDeRemanejamento: novas.quadro,
    ordemDeOcupacao: ['A'],
    quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
  });
});

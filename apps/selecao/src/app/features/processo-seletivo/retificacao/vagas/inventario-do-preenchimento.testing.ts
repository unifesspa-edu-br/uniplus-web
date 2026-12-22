import { signal } from '@angular/core';
import { AppConfigService } from '@uniplus/shared-data/config';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import {
  TipoRegraCodigo,
  type DocumentoDaConfiguracao,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { ConfirmacaoDeSaida } from '../../wizard/shared/saida-com-ato-digitado.guard';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { SaidaDaRetificacao } from '../saida-da-retificacao.guard';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { ConversaoDasExigenciasNovas } from '../exigencias/conversao-das-exigencias-novas.service';
import { AtoDaRetificacaoEmEdicao } from '../ato-da-retificacao-em-edicao';
import { ArquivosDaRetificacao } from '../arquivos-da-retificacao';
import { EnvioDaRetificacao } from '../envio-da-retificacao.service';
import { AnaliseDaRetificacao } from '../analise-da-retificacao.service';
import { CiclosNovosDaRetificacao } from '../ciclos-novos-da-retificacao';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';
import { PreenchimentoDasVagasDaRetificacaoComponent } from './preenchimento-das-vagas-da-retificacao.component';

export type Parte = 'ocupacao' | 'quadro' | 'momento';
export type Estado = 'DISPONIVEL' | 'FORA_COM_SUBSTITUTA' | 'FORA_SEM_SUBSTITUTA' | 'SEM_REGRA';
export type Estados = Record<Parte, Estado>;
export const partes: Parte[] = ['ocupacao', 'quadro', 'momento'];
export const campos = {
  ocupacao: 'regraDeOcupacao',
  quadro: 'regraDoQuadroDeRemanejamento',
  momento: 'regraDoMomentoDoRemanejamento',
} as const;
export const novas = {
  ocupacao: { codigo: 'O', versao: '1' },
  quadro: { codigo: 'Q', versao: '1' },
  momento: { codigo: 'M', versao: '1' },
};
const tipos = {
  ocupacao: TipoRegraCodigo.REGRA_OCUPACAO_VAGAS,
  quadro: TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO,
  momento: TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO,
};

function regra(parte: Parte): RegraCatalogoDto {
  return {
    ...novas[parte],
    tipo: { codigo: tipos[parte] },
    ordemDeOcupacao: ['A'],
    quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
  } as unknown as RegraCatalogoDto;
}

function blocoInicial(estados: Estados) {
  const ref = (parte: Parte) =>
    estados[parte] === 'SEM_REGRA'
      ? undefined
      : estados[parte] === 'DISPONIVEL'
        ? { codigo: `ANTIGA_${parte}`, versao: '1' }
        : { codigo: 'X', versao: '1' };
  return {
    regraDeOcupacao: ref('ocupacao'),
    regraDoQuadroDeRemanejamento: ref('quadro'),
    regraDoMomentoDoRemanejamento: ref('momento'),
    ordemDeOcupacao: ['A'],
    quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: ['A'] }],
  };
}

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
    provide: RegrasDeDistribuicaoDoDocumento,
    useValue: {
      conjunto: signal(['A']),
      temOfertaAberta: signal(false),
      situacao: signal('pronta'),
    },
  },
];

function configurar(estados: Estados) {
  const regras = partes.filter((p) => estados[p] !== 'FORA_SEM_SUBSTITUTA').map(regra);
  for (const parte of partes.filter((p) => estados[p] === 'DISPONIVEL'))
    regras.push({ ...regra(parte), codigo: `ANTIGA_${parte}` });
  TestBed.configureTestingModule({
    providers: [
      ...providers,
      {
        provide: CatalogoDasRegrasDoPreenchimento,
        useValue: { regras: signal(regras), situacao: signal('pronta') },
      },
    ],
  });
}

function abrir(bloco: ReturnType<typeof blocoInicial>) {
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({
    id: 'processo',
    versao: 1,
    etag: 'v',
    documento: { preenchimentoDasVagas: bloco } as unknown as DocumentoDaConfiguracao,
  });
  return edicao;
}

export function montar(estados: Estados) {
  configurar(estados);
  const bloco = blocoInicial(estados);
  const edicao = abrir(bloco);
  return {
    edicao,
    bloco,
    servico: TestBed.inject(PreenchimentoDasVagasDaRetificacao),
    saida: TestBed.inject(SaidaDaRetificacao),
    publicacao: TestBed.inject(PublicacaoDaRetificacao),
  };
}

function regrasDaTela(estados: Estados, extra?: Parte) {
  return partes.flatMap((p) => {
    if (estados[p] === 'FORA_SEM_SUBSTITUTA' || estados[p] === 'SEM_REGRA') return [];
    const atual = estados[p] === 'DISPONIVEL' ? { ...regra(p), codigo: `ANTIGA_${p}` } : regra(p);
    return p === extra ? [atual, { ...regra(p), codigo: `EXTRA_${p}` }] : [atual];
  });
}

function distribuicaoDaTela() {
  return {
    provide: RegrasDeDistribuicaoDoDocumento,
    useValue: {
      conjunto: signal(['A']),
      temOfertaAberta: signal(false),
      situacao: signal('pronta'),
    },
  };
}

function provedoresDaTela(regras: RegraCatalogoDto[]) {
  return [
    PreenchimentoDasVagasDaRetificacao,
    {
      provide: CatalogoDasRegrasDoPreenchimento,
      useValue: { regras: signal(regras), situacao: signal('pronta'), carregar: vi.fn() },
    },
    distribuicaoDaTela(),
    { provide: ModalidadesApi, useValue: { listar: () => of([]) } },
    { provide: AppConfigService, useValue: { config: () => ({}) } },
  ];
}

function usarEnvioReal(): void {
  TestBed.overrideProvider(EnvioDaRetificacao, {
    useFactory: () => new EnvioDaRetificacao(),
    deps: [],
  });
}

export function montarTelaComPublicacao(estados: Estados, extra?: Parte, envioReal = false) {
  configurar(estados);
  if (envioReal) usarEnvioReal();
  TestBed.overrideComponent(PreenchimentoDasVagasDaRetificacaoComponent, {
    remove: { providers: [CatalogoDasRegrasDoPreenchimento, RegrasDeDistribuicaoDoDocumento] },
    add: {
      providers: provedoresDaTela(regrasDaTela(estados, extra)),
    },
  });
  const edicao = abrir(blocoInicial(estados));
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  return { fixture, edicao, publicacao: TestBed.inject(PublicacaoDaRetificacao) };
}

export function montarTela(estados: Estados, extra?: Parte) {
  return montarTelaComPublicacao(estados, extra).fixture.nativeElement as HTMLElement;
}

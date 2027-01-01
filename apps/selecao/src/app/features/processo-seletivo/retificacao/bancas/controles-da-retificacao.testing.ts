import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { vi } from 'vitest';
import {
  ConsequenciaDoDescumprimentoCodigo,
  MotivosDeDecisaoApi,
} from '@uniplus/shared-data/selecao';
import { provideTiposDeDecisaoDaApi } from '../../wizard/shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDeMotivos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-motivos.service';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../wizard/passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { VocabulariosDaRegra } from '../../wizard/shared/deliberacao/vocabularios-da-regra.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { BancasDaRetificacaoComponent } from './bancas-da-retificacao.component';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import type { DiferencaDasBancas } from './diferencas-das-bancas';
import { provideSubclassificacoesDosMotivos } from '../../wizard/shared/motivos/subclassificacoes-dos-motivos-da-api.testing';

export function documentoComItem(base: DocumentoDaConfiguracao): DocumentoDaConfiguracao {
  const copia = structuredClone(base);
  const banca = copia.cronograma?.fases?.[0].bancasRequeridas?.[0];
  if (!banca) throw new Error('Banca ausente');
  Object.assign(banca, { itensDeConferencia: [{ chave: 'item', texto: 'Documento' }] });
  return copia;
}

const parteDoItem: DiferencaDasBancas['parte'] = {
  tipo: 'fase',
  chave: 'fase',
  faseChave: 'fase',
  nome: 'Inscrição',
  bancas: [],
  recursos: [],
  publicacoes: [],
};

export function diferencaDoItem(base: DocumentoDaConfiguracao): DiferencaDasBancas {
  return {
    parte: parteDoItem,
    estado: 'itemAlterado',
    banca: base.cronograma?.fases?.[0].bancasRequeridas?.[0],
    itemChave: 'item',
    campos: [],
  };
}

export function leituraComFaseEmAndamento() {
  const andamento = new Map([['fase', 'EM_ANDAMENTO']]);
  return {
    provide: LeituraDaVersaoVigente,
    useValue: {
      andamentoConhecido: (chave: string) => andamento.has(chave),
      faseConcluida: (chave: string) => andamento.get(chave) === 'CONCLUIDA',
    },
  };
}

export function comRecurso(
  documento: DocumentoDaConfiguracao,
  regraRecurso: object,
): DocumentoDaConfiguracao {
  const fase = documento.cronograma?.fases?.[0];
  return {
    ...documento,
    cronograma: { ...documento.cronograma, fases: [{ ...fase, regraRecurso }] },
  } as DocumentoDaConfiguracao;
}

export function comRegra(documento: DocumentoDaConfiguracao): DocumentoDaConfiguracao {
  const fase = documento.cronograma?.fases?.[0];
  const banca = { chave: 'banca', tipoBancaCodigo: 'TIPO', regraDeDeliberacao: regra() };
  return {
    ...documento,
    cronograma: { ...documento.cronograma, fases: [{ ...fase, bancasRequeridas: [banca] }] },
  } as DocumentoDaConfiguracao;
}

function regra() {
  return {
    modo: 'COLEGIADA_COM_VOTACAO',
    integrantes: 4,
    suplentes: 1,
    quorum: 2,
    desconhecido: { valor: 'guardado' },
  };
}

export const casosDosParametros = [
  ['prazoValor', 'prazo-interposicao-valor', '3', 3, 'input'],
  ['prazoUnidade', 'prazo-interposicao-unidade', 'DIAS', 'DIAS', 'change'],
  ['admiteInstanciaSuperior', 'superior-sim', '', true, 'click'],
  ['efeitoSuspensivo', 'efeito-opcao-SEM_EFEITO_SUSPENSIVO', '', 'SEM_EFEITO_SUSPENSIVO', 'click'],
  [
    'quemPodeRecorrer',
    'quem-pode-recorrer-opcao-TODOS_OS_PARTICIPANTES_DO_ATO',
    '',
    'TODOS_OS_PARTICIPANTES_DO_ATO',
    'click',
  ],
  ['formularioCodigo', 'formulario', 'formulario', 'formulario', 'change'],
  [
    'guardaDaVaga',
    'guarda-opcao-ATE_O_RESULTADO_DEFINITIVO',
    '',
    'ATE_O_RESULTADO_DEFINITIVO',
    'click',
  ],
  ['prazoSegundaInstanciaValor', 'prazo-segunda-valor', '5', 5, 'input'],
  ['prazoSegundaInstanciaUnidade', 'prazo-segunda-unidade', 'HORAS', 'HORAS', 'change'],
] as const;

export function comConsequencia(documento: DocumentoDaConfiguracao): DocumentoDaConfiguracao {
  const fase = documento.cronograma?.fases?.[0];
  const banca = {
    ...fase?.bancasRequeridas?.[0],
    chave: 'banca',
    tipoBancaCodigo: 'TIPO',
    consequenciaDaAusencia: 'RETIRA_A_MODALIDADE',
    consequenciaDaAusenciaRotulo: 'Rótulo antigo',
  };
  return {
    ...documento,
    cronograma: { ...documento.cronograma, fases: [{ ...fase, bancasRequeridas: [banca] }] },
  } as DocumentoDaConfiguracao;
}

export const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: {
    fases: [
      {
        chave: 'fase',
        tipoFaseCodigo: 'INSCRICAO',
        tipoFaseNome: 'Inscrição',
        noMesmoMomentoDaAnterior: false,
        bancasRequeridas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO', desconhecido: 'guardado' }],
        regraRecurso: { prazoValor: 2, desconhecido: 'guardado' },
      },
    ],
  },
} as unknown as DocumentoDaConfiguracao;

function catalogoDeBancas() {
  return {
    provide: CatalogoDeBancas,
    useValue: {
      bancas: signal([
        { id: 'id', codigo: { codigo: 'TIPO', rotulo: 'Tipo' } },
        { id: 'outro', codigo: { codigo: 'OUTRO', rotulo: 'Outro' } },
      ]),
      carregar: vi.fn(),
      carregando: signal(false),
      erro: signal(null),
    },
  };
}

function consequenciasDoCatalogo() {
  return signal([
    { codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO, rotulo: 'Indeferimento' },
  ]);
}

function catalogoDeConsequencias() {
  return {
    provide: CatalogoDasConsequenciasDeIndeferimento,
    useValue: {
      opcoes: signal([{ valor: 'ELIMINA_DO_PROCESSO', rotulo: 'Indeferimento' }]),
      consequencias: consequenciasDoCatalogo(),
      situacao: signal('pronto'),
      carregar: vi.fn(),
      carregando: signal(false),
      erro: signal(null),
    },
  };
}

function opcoesDoRecurso() {
  return signal([
    { codigo: 'SEM_EFEITO_SUSPENSIVO', rotulo: 'Sem efeito' },
    { codigo: 'TODOS_OS_PARTICIPANTES_DO_ATO', rotulo: 'Todos' },
    { codigo: 'ATE_O_RESULTADO_DEFINITIVO', rotulo: 'Até o resultado' },
  ]);
}

function unidadesDoRecurso() {
  return signal([
    { codigo: 'HORAS', rotulo: 'Horas' },
    { codigo: 'DIAS', rotulo: 'Dias' },
  ]);
}

function catalogoDeRecurso() {
  const opcoes = opcoesDoRecurso();
  return {
    provide: CatalogoDasOpcoesDoRecurso,
    useValue: {
      ...situacoesDoRecurso(),
      unidadesDePrazo: unidadesDoRecurso(),
      efeitosSuspensivos: opcoes,
      quemPodeRecorrer: opcoes,
      guardasDaVaga: opcoes,
      leituras: [],
    },
  };
}

function situacoesDoRecurso() {
  return {
    situacaoDasUnidades: signal('pronta'),
    situacaoDosEfeitos: signal('pronta'),
    situacaoDeQuemPodeRecorrer: signal('pronta'),
    situacaoDasGuardas: signal('pronta'),
    carregando: signal(false),
    erro: signal(null),
    carregar: vi.fn(),
  };
}

function vocabulariosDaDeliberacao() {
  const lista = signal({ situacao: 'pronta', opcoes: [] });
  return {
    provide: VocabulariosDaRegra,
    useValue: {
      modos: lista,
      criterios: lista,
      desempates: lista,
      encerramentos: lista,
      resultados: lista,
      ...situacaoDaDeliberacao(),
    },
  };
}

function situacaoDaDeliberacao() {
  return {
    indisponivel: signal(false),
    pronta: signal(true),
    mensagem: signal(null),
    recarregarIndisponiveis: vi.fn(),
    opcao: vi.fn(),
  };
}

export const andamento = signal(new Map<string, string>());

function leituraDoAndamento() {
  return {
    provide: LeituraDaVersaoVigente,
    useValue: {
      andamentoConhecido: (chave: string) => andamento().has(chave),
      faseConcluida: (chave: string) => andamento().get(chave) === 'CONCLUIDA',
    },
  };
}

/** O catálogo de motivos das bancas, com a leitura que nunca termina. */
export function motivosDasBancas() {
  return [{ provide: MotivosDeDecisaoApi, useValue: { listar: () => NEVER } }, CatalogoDeMotivos];
}

function vocabulariosDasBancas() {
  return [
    provideTiposDeDecisaoDaApi(),
    provideSubclassificacoesDosMotivos(),
    vocabulariosDaDeliberacao(),
  ];
}

function prepararProvedores() {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      leituraDoAndamento(),
      ...vocabulariosDasBancas(),
      ...motivosDasBancas(),
      catalogoDeBancas(),
      catalogoDeConsequencias(),
      catalogoDeRecurso(),
    ],
  });
  TestBed.overrideComponent(BancasDaRetificacaoComponent, { set: { providers: [] } });
}

export function montar(base: DocumentoDaConfiguracao = documento) {
  prepararProvedores();
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'um', documento: base });
  const tela = TestBed.createComponent(BancasDaRetificacaoComponent);
  tela.detectChanges();
  (tela.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')?.click();
  tela.detectChanges();
  return { tela, edicao };
}

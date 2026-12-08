import { ConsequenciaDoDescumprimentoCodigo } from '@uniplus/shared-data/configuracao';
import { TIPOS_DE_CAMPO_SIMULADOS } from '@uniplus/shared-testing';
import { responderTiposDeRestricao } from './tipos-de-restricao-simulados.testing';
import { TipoRestricaoValorCodigo } from '@uniplus/shared-data/configuracao';
import {
  CONSEQUENCIAS_DO_DESCUMPRIMENTO,
  DECLARACAO_DE_INSCRICAO,
  FASES,
  TIPOS_DE_DOCUMENTO,
} from './vocabulario-do-modelo.testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, type EnvironmentProviders, type Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  BlocoSistemaCodigo,
  CONFIGURACAO_BASE_PATH,
  OperadorCodigo,
  TipoPaginaFormularioCodigo,
  TipoObrigatoriedadeCodigo,
  TipoDeCampoCodigo,
  type DadoDoCatalogoDto,
  type ModeloFormularioView,
} from '@uniplus/shared-data/configuracao';
import { GEO_BASE_PATH } from '@uniplus/shared-data/geo';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { REQUISITOS_DO_LAUDO } from './requisitos-do-modelo.testing';
import { ModeloFormularioEdicaoPage } from './modelo-formulario-edicao.page';
import { dado } from './dado-do-catalogo.testing';
import { valorDeTeste } from '../../shared/contrato/valor-de-teste.testing';

export { FASES, dado };
export const BASE = 'http://localhost:5000';
export const ID = '01960000-0000-7000-0000-0000000000a1';
export const MODELO = `${BASE}/api/configuracao/admin/modelos-formulario/${ID}`;
export const PROBLEMA = {
  status: 422,
  statusText: 'Recusa',
  headers: { 'content-type': 'application/problem+json' },
};

export const SEMPRE_OBRIGATORIO = {
  tipo: valorDeTeste(TipoObrigatoriedadeCodigo.SEMPRE),
  predicado: null,
};
/** As regras de um campo sem exibição condicionada, restrição nem impedimento. */
export const SEM_REGRAS_DO_CAMPO = {
  exibicao: null,
  obrigatoriedade: SEMPRE_OBRIGATORIO,
  restricoes: [],
  impedimento: null,
};

/**
 * Um modelo de inscrição como a API o devolve: com a seção dos dados básicos, e com o que esta
 * tela ainda não edita — termo, grupo, restrição e impedimento.
 */
export const modelo: ModeloFormularioView = {
  id: ID,
  codigo: 'INSCRICAO_MEDICINA',
  declaracao: DECLARACAO_DE_INSCRICAO,
  ativo: true,
  descritivo: { nome: 'Inscrição Medicina', descricao: null, tipoProcessoCodigo: null },
  conteudo: {
    titulo: 'Inscrição',
    paginas: [
      {
        codigo: 'DADOS_BASICOS',
        ordem: 0,
        tipo: valorDeTeste(TipoPaginaFormularioCodigo.SECAO),
        bloco: null,
        apresentacao: { titulo: 'Dados do candidato', descricao: null, aviso: null },
        exibicao: null,
      },
      {
        codigo: 'SECAO_1',
        ordem: 1,
        tipo: valorDeTeste(TipoPaginaFormularioCodigo.SECAO),
        bloco: null,
        apresentacao: { titulo: 'Escolaridade', descricao: null, aviso: null },
        exibicao: null,
      },
      {
        codigo: 'REVISAO_E_ACEITE',
        ordem: 2,
        tipo: valorDeTeste(TipoPaginaFormularioCodigo.BLOCO),
        bloco: valorDeTeste(BlocoSistemaCodigo.REVISAO_E_ACEITE),
        apresentacao: { titulo: 'Revisão e aceite', descricao: null, aviso: null },
        exibicao: null,
      },
    ],
    itens: [
      {
        dadoCodigo: 'NOME',
        ordem: 0,
        apresentacao: {
          rotulo: 'Nome',
          tipoDeCampo: valorDeTeste(TipoDeCampoCodigo.TEXTO),
          ajuda: null,
          pedirConfirmacao: false,
        },
        regras: SEM_REGRAS_DO_CAMPO,
        paginaCodigo: 'DADOS_BASICOS',
      },
      {
        dadoCodigo: 'ESCOLA_PUBLICA',
        ordem: 1,
        apresentacao: {
          rotulo: 'Estudou em escola pública?',
          tipoDeCampo: valorDeTeste(TipoDeCampoCodigo.SIM_OU_NAO),
          ajuda: null,
          pedirConfirmacao: false,
        },
        regras: {
          exibicao: null,
          obrigatoriedade: SEMPRE_OBRIGATORIO,
          restricoes: [
            {
              tipo: valorDeTeste(TipoRestricaoValorCodigo.OPCOES_PERMITIDAS),
              minimo: null,
              maximo: null,
              entradas: [{ quando: null, valores: ['true'] }],
              dados: null,
              dataMinima: null,
              dataMaxima: null,
            },
          ],
          impedimento: {
            quando: [
              [
                {
                  dado: 'ESCOLA_PUBLICA',
                  operador: valorDeTeste(OperadorCodigo.IGUAL),
                  valor: false,
                },
              ],
            ],
            mensagem: 'Só para egressos.',
          },
        },
        paginaCodigo: 'SECAO_1',
      },
    ],
    termos: [
      {
        codigo: 'LGPD',
        ordem: 0,
        termo: { termoId: 'T1', versaoId: 'V1' },
        regras: {
          exibicao: null,
          obrigatoriedade: {
            tipo: valorDeTeste(TipoObrigatoriedadeCodigo.SEMPRE),
            predicado: null,
          },
        },
      },
    ],
    pressupostos: [],
    grupos: [
      {
        codigo: 'FAMILIA',
        ordem: 2,
        rotulo: 'Composição familiar',
        paginaCodigo: 'SECAO_1',
        ocorrencias: { minimo: 1, maximo: null, incluiCandidato: true },
        regras: {
          exibicao: null,
          obrigatoriedade: {
            tipo: valorDeTeste(TipoObrigatoriedadeCodigo.SEMPRE),
            predicado: null,
          },
        },
        subitens: [],
      },
    ],
    conjuntoDeDocumentos: {
      documentosExigidos: [
        {
          faseCodigo: 'INSCRICAO',
          tipoDocumentoCodigo: 'LAUDO_MEDICO',
          quando: [
            [{ dado: 'ESCOLA_PUBLICA', operador: valorDeTeste(OperadorCodigo.IGUAL), valor: true }],
          ],
          indeferimento: {
            obrigatorio: true,
            consequenciaDoDescumprimento: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
            basesLegais: [
              {
                referencia: 'Lei 13.146/2015',
                abrangencia: 'FEDERAL',
                situacao: 'RESOLVIDO',
                observacao: null,
              },
            ],
          },
          requisitos: REQUISITOS_DO_LAUDO,
          porOpcao: null,
        },
        {
          faseCodigo: 'INSCRICAO',
          tipoDocumentoCodigo: 'CERTIDAO_NASCIMENTO',
          quando: null,
          indeferimento: {
            obrigatorio: false,
            consequenciaDoDescumprimento: null,
            basesLegais: [],
          },
          requisitos: { prazoDeEmissao: null, validade: null, formatosPermitidos: null },
          porOpcao: null,
        },
      ],
      gruposDeDocumentos: [],
    },
  },
};

const DADOS_BASICOS = ['NOME', 'ESCOLA_PUBLICA', 'GESTANTE'];
const API = `${BASE}/api/configuracao`;

export const FALHA_500 = JSON.stringify({
  status: 500,
  title: 'Erro interno',
  code: 'uniplus.internal.unexpected',
});

const FALHA_404 = JSON.stringify({
  status: 404,
  title: 'Modelo não encontrado',
  code: 'uniplus.configuracao.modelo_formulario.nao_encontrado',
});

const RECURSO_DAS_CONSEQUENCIAS: RecursoDaCarga = {
  recurso: 'consequencias',
  url: `${BASE}/api/selecao/vocabularios/consequencias-do-descumprimento`,
  dados: CONSEQUENCIAS_DO_DESCUMPRIMENTO,
};

const RECURSO_DOS_TIPOS_DE_CAMPO: RecursoDaCarga = {
  recurso: 'tipos-campo',
  url: `${API}/vocabularios/tipos-campo`,
  dados: TIPOS_DE_CAMPO_SIMULADOS,
};

export interface TelaDeEdicao {
  readonly fixture: ComponentFixture<ModeloFormularioEdicaoPage>;
  readonly controller: HttpTestingController;
}

/** O que a carga da tela traz: o modelo, os dados além dos básicos, as fases e quais leituras falham. */
export interface CenarioDaCarga {
  readonly modelo?: ModeloFormularioView;
  readonly dadosExtras?: readonly DadoDoCatalogoDto[];
  readonly fases?: readonly object[];
  readonly modalidades?: readonly object[];
  readonly modalidadesPendentes?: boolean;
  readonly falhando?: readonly string[];
}

/** Um erro de campo como a API o devolve na recusa 422 do conteúdo. */
export interface ErroDeCampo {
  readonly field: string;
  readonly code: string;
  readonly message: string;
}

interface RecursoDaCarga {
  readonly recurso: string;
  readonly url: string;
  readonly dados: object;
}

function provedoresDaTela(): (EnvironmentProviders | Provider)[] {
  return [
    provideRouter([]),
    provideHttpClient(withInterceptors([apiResultInterceptor])),
    provideHttpClientTesting(),
    { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
    { provide: GEO_BASE_PATH, useValue: BASE },
    { provide: SELECAO_BASE_PATH, useValue: BASE },
    {
      provide: ActivatedRoute,
      useValue: { snapshot: { paramMap: convertToParamMap({ id: ID }) } },
    },
  ];
}

export function montarTelaDeEdicao(): TelaDeEdicao {
  TestBed.configureTestingModule({
    imports: [ModeloFormularioEdicaoPage],
    providers: provedoresDaTela(),
  });
  const fixture = TestBed.createComponent(ModeloFormularioEdicaoPage);
  const controller = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  return { fixture, controller };
}

export async function propagarAlteracoes(
  fixture: ComponentFixture<ModeloFormularioEdicaoPage>,
): Promise<HTMLElement> {
  await Promise.resolve();
  TestBed.inject(ApplicationRef).tick();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function recursosDaCarga(cenario: CenarioDaCarga): readonly RecursoDaCarga[] {
  const dados = [...DADOS_BASICOS.map(dado), ...(cenario.dadosExtras ?? [])];
  return [
    { recurso: 'modelo', url: MODELO, dados: cenario.modelo ?? modelo },
    { recurso: 'dados', url: `${API}/dados-candidato`, dados: dados },
    { recurso: 'modalidades', url: `${API}/modalidades`, dados: cenario.modalidades ?? [] },
    { recurso: 'tipos-processo', url: `${API}/tipos-processo`, dados: [] },
    { recurso: 'termos', url: `${API}/termos-consentimento`, dados: [] },
    { recurso: 'fases', url: `${API}/tipos-de-fase`, dados: cenario.fases ?? FASES },
    { recurso: 'tipos-documento', url: `${API}/tipos-documento`, dados: TIPOS_DE_DOCUMENTO },
    RECURSO_DAS_CONSEQUENCIAS,
    RECURSO_DOS_TIPOS_DE_CAMPO,
  ];
}

interface FalhaDaLeitura {
  readonly corpo: string;
  readonly resposta: { status: number; statusText: string; headers: Record<string, string> };
}

function falhaDoRecurso(recurso: string, falhando: readonly string[]): FalhaDaLeitura | null {
  if (recurso === 'modelo' && falhando.includes('modelo-inexistente')) {
    return {
      corpo: FALHA_404,
      resposta: { ...PROBLEMA, status: 404, statusText: 'Não encontrado' },
    };
  }
  if (!falhando.includes(recurso)) return null;
  return { corpo: FALHA_500, resposta: { ...PROBLEMA, status: 500, statusText: 'Erro' } };
}

function responderRecurso(
  controller: HttpTestingController,
  recurso: RecursoDaCarga,
  falhando: readonly string[],
): void {
  const pedido = controller.expectOne((req) => req.url === recurso.url);
  const falha = falhaDoRecurso(recurso.recurso, falhando);
  if (falha === null) pedido.flush(recurso.dados);
  else pedido.flush(falha.corpo, falha.resposta);
}
/** Responde as leituras que a tela faz ao abrir, inclusive os tipos de restrição. */
export function responderCarga(
  controller: HttpTestingController,
  cenario: CenarioDaCarga = {},
): void {
  const falhando = cenario.falhando ?? [];
  for (const recurso of recursosDaCarga(cenario)) {
    if (recurso.recurso !== 'modalidades' || !cenario.modalidadesPendentes) {
      responderRecurso(controller, recurso, falhando);
    }
  }
  responderTiposDeRestricao(controller, { falhando: falhando.includes('tipos-de-restricao') });
}
export function salvar(tela: HTMLElement): void {
  const botao = Array.from(
    tela.querySelectorAll('button[type="submit"]') as NodeListOf<HTMLButtonElement>,
  ).find((b) => b.textContent?.includes('Salvar modelo'));
  (botao as HTMLButtonElement).click();
}
/** A API recusa a gravação do conteúdo com os erros de campo dados. */
export function recusarGravacao(
  controller: HttpTestingController,
  erros: readonly ErroDeCampo[],
): void {
  const corpo = JSON.stringify({
    status: 422,
    title: 'Requisição inválida',
    code: 'uniplus.validacao',
    errors: erros,
  });
  controller.expectOne((req) => req.method === 'PUT').flush(corpo, PROBLEMA);
}
export const tituloDaTela = (): HTMLElement | null => document.getElementById('cfg-modelo-titulo');

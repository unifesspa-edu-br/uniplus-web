import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { type ProblemDetails, apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  type AceiteDeTermoInput,
  type DecisaoContestadaDto,
  type DecisaoContestavelDto,
  type FormularioApresentadoDoProcessoDto,
  type IdentificacaoDoRecurso,
  type ReciboDoRecursoDto,
  type RecursoDaInscricaoDto,
  type RecursoDto,
  SELECAO_BASE_PATH,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  BUSCA_DE_CEP,
  BUSCA_DE_MUNICIPIOS,
  LEITURA_DE_MUNICIPIO_POR_CODIGO,
} from '@uniplus/shared-ui/components';
import { esperarUmTurno, mockProblemDetails, okResult } from '@uniplus/shared-testing';

import {
  DADOS,
  FORMULARIO_DE_INSCRICAO_MOCK,
  campoColetado,
  item,
} from '../formulario/inscricao-do-candidato.testing';
import type { PreenchimentoDoRecurso } from './corpo-do-recurso';
import { EnvioDoRecurso } from './envio-do-recurso';
import { LeituraDoRecurso } from './leitura-do-recurso';

const BASE = 'http://api.teste';
const PROCESSO = '01a30000-0000-7000-8000-0000000000d1';
const PRAZO = '01a30000-0000-7000-8000-000000000001';
export const IDENTIFICACAO: IdentificacaoDoRecurso = {
  processoSeletivoId: PROCESSO,
  prazoDeRecursoId: PRAZO,
};
const LISTA = `${BASE}/api/selecao/processos-seletivos/${PROCESSO}/inscricao/recursos`;
const RECURSO = `${LISTA}/${PRAZO}`;

/** O dado em que a pessoa escreve a justificativa no formulário destes testes. */
export const JUSTIFICATIVA = 'JUSTIFICATIVA_RECURSO_CLASSIFICACAO';
export const TERMO = FORMULARIO_DE_INSCRICAO_MOCK.formulario.termos[0];

function formularioDoRecurso(): FormularioApresentadoDoProcessoDto {
  const { coleta, regras, paginas, ...resto } = FORMULARIO_DE_INSCRICAO_MOCK.formulario;
  const pagina = { codigo: DADOS, exibicao: null, grupos: [], itens: [item(JUSTIFICATIVA)] };
  const itens = [campoColetado(JUSTIFICATIVA, 'Justificativa', TipoDeCampoCodigo.TEXTO)];
  return {
    ...FORMULARIO_DE_INSCRICAO_MOCK,
    codigo: 'RECURSO_RESULTADO_FINAL_PRELIMINAR',
    formulario: {
      ...resto,
      paginas: paginas.filter((p) => p.codigo !== 'ENDERECO'),
      coleta: { ...coleta, itens },
      regras: { ...regras, paginas: [pagina] },
    },
  };
}

export const FORMULARIO_DO_RECURSO = formularioDoRecurso();

/** O aceite do termo como a API o recebe e o devolve. */
export const ACEITE: AceiteDeTermoInput = {
  formularioCodigo: FORMULARIO_DO_RECURSO.codigo,
  codigo: TERMO.codigo,
  versaoId: TERMO.versaoId,
  hashVersao: TERMO.conteudo.hashVersao,
};

export function decisao(tipoDeDecisao: string): DecisaoContestadaDto {
  return {
    tipoFaseOrigemId: '01a30000-0000-7000-8000-000000000010',
    etapaProcessoId: null,
    tipoDeDecisao,
    alvo: null,
    chamadaId: null,
  };
}

export function contestavel(tipoDeDecisao: string, descricao: string): DecisaoContestavelDto {
  const lugar = 'Resultado Final';
  return { decisao: decisao(tipoDeDecisao), descricao, lugar, contestada: false };
}

export const CLASSIFICACAO = contestavel('CLASSIFICACAO', 'Classificação');
export const NOTA = contestavel('NOTA', 'Nota da etapa');

/** O prazo em que a pessoa ainda não recorreu e pode recorrer. */
export function naLista(mudancas: Partial<RecursoDaInscricaoDto> = {}): RecursoDaInscricaoDto {
  return {
    prazoDeRecursoId: PRAZO,
    resultado: RESULTADO,
    prazo: PRAZO_DO_RECURSO,
    decisoesContestaveis: [CLASSIFICACAO],
    recurso: null,
    podeApresentar: true,
    podeAlterar: false,
    impedimento: null,
    ...mudancas,
  };
}

const RESULTADO: RecursoDaInscricaoDto['resultado'] = {
  tipoCodigo: 'RESULTADO_CLASSIFICACAO',
  tipoNome: 'Resultado da classificação',
  ciclo: 1,
  publicadoEm: '2027-01-26T21:00:00Z',
};

const PRAZO_DO_RECURSO = {
  inicioDaAdmissao: '2027-01-26T21:00:00Z',
  inicioDaContagem: '2027-01-27T03:00:00Z',
  encerraEm: '2027-01-29T03:00:00Z',
};

const ENVIADA_EM = '2027-01-27T14:05:09.123456Z';

/** O mesmo prazo depois de a pessoa recorrer. */
export function naListaComRecurso(
  versaoAtual: number,
  mudancas: Partial<RecursoDaInscricaoDto> = {},
): RecursoDaInscricaoDto {
  return naLista({
    recurso: { versaoAtual, apresentadoEm: ENVIADA_EM, ultimaVersaoEm: ENVIADA_EM },
    podeApresentar: false,
    podeAlterar: true,
    ...mudancas,
  });
}

export const PRAZO_TERMINADO: Partial<RecursoDaInscricaoDto> = {
  podeApresentar: false,
  podeAlterar: false,
  impedimento: {
    codigo: 'uniplus.selecao.recurso.fora_do_prazo',
    mensagem: 'Depois do fim do prazo, o recurso não é aceito nem alterado.',
  },
};

export function recursoGravado(versao: number, mudancas: Partial<RecursoDto> = {}): RecursoDto {
  return {
    prazoDeRecursoId: PRAZO,
    versao,
    apresentadaEm: ENVIADA_EM,
    podeAlterar: true,
    decisoes: [CLASSIFICACAO.decisao],
    respostas: { [JUSTIFICATIVA]: `Texto gravado na versão ${versao}.` },
    grupos: {},
    aceites: [ACEITE],
    ...mudancas,
  };
}

export function recibo(versao: number): ReciboDoRecursoDto {
  return {
    prazoDeRecursoId: PRAZO,
    numeroInscricao: '2027000123',
    versao,
    apresentadaEm: ENVIADA_EM,
    codigoDeVerificacao: '9f2c',
  };
}

export function preenchimento(
  texto: string,
  mudancas: Partial<PreenchimentoDoRecurso> = {},
): PreenchimentoDoRecurso {
  return {
    simulacao: { respostas: { [JUSTIFICATIVA]: texto } },
    termosAceitos: [TERMO.codigo],
    decisoesMarcadas: [CLASSIFICACAO.decisao],
    ...mudancas,
  };
}

/** Responde ao pedido com a recusa na forma da API. */
export function recusar(pedido: TestRequest, mudancas: Partial<ProblemDetails>): void {
  const problema = mockProblemDetails(mudancas);
  pedido.flush(problema, {
    status: problema.status,
    statusText: 'Recusado',
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

/** A leitura e o envio do recurso com a API simulada: cada resposta é dada pelo teste. */
export class CenarioDoRecurso {
  readonly leitura = TestBed.inject(LeituraDoRecurso);
  readonly envio = TestBed.inject(EnvioDoRecurso);
  readonly api = TestBed.inject(HttpTestingController);

  static preparar(): CenarioDoRecurso {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: BUSCA_DE_CEP, useValue: () => of({ ok: false }) },
        { provide: BUSCA_DE_MUNICIPIOS, useValue: () => of(okResult([])) },
        { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useValue: () => of({ ok: false }) },
        LeituraDoRecurso,
        EnvioDoRecurso,
      ],
    });
    return new CenarioDoRecurso();
  }

  abrirParaApresentar(situacao: RecursoDaInscricaoDto = naLista()): void {
    this.leitura.carregar(IDENTIFICACAO);
    this.responderLista(situacao);
    this.responderFormulario();
  }

  abrirParaAlterar(
    versao: number,
    situacao = naListaComRecurso(versao),
    gravado = recursoGravado(versao),
  ): void {
    this.leitura.carregar(IDENTIFICACAO);
    this.responderLista(situacao);
    this.responderRecurso(gravado);
    this.responderFormulario();
  }

  responderLista(...itens: readonly RecursoDaInscricaoDto[]): void {
    this.api.expectOne(LISTA).flush(itens);
  }

  responderFormulario(): void {
    this.pedidoDoFormulario().flush({ prazo: PRAZO_DO_RECURSO, formulario: FORMULARIO_DO_RECURSO });
  }

  pedidoDaLista(): TestRequest {
    return this.api.expectOne(LISTA);
  }

  pedidoDoFormulario(): TestRequest {
    return this.api.expectOne(`${RECURSO}/formulario`);
  }

  responderRecurso(recurso: RecursoDto): void {
    const headers = new HttpHeaders({ ETag: `"${recurso.versao}"` });
    this.pedidoDoRecurso().flush(recurso, { headers });
  }

  pedidoDoRecurso(): TestRequest {
    return this.api.expectOne({ method: 'GET', url: RECURSO });
  }

  pedidoDeEnvio(): TestRequest {
    return this.api.expectOne(({ method, url }) => method !== 'GET' && url === RECURSO);
  }

  /** Recusa o envio em curso como a API faz: o código e o texto da primeira recusa na raiz. */
  async recusarEnvio(status: number, codigo: string, extras = {}): Promise<void> {
    recusar(this.pedidoDeEnvio(), { status, code: codigo, title: codigo, ...extras });
    await esperarUmTurno();
  }

  async aceitarEnvio(versao: number): Promise<void> {
    this.pedidoDeEnvio().flush(recibo(versao));
    await esperarUmTurno();
  }

  /** Responde à conferência da versão gravada que segue o conflito. */
  async responderConferencia(situacao: RecursoDaInscricaoDto, recurso: RecursoDto): Promise<void> {
    this.responderLista(situacao);
    this.responderRecurso(recurso);
    await esperarUmTurno();
  }
}

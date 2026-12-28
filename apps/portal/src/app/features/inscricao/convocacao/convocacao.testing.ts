import {
  HttpHeaders,
  type HttpRequest,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  type TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { type EnvironmentProviders, type Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { RELOGIO } from '@uniplus/shared-core/relogio';
import {
  type ConsultaDeVinculoDto,
  type ConvocacaoDaInscricaoDto,
  type FormularioApresentadoDoProcessoDto,
  type FormularioDaConvocacaoDto,
  type FormularioDaConvocacaoResumoDto,
  type IdentificacaoDoFormularioDaConvocacao,
  OperadorCodigo,
  type ReciboDaConvocacaoDto,
  SELECAO_BASE_PATH,
  SituacaoDoVinculoAtivoCodigo,
  SituacaoDoPrazoDeEnvioCodigo,
  SituacaoDoPreenchimentoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  BUSCA_DE_CEP,
  BUSCA_DE_MUNICIPIOS,
  LEITURA_DE_MUNICIPIO_POR_CODIGO,
} from '@uniplus/shared-ui/components';

import {
  CPF_DA_CONTA,
  NOME_DA_CONTA,
  RESPONDIDA,
} from '../formulario/inscricao-do-candidato.page.testing';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  comFormulario,
} from '../formulario/inscricao-do-candidato.testing';

export const PEDIDO: IdentificacaoDoFormularioDaConvocacao = {
  processoSeletivoId: '0199e000-0000-7000-8000-0000000000d1',
  convocacaoId: '0199e000-0000-7000-8000-0000000000c1',
  formularioCodigo: 'HABILITACAO',
};
const LISTA = `http://api.teste/api/selecao/processos-seletivos/${PEDIDO.processoSeletivoId}/inscricao/convocacoes`;

/** 09h de 3 de fevereiro e 18h de 4 de fevereiro em Belém. */
export const INICIO = '2027-02-03T12:00:00Z';
export const FIM = '2027-02-04T21:00:00Z';
export const ENVIADO_EM = '2027-02-03T13:22:10Z';

export const ABERTO: FormularioDaConvocacaoResumoDto = {
  codigo: 'HABILITACAO',
  titulo: 'Habilitação',
  inicioDoEnvio: INICIO,
  fimDoEnvio: FIM,
  situacaoDoPrazo: { codigo: SituacaoDoPrazoDeEnvioCodigo.ABERTO, rotulo: 'Aberto' },
  situacao: null,
  enviadoEm: null,
  jaEnviado: false,
  aceitaRascunho: true,
  numeroDoUltimoComprovante: null,
  alteracaoNaoEnviada: false,
  aceitaEnvio: true,
  impedimentosDoEnvio: [],
  itensComPedidoDeReenvio: 0,
  itensAReenviar: 0,
};
export const NAO_ABERTO: FormularioDaConvocacaoResumoDto = {
  ...ABERTO,
  situacaoDoPrazo: { codigo: SituacaoDoPrazoDeEnvioCodigo.NAO_ABERTO, rotulo: 'Não aberto' },
  aceitaRascunho: false,
};
export const ENCERRADO: FormularioDaConvocacaoResumoDto = {
  ...ABERTO,
  situacaoDoPrazo: { codigo: SituacaoDoPrazoDeEnvioCodigo.ENCERRADO, rotulo: 'Encerrado' },
  aceitaRascunho: false,
};
export const comEnvio = (
  resumo: FormularioDaConvocacaoResumoDto,
): FormularioDaConvocacaoResumoDto => ({
  ...resumo,
  situacao: { codigo: SituacaoDoPreenchimentoCodigo.ENVIADO, rotulo: 'Enviado' },
  enviadoEm: ENVIADO_EM,
  jaEnviado: true,
  aceitaRascunho: false,
  numeroDoUltimoComprovante: 1,
});

/** 22h de 29 de janeiro em Belém, já dia 30 em UTC. */
const CONSULTADA_EM = '2027-01-30T01:00:00+00:00';

const ROTULO_DO_VINCULO: Readonly<Record<SituacaoDoVinculoAtivoCodigo, string>> = {
  NAO_SE_APLICA: 'Não se aplica',
  PENDENTE: 'Ainda não verificado',
  COM_VINCULO: 'Com vínculo',
  SEM_VINCULO: 'Sem vínculo',
};

/** A consulta como a API a devolve; a pendente aceita a verificação, salvo ajuste. */
export function consultaDeVinculo(
  codigo: SituacaoDoVinculoAtivoCodigo,
  ajustes: Partial<ConsultaDeVinculoDto> = {},
): ConsultaDeVinculoDto {
  const comResultado =
    codigo === SituacaoDoVinculoAtivoCodigo.COM_VINCULO ||
    codigo === SituacaoDoVinculoAtivoCodigo.SEM_VINCULO;
  return {
    situacao: { codigo, rotulo: ROTULO_DO_VINCULO[codigo] },
    consultadaEm: comResultado ? CONSULTADA_EM : null,
    podeVerificar: codigo === SituacaoDoVinculoAtivoCodigo.PENDENTE,
    ...ajustes,
  };
}

const HABILITACAO: FormularioApresentadoDoProcessoDto = {
  ...comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, { titulo: 'Habilitação' }),
  codigo: 'HABILITACAO',
  faseId: 'fase-da-habilitacao',
};

/** O formulário com a seção de endereço só para quem foi convocado na modalidade dada. */
export function comEnderecoSoNaModalidade(codigo: string): FormularioApresentadoDoProcessoDto {
  const { regras } = HABILITACAO.formulario;
  const exibicao = [
    [{ dado: 'MODALIDADE_CONVOCACAO', operador: OperadorCodigo.IGUAL, valor: codigo }],
  ];
  return comFormulario(HABILITACAO, {
    regras: {
      ...regras,
      paginas: regras.paginas.map((pagina, i) => (i === 1 ? { ...pagina, exibicao } : pagina)),
    },
  });
}

const ACEITE: FormularioDaConvocacaoDto['aceites'][number] = {
  formularioCodigo: 'HABILITACAO',
  codigo: 'VERACIDADE',
  versaoId: 'v1',
  hashVersao: 'h1',
};

const SEM_DOCUMENTOS_VINCULO_NEM_CONFIRMACAO_DO_EMAIL: Pick<
  FormularioDaConvocacaoDto,
  'documentos' | 'consultaDeVinculo' | 'confirmacaoDoEmail'
> = {
  documentos: { fases: [] },
  consultaDeVinculo: consultaDeVinculo(SituacaoDoVinculoAtivoCodigo.NAO_SE_APLICA),
  confirmacaoDoEmail: null,
};

export function formularioAberto(
  ajustes: Partial<FormularioDaConvocacaoDto> = {},
): FormularioDaConvocacaoDto {
  return {
    formulario: HABILITACAO,
    resumo: ABERTO,
    respostas: RESPONDIDA.respostas ?? {},
    grupos: {},
    aceites: [ACEITE],
    dadosConhecidos: { MODALIDADE_CONVOCACAO: 'LB_EP', FAIXA_ETARIA: 56 },
    ...SEM_DOCUMENTOS_VINCULO_NEM_CONFIRMACAO_DO_EMAIL,
    eTag: '"inscricao-1:3:convocacao-1:HABILITACAO"',
    ...ajustes,
  };
}

export const CONVOCACAO: ConvocacaoDaInscricaoDto = {
  id: PEDIDO.convocacaoId,
  numeroDaChamada: 1,
  faseChave: 'HABILITACAO',
  ofertaCursoId: '0199e000-0000-7000-8000-0000000000f1',
  nomeDoCurso: 'Física, licenciatura, Marabá, noturno',
  modalidadeCodigo: 'LB_EP',
  modalidadeNome: 'Escola pública com baixa renda',
  temParecerPreliminar: false,
  formularios: [ABERTO],
};
export const OUTRA_CONVOCACAO: ConvocacaoDaInscricaoDto = {
  ...CONVOCACAO,
  id: '0199e000-0000-7000-8000-0000000000c2',
  numeroDaChamada: 2,
  modalidadeCodigo: 'LI_EP',
  modalidadeNome: 'Escola pública',
};

/** A API, a conta e o relógio de teste, sem a rota: serve à leitura sozinha e à página. */
export class CenarioDaConvocacao {
  readonly conta = signal({ cpf: CPF_DA_CONTA, nomeCivil: NOME_DA_CONTA });
  readonly lerMunicipio = vi.fn(() =>
    of(apiOk({ codigoIbge: '2927408', nome: 'Salvador', uf: 'BA' }, 200, new HttpHeaders())),
  );
  /** Todo pedido feito à API, na ordem, para provar que abrir só lê. */
  readonly pedidos: HttpRequest<unknown>[] = [];
  agora = new Date('2027-02-03T15:00:00Z');
  /** As convocações da pessoa, como a lista as devolve. */
  convocacoes: readonly ConvocacaoDaInscricaoDto[] = [CONVOCACAO, OUTRA_CONVOCACAO];

  provedores(): (Provider | EnvironmentProviders)[] {
    return [
      provideHttpClient(withInterceptors([this.anotar, apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://api.teste' },
      { provide: UserContextService, useValue: { user: this.conta } },
      { provide: BUSCA_DE_CEP, useValue: () => of({ ok: false }) },
      { provide: BUSCA_DE_MUNICIPIOS, useValue: () => of({ ok: true, data: [] }) },
      { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useValue: this.lerMunicipio },
      { provide: RELOGIO, useValue: () => this.agora },
    ];
  }

  pedidoDoFormulario(convocacaoId = PEDIDO.convocacaoId): TestRequest {
    return this.http.expectOne(`${LISTA}/${convocacaoId}/formularios/HABILITACAO`);
  }

  pedidoDeSalvar(convocacaoId = PEDIDO.convocacaoId): TestRequest {
    const url = `${LISTA}/${convocacaoId}/formularios/HABILITACAO`;
    return this.http.expectOne({ method: 'PUT', url });
  }

  pedidoDeEnviar(convocacaoId = PEDIDO.convocacaoId): TestRequest {
    const url = `${LISTA}/${convocacaoId}/formularios/HABILITACAO/envio`;
    return this.http.expectOne({ method: 'POST', url });
  }

  /** A leitura que o formulário faz dos pedidos quando há o que corrigir e o envio é livre. */
  pedidoDosPedidos(convocacaoId = PEDIDO.convocacaoId): TestRequest {
    return this.http.expectOne(`${LISTA}/${convocacaoId}/pedidos-de-reenvio`);
  }

  pedidosAbertosDeReenvio(): TestRequest[] {
    return this.http.match((pedido) => pedido.url.endsWith('/pedidos-de-reenvio'));
  }

  pedidoDeVerificar(convocacaoId = PEDIDO.convocacaoId): TestRequest {
    const url = `${LISTA}/${convocacaoId}/consulta-de-vinculo`;
    return this.http.expectOne({ method: 'POST', url });
  }

  pedidoDaLista(): TestRequest {
    return this.http.expectOne(LISTA);
  }

  responder(aberto = formularioAberto(), convocacaoId = PEDIDO.convocacaoId): void {
    this.pedidoDoFormulario(convocacaoId).flush(aberto);
    this.pedidoDaLista().flush([...this.convocacoes]);
  }

  recusar(status: number, title: string): void {
    this.pedidoDoFormulario().flush(...recusaDaApi(status, title));
    this.pedidoDaLista().flush([]);
  }

  conferirPedidos(): void {
    this.http.verify();
  }

  private get http(): HttpTestingController {
    return TestBed.inject(HttpTestingController);
  }

  private readonly anotar: Parameters<typeof withInterceptors>[0][number] = (pedido, seguir) => {
    this.pedidos.push(pedido);
    return seguir(pedido);
  };
}

/** O que a API responde a um envio aceito, com a versão nova do formulário no cabeçalho. */
export function reciboDoEnvio(numeroDoComprovante: number, revisao: number): Flush {
  const recibo: ReciboDaConvocacaoDto = {
    convocacaoId: PEDIDO.convocacaoId,
    formularioCodigo: 'HABILITACAO',
    numeroInscricao: '2027000123',
    numeroDoComprovante,
    instante: ENVIADO_EM,
  };
  return [recibo, { headers: { ETag: `"revisao-${revisao}"` } }];
}

type Flush = Parameters<TestRequest['flush']>;

export function recusaDaApi(status: number, title: string, extensoes: object = {}): Flush {
  return [
    {
      type: 'https://exemplo.unifesspa.edu.br/erros/uniplus.selecao.teste',
      title,
      status,
      code: 'uniplus.selecao.teste',
      traceId: '0',
      ...extensoes,
    },
    { status, statusText: 'Recusa', headers: { 'Content-Type': 'application/problem+json' } },
  ];
}

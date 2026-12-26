import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  type ArquivoDaApresentacaoDto,
  type AvaliacaoDaInscricaoDto,
  type AvaliacaoDaInscricaoRequest,
  type InscricaoDto,
  BlocoSistemaCodigo,
  InscricoesApi,
  SituacaoDoArquivoDoCandidatoCodigo,
  SituacaoInscricaoCodigo,
  TipoPaginaFormularioCodigo,
} from '@uniplus/shared-data/selecao';
import { okResult, passarOTempo } from '@uniplus/shared-testing';
import { FileUploadComponent } from '@uniplus/shared-ui/components';

import { ESPERA_DA_CONSULTA_MS } from './avaliacao-da-inscricao.estado';
import { digitarNoCampo } from './campo-de-curso.page.testing';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import {
  type ApiSimulada,
  CONFIRMADO,
  criarApiSimulada,
  prepararCaminhoFeliz,
} from './envio-de-documentos-da-inscricao.testing';
import {
  CenarioDaInscricao,
  MEDICINA,
  RESPONDIDA,
  SEM_DERIVACAO,
  botao,
  botaoDeEnvio,
  inscricao,
  ok,
} from './inscricao-do-candidato.page.testing';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  comFormulario,
  comoEnum,
} from './inscricao-do-candidato.testing';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';

const INTEGRANTE_GRAVADO = { id: 'um', respostas: { RENDA: 1000, OUTRO_CAMPO: 'Primeiro' } };
const NOME_DIGITADO = 'Irmão de teste';
const AVISO = 'O arquivo só vale depois que você enviar a inscrição de novo.';
const PEDE_O_RASCUNHO = 'Salve o rascunho para enviar o arquivo';

type Documento = AvaliacaoDaInscricaoDto['documentos']['fases'][number]['documentos'][number];
type Grupos = AvaliacaoDaInscricaoRequest['grupos'];

const comDocumentos = () => {
  const base = formularioComGrupo(false, true);
  const pagina = {
    codigo: 'DOCUMENTOS',
    codigoNasRegras: null,
    ordem: 3,
    tipo: comoEnum(TipoPaginaFormularioCodigo.BLOCO),
    bloco: comoEnum(BlocoSistemaCodigo.COMPROVACAO_DOCUMENTAL),
    apresentacao: { titulo: 'Documentos', descricao: null, aviso: null },
  };
  return {
    ...comFormulario(base, { paginas: [...base.formulario.paginas, pagina] }),
    dependenciasDaAvaliacao: { dados: [], grupos: ['FAMILIA'] },
  };
};

const documentoDoIntegrante = (ocorrenciaId: string, podeEnviarArquivo: boolean): Documento => ({
  exigenciaId: 'e1',
  tipoDocumentoCodigo: 'DOCUMENTO',
  nome: 'Comprovante de renda',
  obrigatorio: true,
  dispensadoPeloGrupo: false,
  formularioCodigo: 'INSCRICAO',
  acoes: { podeEnviarArquivo },
  etapaId: null,
  formatos: { qualquer: true, lista: null },
  modelo: null,
  situacao: {
    codigo: 'PENDENTE' as Documento['situacao']['codigo'],
    rotulo: 'Exigido pelas suas respostas',
  },
  grupoCodigo: 'FAMILIA',
  ocorrenciaId,
  grupos: [],
  grupoDoFormularioParaRepeticao: 'FAMILIA',
  formatosAceitos: [
    { codigo: 'PDF' as Documento['formatosAceitos'][number]['codigo'], rotulo: 'PDF' },
  ],
  tamanhoMaximoBytes: 2 * 1024 * 1024,
  quantidadeMinima: 1,
  arquivos: [],
});

/** A inscrição enviada foi aceita com o documento da pessoa gravada. */
const comoDeveEstar = (ocorrenciaId: string, enviada: boolean): Documento => {
  const gravada = ocorrenciaId === INTEGRANTE_GRAVADO.id;
  const documento = documentoDoIntegrante(ocorrenciaId, enviada || gravada);
  if (!enviada || !gravada) return documento;
  const atendido = 'SATISFEITA' as Documento['situacao']['codigo'];
  return { ...documento, situacao: { ...documento.situacao, codigo: atendido } };
};

describe('Documento de pessoa acrescentada à família', () => {
  let cenario: CenarioDaInscricao;
  let api: ApiSimulada;
  /** Os arquivos que a API registrou, e que ela traz em toda avaliação seguinte. */
  let registrados: ArquivoDaApresentacaoDto[];

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    api = criarApiSimulada();
    registrados = [];
    const upload = { enviar: vi.fn() };
    prepararCaminhoFeliz(api, upload);
    TestBed.configureTestingModule({
      providers: [
        EnvioDeDocumentosDaInscricao,
        { provide: InscricoesApi, useValue: api },
        { provide: SignedUploadClient, useValue: upload },
      ],
    });
  });

  afterEach(() => cenario.encerrar());

  /** Como a API responde: antes do primeiro envio, só a pessoa gravada recebe arquivo. */
  const avaliacaoDe = (grupos: Grupos, enviada: boolean): AvaliacaoDaInscricaoDto => ({
    ...SEM_DERIVACAO,
    documentos: {
      fases: [
        {
          faseId: FORMULARIO_DE_INSCRICAO_MOCK.faseId ?? '',
          codigo: 'INSCRICAO',
          ordem: 1,
          documentos: (grupos?.['FAMILIA'] ?? []).map(({ id = '' }) => ({
            ...comoDeveEstar(id, enviada),
            arquivos: registrados.filter((a) => a.ocorrenciaId === id),
          })),
          pendencias: [],
        },
      ],
    },
  });

  const prepararInscricao = (situacao: SituacaoInscricaoCodigo): void => {
    const enviada = situacao === SituacaoInscricaoCodigo.ENVIADA;
    const grupos = { FAMILIA: [INTEGRANTE_GRAVADO] };
    cenario.servico.formularios = [comDocumentos()];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      grupos,
      situacao: { codigo: situacao, rotulo: 'Situação de teste' },
      ofertaCursoId: MEDICINA.id,
      avaliacao: avaliacaoDe(grupos, enviada),
    });
    cenario.servico.avaliar = (_, request) => {
      cenario.servico.avaliacoes.push(request);
      return ok(avaliacaoDe(request.grupos, enviada));
    };
  };

  /** A API registra o arquivo sem mexer nas respostas enviadas: só a revisão e o aviso mudam. */
  const registrarArquivoNaApi = (): void => {
    api.confirmarEnvioDeDocumento.mockImplementation(() => {
      const atual: InscricaoDto = cenario.servico.inscricao;
      cenario.servico.inscricao = {
        ...atual,
        eTag: '"inscricao-1:2"',
        alteracaoNaoEnviada: { formulariosComArquivoAlterado: ['INSCRICAO'] },
      };
      const registrado = {
        ...CONFIRMADO,
        ocorrenciaId: api.iniciarEnvioDeDocumento.mock.calls[0][1].ocorrenciaId,
        daCorrecaoPendente: true,
        situacao: {
          codigo: SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO,
          rotulo: 'Verificado',
        },
      };
      registrados.push(registrado);
      return of(okResult(registrado));
    });
  };

  const integrantes = (tela: HTMLElement): HTMLElement[] => [
    ...tela.querySelectorAll<HTMLElement>('.formulario-candidato__ocorrencia'),
  ];

  const camposDoNovo = (tela: HTMLElement): HTMLInputElement[] => [
    ...integrantes(tela)[1].querySelectorAll('input'),
  ];

  const acrescentarIntegrante = async (tela: HTMLElement): Promise<void> => {
    await cenario.clicar(botao(tela, 'Acrescentar'));
    const [renda, nome] = camposDoNovo(tela);
    digitarNoCampo(cenario.fixture, renda, '1500');
    digitarNoCampo(cenario.fixture, nome, NOME_DIGITADO);
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    cenario.fixture.detectChanges();
  };

  const camposDeArquivo = (): FileUploadComponent[] =>
    cenario.fixture.debugElement
      .queryAll(By.directive(FileUploadComponent))
      .map((campo) => campo.componentInstance as FileUploadComponent);

  const anexarAoNovo = async (): Promise<void> => {
    camposDeArquivo()[1].onDrop([new File(['%PDF-1.7'], 'renda.pdf', { type: 'application/pdf' })]);
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    cenario.fixture.detectChanges();
  };

  const envioDosDocumentos = (tela: HTMLElement): HTMLElement[] => [
    ...tela.querySelectorAll<HTMLElement>('insc-envio-do-documento'),
  ];

  const abrirComIntegranteNovo = async (
    situacao: SituacaoInscricaoCodigo,
  ): Promise<HTMLElement> => {
    prepararInscricao(situacao);
    const tela = await cenario.abrir();
    await acrescentarIntegrante(tela);
    await cenario.irAoPasso(tela, 'Documentos');
    return tela;
  };

  it('antes do primeiro envio, pede para salvar o rascunho', async () => {
    const tela = await abrirComIntegranteNovo(SituacaoInscricaoCodigo.RASCUNHO);

    expect(envioDosDocumentos(tela)).toHaveLength(1);
    expect(tela.textContent).toContain(PEDE_O_RASCUNHO);
    expect(tela.textContent).not.toContain(AVISO);
    expect(botao(tela, 'Salvar rascunho')).toBeDefined();
  });

  it('depois do envio, oferece o campo da pessoa nova, descrito pelo aviso do reenvio', async () => {
    const tela = await abrirComIntegranteNovo(SituacaoInscricaoCodigo.ENVIADA);

    expect(botao(tela, 'Salvar rascunho')).toBeUndefined();
    expect(tela.textContent).not.toContain(PEDE_O_RASCUNHO);
    const [gravado, novo] = envioDosDocumentos(tela);
    expect(gravado.textContent).not.toContain(AVISO);
    const campo = novo.querySelector<HTMLInputElement>('input[type="file"]');
    expect(campo?.disabled).toBe(false);
    const descricoes = (campo?.getAttribute('aria-describedby') ?? '').split(' ');
    expect(descricoes.map((id) => tela.querySelector(`#${id}`)?.textContent?.trim())).toContain(
      AVISO,
    );
  });

  it('anexar o arquivo mantém o que foi digitado sobre a pessoa ainda não enviada', async () => {
    registrarArquivoNaApi();
    const tela = await abrirComIntegranteNovo(SituacaoInscricaoCodigo.ENVIADA);
    const iniciar = vi.spyOn(cenario.servico, 'iniciar');

    await anexarAoNovo();

    const leitura = cenario.fixture.debugElement.injector.get(LeituraDaInscricao);
    expect(leitura.inscricao()?.eTag).toBe('"inscricao-1:2"');
    expect(iniciar).not.toHaveBeenCalled();
    expect(envioDosDocumentos(tela)[1].textContent).toContain('Arquivo 3');
    await cenario.irAoPasso(tela, 'Dados pessoais');
    expect(integrantes(tela)).toHaveLength(2);
    expect(camposDoNovo(tela).map((campo) => campo.value)).toEqual(['1500', NOME_DIGITADO]);
  });

  it('o reenvio leva a pessoa com a mesma chave usada no arquivo', async () => {
    registrarArquivoNaApi();
    const tela = await abrirComIntegranteNovo(SituacaoInscricaoCodigo.ENVIADA);
    await anexarAoNovo();

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botaoDeEnvio(tela));

    const chaveDoArquivo = api.iniciarEnvioDeDocumento.mock.calls[0][1].ocorrenciaId;
    const enviados = cenario.servico.enviados[0].grupos?.['FAMILIA'];
    expect(chaveDoArquivo).not.toBe(INTEGRANTE_GRAVADO.id);
    expect(enviados?.[1]).toEqual({
      id: chaveDoArquivo,
      respostas: { RENDA: 1500, OUTRO_CAMPO: NOME_DIGITADO },
    });
  });
});

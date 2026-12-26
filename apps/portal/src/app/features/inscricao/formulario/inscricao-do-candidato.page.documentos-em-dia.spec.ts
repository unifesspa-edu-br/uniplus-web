import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { esperaDaConsulta, SignedUploadClient } from '@uniplus/shared-core/http';
import {
  type AvaliacaoDaInscricaoDto,
  BlocoSistemaCodigo,
  InscricoesApi,
  SituacaoDoArquivoDoCandidatoCodigo,
  TipoPaginaFormularioCodigo,
} from '@uniplus/shared-data/selecao';
import { errorResult, mockProblemDetails, okResult, passarOTempo } from '@uniplus/shared-testing';

import {
  arquivoNaSituacao,
  ATENDIDO,
  documentoPedido,
} from '../convocacao/documentos-da-convocacao.testing';
import { ESPERA_DA_CONSULTA_MS } from './consulta-da-avaliacao';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import { criarApiSimulada, prepararCaminhoFeliz } from './envio-de-documentos-da-inscricao.testing';
import { escolherUmPdf } from './inscricao-do-candidato.page.documentos.testing';
import {
  botao,
  CenarioDaInscricao,
  inscricao,
  ok,
  RESPONDIDA,
  SEM_DERIVACAO,
} from './inscricao-do-candidato.page.testing';
import {
  comFormulario,
  comoEnum,
  FORMULARIO_DE_INSCRICAO_MOCK,
} from './inscricao-do-candidato.testing';

const { EM_VERIFICACAO, VERIFICADO, RECUSADO } = SituacaoDoArquivoDoCandidatoCodigo;
const LAUDO = 'Laudo médico';
const FALTA_UM = 'Falta enviar 1 documento';
const AGUARDE = 'Aguarde a verificação completa';
const ATE_REPETIR = esperaDaConsulta(0) + ESPERA_DA_CONSULTA_MS;

/** A seção dos documentos entre a primeira e as demais. */
const COM_DOCUMENTOS = (() => {
  const [primeira, ...demais] = FORMULARIO_DE_INSCRICAO_MOCK.formulario.paginas;
  const documentos: typeof primeira = {
    codigo: 'DOCUMENTOS',
    codigoNasRegras: null,
    ordem: primeira.ordem + 1,
    tipo: comoEnum(TipoPaginaFormularioCodigo.BLOCO),
    bloco: comoEnum(BlocoSistemaCodigo.COMPROVACAO_DOCUMENTAL),
    apresentacao: { titulo: 'Documentos', descricao: null, aviso: null },
  };
  const depois = demais.map((p) => ({ ...p, ordem: p.ordem + 1 }));
  return comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
    paginas: [primeira, documentos, ...depois],
  });
})();

const comLaudo = (
  situacao?: SituacaoDoArquivoDoCandidatoCodigo,
  mensagem: string | null = null,
): AvaliacaoDaInscricaoDto => {
  const documento = documentoPedido(LAUDO, {
    formularioCodigo: 'INSCRICAO',
    arquivos: situacao === undefined ? [] : [arquivoNaSituacao(situacao, mensagem)],
    ...(situacao === VERIFICADO ? ATENDIDO : {}),
  });
  const faseId = FORMULARIO_DE_INSCRICAO_MOCK.faseId ?? '';
  const fase = { faseId, codigo: 'INSCRICAO', ordem: 1, documentos: [documento], pendencias: [] };
  return { ...SEM_DERIVACAO, documentos: { fases: [fase] } };
};

describe('a seção de documentos da inscrição acompanha o arquivo', () => {
  let cenario: CenarioDaInscricao;
  let tela: HTMLElement;
  const api = criarApiSimulada();
  const upload = { enviar: vi.fn() };

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    prepararCaminhoFeliz(api, upload);
    api.removerArquivoDeDocumento.mockReturnValue(of(okResult(undefined)));
    TestBed.configureTestingModule({
      providers: [
        EnvioDeDocumentosDaInscricao,
        { provide: InscricoesApi, useValue: api },
        { provide: SignedUploadClient, useValue: upload },
      ],
    });
  });
  afterEach(() => cenario.encerrar());

  const abrir = async (avaliacao: AvaliacaoDaInscricaoDto): Promise<void> => {
    cenario.servico.formularios = [COM_DOCUMENTOS];
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, avaliacao });
    tela = await cenario.abrir();
    await cenario.irAoPasso(tela, 'Documentos');
  };
  const esperar = async (milissegundos: number): Promise<void> => {
    await passarOTempo(milissegundos);
    cenario.fixture.detectChanges();
  };
  const remover = (): Promise<void> =>
    cenario.clicar(
      tela.querySelector<HTMLButtonElement>('button[aria-label^="Remover"]') as HTMLButtonElement,
    );
  const secao = (): string => tela.querySelector('.formulario-candidato__secao')?.textContent ?? '';
  /** Aciona o botão da seção seguinte e diz se a tela continua nos documentos. */
  const ficaAoAvancar = async (): Promise<boolean> => {
    const botoes = tela.querySelectorAll<HTMLButtonElement>('ui-anterior-e-seguinte button');
    await cenario.clicar(botoes[botoes.length - 1]);
    return tela.querySelector('insc-documentos-da-inscricao') !== null;
  };

  it('retirado o único arquivo, a seção fica pendente antes de a avaliação responder', async () => {
    await abrir(comLaudo(VERIFICADO));
    cenario.servico.avaliar = () => new Subject();

    await remover();

    expect(await ficaAoAvancar()).toBe(true);
    expect(secao()).toContain(FALTA_UM);
  });

  it('anexado o arquivo, espera a verificação, e o aceito conclui a seção', async () => {
    await abrir(comLaudo());
    cenario.servico.avaliar = () => ok(comLaudo(EM_VERIFICACAO));
    await escolherUmPdf(cenario.fixture);
    expect(await ficaAoAvancar()).toBe(true);
    expect(secao()).toContain(AGUARDE);
    await esperar(ESPERA_DA_CONSULTA_MS);
    expect(secao()).toContain(AGUARDE);

    cenario.servico.avaliar = () => ok(comLaudo(VERIFICADO));
    await esperar(ATE_REPETIR);

    expect(secao()).not.toContain(AGUARDE);
    expect(await ficaAoAvancar()).toBe(false);
  });

  it('o arquivo recusado aparece recusado, e a seção aceita outro', async () => {
    await abrir(comLaudo());
    cenario.servico.avaliar = () => ok(comLaudo(RECUSADO, 'O arquivo tem senha.'));
    await escolherUmPdf(cenario.fixture);
    await esperar(ESPERA_DA_CONSULTA_MS);

    expect(secao()).toContain('O arquivo tem senha.');
    expect(await ficaAoAvancar()).toBe(true);
    expect(secao()).toContain(FALTA_UM);
    expect(tela.querySelector<HTMLInputElement>('input[type="file"]')?.disabled).toBe(false);
  });

  it('se a consulta falha, diz isso, deixa tentar de novo e continua a acompanhar', async () => {
    await abrir(comLaudo());
    const falha = errorResult(mockProblemDetails({ status: 503 }));
    const avaliar = vi.fn((): ReturnType<typeof cenario.servico.avaliar> => of(falha));
    cenario.servico.avaliar = avaliar;
    await escolherUmPdf(cenario.fixture);
    await esperar(ESPERA_DA_CONSULTA_MS);
    expect(secao()).toContain(AGUARDE);
    const antesDeRepetir = avaliar.mock.calls.length;
    await esperar(ATE_REPETIR);
    expect(avaliar.mock.calls.length).toBeGreaterThan(antesDeRepetir);

    cenario.servico.avaliar = () => ok(comLaudo(VERIFICADO));
    await cenario.clicar(botao(tela, 'Tentar de novo'));
    await esperar(ESPERA_DA_CONSULTA_MS);

    expect(botao(tela, 'Tentar de novo')).toBeUndefined();
    expect(await ficaAoAvancar()).toBe(false);
  });

  it('com o documento pendente, volta à seção anterior e salva o rascunho', async () => {
    await abrir(comLaudo(VERIFICADO));
    cenario.servico.avaliar = () => ok(comLaudo());
    await remover();
    await esperar(ESPERA_DA_CONSULTA_MS);
    expect(await ficaAoAvancar()).toBe(true);

    await cenario.irAoPasso(tela, 'Dados pessoais');
    expect(tela.querySelector('insc-documentos-da-inscricao')).toBeNull();
    await cenario.clicar(botao(tela, 'Salvar rascunho'));

    expect(cenario.servico.salvos).toHaveLength(1);
  });
});

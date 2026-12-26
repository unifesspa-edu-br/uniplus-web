import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  BlocoSistemaCodigo,
  InscricoesApi,
  SituacaoDoArquivoDoCandidatoCodigo,
  TipoPaginaFormularioCodigo,
} from '@uniplus/shared-data/selecao';

import { arquivoNaSituacao, documentoPedido } from '../convocacao/documentos-da-convocacao.testing';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import { criarApiSimulada, prepararCaminhoFeliz } from './envio-de-documentos-da-inscricao.testing';
import { comNomesDaFamilia, MARINA } from './familia-com-documentos.page.testing';
import {
  botao,
  botaoDeEnvio,
  CenarioDaInscricao,
  inscricao,
  MEDICINA,
  ok,
  RESPONDIDA,
  SEM_DERIVACAO,
} from './inscricao-do-candidato.page.testing';
import {
  comFormulario,
  comoEnum,
  FORMULARIO_DE_INSCRICAO_MOCK,
} from './inscricao-do-candidato.testing';
import { PreenchimentoDosFormularios } from './preenchimento-dos-formularios';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';

const comDocumentos = () => {
  const base = comNomesDaFamilia(formularioComGrupo(false, true));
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

const contracheque = (arquivos: ReturnType<typeof arquivoNaSituacao>[] = []) =>
  documentoPedido('Contracheque', {
    formularioCodigo: 'INSCRICAO',
    grupoCodigo: 'FAMILIA',
    ocorrenciaId: MARINA.id,
    grupoDoFormularioParaRepeticao: 'FAMILIA',
    arquivos,
  });

const avaliacaoCom = (documento: ReturnType<typeof contracheque>) => ({
  ...SEM_DERIVACAO,
  documentos: {
    fases: [
      {
        faseId: FORMULARIO_DE_INSCRICAO_MOCK.faseId ?? '',
        codigo: 'INSCRICAO',
        ordem: 1,
        documentos: [documento],
        pendencias: [],
      },
    ],
  },
});

describe('documento obrigatório que falta na inscrição', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    const api = criarApiSimulada();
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

  const abrir = async (documento = contracheque()): Promise<HTMLElement> => {
    const avaliacao = avaliacaoCom(documento);
    cenario.servico.formularios = [comDocumentos()];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      grupos: { FAMILIA: [MARINA] },
      ofertaCursoId: MEDICINA.id,
      avaliacao,
    });
    cenario.servico.avaliar = () => ok(avaliacao);
    return cenario.abrir();
  };
  const resumo = (tela: HTMLElement): HTMLButtonElement[] => [
    ...tela.querySelectorAll<HTMLButtonElement>('#inscricao-pendencias-lista button'),
  ];
  const tituloComFoco = (): string | null | undefined =>
    document.activeElement?.tagName === 'H4' ? document.activeElement.textContent : null;

  it('o resumo diz o documento e a pessoa, e leva ao cartão dele', async () => {
    const tela = await abrir();
    expect(tela.querySelector('#inscricao-pendencias-titulo')?.textContent).toContain(
      'Falta 1 item',
    );
    const [item] = resumo(tela);
    expect(item.textContent?.trim()).toBe('Documentos: Contracheque — Marina Exemplo');

    await cenario.clicar(item);

    expect(tituloComFoco()).toBe('Contracheque — Marina Exemplo');
  });

  it('não envia a inscrição e leva o foco ao cartão, mas salva o rascunho', async () => {
    const tela = await abrir();
    await cenario.irAoUltimoPasso(tela);

    await cenario.clicar(botaoDeEnvio(tela));

    expect(cenario.servico.enviados).toHaveLength(0);
    expect(tituloComFoco()).toBe('Contracheque — Marina Exemplo');

    await cenario.clicar(botao(tela, 'Salvar rascunho'));

    expect(cenario.servico.salvos).toHaveLength(1);
  });

  it('o item da lista da seção leva ao cartão do documento', async () => {
    const tela = await abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botaoDeEnvio(tela));
    (document.activeElement as HTMLElement).blur();
    const item = tela.querySelector<HTMLButtonElement>(
      'insc-formulario-do-candidato .alert li button',
    ) as HTMLButtonElement;
    expect(item.textContent?.trim()).toBe('Contracheque — Marina Exemplo');

    await cenario.clicar(item);

    expect(tituloComFoco()).toBe('Contracheque — Marina Exemplo');
  });

  it('com o arquivo em verificação, o formulário não conta como concluído', async () => {
    const emVerificacao = arquivoNaSituacao(SituacaoDoArquivoDoCandidatoCodigo.EM_VERIFICACAO);
    const tela = await abrir(contracheque([emVerificacao]));

    const escolha = cenario.fixture.debugElement.injector
      .get(PreenchimentoDosFormularios)
      .escolha();

    expect(resumo(tela)).toEqual([]);
    expect(escolha.map((formulario) => formulario.concluido)).toEqual([false]);
  });
});

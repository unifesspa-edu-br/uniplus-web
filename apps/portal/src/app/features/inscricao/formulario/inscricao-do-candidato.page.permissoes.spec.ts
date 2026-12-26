import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  type AvaliacaoDaInscricaoDto,
  BlocoSistemaCodigo,
  SituacaoDoArquivoDoCandidatoCodigo,
  SituacaoInscricaoCodigo,
  TipoPaginaFormularioCodigo,
} from '@uniplus/shared-data/selecao';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  comFormulario,
  comoEnum,
} from './inscricao-do-candidato.testing';
import {
  SEM_DERIVACAO,
  inscricao,
  RESPONDIDA,
  CenarioDaInscricao,
} from './inscricao-do-candidato.page.testing';

describe('Permissões de documentos na inscrição enviada', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => {
    cenario.encerrar();
  });
  /** Uma exigência da fase da inscrição na avaliação, no formulário de código dado. */
  const documento = (
    nome: string,
    formularioCodigo: string,
  ): AvaliacaoDaInscricaoDto['documentos']['fases'][number]['documentos'][number] => ({
    exigenciaId: `exigencia-${nome}`,
    tipoDocumentoCodigo: 'DOCUMENTO',
    nome,
    obrigatorio: true,
    dispensadoPeloGrupo: false,
    formularioCodigo,
    acoes: { podeEnviarArquivo: true },
    etapaId: null,
    formatos: { qualquer: true, lista: null },
    modelo: null,
    situacao: {
      codigo:
        'PENDENTE' as AvaliacaoDaInscricaoDto['documentos']['fases'][number]['documentos'][number]['situacao']['codigo'],
      rotulo: 'Exigido pelas suas respostas',
    },
    grupoCodigo: null,
    ocorrenciaId: null,
    grupos: [],
    grupoDoFormularioParaRepeticao: null,
    formatosAceitos: [
      {
        codigo:
          'PDF' as AvaliacaoDaInscricaoDto['documentos']['fases'][number]['documentos'][number]['formatosAceitos'][number]['codigo'],
        rotulo: 'PDF',
      },
    ],
    tamanhoMaximoBytes: 2 * 1024 * 1024,
    quantidadeMinima: 1,
    arquivos: [],
  });

  /** O formulário de teste com o bloco de comprovação documental. */
  const COM_DOCUMENTOS = comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
    paginas: [
      ...FORMULARIO_DE_INSCRICAO_MOCK.formulario.paginas,
      {
        codigo: 'DOCUMENTOS',
        codigoNasRegras: null,
        ordem: 3,
        tipo: comoEnum(TipoPaginaFormularioCodigo.BLOCO),
        bloco: comoEnum(BlocoSistemaCodigo.COMPROVACAO_DOCUMENTAL),
        apresentacao: { titulo: 'Documentos', descricao: null, aviso: null },
      },
    ],
  });
  const irAosDocumentos = async (tela: HTMLElement): Promise<HTMLElement> => {
    await cenario.clicar(
      [
        ...tela.querySelectorAll<HTMLButtonElement>(
          'nav:is([aria-label="Passos da inscrição"], [aria-label="Seções do formulário"]) button',
        ),
      ].find((b) => b.textContent?.includes('Documentos')) as HTMLButtonElement,
    );
    return tela.querySelector('.formulario-candidato__secao') as HTMLElement;
  };

  /** A avaliação com um documento obrigatório cujo único arquivo está na situação dada. */
  const comArquivoEm = (situacao: SituacaoDoArquivoDoCandidatoCodigo): AvaliacaoDaInscricaoDto => ({
    ...SEM_DERIVACAO,
    documentos: {
      fases: [
        {
          faseId: FORMULARIO_DE_INSCRICAO_MOCK.faseId ?? '',
          codigo: 'INSCRICAO',
          ordem: 1,
          documentos: [
            {
              ...documento('Histórico escolar', 'INSCRICAO'),
              arquivos: [
                {
                  arquivoId: 'arquivo-1',
                  apresentacaoId: 'apresentacao-1',
                  exigenciaId: 'exigencia-Histórico escolar',
                  ocorrenciaId: null,
                  tipoDeMidia: 'application/pdf',
                  tamanhoBytes: null,
                  hashSha256: null,
                  confirmadoEm: '2026-10-24T10:00:00Z',
                  rotulo: 'Arquivo 1',
                  nomeParaDownload: null,
                  daCorrecaoPendente: false,
                  retiradoNaCorrecaoPendente: false,
                  acoes: { podeRemover: true },
                  situacao: { codigo: situacao, rotulo: 'Situação de teste' },
                  mensagem:
                    situacao === SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO
                      ? null
                      : 'Arquivo em verificação. Isso costuma levar poucos segundos.',
                },
              ],
            },
          ],
          pendencias: [],
        },
      ],
    },
  });

  it('não oferece remoção nem envio quando a avaliação os proíbe', async () => {
    const avaliacao = comArquivoEm(SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO);
    const fase = avaliacao.documentos.fases[0];
    const exigencia = fase.documentos[0];
    cenario.servico.formularios = [COM_DOCUMENTOS];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      avaliacao: {
        ...avaliacao,
        documentos: {
          fases: [
            {
              ...fase,
              documentos: [
                {
                  ...exigencia,
                  acoes: { podeEnviarArquivo: false },
                  arquivos: [
                    { ...exigencia.arquivos[0], acoes: { podeRemover: false } },
                    {
                      ...exigencia.arquivos[0],
                      arquivoId: 'arquivo-2',
                      apresentacaoId: 'apresentacao-2',
                      acoes: { podeRemover: false },
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    });
    const secao = await irAosDocumentos(await cenario.abrir());
    expect(secao.querySelector('button[aria-label^="Remover"]')).toBeNull();
    expect(secao.querySelector<HTMLInputElement>('input[type="file"]')?.disabled).toBe(true);
  });
  it('remove apenas o arquivo escolhido de uma inscrição enviada', async () => {
    const avaliacao = comArquivoEm(SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO);
    const fase = avaliacao.documentos.fases[0];
    const exigencia = fase.documentos[0];
    const segundo = {
      ...exigencia.arquivos[0],
      arquivoId: 'arquivo-2',
      apresentacaoId: 'apresentacao-2',
      rotulo: 'Arquivo 2',
    };
    cenario.servico.formularios = [COM_DOCUMENTOS];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      avaliacao: {
        ...avaliacao,
        documentos: {
          fases: [
            { ...fase, documentos: [{ ...exigencia, arquivos: [exigencia.arquivos[0], segundo] }] },
          ],
        },
      },
    });
    const secao = await irAosDocumentos(await cenario.abrir());
    expect(secao.querySelectorAll('.uni-uploader__item')).toHaveLength(2);
    const botoes = secao.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remover"]');
    await cenario.clicar(botoes[0]);
    expect(cenario.removerDoEnvio).toHaveBeenCalledTimes(1);
    expect(cenario.removerDoEnvio).toHaveBeenCalledWith('arquivo-1');
    const restantes = secao.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remover"]');
    expect(restantes).toHaveLength(1);
    expect(restantes[0].getAttribute('aria-label')).toContain('Arquivo 2');
  });
});

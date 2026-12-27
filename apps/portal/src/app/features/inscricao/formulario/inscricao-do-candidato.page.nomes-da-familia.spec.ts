import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  type ArquivoDaApresentacaoDto,
  type AvaliacaoDaInscricaoDto,
  BlocoSistemaCodigo,
  InscricoesApi,
  SituacaoDoDocumentoCodigo,
  TipoDeCampoCodigo,
  TipoPaginaFormularioCodigo,
} from '@uniplus/shared-data/selecao';
import { passarOTempo } from '@uniplus/shared-testing';
import { FileUploadComponent } from '@uniplus/shared-ui/components';

import { ESPERA_DA_CONSULTA_MS } from './avaliacao-da-inscricao.estado';
import { digitarNoCampo } from './campo-de-curso.page.testing';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import {
  CONFIRMADO,
  criarApiSimulada,
  prepararCaminhoFeliz,
} from './envio-de-documentos-da-inscricao.testing';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import {
  CenarioDaInscricao,
  RESPONDIDA,
  SEM_DERIVACAO,
  inscricao,
  ok,
} from './inscricao-do-candidato.page.testing';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  campoColetado,
  comFormulario,
  comoEnum,
  item,
} from './inscricao-do-candidato.testing';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';

type Documento = AvaliacaoDaInscricaoDto['documentos']['fases'][number]['documentos'][number];

const NOME = 'NOME_MEMBRO_FAMILIA';

const comNomeEDocumentos = () => {
  const base = formularioComGrupo();
  const { coleta, regras, paginas } = base.formulario;
  const documentos = {
    codigo: 'DOCUMENTOS',
    codigoNasRegras: null,
    ordem: 3,
    tipo: comoEnum(TipoPaginaFormularioCodigo.BLOCO),
    bloco: comoEnum(BlocoSistemaCodigo.COMPROVACAO_DOCUMENTAL),
    apresentacao: { titulo: 'Documentos', descricao: null, aviso: null },
  };
  const nome = campoColetado(NOME, 'Nome do familiar', TipoDeCampoCodigo.TEXTO);
  return {
    ...comFormulario(base, {
      paginas: [...paginas, documentos],
      coleta: { ...coleta, grupos: [{ ...coleta.grupos[0], subitens: [nome] }] },
      regras: {
        ...regras,
        paginas: regras.paginas.map((pagina) => ({
          ...pagina,
          grupos: pagina.grupos.map((grupo) => ({ ...grupo, subitens: [item(NOME)] })),
        })),
      },
    }),
    dependenciasDaAvaliacao: { dados: [], grupos: ['FAMILIA'] },
  };
};

const cpfDe = (ocorrenciaId: string): Documento => ({
  exigenciaId: 'e1',
  tipoDocumentoCodigo: 'DOCUMENTO',
  nome: 'CPF',
  obrigatorio: true,
  dispensadoPeloGrupo: false,
  formularioCodigo: 'INSCRICAO',
  acoes: { podeEnviarArquivo: true },
  etapaId: null,
  formatos: { qualquer: true, lista: null },
  modelo: null,
  situacao: { codigo: SituacaoDoDocumentoCodigo.PENDENTE, rotulo: 'Pendente' },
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

describe('situação do documento de cada familiar na inscrição', () => {
  let cenario: CenarioDaInscricao;
  const familia = [
    { id: 'um', respostas: { [NOME]: 'Marina Exemplo' } },
    { id: 'dois', respostas: { [NOME]: 'Caio Exemplo' } },
  ];

  afterEach(() => cenario.encerrar());

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.formularios = [comNomeEDocumentos()];
    const avaliacao = avaliacaoCom();
    const fase = avaliacao.documentos.fases[0];
    const documentos = [{ ...fase.documentos[0], obrigatorio: false }, fase.documentos[1]];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      grupos: { FAMILIA: familia },
      avaliacao: { ...avaliacao, documentos: { fases: [{ ...fase, documentos }] } },
    });
  });

  it('distingue o facultativo do obrigatório sem arquivo', async () => {
    const tela = await cenario.abrir();
    await cenario.irAoPasso(tela, 'Documentos');
    const situacoes = [...tela.querySelectorAll('.lista-de-documentos__situacao')];
    expect(situacoes.map((s) => s.textContent?.trim())).toEqual(['Não enviado', 'Pendente']);
  });
});

const avaliacaoCom = (
  ...arquivos: readonly ArquivoDaApresentacaoDto[]
): AvaliacaoDaInscricaoDto => ({
  ...SEM_DERIVACAO,
  documentos: {
    fases: [
      {
        faseId: FORMULARIO_DE_INSCRICAO_MOCK.faseId ?? '',
        codigo: 'INSCRICAO',
        ordem: 1,
        documentos: [{ ...cpfDe('um'), arquivos: [...arquivos] }, cpfDe('dois')],
        pendencias: [],
      },
    ],
  },
});

describe('Nome do familiar na lista de documentos', () => {
  let cenario: CenarioDaInscricao;
  let tela: HTMLElement;

  beforeEach(async () => {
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
    cenario.servico.formularios = [comNomeEDocumentos()];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      grupos: {
        FAMILIA: [
          { id: 'um', respostas: { [NOME]: 'Marina Exemplo' } },
          { id: 'dois', respostas: { [NOME]: 'Caio Exemplo' } },
        ],
      },
      avaliacao: avaliacaoCom(),
    });
    cenario.servico.avaliar = () => ok(avaliacaoCom());
    tela = await cenario.abrir();
  });

  afterEach(() => cenario.encerrar());

  const textos = (seletor: string): string[] =>
    [...tela.querySelectorAll(seletor)].map((e) => (e.textContent ?? '').trim());
  const titulosDosDocumentos = (): string[] => textos('.lista-de-documentos__nome');

  const anexarAoPrimeiro = async (): Promise<void> => {
    const campo = cenario.fixture.debugElement.query(By.directive(FileUploadComponent));
    const arquivo = new File(['%PDF-1.7'], 'cpf-exemplo.pdf', { type: 'application/pdf' });
    (campo.componentInstance as FileUploadComponent).onDrop([arquivo]);
    // A API traz o arquivo do primeiro em toda avaliação feita depois da confirmação.
    cenario.servico.avaliar = () => ok(avaliacaoCom({ ...CONFIRMADO, ocorrenciaId: 'um' }));
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    cenario.fixture.detectChanges();
  };

  const corrigirONomeDoPrimeiro = async (nome: string): Promise<void> => {
    await cenario.irAoPasso(tela, 'Dados pessoais');
    const campo = tela.querySelector<HTMLInputElement>(
      '[data-campo="FAMILIA.um.' + NOME + '"] input',
    );
    digitarNoCampo(cenario.fixture, campo as HTMLInputElement, nome);
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    await cenario.irAoPasso(tela, 'Documentos');
  };

  it('o nome aparece na ficha, na lista de documentos e no campo de envio', async () => {
    expect(textos('.formulario-candidato__ocorrencia-titulo')).toEqual([
      'Marina Exemplo',
      'Caio Exemplo',
    ]);
    await cenario.irAoPasso(tela, 'Documentos');

    expect(titulosDosDocumentos()).toEqual(['CPF — Marina Exemplo', 'CPF — Caio Exemplo']);
    expect(textos('insc-envio-do-documento .field__label')).toEqual([
      'Enviar CPF — Marina Exemplo',
      'Enviar CPF — Caio Exemplo',
    ]);
  });

  it('corrigido o nome, os títulos mudam e o arquivo continua com a mesma pessoa', async () => {
    await cenario.irAoPasso(tela, 'Documentos');
    await anexarAoPrimeiro();

    await corrigirONomeDoPrimeiro('Marina de Teste');

    expect(titulosDosDocumentos()).toEqual(['CPF — Marina de Teste', 'CPF — Caio Exemplo']);
    const [daMarina, doCaio] = tela.querySelectorAll('insc-envio-do-documento');
    expect(daMarina.querySelector('.uni-uploader__item-name')?.textContent).toBe(
      'Arquivo 3 (cpf-exemplo.pdf)',
    );
    expect(doCaio.querySelector('.uni-uploader__item-name')).toBeNull();
  });

  it('o resumo das recusas tem uma linha para cada pessoa, que leva ao campo dela', async () => {
    cenario.fixture.debugElement.injector.get(GravacaoDaInscricao).errosDoServidor.set([
      { campo: 'documentos.e1.um', mensagem: 'Envie o CPF.' },
      { campo: 'documentos.e1.dois', mensagem: 'Envie o CPF.' },
    ]);
    await cenario.atenderOFormulario();

    const linhas = [...tela.querySelectorAll<HTMLButtonElement>('#inscricao-recusas-lista button')];
    expect(linhas.map((linha) => (linha.textContent ?? '').replace(/\s+/g, ' ').trim())).toEqual([
      'CPF — Marina Exemplo: Envie o CPF.',
      'CPF — Caio Exemplo: Envie o CPF.',
    ]);
    await cenario.clicar(linhas[1]);
    expect(document.activeElement?.closest('[data-campo]')?.getAttribute('data-campo')).toBe(
      'documentos.e1.dois',
    );
  });
});

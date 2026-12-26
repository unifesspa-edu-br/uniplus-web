import { HttpHeaders } from '@angular/common/http';
import { apiFailure } from '@uniplus/shared-core/http';
import {
  type AvaliacaoDaInscricaoDto,
  BlocoSistemaCodigo,
  SituacaoDoDocumentoCodigo,
  TipoPaginaFormularioCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { passarOTempo } from '@uniplus/shared-testing';

import { ESPERA_DA_CONSULTA_MS } from './consulta-da-avaliacao';
import { FORMULARIO_ACADEMICO, RESPONDIDA_NOS_DOIS } from './formularios-da-inscricao.testing';
import {
  CenarioDaInscricao,
  RESPONDIDA,
  SEM_DERIVACAO,
  botao,
  campoDe,
  inscricao,
} from './inscricao-do-candidato.page.testing';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  comFormulario,
  comoEnum,
} from './inscricao-do-candidato.testing';

type Documento = AvaliacaoDaInscricaoDto['documentos']['fases'][number]['documentos'][number];

const MENSAGEM = 'Envie o laudo médico.';
const LAUDO_SEM_DECISAO: Documento = {
  exigenciaId: 'exigencia-laudo',
  tipoDocumentoCodigo: 'DOCUMENTO',
  nome: 'Laudo médico',
  obrigatorio: true,
  dispensadoPeloGrupo: false,
  formularioCodigo: 'INSCRICAO',
  acoes: { podeEnviarArquivo: true },
  etapaId: null,
  formatos: { qualquer: true, lista: null },
  modelo: null,
  situacao: {
    codigo: SituacaoDoDocumentoCodigo.PODE_SER_EXIGIDO,
    rotulo: 'Pode ser exigido',
  },
  grupoCodigo: null,
  ocorrenciaId: null,
  grupos: [],
  grupoDoFormularioParaRepeticao: null,
  formatosAceitos: [],
  tamanhoMaximoBytes: 2 * 1024 * 1024,
  quantidadeMinima: 1,
  arquivos: [],
};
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
const RECUSA = apiFailure(
  {
    type: 'about:blank',
    title: 'Recusada',
    status: 422,
    code: 'uniplus.selecao.inscricao.documento_obrigatorio_ausente',
    traceId: '',
    errors: [
      {
        field: 'documentos.exigencia-laudo',
        code: 'uniplus.selecao.inscricao.documento_obrigatorio_ausente',
        message: MENSAGEM,
      },
    ],
  },
  422,
  new HttpHeaders(),
);

describe('a recusa do envio por causa de um documento, na inscrição', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.formularios = [COM_DOCUMENTOS];
    cenario.servico.recusaDoEnvio = RECUSA;
  });

  afterEach(() => cenario.encerrar());

  const enviarCom = async (...documentos: Documento[]): Promise<HTMLElement> => {
    const faseId = FORMULARIO_DE_INSCRICAO_MOCK.faseId ?? '';
    const fase = { faseId, codigo: 'INSCRICAO', ordem: 1, documentos, pendencias: [] };
    const avaliacao = { ...SEM_DERIVACAO, documentos: { fases: [fase] } };
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, avaliacao });
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    return tela;
  };
  const resumo = (tela: HTMLElement): string =>
    tela.querySelector('#inscricao-recusas-titulo')?.closest('section')?.textContent ?? '';

  it('do que ainda não é exigido: aparece no resumo e junto dele, que recebe o foco', async () => {
    const tela = await enviarCom(LAUDO_SEM_DECISAO);

    expect(resumo(tela)).toContain(MENSAGEM);
    const junto = tela.querySelector('[data-campo="documentos.exigencia-laudo"].field__error');
    expect(junto?.textContent?.trim()).toBe(MENSAGEM);
    expect(document.activeElement).toBe(junto);
  });

  it('do que não está na lista: aparece como mensagem geral, com o texto da API', async () => {
    const tela = await enviarCom();

    expect(resumo(tela)).toContain(MENSAGEM);
    expect(document.activeElement?.textContent).toContain(MENSAGEM);
  });
});

const RECUSA_NOS_DOIS_FORMULARIOS = apiFailure(
  {
    type: 'about:blank',
    title: 'Recusada',
    status: 422,
    code: 'uniplus.selecao.inscricao.item_obrigatorio_ausente',
    traceId: '',
    errors: [
      { field: 'NOME', code: 'x.resposta_invalida', message: 'Confira o nome.' },
      { field: 'documentos.exigencia-laudo', code: 'x.documento_ausente', message: MENSAGEM },
    ],
  },
  422,
  new HttpHeaders(),
);

describe('a recusa de documento de um formulário ainda não aberto', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    const comReavaliacao = {
      ...COM_DOCUMENTOS,
      dependenciasDaAvaliacao: { dados: ['NOME'], grupos: [] },
    };
    cenario.servico.formularios = [comReavaliacao, FORMULARIO_ACADEMICO];
    cenario.servico.recusaDoEnvio = RECUSA_NOS_DOIS_FORMULARIOS;
    const faseId = FORMULARIO_DE_INSCRICAO_MOCK.faseId ?? '';
    const laudo = { ...LAUDO_SEM_DECISAO, formularioCodigo: 'DADOS_ACADEMICOS' };
    const fase = { faseId, codigo: 'INSCRICAO', ordem: 1, documentos: [laudo], pendencias: [] };
    const avaliacao = { ...SEM_DERIVACAO, documentos: { fases: [fase] } };
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA_NOS_DOIS, avaliacao });
  });

  afterEach(() => cenario.encerrar());

  const resumo = (tela: HTMLElement): string =>
    tela.querySelector('#inscricao-recusas-titulo')?.closest('section')?.textContent ?? '';
  const abrirFormulario = async (tela: HTMLElement, titulo: string): Promise<void> => {
    const escolhas = tela.querySelectorAll<HTMLButtonElement>(
      'nav[aria-label="Formulários da inscrição"] button',
    );
    const escolha = [...escolhas].find((b) => b.textContent?.includes(titulo));
    await cenario.clicar(escolha as HTMLButtonElement);
  };
  const responderOutroNome = async (tela: HTMLElement): Promise<void> => {
    const nome = campoDe(tela, 'NOME');
    nome.value = 'Fernanda Drumond';
    nome.dispatchEvent(new Event('input'));
    cenario.fixture.detectChanges();
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    cenario.fixture.detectChanges();
  };

  it('sai quando a resposta de outro formulário a resolve antes de ele ser aberto', async () => {
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(resumo(tela)).toContain(MENSAGEM);

    await responderOutroNome(tela);
    expect(resumo(tela)).not.toContain(MENSAGEM);
    await abrirFormulario(tela, 'Dados acadêmicos');

    expect(cenario.servico.avaliacoes.length).toBeGreaterThan(0);
    expect(resumo(tela)).not.toContain(MENSAGEM);
  });
});

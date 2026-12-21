import { describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { FormulariosDoProcessoApi, SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { gravarFormulario } from '../../shared/gravacao-do-formulario';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { distribuirRecusasDaGravacao } from './servicos/recusas-da-gravacao';
import {
  TipoDeCampoCodigo,
  TipoObrigatoriedadeCodigo,
  TipoPaginaFormularioCodigo,
  TipoRestricaoValorCodigo,
} from '@uniplus/shared-data/selecao';
import {
  type ConteudoDoFormulario,
  type ItemDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import {
  cabecalhoParaEnvio,
  itensParaEnvio,
  itensParaEnvioSemSecao,
  planoDeGravacao,
} from './formulario-do-processo';

const pagina = {
  codigo: 'DADOS_BASICOS',
  ordem: 4,
  tipo: TipoPaginaFormularioCodigo.SECAO,
  bloco: null,
  apresentacao: { titulo: 'Dados básicos', descricao: null, aviso: null },
  exibicao: null,
};
const regras = {
  exibicao: null,
  obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
  restricoes: null,
  impedimento: null,
};
const documento: ItemDoFormulario = {
  dadoCodigo: 'DOCUMENTO_IDENTIFICACAO',
  ordem: 2,
  paginaCodigo: pagina.codigo,
  apresentacao: {
    rotulo: 'Documento',
    tipoDeCampo: TipoDeCampoCodigo.SIM_OU_NAO,
    ajuda: null,
    pedirConfirmacao: false,
  },
  regras,
};
const lido: ConteudoDoFormulario = {
  titulo: 'Inscrição',
  paginas: [pagina],
  itens: [documento],
  grupos: [],
  termos: [],
  pressupostos: [],
};
const comOpcoes = (opcoes: string[]): ConteudoDoFormulario => ({
  ...lido,
  itens: [
    {
      ...documento,
      regras: {
        ...regras,
        restricoes: [
          {
            tipo: TipoRestricaoValorCodigo.OPCOES_PERMITIDAS,
            entradas: [{ quando: null, valores: opcoes }],
          },
        ],
      },
    },
  ],
});
const formulario = {
  faseId: 'FASE',
  obrigatorio: true,
  consequenciaDaFaltaDeEnvio: null,
  conteudo: lido,
};
const cabecalho = {
  faseId: 'FASE',
  titulo: 'Inscrição',
  obrigatorio: true,
  consequenciaDaFaltaDeEnvio: null,
  paginas: [],
};

const secao = { ...pagina, codigo: 'OUTRA', ordem: 5 };
const outraSecao = { ...secao, codigo: 'MAIS_UMA', ordem: 6 };
const campo = { ...documento, dadoCodigo: 'OUTRO', paginaCodigo: secao.codigo, ordem: 3 };
const original = { ...lido, paginas: [pagina, secao, outraSecao], itens: [documento, campo] };
const reorganizado = {
  ...comOpcoes([]),
  paginas: [pagina, { ...secao, ordem: 6 }, { ...outraSecao, ordem: 5 }],
  itens: [...(comOpcoes([]).itens ?? []), { ...campo, ordem: 4 }],
};
const problema = {
  type: 'about:blank',
  title: 'Recusado',
  status: 422,
  code: 'RestricaoValor.OpcoesVazias',
  traceId: '',
  errors: [
    {
      field: 'itens[0]',
      code: 'RestricaoValor.OpcoesVazias',
      message: 'Recusado.',
    },
  ],
};

const respostaRecusada = { ok: false, problem: problema, inconclusiva: false } as const;

function destinoComRecusa() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      GravacaoDoProcesso,
      { provide: SELECAO_BASE_PATH, useValue: '/api' },
    ],
  });
  const gravacao = TestBed.inject(GravacaoDoProcesso);
  vi.spyOn(gravacao, 'gravarPasso').mockResolvedValue(respostaRecusada);
  return { gravacao, api: TestBed.inject(FormulariosDoProcessoApi) };
}

const termo = (codigo: string, ordem: number) => ({
  codigo,
  ordem,
  termo: { termoId: codigo, versaoId: 'V1' },
  regras: {
    exibicao: null,
    obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
  },
});
const problemaDoTermo = {
  ...problema,
  errors: [{ field: 'termos[0].codigo', code: 'recusado', message: 'Termo recusado.' }],
};

const formularioParaResumo = {
  ...formulario,
  codigo: 'F',
  nome: 'inscrição',
  fase: 'INSCRICAO',
  daInscricao: true,
};

describe('gravação das opções do documento', () => {
  it('omite a seção e seus itens quando nada mudou', () => {
    expect(cabecalhoParaEnvio(formulario)).toEqual(cabecalho);
    expect(itensParaEnvio(lido)).toEqual({ itens: [], grupos: [] });
    expect(planoDeGravacao(formulario, formulario)).toEqual([]);
  });

  it('omite o documento mesmo quando a lista antiga é diferente', () => {
    const alterado = comOpcoes(['RG', 'CIN', 'CNH']);
    expect(itensParaEnvio(alterado)).toEqual({ itens: [], grupos: [] });
    expect(planoDeGravacao(formulario, { ...formulario, conteudo: alterado })).toEqual([]);
  });

  it('omite o documento na etapa de reorganização', () => {
    expect(itensParaEnvioSemSecao(comOpcoes([]))).toEqual({ itens: [], grupos: [] });
  });
  it('distribui a recusa pelo corpo da etapa de reorganização', async () => {
    const destino = destinoComRecusa();
    const resultado = await gravarFormulario(
      destino,
      { processoSeletivoId: 'p', codigo: 'F' },
      { ...formulario, conteudo: original },
      { ...formulario, conteudo: reorganizado },
    );
    if (resultado.ok) throw new Error('Esperava recusa.');
    const recusa = distribuirRecusasDaGravacao(
      formularioParaResumo,
      problema,
      resultado.corpoEnviado,
    );
    expect(recusa?.recusas.porItem).toEqual(new Map([['OUTRO', ['Recusado.']]]));
    expect(resultado.corpoEnviado).toEqual(itensParaEnvioSemSecao(reorganizado));
  });
  it('associa a recusa de termos ao código no índice enviado', async () => {
    const resultado = await gravarTermosRecusados();
    if (resultado.ok) throw new Error('Esperava recusa.');
    expect(resultado.corpoEnviado).toEqual({ termos: termosEmOrdemDeEnvio });
    const recusa = distribuirRecusasDaGravacao(
      formularioParaResumo,
      problemaDoTermo,
      resultado.corpoEnviado,
    );
    expect(recusa?.recusas.porTermo).toEqual(new Map([['SEGUNDO_NA_TELA', ['Termo recusado.']]]));
  });
});

const termosEmOrdemDeEnvio = [termo('SEGUNDO_NA_TELA', 1), termo('PRIMEIRO_NA_TELA', 0)];

async function gravarTermosRecusados() {
  const destino = destinoComRecusa();
  vi.mocked(destino.gravacao.gravarPasso).mockResolvedValue({
    ...respostaRecusada,
    problem: problemaDoTermo,
  });
  return gravarFormulario(destino, { processoSeletivoId: 'p', codigo: 'F' }, formulario, {
    ...formulario,
    conteudo: { ...lido, termos: termosEmOrdemDeEnvio },
  });
}

import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { documentoDaVersao } from '../retificacao.testing';
import { CICLO_NOVO_NAO_DECLARADO } from '../recusa-de-ciclo-novo';
import { CODIGO_FORMULARIO_OBRIGATORIO } from '../recusas-de-formulario-obrigatorio';
import {
  abrirPaginaParaOArquivo,
  falhaDaApi,
  type PaginaComArquivo,
} from './pagina-com-arquivo.testing';

const banca = (chave: string) => ({ chave, tipoBancaCodigo: 'ANALISE' });
const publicado = {
  ...documentoDaVersao('Processo Exemplo'),
  identificacao: { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' },
} as unknown as DocumentoDaConfiguracao;
const arquivo = {
  ...publicado,
  versao: undefined,
  cronograma: { fases: [{ chave: 'habilitacao', tipoFaseCodigo: 'HABILITACAO' }] },
  etapas: [
    {
      chave: 'documental',
      nome: 'Análise documental',
      faseChave: 'habilitacao',
      bancas: [banca('primeira'), banca('segunda')],
    },
  ],
  documentosExigidos: {
    exigencias: [
      { chave: 'rg', tipoDocumentoCodigo: 'TIPO_RG', faseChave: 'habilitacao' },
      { chave: 'laudo', tipoDocumentoCodigo: 'TIPO_LAUDO', faseChave: 'fase-inexistente' },
    ],
  },
} as unknown as DocumentoDaConfiguracao;
const ORIENTACAO = 'Corrija o arquivo e carregue de novo.';

describe('Recusas do envio com o arquivo em uso', () => {
  let pagina: PaginaComArquivo;

  beforeEach(async () => {
    pagina = await abrirPaginaParaOArquivo(publicado, {
      fases: [{ codigo: 'HABILITACAO', nome: 'Habilitação' }],
      bancas: [{ codigo: { codigo: 'ANALISE', rotulo: 'Banca de análise' } }],
      documentos: [
        { codigo: 'TIPO_RG', nome: 'RG' },
        { codigo: 'TIPO_LAUDO', nome: 'Laudo' },
      ],
    });
    await pagina.carregar(arquivo);
    pagina.conferencias();
    await pagina.preencherAtoEEdital();
  });

  async function recusar(errors: readonly object[]): Promise<HTMLElement> {
    document.body.append(pagina.tela);
    onTestFinished(() => pagina.tela.remove());
    await pagina.clicar('Enviar retificação');
    await pagina.responderConferencia(falhaDaApi(422, errors), 422);
    return pagina.tela.querySelector('#resumo-da-falha') as HTMLElement;
  }

  it('mostra cada recusa como texto, com o nome da parte e a orientação', async () => {
    const resumo = await recusar([
      { field: '/cronograma/fases/0', code: CODIGO_FORMULARIO_OBRIGATORIO, message: 'Falta A' },
      { field: '/etapas/0/bancas/1/tipoBancaCodigo', code: 'b', message: 'Banca não aceita' },
      { field: '/documentosExigidos/exigencias/0/validade', code: 'c', message: 'Prazo inválido' },
      { field: '/parteNova/2', code: 'd', message: 'Valor não aceito' },
    ]);

    const itens = [...resumo.querySelectorAll('li')].map((item) =>
      item.textContent?.trim().replace(/\s+/g, ' '),
    );
    expect(itens).toEqual([
      expect.stringMatching(/Fase Habilitação .*Falta A/),
      expect.stringMatching(/Banca de análise \(2ª de 2\), etapa Análise documental .*Banca não/),
      expect.stringMatching(/Documento exigido: RG — fase Habilitação — validade .*Prazo inválido/),
      expect.stringMatching(/Parte da configuração \(\/parteNova\/2\) .*Valor não aceito/),
    ]);
    expect(resumo.textContent).toContain(ORIENTACAO);
    expect(resumo.querySelector('button, a[href^="#"]')).toBeNull();
    expect(document.activeElement).toBe(resumo);
  });

  it('diz que a fase citada pelo documento não existe no arquivo', async () => {
    const resumo = await recusar([
      { field: '/documentosExigidos/exigencias/1/faseChave', code: 'f', message: 'Não encontrada' },
    ]);
    const nome = 'Laudo — a fase indicada não existe no arquivo';
    expect(resumo.querySelector('li p')?.textContent?.trim()).toBe(
      `Ponto do documento: Documento exigido: ${nome}`,
    );
    expect(pagina.tela.querySelector('sel-resumo-do-arquivo')?.textContent).toContain(nome);
    expect(pagina.tela.textContent).not.toMatch(/fase-inexistente|fase sem nome/);
  });

  it('não pede para corrigir o arquivo quando a recusa é do que se preenche na tela', async () => {
    const resumo = await recusar([
      { code: CICLO_NOVO_NAO_DECLARADO, message: 'Marque o novo ciclo' },
      { field: 'ato.orgao', code: 'orgao', message: 'Órgão não aceito' },
    ]);
    expect(resumo.textContent).toContain('Órgão não aceito');
    expect(resumo.textContent).not.toContain(ORIENTACAO);
    expect(pagina.botao('Conferir Novos ciclos de recurso')).toBeDefined();
  });
});

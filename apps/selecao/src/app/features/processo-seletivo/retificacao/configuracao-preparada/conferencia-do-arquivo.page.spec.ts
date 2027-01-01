import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  PROCESSO_ID,
  documentoDaVersao,
  responderLeitura,
  rotaDoProcesso,
} from '../retificacao.testing';
import {
  abrirPaginaParaOArquivo,
  falhaDaApi,
  type PaginaComArquivo,
} from './pagina-com-arquivo.testing';

const publicado = {
  ...documentoDaVersao('Processo Exemplo', 3),
  identificacao: { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' },
} as unknown as DocumentoDaConfiguracao;
const arquivo = {
  formato: publicado.formato,
  versaoFormato: publicado.versaoFormato,
  identificacao: publicado.identificacao,
  cronograma: { fases: [{ chave: 'inscricao', tipoFaseCodigo: 'INSCRICAO' }] },
  etapas: [{ chave: 'documental', nome: 'Análise documental' }],
} as unknown as DocumentoDaConfiguracao;
const FASES = [
  { codigo: 'INSCRICAO', nome: 'Inscrição', coletaInscricao: true },
  { codigo: 'FINAL', nome: 'Resultado final', coletaInscricao: false },
];
const PODE_CONTINUAR = 'Você pode continuar o preenchimento: o envio confere tudo de novo.';
const SEM_RECUSAS = 'foi conferida e não tem recusas';
const ALTERADA = { partesAlteradas: [{ nome: 'Etapas', ponteiro: '/etapas' }], errors: [] };

describe('Conferência do arquivo logo depois de carregar', () => {
  let pagina: PaginaComArquivo;
  const texto = () =>
    pagina.tela.querySelector('sel-conferencia-do-arquivo')?.textContent?.replace(/\s+/g, ' ');
  const situacao = () =>
    pagina.tela.querySelector('sel-conferencia-do-arquivo [role="status"]')?.textContent;

  beforeEach(async () => {
    pagina = await abrirPaginaParaOArquivo(publicado, { fases: FASES });
  });

  it('confere sem ato nem edital, com a configuração do arquivo e a versão lida', async () => {
    expect(pagina.conferencias()).toHaveLength(0);
    await pagina.carregar(arquivo);
    const [conferencia, ...outras] = pagina.conferencias();
    expect(outras).toEqual([]);
    expect(conferencia.request.headers.get('If-Match')).toBe('"v3"');
    expect(conferencia.request.body).toEqual({ configuracao: arquivo, ciclosNovos: [] });
  });

  it('anuncia a conferência na região que já existia vazia, e a esvazia ao descartar', async () => {
    const regiao = pagina.tela.querySelector('sel-conferencia-do-arquivo [role="status"]');
    expect(regiao).not.toBeNull();
    expect(texto()?.trim()).toBe('');

    await pagina.carregar(arquivo);
    expect(regiao?.textContent).toContain('Conferindo a configuração do arquivo');
    expect(situacao()).toBe(regiao?.textContent);

    pagina.publicacao.edicao.descartar();
    await pagina.atualizar();
    expect(regiao?.isConnected).toBe(true);
    expect(texto()?.trim()).toBe('');
  });

  it('mantém o resultado ao preencher o ato, e o envio confere tudo de novo', async () => {
    await pagina.carregar(arquivo);
    await pagina.responderConferencia(ALTERADA);
    expect(situacao()).toContain(SEM_RECUSAS);
    expect(texto()).toContain('Partes que mudam na versão publicada: Fases, Etapas.');

    await pagina.preencherAtoEEdital();
    expect(situacao()).toContain(SEM_RECUSAS);
    expect(pagina.publicacao.envio.estado().estado).toBe('parado');
    expect(pagina.publicacao.analise.resultado()).toBeNull();

    await pagina.clicar('Enviar retificação');
    const [doEnvio] = pagina.conferencias();
    expect(doEnvio.request.body.ato).toEqual({ tipoAtoCodigo: 'EDITAL_RETIFICACAO' });
    pagina.http.expectNone(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  });

  it('deixa enviar enquanto a conferência não responde', async () => {
    await pagina.carregar(arquivo);
    const [semResposta] = pagina.conferencias();
    expect(situacao()).toContain(PODE_CONTINUAR);
    await pagina.preencherAtoEEdital();
    expect(pagina.botao('Enviar retificação')?.disabled).toBe(false);
    await pagina.clicar('Enviar retificação');
    await pagina.responderConferencia(ALTERADA);
    const confirmar = pagina.tela.querySelector<HTMLButtonElement>(
      'sel-confirmacao-da-retificacao [data-testid="confirm-dialog-confirm"]',
    );
    confirmar?.click();
    await pagina.atualizar();
    const envio = pagina.http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
    expect(envio.request.body.configuracao).toEqual(arquivo);
    expect(semResposta.cancelled).toBe(false);
  });

  it.each([0, 500, 503])('avisa a falha %i, deixa seguir e confere de novo', async (status) => {
    await pagina.carregar(arquivo);
    if (status === 0) pagina.conferencias()[0].error(new ProgressEvent('error'));
    else await pagina.responderConferencia(falhaDaApi(status), status);
    await pagina.atualizar();
    expect(situacao()).toContain('Não foi possível conferir');
    expect(situacao()).toContain(PODE_CONTINUAR);
    await pagina.preencherAtoEEdital();
    expect(pagina.botao('Enviar retificação')?.disabled).toBe(false);

    await pagina.clicar('Conferir o arquivo de novo');
    await pagina.responderConferencia(ALTERADA);
    expect(situacao()).toContain(SEM_RECUSAS);
    expect(pagina.botao('Conferir o arquivo de novo')).toBeUndefined();
  });

  it('mostra as recusas pelo nome da parte, sem mudar o estado do envio', async () => {
    await pagina.carregar(arquivo);
    await pagina.responderConferencia({
      partesAlteradas: ALTERADA.partesAlteradas,
      errors: [
        { field: '/etapas/0', code: 'etapa', message: 'Etapa sem banca' },
        { field: '/semNome/1', code: 'outra', message: 'Valor não aceito' },
      ],
    });
    expect(situacao()).toBe('Pontos a resolver encontrados na conferência: 2.');
    expect(texto()).toMatch(/Etapa Análise documental .*Etapa sem banca/);
    expect(texto()).toMatch(/Parte da configuração \(\/semNome\/1\) .*Valor não aceito/);
    expect(texto()).toContain('Corrija o arquivo e carregue de novo.');
    expect(pagina.publicacao.envio.estado().estado).toBe('parado');
    expect(pagina.tela.querySelector('#resumo-da-falha')).toBeNull();

    await pagina.carregar({ ...arquivo, etapas: [] });
    expect(texto()).not.toContain('Etapa sem banca');
    await pagina.responderConferencia({ partesAlteradas: [], errors: [] });
    expect(situacao()).toBe('O arquivo é igual à versão publicada.');
  });

  it('oferece a versão atual quando ela mudou', async () => {
    await pagina.carregar(arquivo);
    await pagina.responderConferencia(falhaDaApi(412), 412);
    expect(situacao()).toBe('A versão mudou. Carregue a versão atual para continuar.');
    expect(pagina.botao('Conferir o arquivo de novo')).toBeUndefined();

    await pagina.clicar('Carregar a versão atual');
    responderLeitura(pagina.http, PROCESSO_ID, { ...publicado, versao: 4 });
    await pagina.atualizar();
    expect(pagina.publicacao.edicao.base()?.versao).toBe(4);
    expect(pagina.publicacao.edicao.arquivoCompleto()).toBe(false);
  });

  it('diz que falta acesso, sem oferecer nova tentativa', async () => {
    await pagina.carregar(arquivo);
    await pagina.responderConferencia(falhaDaApi(403), 403);
    expect(situacao()).toBe('Você não tem acesso para conferir esta retificação.');
    expect(pagina.botao('Conferir o arquivo de novo')).toBeUndefined();
  });

  it('pede nova conferência quando o período de inscrição muda', async () => {
    const semInscricao = {
      ...arquivo,
      cronograma: { fases: [{ chave: 'final', tipoFaseCodigo: 'FINAL' }] },
    } as unknown as DocumentoDaConfiguracao;
    await pagina.carregar(semInscricao);
    await pagina.responderConferencia(ALTERADA);
    pagina.publicacao.ato.formulario.patchValue({
      periodoInscricaoInicio: { texto: '2027-01-15T10:00', incompleta: false },
    });
    await pagina.atualizar();
    expect(situacao()).toContain('mudaram depois da conferência');
    await pagina.clicar('Conferir o arquivo de novo');
    expect(pagina.conferencias()[0].request.body).toMatchObject({
      periodoInscricaoInicio: '2027-01-15T13:00:00Z',
    });
  });

  it('mostra os avisos da análise uma vez no alto, mesmo com o mesmo código', async () => {
    await pagina.carregar(arquivo);
    await pagina.responderConferencia({
      partesAlteradas: ALTERADA.partesAlteradas,
      errors: [],
      avisos: [
        {
          codigo: 'fase_sem_assinantes',
          dimensao: 'resultado',
          mensagem: 'A fase «Resultado final» fica sem assinantes: a versão publicada tem 2.',
        },
        {
          codigo: 'fase_sem_assinantes',
          dimensao: 'habilitacao',
          mensagem: 'A fase «Habilitação» fica sem assinantes: a versão publicada tem 1.',
        },
      ],
    });
    const itens = [...pagina.tela.querySelectorAll('sel-conferencia-do-arquivo ui-alert li')];
    expect(itens.map((item) => item.textContent?.trim())).toEqual([
      'A fase «Resultado final» fica sem assinantes: a versão publicada tem 2.',
      'A fase «Habilitação» fica sem assinantes: a versão publicada tem 1.',
    ]);
    expect(pagina.tela.querySelectorAll('sel-conferencia-do-arquivo ui-alert')).toHaveLength(1);
  });
});

describe('Conferência do arquivo com assinantes das fases e recusas', () => {
  const publicado = {
    ...documentoDaVersao('Processo Exemplo', 3),
    identificacao: { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' },
    cronograma: {
      fases: [{ chave: 'resultado', tipoFaseCodigo: 'FINAL', tipoFaseNome: 'Resultado final' }],
    },
  } as unknown as DocumentoDaConfiguracao;
  const arquivo = {
    formato: publicado.formato,
    versaoFormato: publicado.versaoFormato,
    identificacao: publicado.identificacao,
    cronograma: {
      fases: [{ chave: 'resultado', tipoFaseCodigo: 'FINAL', tipoFaseNome: 'Resultado final' }],
    },
  } as unknown as DocumentoDaConfiguracao;
  let pagina: PaginaComArquivo;

  beforeEach(async () => {
    pagina = await abrirPaginaParaOArquivo(publicado, { fases: FASES });
    await pagina.carregar(arquivo);
  });

  it('mostra os assinantes das fases junto com as recusas da conferência', async () => {
    await pagina.responderConferencia({
      partesAlteradas: ALTERADA.partesAlteradas,
      errors: [{ field: '/cronograma/fases/0', code: 'fase', message: 'Fase sem unidade' }],
      assinantesDasFases: [
        {
          faseChave: 'resultado',
          faseNome: 'Resultado final',
          antes: [
            {
              posicao: 1,
              nome: 'Betina Teste',
              unidade: { nome: 'Centro de Gestão Acadêmica', sigla: 'CGA' },
            },
          ],
          agora: [
            {
              posicao: 1,
              nome: 'Diogo Teste',
              unidade: { nome: 'Centro de Gestão Acadêmica', sigla: 'CGA' },
            },
          ],
        },
      ],
    });
    const situacao = pagina.tela.querySelector(
      'sel-conferencia-do-arquivo [role="status"]',
    )?.textContent;
    expect(situacao).toBe('Pontos a resolver encontrados na conferência: 1.');
    const assinantes = pagina.tela.querySelector(
      'sel-conferencia-do-arquivo sel-assinantes-das-fases',
    );
    expect(assinantes).not.toBeNull();
    expect(assinantes?.textContent).toContain('Resultado final');
    expect(assinantes?.textContent).toContain('Antes');
    expect(assinantes?.textContent).toContain('Betina Teste');
    expect(assinantes?.textContent).toContain('Agora');
    expect(assinantes?.textContent).toContain('Diogo Teste');
  });
});

describe('Conferência do arquivo quando a análise falha ou não traz os assinantes', () => {
  const publicadoComAssinantes = {
    ...documentoDaVersao('Processo Exemplo', 3),
    identificacao: { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' },
    cronograma: {
      fases: [
        {
          chave: 'resultado',
          tipoFaseCodigo: 'FINAL',
          tipoFaseNome: 'Resultado final',
          assinantes: ['conta-antiga'],
        },
      ],
    },
  } as unknown as DocumentoDaConfiguracao;
  const arquivoComAssinantes = {
    formato: publicadoComAssinantes.formato,
    versaoFormato: publicadoComAssinantes.versaoFormato,
    identificacao: publicadoComAssinantes.identificacao,
    cronograma: {
      fases: [
        {
          chave: 'resultado',
          tipoFaseCodigo: 'FINAL',
          tipoFaseNome: 'Resultado final',
          assinantes: ['conta-nova'],
        },
      ],
    },
  } as unknown as DocumentoDaConfiguracao;
  let pagina: PaginaComArquivo;

  beforeEach(async () => {
    pagina = await abrirPaginaParaOArquivo(publicadoComAssinantes, { fases: FASES });
    await pagina.carregar(arquivoComAssinantes);
    await pagina.atualizar();
  });

  it('mantém a linha «Dados que mudam: assinantes» e não mostra lista quando a análise falha', async () => {
    await pagina.responderConferencia(falhaDaApi(503), 503);
    const conferencia = pagina.tela.querySelector('sel-conferencia-do-arquivo');
    expect(conferencia?.querySelector('ol')).toBeNull();
    expect(conferencia?.textContent).not.toContain('Sem assinantes');
    expect(pagina.tela.textContent).toContain('Dados que mudam: assinantes');
    expect(pagina.botao('Conferir o arquivo de novo')).toBeDefined();
  });

  it('mantém a linha «Dados que mudam: assinantes» e não mostra lista quando o campo falta', async () => {
    await pagina.responderConferencia({ partesAlteradas: ALTERADA.partesAlteradas, errors: [] });
    const conferencia = pagina.tela.querySelector('sel-conferencia-do-arquivo');
    expect(conferencia?.querySelector('ol')).toBeNull();
    expect(conferencia?.textContent).not.toContain('Sem assinantes');
    expect(pagina.tela.textContent).toContain('Dados que mudam: assinantes');
  });
});

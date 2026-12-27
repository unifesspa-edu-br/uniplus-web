import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import {
  bancaParaDocumento,
  bancaParaModelo,
} from '../../wizard/documento/adaptadores/banca.adaptador';
import { alterarBanca } from '../../wizard/documento/edicoes/bancas.edicao';
import { documentoDaVersao, PROCESSO_ID, rotaDoProcesso, tick } from '../retificacao.testing';
import { baseDaRetificacao } from '../retificacao.testing';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { configuracaoDoEnvio } from '../configuracao-do-envio';
import { abrirPaginaParaOArquivo } from './pagina-com-arquivo.testing';
import { diferencasDasBancas } from '../bancas/diferencas-das-bancas';
import { valorDoCampo } from '../bancas/texto-dos-campos-da-banca';
import { mudancasDoArquivo } from './mudancas-do-arquivo';

const identificacao = { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' };
const banca = { chave: 'banca', tipoBancaCodigo: 'ANALISE' };
const partes = {
  cronograma: {
    fases: [{ chave: 'analise', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
  },
  etapas: [{ chave: 'documental', nome: 'Documental', faseChave: 'analise', bancas: [banca] }],
};
const publicado = {
  ...documentoDaVersao('Processo Exemplo', 3),
  identificacao,
  ...partes,
} as DocumentoDaConfiguracao;
const arquivo = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  identificacao: { ...identificacao, tipoDeAtoDeReferenciaDaAnalise: 'EDITAL_DE_ABERTURA' },
  ...partes,
  etapas: [
    {
      ...partes.etapas[0],
      bancas: [
        {
          ...banca,
          bancaQueJulgaORecurso: 'OUTRA_BANCA_DA_ANALISE' as const,
          criterioDeAtribuicaoDoRecurso: 'QUEM_AVALIOU' as const,
          presidenciaPodeRedesignarAnalise: true,
          presidenciaPodeRedesignarRecurso: false,
        },
      ],
    },
    {
      chave: 'entrevista',
      nome: 'Entrevista',
      faseChave: 'analise',
      bancas: [
        {
          ...banca,
          chave: 'banca-entrevista',
          bancaQueJulgaORecurso: 'PROPRIA_BANCA' as const,
          criterioDeAtribuicaoDoRecurso: 'SOMENTE_OUTRO_AVALIADOR' as const,
          presidenciaPodeRedesignarAnalise: false,
          presidenciaPodeRedesignarRecurso: true,
        },
      ],
    },
  ],
};

function conferirConfiguracao(corpo: { configuracao: typeof arquivo }): void {
  const recebida = corpo.configuracao;
  expect.soft(recebida.identificacao.nome).toBe('Processo Exemplo');
  expect.soft(recebida.identificacao.tipoDeAtoDeReferenciaDaAnalise).toBe('EDITAL_DE_ABERTURA');
  const recebidaBanca = recebida.etapas.find(({ chave }) => chave === 'documental')?.bancas[0];
  expect(recebidaBanca).toBeDefined();
  if (!recebidaBanca) return;
  expect.soft(recebidaBanca.tipoBancaCodigo).toBe('ANALISE');
  expect.soft(recebidaBanca.bancaQueJulgaORecurso).toBe('OUTRA_BANCA_DA_ANALISE');
  expect.soft(recebidaBanca.criterioDeAtribuicaoDoRecurso).toBe('QUEM_AVALIOU');
  expect.soft(recebidaBanca.presidenciaPodeRedesignarAnalise).toBe(true);
  expect.soft(recebidaBanca.presidenciaPodeRedesignarRecurso).toBe(false);
  const novaBanca = recebida.etapas.find(({ chave }) => chave === 'entrevista')?.bancas[0];
  expect(novaBanca).toBeDefined();
  expect.soft(novaBanca?.tipoBancaCodigo).toBe('ANALISE');
  expect.soft(novaBanca?.bancaQueJulgaORecurso).toBe('PROPRIA_BANCA');
  expect.soft(novaBanca?.criterioDeAtribuicaoDoRecurso).toBe('SOMENTE_OUTRO_AVALIADOR');
  expect.soft(novaBanca?.presidenciaPodeRedesignarAnalise).toBe(false);
  expect.soft(novaBanca?.presidenciaPodeRedesignarRecurso).toBe(true);
}

async function escolherArquivo(
  tela: HTMLElement,
  documento: object,
  indice: number,
): Promise<void> {
  const entrada = tela.querySelectorAll<HTMLInputElement>(
    'sel-carregar-configuracao-preparada input[type="file"]',
  )[indice];
  expect(entrada).toBeDefined();
  const arquivoEscolhido = new File([JSON.stringify(documento)], 'configuracao.json', {
    type: 'application/json',
  });
  Object.defineProperty(entrada, 'files', { configurable: true, value: [arquivoEscolhido] });
  entrada.dispatchEvent(new Event('change'));
  await tick();
}

it('conserva os campos do arquivo na conferência e no envio da retificação', async () => {
  const pagina = await abrirPaginaParaOArquivo(publicado);
  await pagina.preencherAtoEEdital();
  await escolherArquivo(pagina.tela, arquivo, 0);
  await pagina.atualizar();

  const resumo = pagina.tela.querySelector('sel-resumo-do-arquivo')?.textContent ?? '';
  expect.soft(resumo).toContain('Outras partes da configuração');
  expect.soft(resumo).toContain('Alteradas: 1');
  expect.soft(resumo).toContain('Identificação');
  expect.soft(resumo).toContain('Etapas');
  expect.soft(resumo).toContain('Incluídas: 1');
  expect.soft(resumo).toContain('Entrevista');
  expect.soft(resumo).toContain('Bancas');
  const linhasDoResumo = pagina.tela.querySelector('sel-resumo-do-arquivo');
  expect(linhasDoResumo).not.toBeNull();
  const bancasAlteradas =
    pagina.tela.querySelector('sel-resumo-das-bancas-alteradas')?.textContent ?? '';
  expect.soft(bancasAlteradas).toContain('Banca sem nome no catálogo, etapa Documental');
  expect
    .soft(bancasAlteradas)
    .toContain('quem recebe o recurso dentro da banca de não declarado para quem avaliou');
  expect
    .soft(bancasAlteradas)
    .toContain('a presidência pode redesignar a análise de não declarado para sim');
  expect
    .soft(bancasAlteradas)
    .toContain('a presidência pode redesignar o recurso de não declarado para não');
  expect
    .soft(bancasAlteradas)
    .toContain(
      'qual banca julga o recurso de não declarado para outra banca de avaliação da mesma análise',
    );
  expect.soft(resumo).toContain('tipo de ato de referência da análise');
  expect.soft(resumo).not.toContain('QUEM_AVALIOU');
  const [conferencia, ...outras] = pagina.conferencias();
  expect(outras).toHaveLength(0);
  conferirConfiguracao(conferencia.request.body);
  conferencia.flush({ partesAlteradas: [], errors: [] });
  await pagina.atualizar();

  await pagina.clicar('Enviar retificação');
  const [analise, ...demais] = pagina.conferencias();
  expect(demais).toHaveLength(0);
  conferirConfiguracao(analise.request.body);
  analise.flush({
    partesAlteradas: [{ nome: 'Identificação', ponteiro: '/identificacao' }],
    errors: [],
  });
  await pagina.atualizar();
  const confirmar = pagina.tela.querySelector<HTMLButtonElement>(
    'sel-confirmacao-da-retificacao [data-testid="confirm-dialog-confirm"]',
  );
  expect(confirmar).not.toBeNull();
  confirmar?.click();
  await pagina.atualizar();
  const envio = pagina.http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  conferirConfiguracao(envio.request.body);
  envio.flush(null, { status: 204, statusText: 'No Content' });
  const gravacoes = pagina.http.match((pedido) =>
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(pedido.method),
  );
  expect(gravacoes).toHaveLength(0);
});

it('deixa os campos existentes de fora ao só acrescentar partes', async () => {
  const pagina = await abrirPaginaParaOArquivo(publicado);
  await pagina.preencherAtoEEdital();
  await escolherArquivo(pagina.tela, { ...arquivo, etapas: [arquivo.etapas[0]] }, 1);
  await pagina.atualizar();

  const resumo = pagina.tela.querySelector('sel-carregar-configuracao-preparada [aria-live]');
  expect(resumo).not.toBeNull();
  expect(
    [...(resumo?.querySelectorAll('h3, p, li') ?? [])].map((item) => item.textContent?.trim()),
  ).toEqual([
    'O que entrou',
    'Nenhuma inclusão.',
    'O que ficou de fora',
    'Identificação',
    'Etapas',
  ]);
  expect(pagina.conferencias()).toHaveLength(0);
  await pagina.clicar('Enviar retificação');
  const [conferencia] = pagina.conferencias();
  expect(conferencia).toBeDefined();
  expect(conferencia.request.body.configuracao.identificacao).not.toHaveProperty(
    'tipoDeAtoDeReferenciaDaAnalise',
  );
  const etapa = conferencia.request.body.configuracao.etapas.find(
    (item: { chave: string }) => item.chave === 'documental',
  );
  expect(etapa.bancas[0]).toEqual(banca);
  expect(etapa.bancas[0]).not.toHaveProperty('bancaQueJulgaORecurso');
  conferencia.flush({ partesAlteradas: [], errors: [] });
  await pagina.atualizar();
  expect(pagina.tela.textContent).toContain('Não há alteração para enviar');
  const confirmar = pagina.tela.querySelector<HTMLButtonElement>(
    'sel-confirmacao-da-retificacao [data-testid="confirm-dialog-confirm"]',
  );
  expect(confirmar).not.toBeNull();
  confirmar?.click();
  await pagina.atualizar();
  const [novaConferencia] = pagina.conferencias();
  expect(novaConferencia.request.body.configuracao.identificacao).not.toHaveProperty(
    'tipoDeAtoDeReferenciaDaAnalise',
  );
  const etapaConferida = novaConferencia.request.body.configuracao.etapas.find(
    (item: { chave: string }) => item.chave === 'documental',
  );
  expect(etapaConferida.bancas[0]).toEqual(banca);
  expect(etapaConferida.bancas[0]).not.toHaveProperty('bancaQueJulgaORecurso');
  novaConferencia.flush({ partesAlteradas: [], errors: [] });
  await pagina.atualizar();
  pagina.http.expectNone(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
});

it('compara cada declaração da banca nos dois sentidos', () => {
  const declaracoes = arquivo.etapas[0].bancas[0];
  const comBanca = (valor: object) => ({
    ...publicado,
    etapas: [{ ...partes.etapas[0], bancas: [{ ...banca, ...valor }] }],
  });
  for (const campo of [
    'criterioDeAtribuicaoDoRecurso',
    'presidenciaPodeRedesignarAnalise',
    'presidenciaPodeRedesignarRecurso',
    'bancaQueJulgaORecurso',
  ] as const) {
    const declarado = comBanca({ [campo]: declaracoes[campo] });
    for (const [antes, depois] of [
      [comBanca({}), declarado],
      [declarado, comBanca({})],
    ]) {
      const [diferenca] = diferencasDasBancas(antes, depois);
      expect(diferenca.campos.map((item) => item.campo)).toEqual([campo]);
      expect(
        diferenca.campos.some((item) => item.antes === undefined || item.depois === undefined),
      ).toBe(true);
    }
  }
});

it('nomeia todas as escolhas e distingue a ausência de não', () => {
  const nomes = new Map<string, string>();
  expect(valorDoCampo('criterioDeAtribuicaoDoRecurso', 'QUEM_AVALIOU', nomes)).toBe('quem avaliou');
  expect(valorDoCampo('criterioDeAtribuicaoDoRecurso', 'SOMENTE_OUTRO_AVALIADOR', nomes)).toBe(
    'só outro avaliador',
  );
  expect(valorDoCampo('criterioDeAtribuicaoDoRecurso', 'SEM_PREFERENCIA', nomes)).toBe(
    'qualquer avaliador',
  );
  expect(valorDoCampo('bancaQueJulgaORecurso', 'PROPRIA_BANCA', nomes)).toBe(
    'a própria banca que avaliou',
  );
  expect(valorDoCampo('bancaQueJulgaORecurso', 'OUTRA_BANCA_DA_ANALISE', nomes)).toBe(
    'outra banca de avaliação da mesma análise',
  );
  expect(valorDoCampo('presidenciaPodeRedesignarAnalise', undefined, nomes)).toBe('não declarado');
  expect(valorDoCampo('presidenciaPodeRedesignarAnalise', false, nomes)).toBe('não');
});

it('mostra o tipo de publicação pelo catálogo e usa o código desconhecido', () => {
  const nomes = {
    banca: () => 'Banca',
    exigencia: () => 'Documento',
    regra: () => 'Regra',
    rotulos: new Map([['ato:EDITAL_DE_ABERTURA', 'Abertura']]),
    unidade: (codigo: string) => codigo,
  };
  const antes = {
    ...publicado,
    identificacao: { ...identificacao, tipoDeAtoDeReferenciaDaAnalise: 'DESCONHECIDO' },
  };
  const depois = { ...publicado, identificacao: arquivo.identificacao };
  const grupos = mudancasDoArquivo(antes, depois, nomes);
  const detalhes = grupos.find(({ nome }) => nome === 'Outras partes da configuração')?.situacoes[0]
    .detalhes;
  expect(detalhes?.[0][0].texto).toContain('DESCONHECIDO para Abertura');
  const retirada = mudancasDoArquivo(depois, publicado, nomes);
  expect(retirada[0].situacoes[0].detalhes?.[0][0].texto).toContain('Abertura para não declarado');
});

it('conserva as declarações ao editar uma banca e trocar a base', () => {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const documentoDoArquivo: DocumentoDaConfiguracao = {
    ...arquivo,
    formato: publicado.formato,
    versaoFormato: publicado.versaoFormato,
  };
  const original = { ...baseDaRetificacao('Processo Exemplo'), documento: documentoDoArquivo };
  edicao.abrir(original);
  edicao.aplicar((documento) =>
    alterarBanca(documento, { tipo: 'etapa', chave: 'documental' }, 'banca', (atual) =>
      bancaParaDocumento(atual, { ...bancaParaModelo(atual), tipoBancaId: 'OUTRA' }),
    ),
  );
  expect(edicao.trocarBase(original).inclusoesEmConflito).toEqual([]);
  const documento = edicao.documento();
  expect(documento).not.toBeNull();
  if (!documento) return;
  const enviado = configuracaoDoEnvio(documento);
  expect(enviado.identificacao).toMatchObject(arquivo.identificacao);
  expect(enviado.etapas?.[0].bancas?.[0]).toMatchObject({
    ...arquivo.etapas[0].bancas[0],
    tipoBancaCodigo: 'OUTRA',
  });
});

it('mantém o arquivo ao tentar editar e informa o descarte ao trocar a base', () => {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = { ...baseDaRetificacao('Processo Exemplo'), documento: publicado };
  edicao.abrir(base);
  edicao.usarArquivoCompleto({
    ...arquivo,
    formato: publicado.formato,
    versaoFormato: publicado.versaoFormato,
  });
  edicao.aplicar((documento) =>
    alterarBanca(documento, { tipo: 'etapa', chave: 'documental' }, 'banca', (atual) => ({
      ...atual,
      tipoBancaCodigo: 'OUTRA',
    })),
  );
  expect(configuracaoDoEnvio(edicao.documento() ?? publicado)).toMatchObject(arquivo);
  expect(edicao.trocarBase(base).arquivoDescartado).toBe(true);
  expect(edicao.documento()).toEqual(publicado);
});

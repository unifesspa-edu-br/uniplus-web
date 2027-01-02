import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import {
  abrirPaginaParaOArquivo,
  type PaginaComArquivo,
} from './configuracao-preparada/pagina-com-arquivo.testing';
import { documentoDaVersao } from './retificacao.testing';

const IDENTIFICACAO = { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' };
const FASES = [{ codigo: 'INSCRICAO', nome: 'Inscrição', coletaInscricao: true }];
const CONFERIDA = {
  partesAlteradas: [{ nome: 'Identificação', ponteiro: '/identificacao' }],
  errors: [],
};
const ABERTURA =
  'Processo: Processo Exemplo (identificador processo-exemplo). Confira as alterações antes de enviar.';

function publicado(identificacao: object = IDENTIFICACAO): DocumentoDaConfiguracao {
  return {
    ...documentoDaVersao('Processo Exemplo', 3),
    identificacao,
    cronograma: { fases: [{ chave: 'inscricao', tipoFaseCodigo: 'INSCRICAO' }] },
  } as unknown as DocumentoDaConfiguracao;
}

function abrir(identificacao?: object): Promise<PaginaComArquivo> {
  return abrirPaginaParaOArquivo(publicado(identificacao), { fases: FASES });
}

/** Envia para conferência e devolve o texto que descreve a janela aberta. */
async function descricaoDaJanela(pagina: PaginaComArquivo): Promise<string | undefined> {
  await pagina.preencherAtoEEdital();
  await pagina.clicar('Enviar retificação');
  await pagina.responderConferencia(CONFERIDA);
  const janela = pagina.tela.querySelector('sel-confirmacao-da-retificacao dialog[open]');
  const descricao = janela?.querySelector('.uni-dialog__body > :first-child');
  expect(descricao?.id).toBe(janela?.getAttribute('aria-describedby'));
  return descricao?.textContent?.trim();
}

it('abre a janela dizendo o processo publicado, mesmo que o nome tenha mudado na tela', async () => {
  const pagina = await abrir();
  pagina.publicacao.edicao.aplicar((atual) => ({
    ...atual,
    identificacao: { ...atual.identificacao, nome: 'Nome novo' },
  }));
  await pagina.atualizar();
  expect(await descricaoDaJanela(pagina)).toBe(ABERTURA);
});

it('diz o processo também com a configuração de um arquivo', async () => {
  const pagina = await abrir();
  const { formato, versaoFormato, identificacao, cronograma } = publicado();
  await pagina.carregar({
    formato,
    versaoFormato,
    identificacao,
    cronograma,
    etapas: [{ chave: 'documental', nome: 'Análise documental' }],
  } as unknown as DocumentoDaConfiguracao);
  await pagina.responderConferencia(CONFERIDA);
  expect(await descricaoDaJanela(pagina)).toBe(ABERTURA);
});

it('diz só o nome quando o processo não tem identificador publicado', async () => {
  const pagina = await abrir({ nome: 'Processo Exemplo' });
  pagina.publicacao.edicao.aplicar((atual) => ({ ...atual, etapas: [] }));
  await pagina.atualizar();
  expect(await descricaoDaJanela(pagina)).toBe(
    'Processo: Processo Exemplo. Confira as alterações antes de enviar.',
  );
});

it('sem arquivo, dá o nome certo à parte que a API nomeia pelo formulário de inscrição', async () => {
  const pagina = await abrir({ nome: 'Processo Exemplo' });
  pagina.publicacao.edicao.aplicar((atual) => ({ ...atual, etapas: [] }));
  await pagina.atualizar();
  await pagina.preencherAtoEEdital();
  await pagina.clicar('Enviar retificação');
  await pagina.responderConferencia({
    partesAlteradas: [
      { nome: 'Formulário de inscrição', ponteiro: '/formularios' },
      { nome: 'Cronograma', ponteiro: '/motivosDeDecisao' },
      { nome: 'Identificação', ponteiro: '/identificacao' },
    ],
    errors: [],
  });
  const janela = pagina.tela.querySelector('sel-confirmacao-da-retificacao dialog[open]');
  const partes = [...(janela?.querySelectorAll('li') ?? [])].map((li) => li.textContent?.trim());
  expect(partes.slice(0, 3)).toEqual(['Formulários', 'Motivos de decisão', 'Identificação']);
});

const CGA = { nome: 'Centro de Gestão Acadêmica', sigla: 'CGA' };

function assinantesDaInscricao(nome: string) {
  return [
    {
      faseChave: 'inscricao',
      faseNome: 'Inscrição',
      antes: [{ posicao: 1, nome, unidade: CGA }],
      agora: [{ posicao: 1, nome, unidade: CGA }],
    },
  ];
}

it('mostra na janela os assinantes da análise do envio, não os da análise do arquivo', async () => {
  const pagina = await abrir();
  const { formato, versaoFormato, identificacao, cronograma } = publicado();
  await pagina.carregar({
    formato,
    versaoFormato,
    identificacao,
    cronograma,
  } as unknown as DocumentoDaConfiguracao);
  await pagina.responderConferencia({
    partesAlteradas: CONFERIDA.partesAlteradas,
    errors: [],
    assinantesDasFases: assinantesDaInscricao('Marlene Teste'),
  });
  await pagina.preencherAtoEEdital();
  await pagina.clicar('Enviar retificação');
  await pagina.responderConferencia({
    partesAlteradas: CONFERIDA.partesAlteradas,
    errors: [],
    assinantesDasFases: assinantesDaInscricao('Betina Teste'),
  });
  const janela = pagina.tela.querySelector('sel-confirmacao-da-retificacao dialog[open]');
  expect(janela?.textContent).toContain('Betina Teste');
  expect(janela?.textContent).not.toContain('Marlene Teste');
});

it('mostra os assinantes de uma fase acrescentada mesmo sem arquivo completo', async () => {
  const pagina = await abrir();
  pagina.publicacao.edicao.aplicar((atual) => ({
    ...atual,
    cronograma: {
      ...atual.cronograma,
      fases: [
        ...(atual.cronograma?.fases ?? []),
        {
          chave: 'habilitacao',
          tipoFaseCodigo: 'HABILITACAO',
          tipoFaseNome: 'Habilitação',
          noMesmoMomentoDaAnterior: false,
        },
      ],
    },
  }));
  await pagina.atualizar();
  await pagina.preencherAtoEEdital();
  await pagina.clicar('Enviar retificação');
  await pagina.responderConferencia({
    partesAlteradas: CONFERIDA.partesAlteradas,
    errors: [],
    assinantesDasFases: [
      {
        faseChave: 'habilitacao',
        faseNome: 'Habilitação',
        antes: [],
        agora: [{ posicao: 1, nome: 'Isabella Teste', unidade: CGA }],
      },
    ],
  });
  const janela = pagina.tela.querySelector('sel-confirmacao-da-retificacao dialog[open]');
  expect(pagina.publicacao.edicao.arquivoCompleto()).toBe(false);
  expect(janela?.textContent).toContain('Habilitação');
  expect(janela?.textContent).toContain('Isabella Teste');
});

it('liga o aviso da janela à descrição do diálogo, sem região viva, para o leitor de tela', async () => {
  const pagina = await abrir();
  await pagina.preencherAtoEEdital();
  await pagina.clicar('Enviar retificação');
  await pagina.responderConferencia({
    partesAlteradas: CONFERIDA.partesAlteradas,
    errors: [],
    avisos: [
      {
        codigo: 'fase_sem_assinantes',
        dimensao: 'inscricao',
        mensagem: 'A fase «Inscrição» fica sem assinantes: a versão publicada tem 1.',
      },
    ],
  });
  const janela = pagina.tela.querySelector('sel-confirmacao-da-retificacao dialog[open]');
  const descritos = janela?.getAttribute('aria-describedby')?.split(' ') ?? [];
  expect(descritos).toContain('avisos-da-retificacao');
  const aviso = janela?.querySelector('#avisos-da-retificacao');
  expect(aviso?.textContent).toContain('A fase «Inscrição» fica sem assinantes');
  expect(aviso?.querySelector('[role="alert"]')).toBeNull();
});

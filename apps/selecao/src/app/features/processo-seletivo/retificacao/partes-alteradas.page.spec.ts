import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { afterEach, expect, it } from 'vitest';
import {
  abrirPaginaParaOArquivo,
  type PaginaComArquivo,
} from './configuracao-preparada/pagina-com-arquivo.testing';

const FASES = [{ codigo: 'INSCRICAO', nome: 'Inscrição', coletaInscricao: true }];

/** Sem identificador publicado e com modalidades, para todos os lugares da tela existirem. */
const DOCUMENTO = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  versao: 3,
  identificacao: { nome: 'Processo Exemplo' },
  cronograma: { fases: [{ chave: 'inscricao', tipoFaseCodigo: 'INSCRICAO' }] },
  distribuicaoVagas: [{ ofertaCursoCodigo: 'A', modalidades: [{ codigo: 'Medicina' }] }],
} as unknown as DocumentoDaConfiguracao;

/** O nome que a parte mostra na tela, a parte do documento e o lugar que o botão alcança. */
const PARTES_COM_LUGAR: readonly [string, string, string][] = [
  ['Cronograma', 'cronograma', 'retificacao-datas-titulo'],
  ['Etapas', 'etapas', 'retificacao-datas-titulo'],
  ['Motivos de decisão', 'motivosDeDecisao', 'retificacao-bancas-titulo'],
  ['Formulários', 'formularios', 'retificacao-formularios'],
  ['Documentos exigidos', 'documentosExigidos', 'alterar-documentos-exigidos'],
  ['Preenchimento das vagas', 'preenchimentoDasVagas', 'retificacao-preenchimento-titulo'],
  ['Remanejamento das vagas', 'ordemDeRemanejamento', 'retificacao-preenchimento-titulo'],
  ['Identificação', 'identificacao', 'retificacao-identificador'],
];

/** O nome que a parte mostra na tela e a parte do documento, sem lugar na tela. */
const PARTES_SEM_TELA: readonly [string, string][] = [
  ['Coleta', 'coleta'],
  ['Opções de curso', 'opcoesDeCurso'],
  ['Distribuição de vagas', 'distribuicaoVagas'],
  ['Taxa de inscrição', 'taxaDeInscricao'],
  ['Divulgação', 'divulgacao'],
  ['Classificação', 'classificacao'],
  ['Atendimento especial', 'atendimento'],
  ['Fator de Atenuação', 'fada'],
  ['Importação', 'importacao'],
  ['Prova presencial', 'provaPresencial'],
  ['Cadastro de reserva', 'cadastroDeReserva'],
  ['Manifestação de interesse', 'manifestacaoDeInteresse'],
];

/** A tela do caso, anexada ao documento para o foco funcionar. */
let tela: HTMLElement | undefined;

async function abrir(): Promise<PaginaComArquivo> {
  const pagina = await abrirPaginaParaOArquivo(DOCUMENTO, { fases: FASES });
  tela = pagina.tela;
  document.body.appendChild(tela);
  return pagina;
}

afterEach(() => {
  tela?.remove();
  tela = undefined;
});

interface ParteDaConferencia {
  readonly codigo: string;
  readonly nome: string;
  readonly ponteiro: string;
}

/** Abre a conferência com as partes dadas e devolve a janela que as lista. */
async function abrirConferencia(
  pagina: PaginaComArquivo,
  partes: readonly ParteDaConferencia[],
): Promise<HTMLElement> {
  await pagina.preencherAtoEEdital();
  await pagina.clicar('Enviar retificação');
  await pagina.responderConferencia({ partesAlteradas: partes, errors: [] });
  const janela = pagina.tela.querySelector('sel-confirmacao-da-retificacao dialog[open]');
  expect(janela).not.toBeNull();
  return janela as HTMLElement;
}

function botaoDaParte(janela: HTMLElement, nome: string): HTMLButtonElement | undefined {
  return [...janela.querySelectorAll('button')].find((item) => item.textContent?.trim() === nome);
}

it.each(PARTES_COM_LUGAR)('leva %s ao lugar em que se altera', async (nome, parte, lugar) => {
  const pagina = await abrir();
  const janela = await abrirConferencia(pagina, [{ codigo: parte, nome, ponteiro: `/${parte}` }]);
  const botao = botaoDaParte(janela, nome);
  expect(botao).toBeDefined();
  expect(document.activeElement?.id).not.toBe(lugar);
  botao?.click();
  await pagina.atualizar();
  expect(document.activeElement?.id).toBe(lugar);
});

it.each(PARTES_SEM_TELA)('informa que %s não se altera nesta tela', async (nome, parte) => {
  const pagina = await abrir();
  const janela = await abrirConferencia(pagina, [{ codigo: parte, nome, ponteiro: `/${parte}` }]);
  const item = [...janela.querySelectorAll('li')].find((li) => li.textContent?.includes(nome));
  expect(item).toBeDefined();
  expect(item?.textContent?.trim()).toBe(
    `${nome}: não se altera nesta tela. Para mudar, use “Substituir toda a configuração”, com um arquivo.`,
  );
  expect(item?.querySelector('button')).toBeNull();
});

it('mantém na ordem do Tab o botão de documentos e o campo do identificador', async () => {
  const pagina = await abrir();
  const partes: readonly ParteDaConferencia[] = [
    {
      codigo: 'documentosExigidos',
      nome: 'Documentos exigidos',
      ponteiro: '/documentosExigidos',
    },
    { codigo: 'identificacao', nome: 'Identificação', ponteiro: '/identificacao' },
  ];
  const primeira = await abrirConferencia(pagina, partes);
  botaoDaParte(primeira, 'Documentos exigidos')?.click();
  await pagina.atualizar();
  expect(document.getElementById('alterar-documentos-exigidos')?.tabIndex).toBeGreaterThanOrEqual(
    0,
  );
  const segunda = await abrirConferencia(pagina, partes);
  botaoDaParte(segunda, 'Identificação')?.click();
  await pagina.atualizar();
  expect(document.getElementById('retificacao-identificador')?.tabIndex).toBeGreaterThanOrEqual(0);
});

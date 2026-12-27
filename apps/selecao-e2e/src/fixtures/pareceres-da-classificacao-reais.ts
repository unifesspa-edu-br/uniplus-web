import { expect } from '@playwright/test';
import {
  chamarApi,
  garantirConcessao,
  garantirPerfil,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import { designarBanca } from './designacao-da-banca-do-inep';

const BANCA = 'BANCA_AVALIACAO_CLASSIFICACAO';
const QUEM_DESIGNA = 'isabella.figueiredo';
const MEDIA_SITUACAO = 'application/vnd.uniplus.situacao-dos-pareceres-da-classificacao.v1+json';
const MEDIA_IDS = 'application/vnd.uniplus.identificador-da-inscricao-com-parecer.v1+json';
const MEDIA_PARECER = 'application/vnd.uniplus.parecer-da-classificacao.v1+json';

interface Banca {
  id: string;
  tipoBancaCodigo?: string;
  codigo?: string | { codigo: string };
}
interface Fase {
  id: string;
  bancasRequeridas: Banca[];
}
interface Grupo {
  sentido: string;
  causa?: string;
}
interface Situacao {
  produtoId: string;
  calculo: { id: string } | null;
  aceitaParecer: boolean;
  totais: { semParecer: number; parecerDeixouDeValer: number } | null;
  gruposDeCausas: { grupo: string; pendentes: number }[];
  motivos: { motivoId: string; sentido: { codigo: string } }[];
}

async function rotaDaBanca(processoId: string): Promise<string> {
  const rota = `/api/selecao/processos-seletivos/${processoId}`;
  const resposta = await chamarApi<{ configuracao: { cronogramaFases: { fases: Fase[] } } }>(
    QUEM_DESIGNA,
    'GET',
    `${rota}/snapshot-vigente`,
    {
      cabecalhos: { accept: 'application/vnd.uniplus.snapshot-vigente-processo-seletivo.v1+json' },
    },
  );
  expect(resposta.status, 'Consulta da configuração publicada').toBe(200);
  for (const fase of resposta.corpo.configuracao.cronogramaFases.fases) {
    const banca = fase.bancasRequeridas.find(
      (item) =>
        (item.tipoBancaCodigo ??
          (typeof item.codigo === 'string' ? item.codigo : item.codigo?.codigo)) === BANCA,
    );
    if (banca) return `${rota}/fases/${fase.id}/bancas/${banca.id}`;
  }
  throw new Error('Banca de avaliação da classificação não encontrada.');
}

export async function designarBancaDaClassificacao(
  processoId: string,
  operador: string,
): Promise<void> {
  const perfil = await garantirPerfil('E2E parecer da classificação', 'Parecer da classificação.', [
    'selecao:inscricoes:emitir-parecer-de-classificacao',
  ]);
  await garantirConcessao(operador, perfil, await unidadeDoCertame());
  await designarBanca(`${await rotaDaBanca(processoId)}/designacoes`, operador);
}

async function situacaoDaBanca(
  rota: string,
  operador: string,
  produtoId: string,
): Promise<Situacao> {
  const resposta = await chamarApi<Situacao[]>(
    operador,
    'GET',
    `${rota}/pareceres-da-classificacao/situacao`,
    { cabecalhos: { accept: MEDIA_SITUACAO } },
  );
  expect(resposta.status, 'Consulta da situação dos pareceres').toBe(200);
  const situacao = resposta.corpo.find((item) => item.produtoId === produtoId);
  if (!situacao?.calculo || !situacao.totais)
    throw new Error('Cálculo da classificação não encontrado.');
  return situacao;
}

function filtrosDoGrupo(calculoId: string, sentido: string, grupo?: string): URLSearchParams {
  const filtros = new URLSearchParams({
    calculoId,
    sentido,
    situacaoDoParecer: 'PENDENTE',
    limit: '1000',
  });
  if (grupo) filtros.set('grupoDeCausas', grupo);
  return filtros;
}

async function inscricoesPendentes(
  rota: string,
  operador: string,
  filtros: URLSearchParams,
): Promise<string[]> {
  const consulta = await chamarApi<{ inscricaoId: string }[]>(
    operador,
    'GET',
    `${rota}/pareceres-da-classificacao/identificadores?${filtros}`,
    { cabecalhos: { accept: MEDIA_IDS } },
  );
  expect(consulta.status, 'Consulta das inscrições pendentes').toBe(200);
  return consulta.corpo.map((item) => item.inscricaoId);
}

async function emitirGrupo(
  rota: string,
  operador: string,
  situacao: Situacao,
  grupo: Grupo,
): Promise<void> {
  const motivo = situacao.motivos.find((item) => item.sentido.codigo === grupo.sentido);
  if (!motivo || !situacao.calculo)
    throw new Error('Motivo ou cálculo da classificação não encontrado.');
  const filtros = filtrosDoGrupo(situacao.calculo.id, grupo.sentido, grupo.causa);
  for (;;) {
    const inscricaoIds = await inscricoesPendentes(rota, operador, filtros);
    if (inscricaoIds.length === 0) return;
    const corpo = { calculoId: situacao.calculo.id, motivoId: motivo.motivoId, inscricaoIds };
    const resposta = await chamarApi<{ quantidadeDePareceres: number }>(
      operador,
      'POST',
      `${rota}/pareceres-da-classificacao`,
      { corpo, cabecalhos: { accept: MEDIA_PARECER } },
    );
    expect(resposta.status, 'Emissão dos pareceres').toBe(200);
    expect(resposta.corpo.quantidadeDePareceres, 'Quantidade de pareceres emitidos').toBe(
      inscricaoIds.length,
    );
  }
}

export async function emitirPareceresDaClassificacao(
  processoId: string,
  operador: string,
  produtoId: string,
): Promise<void> {
  const rota = await rotaDaBanca(processoId);
  const situacao = await situacaoDaBanca(rota, operador, produtoId);
  expect(situacao.aceitaParecer, 'O cálculo aceita parecer').toBe(true);
  await emitirGrupo(rota, operador, situacao, { sentido: 'FAVORAVEL' });
  for (const grupo of situacao.gruposDeCausas.filter((item) => item.pendentes > 0))
    await emitirGrupo(rota, operador, situacao, { sentido: 'DESFAVORAVEL', causa: grupo.grupo });
  const final = await situacaoDaBanca(rota, operador, produtoId);
  expect(final.totais?.semParecer, 'Inscrições sem parecer').toBe(0);
  expect(final.totais?.parecerDeixouDeValer, 'Pareceres que deixaram de valer').toBe(0);
}

import { expect, type Locator, type Page } from '@playwright/test';

interface Documento {
  cronograma: { fases: { tipoFaseCodigo: string; inicio: string; fim: string }[] };
  distribuicaoVagas: { ofertaCursoCodigo: string; vagasOfertadasBase: number }[];
  etapas: { nome: string; tipoEtapaCodigo: string }[];
}

function lerDocumento(texto: string): Documento {
  const documento = JSON.parse(texto) as Documento;
  if (
    !documento.cronograma?.fases?.length ||
    !documento.distribuicaoVagas?.length ||
    !documento.etapas?.length
  )
    throw new Error('O documento precisa conter fases, distribuição de vagas e etapas.');
  return documento;
}

export function totalDeVagas(texto: string): number {
  const ofertas = lerDocumento(texto).distribuicaoVagas;
  if (ofertas.some((oferta) => !Number.isInteger(oferta.vagasOfertadasBase)))
    throw new Error('Cada oferta precisa declarar suas vagas base.');
  return ofertas.reduce((total, oferta) => total + oferta.vagasOfertadasBase, 0);
}

function dataLegivel(data: string): string {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Belem',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(data));
  const parte = (tipo: string) => partes.find((item) => item.type === tipo)?.value;
  return `${parte('day')}/${parte('month')}/${parte('year')} às ${parte('hour')}:${parte('minute')}`;
}

async function abrirSecao(pagina: Page, nome: string): Promise<Locator> {
  const secao = pagina.locator('sel-visualizacao-do-documento details').filter({
    has: pagina.getByText(nome, { exact: true }),
  });
  await secao.locator('summary').click();
  return secao;
}

async function conferirCampo(
  secao: Locator,
  ponteiro: string,
  rotulo: string,
  valor: string,
): Promise<void> {
  const campo = secao.locator(`[id$="documento-${encodeURIComponent(ponteiro)}"]`);
  await expect(campo.locator('dt')).toHaveText(rotulo);
  await expect(campo.locator('dd > p')).toHaveText(valor);
}

async function conferirCronograma(pagina: Page, documento: Documento): Promise<void> {
  const indice = documento.cronograma.fases.findIndex(
    (fase) => fase.tipoFaseCodigo === 'INSCRICAO',
  );
  if (indice < 0) throw new Error('O documento precisa conter a fase de inscrição.');
  const fase = documento.cronograma.fases[indice];
  const secao = await abrirSecao(pagina, 'Cronograma');
  const caminho = `/cronograma/fases/${indice}`;
  await conferirCampo(secao, `${caminho}/tipoFaseCodigo`, 'Tipo de fase', fase.tipoFaseCodigo);
  await conferirCampo(secao, `${caminho}/inicio`, 'Início da fase', dataLegivel(fase.inicio));
  await conferirCampo(secao, `${caminho}/fim`, 'Fim da fase', dataLegivel(fase.fim));
}

async function conferirVagasDaOferta(secao: Locator, vagas: number): Promise<void> {
  await conferirCampo(
    secao,
    '/distribuicaoVagas/0/vagasOfertadasBase',
    'Vagas ofertadas base',
    String(vagas),
  );
}

async function conferirOferta(pagina: Page, documento: Documento): Promise<void> {
  const oferta = documento.distribuicaoVagas[0];
  const secao = await abrirSecao(pagina, 'Distribuição de vagas');
  await conferirCampo(
    secao,
    '/distribuicaoVagas/0/ofertaCursoCodigo',
    'Oferta de curso',
    oferta.ofertaCursoCodigo,
  );
  await conferirVagasDaOferta(secao, oferta.vagasOfertadasBase);
}

async function conferirEtapa(pagina: Page, documento: Documento): Promise<void> {
  const etapa = documento.etapas[0];
  const secao = await abrirSecao(pagina, 'Etapas');
  await conferirCampo(secao, '/etapas/0/nome', 'Nome da etapa', etapa.nome);
  await conferirCampo(secao, '/etapas/0/tipoEtapaCodigo', 'Tipo de etapa', etapa.tipoEtapaCodigo);
}

export async function conferirDocumento(pagina: Page, texto: string): Promise<void> {
  const documento = lerDocumento(texto);
  await conferirCronograma(pagina, documento);
  await conferirOferta(pagina, documento);
  await conferirEtapa(pagina, documento);
}

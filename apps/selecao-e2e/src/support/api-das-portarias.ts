import { expect, type Locator, type Page, type Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type {
  BancaDaPessoaDto,
  DesignacaoDaComposicaoDto,
  PessoaDaPortariaDto,
  PortariaDto,
} from '@uniplus/shared-data/selecao';
import { CORS, SEM_CONTEUDO } from './api-da-unidade-da-fase';
import {
  abrirAAbaDasBancas,
  designacao,
  simularABanca,
  type Funcao,
  type ServidorDasSubstituicoes,
} from './api-das-substituicoes';
import { responderCom } from './responder';

const PERMISSOES = [
  'selecao:processos:acompanhar',
  'selecao:bancas:consultar',
  'selecao:bancas:designar',
  'selecao:documentos-sensiveis:consultar',
];

const CABECALHOS = {
  ...CORS,
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key, if-match',
  'access-control-expose-headers': 'etag',
};

/** A versão que a leitura de uma portaria devolve e a correção manda em `If-Match`. */
export const REVISAO_DA_PORTARIA = '"revisao-1"';

const ARMAZENAMENTO = 'https://armazenamento.exemplo.test';
const PRAZO_DO_ENDERECO = '2999-01-01T00:00:00Z';

export const NOME_INCLUIDO = 'Fernanda Teste';
/** CPF fictício, válido nos dígitos verificadores. */
export const CPF_FICTICIO = '52998224725';

/**
 * A hora do navegador no roteiro, a mesma que a API simulada informa na composição: a tela recusa
 * data de portaria futura, e o resultado não pode depender do dia da execução.
 */
const AGORA_DO_ROTEIRO = '2027-02-05T12:00:00Z';

export const PORTARIA_EXISTENTE: PortariaDto = {
  id: 'portaria-1',
  numero: '12/2027',
  data: '2027-01-04',
  analises: [],
  quantidadeDePessoas: 0,
  numeroEDataPodemMudar: true,
};

export function pessoaVerificada(id: string, nome: string): PessoaDaPortariaDto {
  return {
    id,
    nome,
    telefone: '94999990000',
    email: `${id}@exemplo.test`,
    situacaoDoTermo: { codigo: 'VERIFICADO', rotulo: 'Verificado' },
    motivoDaRecusaDoTermo: null,
    podeSerEscolhida: true,
    retiradaEm: null,
    bancas: [],
  };
}

export const BANCA_DA_PESSOA = {
  bancaId: 'b1',
  nome: 'Banca de análise documental',
  portariaId: PORTARIA_EXISTENTE.id,
  analiseId: 'analise',
  faseId: 'fase',
  etapaId: null,
  situacao: { codigo: 'DESIGNADA', rotulo: 'Designada' },
  periodosDeTrabalho: [],
  titularidade: { codigo: 'TITULAR', rotulo: 'Titular' },
  funcao: { codigo: 'INTEGRANTE', rotulo: 'Integrante' },
} as BancaDaPessoaDto;

export interface ServidorDasPortarias {
  portarias: PortariaDto[];
  pessoas: PessoaDaPortariaDto[];
  readonly banca: ServidorDasSubstituicoes;
  /** Método, fim do caminho e corpo de cada gravação, na ordem em que chegaram. */
  readonly gravacoes: { metodo: string; destino: string; corpo: unknown }[];
  /** O `If-Match` de cada correção de portaria. */
  readonly revisoesRecebidas: string[];
}

export function servidorDasPortarias(
  banca: ServidorDasSubstituicoes,
  portarias: PortariaDto[] = [],
  pessoas: PessoaDaPortariaDto[] = [],
): ServidorDasPortarias {
  return { banca, portarias, pessoas, gravacoes: [], revisoesRecebidas: [] };
}

/** O verificador aprovou os termos que esperavam: a próxima leitura da portaria mostra. */
export function concluirVerificacao(servidor: ServidorDasPortarias): void {
  servidor.pessoas = servidor.pessoas.map((pessoa) =>
    pessoa.situacaoDoTermo?.codigo === 'EM_VERIFICACAO'
      ? { ...pessoaVerificada(pessoa.id, pessoa.nome), email: pessoa.email }
      : pessoa,
  );
}

function anotar(route: Route, servidor: ServidorDasPortarias, destino: string): unknown {
  const pedido = route.request();
  const corpo: unknown = pedido.postData() === null ? null : pedido.postDataJSON();
  servidor.gravacoes.push({ metodo: pedido.method(), destino, corpo });
  return corpo;
}

async function criado(route: Route, corpo: unknown): Promise<void> {
  const body = JSON.stringify(corpo);
  await route.fulfill({ status: 201, headers: CABECALHOS, contentType: 'application/json', body });
}

async function cadastrar(route: Route, servidor: ServidorDasPortarias, corpo: unknown) {
  const { numero, data } = corpo as { numero: string; data: string };
  const portaria = { ...PORTARIA_EXISTENTE, numero, data };
  servidor.portarias.push(portaria);
  await criado(route, { id: portaria.id });
}

function incluida(corpo: unknown): PessoaDaPortariaDto {
  const { telefone, email } = corpo as { telefone: string; email: string };
  return {
    ...pessoaVerificada('pessoa-incluida', NOME_INCLUIDO),
    telefone,
    email,
    situacaoDoTermo: { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' },
    podeSerEscolhida: false,
  };
}

async function incluir(route: Route, servidor: ServidorDasPortarias, corpo: unknown) {
  servidor.pessoas.push(incluida(corpo));
  await criado(route, { id: 'pessoa-incluida', nome: NOME_INCLUIDO });
}

async function postar(route: Route, servidor: ServidorDasPortarias, destino: string) {
  const corpo = anotar(route, servidor, destino);
  if (destino === 'portarias') return cadastrar(route, servidor, corpo);
  if (destino.endsWith('/pessoas')) return incluir(route, servidor, corpo);
  if (destino.endsWith('/termos')) {
    const url = `${ARMAZENAMENTO}/envio`;
    return criado(route, { termoId: 'termo-1', url, expiraEm: PRAZO_DO_ENDERECO });
  }
  const conta = { nome: NOME_INCLUIDO, cpf: CPF_FICTICIO };
  const resposta = { ...conta, jaConstaNaPortaria: false, termoAproveitado: false };
  return responderCom(route, resposta, CABECALHOS);
}

function leitura(servidor: ServidorDasPortarias, destino: string): unknown {
  if (destino.endsWith('/termo')) {
    return { url: `${ARMAZENAMENTO}/termo.pdf`, expiraEm: PRAZO_DO_ENDERECO };
  }
  if (destino === 'portarias') return servidor.portarias;
  return { ...servidor.portarias[0], pessoas: servidor.pessoas };
}

async function recusarRetirada(route: Route, banca: string): Promise<void> {
  const code = 'uniplus.selecao.portaria.pessoa_em_banca_nao_encerrada';
  const message = `A pessoa está na ${banca}, que não foi encerrada.`;
  const body = JSON.stringify({
    type: 'about:blank',
    title: 'Não foi possível retirar a pessoa',
    status: 422,
    code,
    traceId: '',
    errors: [{ code, message }],
  });
  const contentType = 'application/problem+json';
  await route.fulfill({ status: 422, headers: CABECALHOS, contentType, body });
}

async function retirar(route: Route, servidor: ServidorDasPortarias, destino: string) {
  anotar(route, servidor, destino);
  const id = destino.split('/').at(-1);
  const [emBanca] = servidor.pessoas.find((pessoa) => pessoa.id === id)?.bancas ?? [];
  if (emBanca) return recusarRetirada(route, emBanca.nome ?? 'banca');
  servidor.pessoas = servidor.pessoas.filter((pessoa) => pessoa.id !== id);
  await route.fulfill(SEM_CONTEUDO);
}

async function alterarContato(route: Route, servidor: ServidorDasPortarias, destino: string) {
  const corpo = anotar(route, servidor, destino) as { telefone: string; email: string };
  const id = destino.split('/').at(-2);
  servidor.pessoas = servidor.pessoas.map((pessoa) =>
    pessoa.id === id ? { ...pessoa, ...corpo } : pessoa,
  );
  await route.fulfill(SEM_CONTEUDO);
}

async function corrigir(route: Route, servidor: ServidorDasPortarias, destino: string) {
  const corpo = anotar(route, servidor, destino) as { numero: string; data: string };
  servidor.revisoesRecebidas.push(route.request().headers()['if-match'] ?? '');
  const { numero, data } = corpo;
  servidor.portarias = [{ ...servidor.portarias[0], numero, data }];
  await route.fulfill(SEM_CONTEUDO);
}

function cabecalhosDaLeitura(destino: string): Record<string, string> {
  const daPortaria = /^portarias\/[^/]+$/.test(destino);
  return daPortaria ? { ...CABECALHOS, etag: REVISAO_DA_PORTARIA } : CABECALHOS;
}

async function atenderPortaria(route: Route, servidor: ServidorDasPortarias): Promise<void> {
  const metodo = route.request().method();
  if (metodo === 'OPTIONS') return route.fulfill({ status: 204, headers: CABECALHOS });
  const caminho = new URL(route.request().url()).pathname;
  const destino = caminho.slice(caminho.indexOf('portarias'));
  if (metodo === 'GET') {
    return responderCom(route, leitura(servidor, destino), cabecalhosDaLeitura(destino));
  }
  if (metodo === 'DELETE') return retirar(route, servidor, destino);
  if (metodo === 'PUT' && destino.endsWith('/contato')) {
    return alterarContato(route, servidor, destino);
  }
  if (metodo === 'PUT') return corrigir(route, servidor, destino);
  return postar(route, servidor, destino);
}

/** A linha que entra na composição, ainda sem portaria: ela só a leva na confirmação. */
function emMontagem(
  { id, nome }: PessoaDaPortariaDto,
  titularidade: string,
  funcao: Funcao,
): DesignacaoDaComposicaoDto {
  const linha = { id: `designacao-${id}`, nome, funcao, emMontagem: true };
  return {
    ...designacao({ ...linha, suplente: titularidade === 'SUPLENTE' }),
    vigente: false,
    portaria: null,
    designadaEm: null,
    pessoaDaPortariaId: id,
    portariaId: PORTARIA_EXISTENTE.id,
  };
}

function colocarNaBanca(servidor: ServidorDasPortarias, corpo: unknown): void {
  const pedido = corpo as { pessoaDaPortariaId: string; titularidade: string; funcao: Funcao };
  const pessoa = servidor.pessoas.find(({ id }) => id === pedido.pessoaDaPortariaId);
  if (!pessoa) return;
  const linha = emMontagem(pessoa, pedido.titularidade, pedido.funcao);
  servidor.banca.designacoes = [...servidor.banca.designacoes, linha];
  const { titularidade, funcao } = linha;
  const naBanca = { ...BANCA_DA_PESSOA, titularidade, funcao } as BancaDaPessoaDto;
  servidor.pessoas = servidor.pessoas.map((item) =>
    item.id === pessoa.id ? { ...item, bancas: [naBanca] } : item,
  );
}

function confirmar(banca: ServidorDasSubstituicoes): void {
  const codigo = 'DESIGNADA' as DesignacaoDaComposicaoDto['estado']['codigo'];
  banca.designacoes = banca.designacoes.map((linha) => ({
    ...linha,
    estado: { codigo, rotulo: 'Designada' },
    vigente: true,
    portaria: PORTARIA_EXISTENTE.numero,
    designadaEm: '2027-01-05T11:00:00Z',
  }));
}

async function atenderDesignacao(route: Route, servidor: ServidorDasPortarias): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill(SEM_CONTEUDO);
  const confirmacao = route.request().url().endsWith('/confirmacao');
  const corpo = anotar(route, servidor, confirmacao ? 'confirmacao' : 'designacoes');
  if (confirmacao) {
    confirmar(servidor.banca);
    return route.fulfill(SEM_CONTEUDO);
  }
  colocarNaBanca(servidor, corpo);
  await criado(route, 'designacao');
}

async function atenderArmazenamento(route: Route): Promise<void> {
  const headers = {
    ...CABECALHOS,
    'access-control-allow-headers': '*',
    etag: '"etag-do-termo"',
  };
  const metodo = route.request().method();
  if (metodo === 'OPTIONS') return route.fulfill({ status: 204, headers });
  // Como no armazenamento real, a resposta ao envio não tem corpo.
  if (metodo === 'PUT') return route.fulfill({ status: 200, headers });
  await route.fulfill({ status: 200, headers, contentType: 'application/pdf', body: '%PDF-1.7' });
}

async function simular(page: Page, servidor: ServidorDasPortarias): Promise<void> {
  await simularABanca(page, servidor.banca);
  await mockPermissoesEfetivas(page, PERMISSOES);
  await page.route(/\/portarias(\/[^?]*)?(\?.*)?$/, (route) => atenderPortaria(route, servidor));
  await page.route(/\/designacoes(\/confirmacao)?$/, (route) => atenderDesignacao(route, servidor));
  await page.context().route(`${ARMAZENAMENTO}/**`, atenderArmazenamento);
}

export const secaoDasPortarias = (page: Page): Locator =>
  page.getByRole('region', { name: 'Portarias', exact: true });
export const dialogo = (page: Page, nome: string | RegExp): Locator =>
  page.getByRole('dialog', { name: nome });
export const linhaDaPessoa = (page: Page, nome: string): Locator =>
  secaoDasPortarias(page).getByRole('row', { name: new RegExp(nome) });

export async function abrirAsPortarias(page: Page, servidor: ServidorDasPortarias): Promise<void> {
  await page.clock.setFixedTime(AGORA_DO_ROTEIRO);
  await simular(page, servidor);
  await abrirAAbaDasBancas(page);
  await expect(secaoDasPortarias(page)).toBeVisible();
}

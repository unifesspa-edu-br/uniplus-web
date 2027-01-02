import type { Page, Request, Route } from '@playwright/test';
import type { AceitePendente, AceiteRegistrado } from '@uniplus/shared-auth/bootstrap';

const VERSOES = ['01960000-0000-7000-8000-000000000001', '01960000-0000-7000-8000-000000000002'];
const CONCESSAO = '01960000-0000-7000-8000-000000000003';
const TEXTO = `# Cláusula 1 — Finalidade
Os dados serão usados **apenas** para atividades institucionais fictícias.

Cláusula 2 — Acesso

- Acesse somente o necessário.
- Confira a finalidade de cada consulta.

Cláusula 3 — Proteção

Mantenha os registros protegidos e comunique situações inesperadas.

Cláusula 4 — Compartilhamento

- Compartilhe apenas quando autorizado.
- Verifique o destinatário e a finalidade.

Cláusula 5 — Exemplos

| Atividade | Conduta |
| --- | --- |
| Consulta | Usar somente para o trabalho |
| Registro | Conferir antes de salvar |

> [!ATENCAO]
> Em caso de dúvida, consulte a unidade responsável.

Cláusula 6 — Guarda

Siga as orientações institucionais para a guarda dos registros.

Cláusula 7 — Encerramento

Deixe de usar os recursos quando não forem mais necessários.

Cláusula 8 — Compromisso

A pessoa declara conhecer as responsabilidades aqui apresentadas.`;

type Cenario = 'aceito' | 'alterado' | 'resolvido' | 'falha';
export interface SimulacaoDoAceite {
  readonly chaves: string[];
  falharLeitura: boolean;
}

const TIPO: AceitePendente['tipo'] = {
  codigo: 'TERMO_DE_CONFIDENCIALIDADE',
  rotulo: 'Termo de Confidencialidade e Responsabilidade',
};
const PERFIS: AceitePendente['perfis'] = [
  {
    concessaoId: CONCESSAO,
    perfilId: '01960000-0000-7000-8000-000000000004',
    nome: 'Perfil de teste',
  },
];

function pendencia(numero: number): AceitePendente {
  return { tipo: TIPO, perfis: PERFIS, versao: versao(numero) };
}

function versao(numero: number): AceitePendente['versao'] {
  return {
    id: VERSOES[numero - 1],
    numero,
    texto: TEXTO,
    resumo: 'a'.repeat(64),
    ato: 'Resolução fictícia nº 1',
    publicadaEm: '2026-01-01T12:00:00Z',
    vigente: true,
  };
}

function cabecalhos(pedido: Request): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers':
      pedido.headers()['access-control-request-headers'] ??
      'authorization, accept, idempotency-key',
  };
}

function sucesso(numero: number): AceiteRegistrado {
  const versao = pendencia(numero).versao;
  return {
    id: '01960000-0000-7000-8000-000000000005',
    aceitoEm: '2026-01-02T12:00:00Z',
    versaoId: versao.id,
    numero,
    resumo: versao.resumo,
    concessoesCobertas: [CONCESSAO],
  };
}

/** Título e detalhe do problema 500 do cenário «falha»; o detalhe não deve chegar à tela. */
export const TITULO_DA_FALHA_SIMULADA = 'Não foi possível concluir';
export const DETALHE_DA_FALHA_SIMULADA = 'Detalhe interno que não deve ser mostrado à pessoa.';

function erro(cenario: Cenario): { status: number; codigo: string } {
  if (cenario === 'alterado') return { status: 409, codigo: 'vigente_alterado' };
  if (cenario === 'resolvido') return { status: 409, codigo: 'sem_aceite_pendente' };
  return { status: 500, codigo: 'erro_interno' };
}

function respostaDeErro(rota: Route, cenario: Cenario): Promise<void> {
  const { status, codigo } = erro(cenario);
  return rota.fulfill({
    status,
    headers: cabecalhos(rota.request()),
    contentType: 'application/problem+json',
    body: JSON.stringify({
      status,
      code: `uniplus.autorizacao.termo.${codigo}`,
      title: TITULO_DA_FALHA_SIMULADA,
      detail: DETALHE_DA_FALHA_SIMULADA,
    }),
  });
}

function responderPost(rota: Route, cenario: Cenario, estado: SimulacaoDoAceite): Promise<void> {
  estado.chaves.push(rota.request().headers()['idempotency-key'] ?? '');
  if (cenario !== 'aceito' && estado.chaves.length === 1) return respostaDeErro(rota, cenario);
  return rota.fulfill({
    status: 201,
    headers: cabecalhos(rota.request()),
    contentType: 'application/json',
    body: JSON.stringify(sucesso(cenario === 'alterado' ? 2 : 1)),
  });
}

function responderLista(rota: Route, cenario: Cenario, estado: SimulacaoDoAceite): Promise<void> {
  if (estado.falharLeitura) return respostaDeErro(rota, 'falha');
  const numero = cenario === 'alterado' && estado.chaves.length > 0 ? 2 : 1;
  return rota.fulfill({
    status: 200,
    headers: cabecalhos(rota.request()),
    contentType: 'application/vnd.uniplus.aceite-pendente.v1+json',
    body: JSON.stringify([pendencia(numero)]),
  });
}

function responder(rota: Route, cenario: Cenario, estado: SimulacaoDoAceite): Promise<void> {
  const pedido = rota.request();
  if (pedido.method() === 'OPTIONS')
    return rota.fulfill({ status: 204, headers: cabecalhos(pedido) });
  if (pedido.method() === 'GET' && pedido.url().includes('/aceites-pendentes'))
    return responderLista(rota, cenario, estado);
  if (pedido.method() === 'POST' && pedido.url().includes('/aceites'))
    return responderPost(rota, cenario, estado);
  return rota.fallback();
}

export async function simularAceiteDoTermo(
  page: Page,
  cenario: Cenario = 'aceito',
): Promise<SimulacaoDoAceite> {
  const estado: SimulacaoDoAceite = { chaves: [], falharLeitura: false };
  await page.route(
    /\/api\/autorizacao\/(aceites-pendentes|termos-de-responsabilidade\/versoes\/[^/]+\/aceites)(\?.*)?$/,
    (rota) => responder(rota, cenario, estado),
  );
  return estado;
}

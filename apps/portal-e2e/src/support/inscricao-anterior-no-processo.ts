import type { Browser, Page, Response } from '@playwright/test';
import type { MinhaInscricaoDto } from '@uniplus/shared-data/selecao';
import { keycloakLogin } from './keycloak-login';
import { PROCESSO_ID, type Persona } from './persona-da-inscricao';

type Pessoa = Pick<Persona, 'usuario' | 'senha'>;

// Só o tipo vem da biblioteca: importar o valor da enumeração levaria o Angular ao Playwright.
const CODIGO_DA_INSCRICAO_ENVIADA = 'ENVIADA';

const foiEnviadaNoProcesso = (inscricao: MinhaInscricaoDto): boolean =>
  inscricao.processoSeletivoId === PROCESSO_ID &&
  String(inscricao.situacao.codigo) === CODIGO_DA_INSCRICAO_ENVIADA;

function conferirInscricoesEnviadas(
  inscricoes: readonly MinhaInscricaoDto[],
  pessoa: Pessoa,
): void {
  if (inscricoes.some(foiEnviadaNoProcesso)) {
    throw new Error(
      `Use um processo novo em E2E_PROCESSO_ID: a pessoa de teste ${pessoa.usuario} já tem inscrição neste processo.`,
    );
  }
}

async function conferirAusenciaDeInscricaoEnviada(
  resposta: Response,
  pessoa: Pessoa,
): Promise<void> {
  if (!resposta.ok()) {
    throw new Error(`Não foi possível conferir as inscrições de ${pessoa.usuario}.`);
  }
  conferirInscricoesEnviadas((await resposta.json()) as readonly MinhaInscricaoDto[], pessoa);
}

export async function verificarInscricaoAnterior(page: Page, pessoa: Pessoa): Promise<void> {
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await keycloakLogin(page, pessoa.usuario, pessoa.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_ID}`),
  });
  // A tela do processo também pede a lista; fora dela, a resposta esperada é só a da tela seguinte.
  await page.goto('about:blank');
  const respostaDaLista = page.waitForResponse(
    (resposta) =>
      /\/api\/selecao\/minhas-inscricoes(?:\?.*)?$/.test(resposta.url()) &&
      resposta.request().method() === 'GET',
  );
  await page.goto('/inscricao');
  await conferirAusenciaDeInscricaoEnviada(await respostaDaLista, pessoa);
}

export async function verificarInscricoesAnteriores(
  browser: Browser,
  baseURL: string | undefined,
  pessoas: Pessoa[],
): Promise<void> {
  for (const pessoa of pessoas) {
    const contexto = await browser.newContext({ baseURL });
    try {
      await verificarInscricaoAnterior(await contexto.newPage(), pessoa);
    } finally {
      await contexto.close();
    }
  }
}

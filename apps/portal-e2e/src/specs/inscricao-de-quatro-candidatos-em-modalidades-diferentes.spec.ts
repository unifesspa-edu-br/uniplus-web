/*
 * Pré-requisitos: serviços locais da API e Keycloak, portal na porta 4202 e as quatro
 * personas de teste disponíveis. A cada execução, crie um processo exclusivo:
 *   IDENTIFICADOR_PROCESSO="e2e-quatro-$(cat /proc/sys/kernel/random/uuid)"
 * Na raiz de ../uniplus-api, execute o roteiro oficial com esse identificador único:
 *   IDENTIFICADOR_PROCESSO="$IDENTIFICADOR_PROCESSO" NOME_PROCESSO="$IDENTIFICADOR_PROCESSO" scripts/roteiro-processo-teste-inscricao.sh
 * Configure as demais variáveis opcionais conforme o cabeçalho do roteiro e o ambiente local.
 * Copie o PROCESSO_ID informado ao final para E2E_PROCESSO_ID e, na raiz do workspace, execute:
 *   npx playwright test apps/portal-e2e/src/specs/inscricao-de-quatro-candidatos-em-modalidades-diferentes.spec.ts --config apps/portal-e2e/playwright.config.ts --project=chromium
 * Use um novo processo também após falha ou interrupção.
 */
import { expect, test, type APIRequestContext, type Page, type Response } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from '../support/keycloak-login';
import { PROCESSO_ID, type Persona } from '../support/persona-da-inscricao';
import {
  escolher,
  irParaSecao,
  lista,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
} from '../support/preenchimento-da-inscricao';
import {
  abrirComprovanteNaLista,
  comprovante,
  enviarPeloTeclado,
  modalidadesDoComprovante,
  nomeDivulgado,
} from '../support/passos-da-inscricao';

test.use({ video: 'off', screenshot: 'off' });

const TATIANE: Persona & { cpf: string } = {
  cpf: '97583226139',
  usuario: 'tatiane.duarte',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Tatiane Mariah Antonella Duarte',
  nomeSocial: null,
  cpfMascarado: '***.832.261-**',
  nascimento: '1964-09-07',
  rg: '25.994.220-0',
  mae: 'Valentina Alessandra Julia',
  pai: 'Diego Leonardo Duarte',
  email: 'tatiane-duarte92@example.com',
  celular: '(87) 98399-7087',
  cep: '55296500',
  numero: '962',
  uf: 'Pernambuco',
  cidade: 'Garanhuns',
};
const EDUARDA: Persona & { cpf: string } = {
  cpf: '08683358780',
  usuario: 'eduarda.assuncao',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Eduarda Isadora Alessandra Assunção',
  nomeSocial: null,
  cpfMascarado: '***.833.587-**',
  nascimento: '2008-10-01',
  rg: '48.442.193-1',
  mae: 'Manuela Heloise',
  pai: 'Raimundo Ricardo Assunção',
  email: 'eduarda-assuncao91@example.com',
  celular: '(63) 98320-0206',
  cep: '77060121',
  numero: '449',
  uf: 'Tocantins',
  cidade: 'Palmas',
};
const KEVIN: Persona & { cpf: string } = {
  cpf: '33257350376',
  usuario: 'kevin.carvalho',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Kevin Anderson Carvalho',
  nomeSocial: 'Valentina Carvalho',
  cpfMascarado: '***.573.503-**',
  nascimento: '1984-03-17',
  rg: '25.062.156-3',
  mae: 'Melissa Ana Heloise',
  pai: 'Emanuel Otávio Henry Carvalho',
  email: 'kevinandersoncarvalho@radicigroup.com',
  celular: '(68) 99677-8593',
  cep: '69903291',
  numero: '292',
  uf: 'Acre',
  cidade: 'Rio Branco',
};
const ERICK: Persona & { cpf: string } = {
  cpf: '33434225927',
  usuario: 'erick.ramos',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Erick Isaac Ramos',
  nomeSocial: null,
  cpfMascarado: '***.342.259-**',
  nascimento: '1969-02-13',
  rg: '20.482.804-1',
  mae: 'Maria Sophie Stefany',
  pai: 'Anthony Martin Ramos',
  email: 'erickisaacramos@skapcom.com.br',
  celular: '(71) 99213-6700',
  cep: '41410220',
  numero: '539',
  uf: 'Bahia',
  cidade: 'Salvador',
};

type Caso = {
  descricao: string;
  persona: Persona & { cpf: string };
  escolaPublica: boolean;
  baixaRenda: boolean;
  parda: boolean;
  quilombola: boolean;
  modalidades: string[];
};

const casos: Caso[] = [
  {
    descricao: 'escola privada',
    persona: TATIANE,
    escolaPublica: false,
    baixaRenda: false,
    parda: false,
    quilombola: false,
    modalidades: ['AC'],
  },
  {
    descricao: 'escola pública e renda acima do limite',
    persona: EDUARDA,
    escolaPublica: true,
    baixaRenda: false,
    parda: false,
    quilombola: false,
    modalidades: ['AC', 'LI_EP'],
  },
  {
    descricao: 'escola pública, baixa renda e pessoa parda',
    persona: KEVIN,
    escolaPublica: true,
    baixaRenda: true,
    parda: true,
    quilombola: false,
    modalidades: ['AC', 'LB_EP', 'LB_PPI', 'LI_EP', 'LI_PPI'],
  },
  {
    descricao: 'escola pública e pessoa quilombola',
    persona: ERICK,
    escolaPublica: true,
    baixaRenda: false,
    parda: false,
    quilombola: true,
    modalidades: ['AC', 'LI_EP', 'LI_Q'],
  },
];

async function informarCorPardaParaReserva(page: Page, caso: Caso): Promise<void> {
  if (!caso.parda) return;
  await irParaSecao(page, 'Dados do candidato');
  await escolher(page, 'Cor ou raça', 'Parda');
}

async function informarEscolaPublicaParaReserva(page: Page): Promise<void> {
  await irParaSecao(page, 'Ensino médio');
  await lista(page, 'Onde você cursou o ensino médio').selectOption({
    label: 'Somente em escola pública',
  });
}

async function responderModalidadesDeEscolaPublica(page: Page, caso: Caso): Promise<void> {
  await irParaSecao(page, 'Reserva de vagas');
  await escolher(page, 'Você é pessoa com deficiência', 'Não');
  await escolher(
    page,
    'Deseja concorrer às vagas para quem cursou o ensino médio em escola pública',
    'Sim',
  );
  await escolher(page, 'Você se autodeclara quilombola', caso.quilombola ? 'Sim' : 'Não');
  if (caso.quilombola) await escolher(page, 'Deseja concorrer às vagas para quilombolas', 'Sim');
  if (caso.parda)
    await escolher(page, 'Deseja concorrer às vagas para pretos, pardos e indígenas', 'Sim');
}

async function responderRendaParaReserva(page: Page, caso: Caso): Promise<void> {
  await escolher(
    page,
    'A renda da sua família é de até um salário mínimo por pessoa',
    caso.baixaRenda ? 'Sim' : 'Não',
  );
  if (caso.baixaRenda)
    await escolher(page, 'Deseja concorrer às vagas com critério de renda', 'Sim');
}

async function responderReserva(page: Page, caso: Caso): Promise<void> {
  if (!caso.escolaPublica) return;
  await informarCorPardaParaReserva(page, caso);
  await informarEscolaPublicaParaReserva(page);
  await responderModalidadesDeEscolaPublica(page, caso);
  await responderRendaParaReserva(page, caso);
}

function conferirInscricoesEnviadas(
  inscricoes: { processoSeletivoId: string; situacao: { codigo: string } }[],
  caso: Caso,
): void {
  if (
    inscricoes.some(
      (inscricao) =>
        inscricao.processoSeletivoId === PROCESSO_ID && inscricao.situacao.codigo === 'ENVIADA',
    )
  ) {
    throw new Error(
      `${caso.persona.usuario} já tem inscrição enviada neste processo. Crie um processo novo para esta execução.`,
    );
  }
}

async function conferirAusenciaDeInscricaoEnviada(resposta: Response, caso: Caso): Promise<void> {
  if (!resposta.ok()) {
    throw new Error(`Não foi possível conferir as inscrições de ${caso.persona.usuario}.`);
  }
  const inscricoes = (await resposta.json()) as {
    processoSeletivoId: string;
    situacao: { codigo: string };
  }[];
  conferirInscricoesEnviadas(inscricoes, caso);
}

async function verificarInscricaoAnterior(page: Page, caso: Caso): Promise<void> {
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  const respostaDaLista = page.waitForResponse(
    (resposta) =>
      /\/api\/selecao\/minhas-inscricoes(?:\?.*)?$/.test(resposta.url()) &&
      resposta.request().method() === 'GET',
  );
  await keycloakLogin(page, caso.persona.usuario, caso.persona.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_ID}`),
  });
  await page.goto('/inscricao');
  const resposta = await respostaDaLista;
  await conferirAusenciaDeInscricaoEnviada(resposta, caso);
}

async function preencherEEnviarInscricao(page: Page, caso: Caso, processo: string): Promise<void> {
  await preencherDadosDoCandidato(page, caso.persona);
  if (!caso.persona.nomeSocial) await escolher(page, 'Deseja usar nome social', 'Não');
  if (caso.persona === KEVIN || caso.persona === ERICK) {
    await escolher(page, /^Sexo biológico(?: \(obrigatório\))? \*?$/, 'Masculino');
    await escolher(page, 'Sexo civil', 'Masculino');
  }
  await preencherEtapasDaInscricao(page);
  await responderReserva(page, caso);
  await enviarPeloTeclado(page);
  await expect(page.getByText('Inscrição enviada', { exact: true })).toBeVisible();
  await abrirComprovanteNaLista(page, processo);
}

async function modalidadesEsperadasNoComprovante(page: Page, caso: Caso): Promise<boolean> {
  const textos = await modalidadesDoComprovante(page).getByRole('listitem').allTextContents();
  return (
    textos.length === caso.modalidades.length &&
    textos.every((texto, indice) =>
      new RegExp(`^${caso.modalidades[indice]} — \\S(?:.*\\S)?$`).test(
        texto.replace(/\s+/g, ' ').trim(),
      ),
    )
  );
}

async function conferirModalidadesDoComprovante(page: Page, caso: Caso): Promise<void> {
  await expect(modalidadesDoComprovante(page)).toBeVisible();
  await expect(comprovante(page).locator('[aria-busy="true"]')).toHaveCount(0);
  await expect
    .poll(async () => modalidadesEsperadasNoComprovante(page, caso), {
      message: 'O comprovante deve exibir as modalidades esperadas.',
    })
    .toBe(true);
}

async function conferirValidadeECpfMascarado(page: Page, caso: Caso): Promise<void> {
  await expect
    .poll(
      async () =>
        (await comprovante(page).textContent())?.includes(caso.persona.cpfMascarado) ?? false,
      { message: 'O comprovante deve exibir o CPF mascarado.' },
    )
    .toBe(true);
  await expect
    .poll(async () => (await comprovante(page).textContent())?.includes('Válido') ?? false, {
      message: 'O comprovante deve informar que é válido.',
    })
    .toBe(true);
}

async function verificarSigiloDosDocumentos(
  page: Page,
  caso: Caso,
): Promise<{ contemCpf: boolean; contemRg: boolean }> {
  const digitosDoComprovante = await comprovante(page).evaluate((elemento) =>
    (elemento.textContent ?? '').replace(/\D/g, ''),
  );
  const contemCpf = digitosDoComprovante.includes(caso.persona.cpf.replace(/\D/g, ''));
  const contemRg = digitosDoComprovante.includes(caso.persona.rg.replace(/\D/g, ''));
  return { contemCpf, contemRg };
}

function exigirProcessoNovoParaInscricao(): void {
  if (!PROCESSO_ID.trim()) {
    throw new Error('Informe E2E_PROCESSO_ID com o ID de um processo novo para esta execução.');
  }
}

async function inscreverCandidato(
  page: Page,
  request: APIRequestContext,
  caso: Caso,
): Promise<{ contemCpf: boolean; contemRg: boolean }> {
  exigirProcessoNovoParaInscricao();
  await verificarInscricaoAnterior(page, caso);
  const processo = await nomeDivulgado(request);
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Inscrição' })).toBeVisible();
  await preencherEEnviarInscricao(page, caso, processo);
  await conferirModalidadesDoComprovante(page, caso);
  await conferirValidadeECpfMascarado(page, caso);
  return verificarSigiloDosDocumentos(page, caso);
}

test.describe('Inscrição de quatro candidatos em modalidades diferentes', () => {
  test.describe.configure({ retries: 0 });
  test.setTimeout(180_000);
  for (const caso of casos) {
    test(`${caso.descricao}`, async ({ page, request }) => {
      const { contemCpf, contemRg } = await inscreverCandidato(page, request, caso);
      expect(contemCpf, 'O comprovante não deve exibir CPF integral.').toBe(false);
      expect(contemRg, 'O comprovante não deve exibir RG integral.').toBe(false);
    });
  }
});

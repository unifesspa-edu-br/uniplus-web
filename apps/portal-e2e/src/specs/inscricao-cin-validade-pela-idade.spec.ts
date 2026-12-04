import { avancarParaProximaSecao } from '../support/navegacao-das-secoes';
import { expect, test, type Page } from '@playwright/test';
import { HELENA, ORGAO_EMISSOR, PERSONA, type Persona } from '../support/persona-da-inscricao';
import {
  campo,
  escolher,
  irParaSecao,
  lista,
  pergunta,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
} from '../support/preenchimento-da-inscricao';
import {
  abrirInscricaoComo,
  enviarPeloTeclado,
  tituloDoComprovante,
} from '../support/passos-da-inscricao';

test.use({ video: 'off', screenshot: 'off', trace: 'off' });

const PERGUNTA = 'A sua CIN tem data de validade?';
const VALIDADE = 'Data de validade da CIN';
const CATARINA: Persona = {
  ...PERSONA,
  usuario: 'catarina.rocha',
  nome: 'Catarina Alícia Rocha',
  nomeSocial: null,
  cpfMascarado: '***.415.614-**',
  email: 'catarina.rocha-uniplus-dev@unifesspa.edu.br',
};

function hojeEmBelem(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Belem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function anoDeslocado(data: string, anos: number): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(ano + anos, mes, 0)).getUTCDate();
  return new Date(Date.UTC(ano + anos, mes - 1, Math.min(dia, ultimoDia)))
    .toISOString()
    .slice(0, 10);
}

function nascimentoComMargem(hoje: string, dias: number): string {
  const nascimento = new Date(`${anoDeslocado(hoje, -60)}T00:00:00Z`);
  nascimento.setUTCDate(nascimento.getUTCDate() + dias);
  return nascimento.toISOString().slice(0, 10);
}

async function prepararCin(page: Page, persona: Persona, nascimento: string): Promise<void> {
  await abrirInscricaoComo(page, persona.usuario);
  await preencherDadosDoCandidato(page, persona, false);
  await campo(page, 'Data de nascimento').fill(nascimento);
  await escolher(page, 'Documento de identificação', 'CIN');
  await lista(page, 'Órgão emissor da CIN').selectOption({ label: ORGAO_EMISSOR });
  await lista(page, 'UF de emissão do documento').selectOption({ label: persona.uf });
  await campo(page, 'Data de emissão do documento').fill('2020-05-10');
}

async function conferirValidadeObrigatoria(page: Page): Promise<void> {
  await expect(campo(page, VALIDADE)).toBeVisible();
  await expect(campo(page, VALIDADE)).toHaveAttribute('required', '');
}

async function trocarNascimento(page: Page, nascimento: string, anuncio: string): Promise<void> {
  const input = campo(page, 'Data de nascimento');
  await input.focus();
  await input.fill(nascimento);
  await expect(input).toBeFocused();
  await expect(
    page.locator('insc-formulario-do-candidato [aria-live="polite"]').first(),
  ).toContainText(`${anuncio}: ${PERGUNTA}`);
  await expect(input).toBeFocused();
}

async function recusarValidadeVazia(page: Page): Promise<void> {
  await campo(page, VALIDADE).fill('');
  await avancarParaProximaSecao(page);
  await expect(page.getByRole('heading', { level: 3, name: /^Dados do candidato/ })).toBeVisible();
  const aviso = page.getByRole('region', { name: 'Falta responder 1 pergunta desta seção' });
  await expect(aviso.getByRole('listitem')).toHaveText(VALIDADE);
}

async function tentarEnviarSemValidade(page: Page): Promise<void> {
  await irParaSecao(page, 'Dados do candidato');
  await campo(page, VALIDADE).fill('');
  const enviar = page.getByRole('button', { name: 'Enviar inscrição' });
  await expect(enviar).toHaveAttribute('aria-disabled', 'true');
  await enviar.focus();
  await page.keyboard.press('Enter');
  await expect(tituloDoComprovante(page)).toBeHidden();
}

test('aos 59 anos exige validade e atualiza a pergunta ao trocar o nascimento', async ({
  page,
}) => {
  const hoje = hojeEmBelem();
  const nascimento59 = nascimentoComMargem(hoje, 3);
  const nascimento60 = nascimentoComMargem(hoje, -3);
  await prepararCin(page, PERSONA, nascimento59);
  await expect(pergunta(page, PERGUNTA)).toBeHidden();
  await conferirValidadeObrigatoria(page);
  await trocarNascimento(page, nascimento60, 'Apareceu');
  await expect(pergunta(page, PERGUNTA)).toBeVisible();
  await trocarNascimento(page, nascimento59, 'Saiu');
  await expect(pergunta(page, PERGUNTA)).toBeHidden();
  await conferirValidadeObrigatoria(page);
});

test('aos 60 anos a resposta determina a exigência da validade', async ({ page }) => {
  await prepararCin(page, HELENA, nascimentoComMargem(hojeEmBelem(), -3));
  await expect(pergunta(page, PERGUNTA)).toBeVisible();
  await escolher(page, PERGUNTA, 'Não');
  await expect(campo(page, VALIDADE)).toBeHidden();
  await escolher(page, PERGUNTA, 'Sim');
  await conferirValidadeObrigatoria(page);
});

test('aos 60 anos com validade envia a inscrição após preencher a data', async ({ page }) => {
  const hoje = hojeEmBelem();
  await prepararCin(page, CATARINA, nascimentoComMargem(hoje, -3));
  await escolher(page, PERGUNTA, 'Sim');
  await conferirValidadeObrigatoria(page);
  await recusarValidadeVazia(page);
  await campo(page, VALIDADE).fill(anoDeslocado(hoje, 4));
  await preencherEtapasDaInscricao(page);
  await tentarEnviarSemValidade(page);
  await campo(page, VALIDADE).fill(anoDeslocado(hoje, 4));
  await enviarPeloTeclado(page);
  await expect(tituloDoComprovante(page)).toBeVisible();
});

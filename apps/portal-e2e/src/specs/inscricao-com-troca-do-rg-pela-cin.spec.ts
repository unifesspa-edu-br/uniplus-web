import { expect, test, type Locator, type Page } from '@playwright/test';
import { ORGAO_EMISSOR, PERSONA, type Persona } from '../support/persona-da-inscricao';
import {
  campo,
  escolher,
  lista,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
} from '../support/preenchimento-da-inscricao';
import {
  abrirComprovanteNaLista,
  abrirInscricaoComo,
  enviarPeloTeclado,
  nomeDivulgado,
} from '../support/passos-da-inscricao';

test.use({ video: 'off', screenshot: 'off', trace: 'off' });

const CATARINA: Persona = {
  ...PERSONA,
  usuario: 'catarina.rocha',
  nome: 'Catarina Alícia Rocha',
  nomeSocial: null,
  cpfMascarado: '***.415.614-**',
  email: 'catarina.rocha-uniplus-dev@unifesspa.edu.br',
};

async function trocarRgPelaCin(page: Page): Promise<void> {
  const documento = lista(page, 'Documento de identificação');
  await expect(documento).toHaveValue('RG');
  await expect(campo(page, 'Número da CIN')).toBeHidden();
  await documento.selectOption('');
  await expect(campo(page, 'Número da CIN')).toBeHidden();
  await documento.selectOption({ label: 'CIN' });
  await expect(campo(page, 'Número do RG')).toBeHidden();
  await conferirNumeroDaCin(page);
}

async function alternarRevelacao(page: Page, rotulo: string, estado: string): Promise<void> {
  const botao = page.getByRole('button', { name: `Mostrar ${rotulo}`, exact: true });
  await botao.click();
  await expect(botao).toHaveAttribute('aria-pressed', estado);
}

async function conferirCampoDaCin(cin: Locator): Promise<void> {
  await expect
    .poll(() => cin.count(), { message: 'O campo do número da CIN deve existir.' })
    .toBe(1);
  await expect
    .poll(() => cin.isVisible(), { message: 'O campo do número da CIN deve estar visível.' })
    .toBe(true);
  await expect
    .poll(() => cin.evaluate((input: HTMLInputElement) => input.readOnly), {
      message: 'O campo do número da CIN deve ser somente leitura.',
    })
    .toBe(true);
}

async function conferirPreenchimento(cin: Locator, cpf: Locator): Promise<void> {
  await expect
    .poll(() => cin.evaluate((input: HTMLInputElement) => !!input.value.trim()), {
      message: 'O número da CIN revelado deve estar preenchido.',
    })
    .toBe(true);
  await expect
    .poll(() => cpf.evaluate((input: HTMLInputElement) => !!input.value.trim()), {
      message: 'O CPF da conta revelado deve estar preenchido.',
    })
    .toBe(true);
}

async function digitosIguais(cin: Locator, cpf: Locator): Promise<boolean> {
  const cpfHandle = await cpf.elementHandle();
  return cin.evaluate((input: HTMLInputElement, outro) => {
    const digitos = (valor: string) => valor.replace(/\D/g, '');
    return (
      outro instanceof HTMLInputElement &&
      digitos(input.value).length === 11 &&
      digitos(outro.value).length === 11 &&
      digitos(input.value) === digitos(outro.value)
    );
  }, cpfHandle);
}

async function conferirValores(cin: Locator, cpf: Locator): Promise<void> {
  await conferirPreenchimento(cin, cpf);
  await expect
    .poll(() => digitosIguais(cin, cpf), {
      message: 'Os dígitos da CIN e do CPF da conta devem ser iguais.',
    })
    .toBe(true);
}

async function conferirNumeroDaCin(page: Page): Promise<void> {
  const cin = campo(page, 'Número da CIN');
  const cpf = campo(page, 'CPF');
  await conferirCampoDaCin(cin);
  await expect(cin).toHaveValue(CATARINA.cpfMascarado);
  await expect
    .poll(() => cpf.count(), { message: 'O campo do CPF da conta deve existir.' })
    .toBe(1);
  await alternarRevelacao(page, 'CPF', 'true');
  await alternarRevelacao(page, 'Número da CIN', 'true');
  await conferirValores(cin, cpf);
  await alternarRevelacao(page, 'CPF', 'false');
  await alternarRevelacao(page, 'Número da CIN', 'false');
}

async function preencherDadosDaCin(page: Page): Promise<void> {
  await lista(page, 'Órgão emissor da CIN').selectOption({ label: ORGAO_EMISSOR });
  await lista(page, 'UF de emissão do documento').selectOption({ label: CATARINA.uf });
  await campo(page, 'Data de emissão do documento').fill('2020-05-10');
  await escolher(page, 'A validade da CIN é indeterminada', 'Não');
  await expect(campo(page, 'Data de validade da CIN')).toHaveAttribute('required', '');
}

async function exigirEPreencherValidade(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Próxima seção' }).click();
  await expect(page.getByRole('heading', { level: 3, name: /^Dados do candidato/ })).toBeVisible();
  const aviso = page.getByRole('region', { name: 'Falta responder 1 pergunta desta seção' });
  await expect(aviso.getByRole('listitem')).toHaveText('Data de validade da CIN');
  await campo(page, 'Data de validade da CIN').fill('2030-05-10');
  await expect(aviso).toBeHidden();
  await preencherEtapasDaInscricao(page);
}

async function prepararInscricaoComCin(page: Page): Promise<void> {
  await abrirInscricaoComo(page, CATARINA.usuario);
  await preencherDadosDoCandidato(page, CATARINA);
  await escolher(page, 'Deseja usar nome social', 'Não');
  await trocarRgPelaCin(page);
  await preencherDadosDaCin(page);
  await exigirEPreencherValidade(page);
}

test('troca RG por CIN e conclui a inscrição com validade determinada', async ({
  page,
  request,
}) => {
  const processo = await nomeDivulgado(request);
  await prepararInscricaoComCin(page);
  await enviarPeloTeclado(page);
  await expect(page.getByText('Inscrição enviada', { exact: true })).toBeVisible();
  await abrirComprovanteNaLista(page, processo);
});

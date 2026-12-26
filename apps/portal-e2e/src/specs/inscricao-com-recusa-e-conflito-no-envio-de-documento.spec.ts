import { randomUUID } from 'node:crypto';
import { criarProcessoComDocumentosNaInscricao, PDF_MINIMO } from '@uniplus/shared-e2e';
import {
  conferirGravacaoDoRascunhoConcluida,
  esperarAGravacaoDoRascunho,
  obterAutorizacao,
  regiaoDeAvisoDaPagina,
} from '../support/passos-da-inscricao';
import { avancarParaProximaSecao } from '../support/navegacao-das-secoes';
import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
  type Page,
  type Response,
} from '@playwright/test';
import { keycloakLogin } from '../support/keycloak-login';
import { REGINA, OLIVIA } from '../support/personas-do-comprovante-de-residencia';
import {
  confirmarEnvioDoComprovante,
  obterAutorizacaoEExigenciaDoComprovante,
  disputarEnviosDoComprovante,
} from '../support/envio-simultaneo-do-comprovante-de-residencia';
import {
  API_URL,
  CAMILA,
  EDICAO_DO_ENEM,
  MUNICIPIO_DO_FATOR,
  ORGAO_EMISSOR,
} from '../support/persona-da-inscricao';
import {
  campo,
  irParaSecao,
  lista,
  pergunta,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
  revisarEAceitarTermos,
} from '../support/preenchimento-da-inscricao';

let processoId: string;

test.beforeAll(async () => {
  test.setTimeout(600_000);
  processoId = await criarProcessoComDocumentosNaInscricao({
    nome: 'E2E Processo com comprovante de residência',
    identificador: 'e2e-documento',
    documentos: [
      {
        codigoDoTipo: 'COMPROVANTE_RESIDENCIA',
        faseCodigo: 'INSCRICAO',
        formularioCodigo: 'INSCRICAO',
      },
      {
        codigoDoTipo: 'CERTIDAO_NASCIMENTO',
        faseCodigo: 'INSCRICAO',
        formularioCodigo: 'INSCRICAO',
        facultativo: true,
      },
    ],
  });
});

test.use({ video: 'off', screenshot: 'off', trace: 'off' });
// Os testes usam o processo criado no preparo: em trabalhadores separados, cada um o criaria
// e eles disputariam o mesmo aceite de termo.
test.describe.configure({ mode: 'default', retries: 0 });

async function segurarGravacaoDoRascunho(page: Page): Promise<() => void> {
  let liberarGravacaoDoRascunho!: () => void;
  const liberacaoDaGravacao = new Promise<void>((resolve) => {
    liberarGravacaoDoRascunho = resolve;
  });
  const enderecoDaGravacaoDoRascunho = `**/processos-seletivos/${processoId}/inscricao`;
  await page.route(enderecoDaGravacaoDoRascunho, async (rota) => {
    await liberacaoDaGravacao;
    await rota.continue();
  });
  return liberarGravacaoDoRascunho;
}

async function conferirGravacaoDoRascunhoEmAndamento(page: Page): Promise<void> {
  await expect(
    page.getByRole('button', { name: 'Salvando o rascunho…', exact: true }),
  ).toBeVisible();
  await expect(regiaoDeAvisoDaPagina(page)).toBeEmpty();
}

async function salvarRascunhoDaInscricao(page: Page): Promise<Response> {
  const liberarGravacaoDoRascunho = await segurarGravacaoDoRascunho(page);
  const esperaDaRespostaDaGravacao = esperarAGravacaoDoRascunho(page, processoId);
  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await conferirGravacaoDoRascunhoEmAndamento(page);
  liberarGravacaoDoRascunho();
  const respostaDaGravacao = await esperaDaRespostaDaGravacao;
  await conferirGravacaoDoRascunhoConcluida(page, respostaDaGravacao);
  await page.unroute(`**/processos-seletivos/${processoId}/inscricao`);
  return respostaDaGravacao;
}

async function conferirIdentificacao(page: Page): Promise<void> {
  await irParaSecao(page, 'Dados do candidato');
  await expect(
    pergunta(page, 'Deseja usar nome social').getByRole('radio', { name: 'Não' }),
  ).toBeChecked();
}

async function conferirNacionalidadeEDocumentoDeIdentidade(page: Page): Promise<void> {
  await expect(
    pergunta(page, 'Nacionalidade').getByRole('radio', { name: 'Brasileiro nato' }),
  ).toBeChecked();
  await expect(
    pergunta(page, 'Documento de identificação').getByRole('radio', { name: 'RG', exact: true }),
  ).toBeChecked();
  expect((await campo(page, 'Número do RG').inputValue()) === REGINA.rg).toBe(true);
  await expect(lista(page, 'Órgão emissor do RG').locator('option:checked')).toHaveText(
    ORGAO_EMISSOR,
  );
  await expect(lista(page, 'UF de emissão do RG').locator('option:checked')).toHaveText(REGINA.uf);
  await expect(campo(page, 'Data de emissão do RG')).toHaveValue('1990-05-10');
}

async function conferirNascimento(page: Page): Promise<void> {
  await expect(campo(page, 'Data de nascimento')).toHaveValue(REGINA.nascimento);
  await expect(lista(page, 'UF de nascimento').locator('option:checked')).toHaveText(REGINA.uf);
  await expect(lista(page, 'Município de nascimento')).toHaveValue(`${REGINA.cidade} (RR)`);
  await expect(campo(page, 'Nome da mãe')).toHaveValue(REGINA.mae);
  await expect(campo(page, 'Nome do pai')).toHaveValue(REGINA.pai);
}

async function conferirContato(page: Page): Promise<void> {
  for (const [rotulo, opcaoSelecionada] of [
    ['Estado civil', 'Solteiro(a)'],
    ['Sexo biológico', 'Feminino'],
    ['Cor ou raça', 'Branca'],
    ['Sexo civil', 'Feminino'],
    ['Identidade de gênero', 'Prefiro não informar'],
    ['Orientação sexual', 'Prefiro não informar'],
  ]) {
    await expect(
      pergunta(page, rotulo).getByRole('radio', { name: opcaoSelecionada }),
    ).toBeChecked();
  }
}

async function conferirEnderecoEContato(page: Page): Promise<void> {
  expect((await campo(page, 'E-mail').inputValue()) === REGINA.email).toBe(true);
  await expect(campo(page, 'Telefone')).toHaveValue(REGINA.celular);
  await expect(lista(page, 'Tipo de localidade').locator('option:checked')).toHaveText(
    'Zona urbana',
  );
  const endereco = page.getByRole('group', { name: /^Endereço residencial/ });
  expect(
    (await endereco.getByRole('textbox', { name: 'CEP' }).inputValue()).replace(/\D/g, '') ===
      REGINA.cep,
  ).toBe(true);
  await expect(endereco.getByRole('textbox', { name: 'Cidade' })).toHaveValue(REGINA.cidade);
  await expect(endereco.getByRole('textbox', { name: /^Número/ })).toHaveValue(REGINA.numero);
}

async function conferirFatorDeAtenuacao(page: Page): Promise<void> {
  await irParaSecao(page, 'Fator de Atenuação das Desigualdades de Acesso');
  await expect(
    pergunta(page, 'Deseja solicitar o Fator de Atenuação das Desigualdades de Acesso').getByRole(
      'radio',
      { name: 'Sim' },
    ),
  ).toBeChecked();
  await expect(
    lista(page, 'Em qual município da área de influência você cursou o ensino médio').locator(
      'option:checked',
    ),
  ).toHaveText(MUNICIPIO_DO_FATOR);
}

async function conferirReservaETermos(page: Page): Promise<void> {
  await irParaSecao(page, 'Reserva de vagas');
  await expect(
    pergunta(page, 'Você é pessoa com deficiência').getByRole('radio', { name: 'Não' }),
  ).toBeChecked();
  await irParaSecao(page, 'Revisão e aceite');
  const termos = page.getByRole('article').getByRole('checkbox');
  expect(await termos.count()).toBeGreaterThan(0);
  for (const termo of await termos.all()) await expect(termo).toBeChecked();
}

async function conferirEdicaoDoEnem(page: Page): Promise<void> {
  await irParaSecao(page, 'ENEM');
  const edicoes = page.getByRole('group', { name: /^Quais edições do ENEM você vai usar/ });
  await expect(edicoes.getByRole('checkbox', { name: EDICAO_DO_ENEM, exact: true })).toBeChecked();
  await expect(edicoes.getByRole('checkbox', { checked: true })).toHaveCount(1);
}

async function conferirEnsinoMedio(page: Page): Promise<void> {
  await irParaSecao(page, 'Ensino médio');
  await expect(
    pergunta(page, 'Como você concluiu o ensino médio').getByRole('radio', {
      name: 'Ensino médio regular',
    }),
  ).toBeChecked();
  await expect(lista(page, 'Onde você cursou o ensino médio').locator('option:checked')).toHaveText(
    'Escola privada',
  );
}

async function preencherRascunhoParaRecusa(page: Page): Promise<void> {
  await page.goto(`/inscricao/${processoId}`);
  await keycloakLogin(page, REGINA.usuario, REGINA.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${processoId}`),
  });
  await expect(page.getByRole('heading', { level: 1, name: 'Inscrição' })).toBeVisible();
  await preencherDadosDoCandidato(page, REGINA, false);
  await preencherEtapasDaInscricao(page, true);
  await salvarRascunhoDaInscricao(page);
  await anexarComprovante(page);
  await revisarEAceitarTermos(page);
}

async function anexarComprovante(page: Page): Promise<void> {
  const documento = page.locator('insc-envio-do-documento').filter({
    has: page.getByText('Enviar Comprovante de residência', { exact: true }),
  });
  await documento
    .locator('input[type="file"]')
    .setInputFiles({ name: 'comprovante.pdf', mimeType: 'application/pdf', buffer: PDF_MINIMO });
  await expect(documento.locator('.uni-uploader__item.is-success')).toHaveCount(1, {
    timeout: 60_000,
  });
}

async function conferirCodigoDaRecusa(respostaDaRecusa: APIResponse): Promise<void> {
  expect([404, 422], 'A exigência ausente deve ser recusada.').toContain(respostaDaRecusa.status());
  const erroDaRecusaDoEnvio = (await respostaDaRecusa.json()) as {
    code?: string;
    errors?: { code: string }[];
  };
  const codigoDeExigenciaNaoEncontrada =
    'uniplus.selecao.documento_da_inscricao.exigencia_nao_encontrada';
  expect(
    erroDaRecusaDoEnvio.code === codigoDeExigenciaNaoEncontrada ||
      !!erroDaRecusaDoEnvio.errors?.some((erro) => erro.code === codigoDeExigenciaNaoEncontrada),
  ).toBe(true);
}

async function conferirRecusaDeExigenciaAusente(
  request: APIRequestContext,
  primeiraGravacao: Response,
): Promise<void> {
  const autorizacao = await obterAutorizacao(primeiraGravacao);
  const respostaDaRecusa = await request
    .post(`${API_URL}/api/selecao/processos-seletivos/${processoId}/inscricao/documentos/envios`, {
      headers: { Authorization: autorizacao, 'Idempotency-Key': randomUUID() },
      data: { exigenciaId: randomUUID(), tipoDeMidia: 'application/pdf', tamanhoBytes: 100 },
    })
    .catch(() => {
      throw new Error('Não foi possível solicitar o envio do documento.');
    });
  await conferirCodigoDaRecusa(respostaDaRecusa);
}

async function conferirDadosDoRascunhoAposRecusa(page: Page): Promise<void> {
  await conferirIdentificacao(page);
  await conferirNacionalidadeEDocumentoDeIdentidade(page);
  await conferirNascimento(page);
  await conferirContato(page);
  await conferirEnderecoEContato(page);
  await conferirFatorDeAtenuacao(page);
  await conferirReservaETermos(page);
  await conferirEdicaoDoEnem(page);
  await conferirEnsinoMedio(page);
}

async function prepararRascunhoParaConflito(page: Page): Promise<void> {
  await page.goto(`/inscricao/${processoId}`);
  await keycloakLogin(page, OLIVIA.usuario, OLIVIA.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${processoId}`),
  });
  await preencherDadosDoCandidato(page, OLIVIA, false);
  await preencherEtapasDaInscricao(page, true);
}

async function conferirComprovantesAposConflito(page: Page, quantidade: number): Promise<void> {
  await page.reload();
  await irParaSecao(page, 'Dados do candidato');
  await expect(
    pergunta(page, 'Deseja usar nome social').getByRole('radio', { name: 'Não' }),
  ).toBeChecked();
  await expect(campo(page, 'Nome da mãe')).toHaveValue(OLIVIA.mae);
  await irParaSecao(page, 'Documentos');
  await expect(page.getByText('Comprovante de residência', { exact: true }).first()).toBeVisible();
  await expect(page.locator('insc-envio-do-documento .uni-uploader__item.is-success')).toHaveCount(
    quantidade,
    { timeout: 60_000 },
  );
}

async function enviarComprovantesEmConflito(
  request: APIRequestContext,
  gravacaoDoRascunho: Response,
): Promise<number> {
  const { autorizacao, exigenciaId } =
    await obterAutorizacaoEExigenciaDoComprovante(gravacaoDoRascunho);
  const enviosAceitos = await disputarEnviosDoComprovante(
    request,
    processoId,
    autorizacao,
    exigenciaId,
  );
  for (const envioAceito of enviosAceitos)
    await confirmarEnvioDoComprovante(request, processoId, autorizacao, envioAceito);
  return enviosAceitos.length;
}

test('recusa de documento preserva o rascunho e permite continuar', async ({ page, request }) => {
  test.setTimeout(180_000);
  await preencherRascunhoParaRecusa(page);
  const primeiraGravacao = await salvarRascunhoDaInscricao(page);
  await conferirRecusaDeExigenciaAusente(request, primeiraGravacao);
  await page.reload();
  await conferirDadosDoRascunhoAposRecusa(page);
  await salvarRascunhoDaInscricao(page);
  await expect(page.getByRole('heading', { name: 'A inscrição foi atualizada' })).toHaveCount(0);
  await expect(page.getByText(/inscrição (?:foi )?alterada|conflito de versão/i)).toHaveCount(0);
  await avancarParaProximaSecao(page);
  await expect(page.getByRole('heading', { level: 3, name: /^Fator de Atenuação/ })).toBeVisible();
});

test('conflito no envio permite retomar a inscrição com o comprovante', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await prepararRascunhoParaConflito(page);
  const gravacaoDoRascunho = await salvarRascunhoDaInscricao(page);
  const quantidade = await enviarComprovantesEmConflito(request, gravacaoDoRascunho);
  await conferirComprovantesAposConflito(page, quantidade);
  await revisarEAceitarTermos(page);
  await irParaSecao(page, 'Ensino médio');
  await avancarParaProximaSecao(page);
  await expect(page.getByRole('heading', { level: 3, name: /^Fator de Atenuação/ })).toBeVisible();
});

async function pararNoDocumentoQueFalta(page: Page): Promise<void> {
  await avancarParaProximaSecao(page);
  await expect(page.getByRole('heading', { level: 3, name: /^Documentos/ })).toBeVisible();
  const oQueFalta = page.getByRole('region', { name: 'Falta enviar 1 documento' });
  await expect(oQueFalta.getByRole('button')).toHaveText(['Comprovante de residência']);
  await expect(
    page.getByRole('heading', { level: 4, name: /^Certidão de nascimento/ }),
  ).toBeVisible();
}

async function voltarParaSalvarORascunho(page: Page): Promise<void> {
  await irParaSecao(page, 'Modalidades de concorrência');
  await salvarRascunhoDaInscricao(page);
  await irParaSecao(page, 'Documentos');
}

async function anexarEAvancarSemOFacultativo(page: Page): Promise<void> {
  await anexarComprovante(page);
  await expect(page.getByText('Falta enviar 1 documento', { exact: true })).toHaveCount(0);
  await expect(page.locator('insc-envio-do-documento .uni-uploader__item.is-success')).toHaveCount(
    1,
  );
  await avancarParaProximaSecao(page);
}

test('o obrigatório que falta segura a pessoa nos Documentos, e o facultativo não', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto(`/inscricao/${processoId}`);
  await keycloakLogin(page, CAMILA.usuario, CAMILA.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${processoId}`),
  });
  await preencherDadosDoCandidato(page, CAMILA, false);
  await preencherEtapasDaInscricao(page, true);
  await pararNoDocumentoQueFalta(page);
  await voltarParaSalvarORascunho(page);
  await anexarEAvancarSemOFacultativo(page);
  await expect(page.getByRole('heading', { level: 3, name: /^Revisão e aceite/ })).toBeVisible();
});

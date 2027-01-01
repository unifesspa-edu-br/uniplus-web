import { expect, test, type Page } from '@playwright/test';
import {
  APURACAO_FAVORAVEL,
  FALTA_UM_VOTO,
  MOTIVO_DESFAVORAVEL,
  MOTIVO_FAVORAVEL,
  OBSERVACAO_DESFAVORAVEL,
  PARECER_DA_VOTACAO,
  cadastroEmVotacao,
  votacaoAberta,
  votacaoApurada,
} from '../fixtures/votacao-da-banca';
import { problema } from '../support/api-da-lista-da-banca';
import { ServidorDaVotacao } from '../support/api-da-votacao';
import { filtro } from '../support/tela-da-lista-da-banca';
import {
  abrirListaDaVotacao,
  abrirParecerComFotoQueNaoAbre,
  abrirVotacao,
  botaoDeEncerrar,
  campoDaJustificativa,
  campoDoMotivoFinal,
  campoDosItens,
  campoEmConsulta,
  confirmacaoDoEncerramento,
  encerrar,
  formularioDoParecer,
  esperarVotacao,
  formularioDoVoto,
  opcaoDoSentido,
  preencherVoto,
  situacaoDaVotacao,
} from '../support/tela-da-votacao';
import { ITENS_INFORMADOS, informarItensDoEdital } from '../support/itens-do-edital';

const OBSERVACAO = 'Conferi a gravação da sessão.';
const JUSTIFICATIVA = 'Os aspectos observados não correspondem à autodeclaração.';

function mensagensDoNavegador(page: Page): string[] {
  const mensagens: string[] = [];
  page.on('console', (mensagem) => mensagens.push(mensagem.text()));
  return mensagens;
}

test.describe('Votação da banca: voto', () => {
  test('a lista diz quanto falta e leva ao cadastro, sem filtrar por quem assumiu', async ({
    page,
  }) => {
    await abrirListaDaVotacao(page);

    await expect(page.getByRole('cell', { name: 'Faltam 2 votos.' })).toBeVisible();
    await expect(filtro(page, 'Situação')).not.toContainText('Disponível');
    await expect(filtro(page, 'Cadastros')).toHaveCount(0);
    await page.getByRole('link', { name: /^Abrir o cadastro da inscrição 2027000001,/ }).click();

    await esperarVotacao(page);
    await expect(situacaoDaVotacao(page)).toHaveText('Faltam 2 votos para encerrar.');
  });

  test('lista os integrantes, sem dizer quem votou nem o que foi votado', async ({ page }) => {
    await abrirVotacao(page);

    const situacao = page.locator('sel-situacao-da-votacao');
    await expect(situacao.getByRole('listitem')).toHaveText([
      'Presidência: Pessoa Avaliadora 1',
      'Integrante: Pessoa Avaliadora 2 (você)',
      'Integrante: Pessoa Avaliadora 3',
    ]);
    await expect(situacao).not.toContainText(/já votou|favorável/i);
    await expect(page.getByRole('heading', { name: 'Resultado da votação' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Observações dos votos' })).toHaveCount(0);
  });

  test('informa que falta o voto da presidência mesmo com o mínimo alcançado', async ({ page }) => {
    const aberta = votacaoAberta(true);
    const votacao = {
      ...aberta,
      votosNecessarios: 2,
      faltam: 0,
      minhaParticipacao: {
        ...aberta.minhaParticipacao,
        impedimentosDoEncerramento: [
          {
            codigo: 'uniplus.selecao.banca.votos_insuficientes_para_encerrar',
            mensagem: 'Aguarde os votos que faltam.',
          },
        ],
      },
    };
    await abrirVotacao(page, new ServidorDaVotacao({ presidencia: true, votacao }));
    await expect(situacaoDaVotacao(page)).toHaveText('Falta o voto da presidência.');
    await expect(
      page
        .locator('sel-situacao-da-votacao p')
        .getByText('Mínimo de votos alcançado para encerrar.'),
    ).toBeVisible();
    await expect(page.locator('sel-encerramento-da-votacao section')).toContainText(
      'Falta o voto da presidência.',
    );
    await expect(page.getByRole('button', { name: 'Encerrar votação' })).toHaveCount(0);
  });

  test('registra o voto e depois o altera, sem nada no console', async ({ page }) => {
    const mensagens = mensagensDoNavegador(page);
    const servidor = await abrirVotacao(page);
    await preencherVoto(page, 'Desfavorável', OBSERVACAO);

    await page.getByRole('button', { name: 'Registrar voto' }).click();
    await expect(page.locator('ui-alert').getByText('Voto registrado.')).toBeVisible();
    await expect(situacaoDaVotacao(page)).toHaveText('Falta 1 voto para encerrar.');
    const [envio] = servidor.pedidos('POST', '/votos');
    expect(envio.corpo).toEqual({
      numeroDaVotacao: 1,
      sentido: 'DESFAVORAVEL',
      marcacoes: [{ chave: 'c1', resposta: 'ATENDIDO' }],
      observacao: OBSERVACAO,
    });
    expect(envio.cabecalhos['if-match']).toBe('"1"');

    await formularioDoVoto(page).getByText('Favorável', { exact: true }).click();
    await page.getByRole('button', { name: 'Alterar voto' }).click();

    await expect.poll(() => servidor.pedidos('POST', '/votos').length).toBe(2);
    expect(mensagens.filter((texto) => /Pessoa Candidata|gravação da sessão/.test(texto))).toEqual(
      [],
    );
  });

  test('sem sentido, item nem observação, aponta o que falta e não envia', async ({ page }) => {
    const servidor = await abrirVotacao(page);

    await page.getByRole('button', { name: 'Registrar voto' }).click();

    await expect(opcaoDoSentido(page, 'Favorável')).toHaveAttribute('aria-invalid', 'true');
    await expect(opcaoDoSentido(page, 'Favorável')).toBeFocused();
    await expect(formularioDoVoto(page)).toContainText('Falta marcar 1.');
    await expect(formularioDoVoto(page)).toContainText('Informe a observação do voto.');
    expect(servidor.pedidos('POST', '/votos')).toEqual([]);
  });

  test('com falta registrada, não oferece votar e diz por quê', async ({ page }) => {
    const falta = 'A pessoa candidata faltou à sessão. Não há voto a registrar.';
    const aberta = votacaoAberta();
    const minhaParticipacao = {
      ...aberta.minhaParticipacao,
      podeVotar: false,
      impedimentosDoVoto: [
        { codigo: 'uniplus.selecao.avaliacao.falta_registrada', mensagem: falta },
      ],
    };
    await abrirVotacao(page, new ServidorDaVotacao({ votacao: { ...aberta, minhaParticipacao } }));

    await expect(page.getByText(falta)).toBeVisible();
    await expect(formularioDoVoto(page)).toHaveCount(0);
  });

  test('a recusa da API aparece em português e a votação é relida', async ({ page }) => {
    const mensagem = 'O voto deste lugar da banca já foi registrado por outra pessoa.';
    const servidor = await abrirVotacao(page);
    await preencherVoto(page, 'Favorável');
    servidor.recusaDoEnvio = problema(409, 'uniplus.selecao.votacao.lugar_ja_votou', mensagem);

    await page.getByRole('button', { name: 'Registrar voto' }).click();

    await expect(page.locator('ui-recusa-no-dialogo').getByText(mensagem)).toBeVisible();
    await expect.poll(() => servidor.pedidos('GET', '/votacao').length).toBe(2);
  });

  test('sem resposta do servidor, consulta e libera o envio com a mesma chave', async ({
    page,
  }) => {
    const servidor = await abrirVotacao(page);
    await preencherVoto(page, 'Favorável');
    servidor.envioSemResposta = true;
    await page.getByRole('button', { name: 'Registrar voto' }).click();

    await expect(
      page.getByText(
        'O voto ainda não aparece como registrado. Consulte de novo antes de tentar outra vez.',
      ),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Consultar de novo' })).toBeVisible();
    await expect(opcaoDoSentido(page, 'Favorável')).toBeChecked();

    servidor.envioSemResposta = false;
    await page.getByRole('button', { name: 'Registrar voto' }).click();

    await expect(page.locator('ui-alert').getByText('Voto registrado.')).toBeVisible();
    const [primeiro, repetido] = servidor.pedidos('POST', '/votos');
    expect(repetido.cabecalhos['idempotency-key']).toBe(primeiro.cabecalhos['idempotency-key']);
  });
});

test.describe('Votação da banca: encerramento', () => {
  test('o integrante não vê a ação de encerrar', async ({ page }) => {
    await abrirVotacao(page);

    await expect(page.getByRole('heading', { name: 'Encerramento' })).toHaveCount(0);
    await expect(botaoDeEncerrar(page)).toHaveCount(0);
  });

  test('faltando um voto, a presidência lê o motivo e só encerra depois dele', async ({ page }) => {
    const servidor = await abrirVotacao(page, new ServidorDaVotacao({ presidencia: true }));
    await expect(situacaoDaVotacao(page)).toHaveText('Falta 1 voto para encerrar.');
    await expect(page.getByText(FALTA_UM_VOTO.mensagem)).toBeVisible();
    await expect(botaoDeEncerrar(page)).toHaveCount(0);

    await preencherVoto(page, 'Desfavorável');
    await page.getByRole('button', { name: 'Registrar voto' }).click();
    await botaoDeEncerrar(page).click();
    await expect(confirmacaoDoEncerramento(page)).toContainText('Todos os integrantes já votaram.');
    await confirmacaoDoEncerramento(page)
      .getByRole('button', { name: 'Encerrar', exact: true })
      .click();

    await expect(page.locator('ui-alert').getByText('A votação foi encerrada.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Resultado da votação' })).toBeVisible();
    expect(servidor.pedidos('POST', '/encerramentos')[0].corpo).toEqual({ numeroDaVotacao: 1 });
  });

  test('sem decisão, abre a votação seguinte e oferece o voto de novo', async ({ page }) => {
    const servidor = new ServidorDaVotacao({ presidencia: true, semDecisao: true });
    await abrirVotacao(page, servidor);
    await preencherVoto(page, 'Favorável');
    await page.getByRole('button', { name: 'Registrar voto' }).click();

    await encerrar(page);

    await expect(
      page
        .locator('ui-alert')
        .getByText('A votação 1 terminou sem decisão, e a votação 2 está aberta.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Registrar voto' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Resultado da votação' })).toHaveCount(0);
  });
});

test.describe('Votação da banca: parecer final', () => {
  test('a presidência lê as observações dos votos, sem a autoria', async ({ page }) => {
    const votacao = votacaoApurada(true);
    await abrirVotacao(page, new ServidorDaVotacao({ presidencia: true, votacao }));

    const resultado = page.locator('sel-resultado-da-votacao');
    await expect(resultado.getByRole('listitem')).toHaveText([OBSERVACAO_DESFAVORAVEL]);
    await expect(resultado).toContainText('Nenhuma observação.');
    await expect(resultado).not.toContainText('Pessoa Avaliadora');
  });

  test('a presidência registra o parecer e ele aparece em consulta', async ({ page }) => {
    const mensagens = mensagensDoNavegador(page);
    const votacao = votacaoApurada(true);
    const servidor = await abrirVotacao(
      page,
      new ServidorDaVotacao({ presidencia: true, votacao }),
    );
    await campoDoMotivoFinal(page).selectOption({ label: MOTIVO_DESFAVORAVEL });
    await campoDaJustificativa(page).fill(JUSTIFICATIVA);
    await campoDosItens(page).fill('9.14');
    await campoDosItens(page).press('Enter');

    await page.getByRole('button', { name: 'Registrar parecer' }).click();

    await expect(page.locator('ui-alert').getByText('Parecer registrado.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Parecer registrado' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Corrigir parecer' })).toBeVisible();
    expect(servidor.pedidos('POST', '/pareceres-da-votacao')[0].corpo).toEqual({
      numeroDaVotacao: 1,
      motivoId: 'desfavoravel',
      fundamentacao: JUSTIFICATIVA,
      itensDoEdital: ['9.14'],
    });
    expect(mensagens.filter((texto) => texto.includes(JUSTIFICATIVA))).toEqual([]);
  });

  test('os itens do edital corrigidos e retirados vão como ficaram na tela', async ({ page }) => {
    const votacao = votacaoApurada(true);
    const servidor = await abrirVotacao(
      page,
      new ServidorDaVotacao({ presidencia: true, votacao }),
    );
    await campoDoMotivoFinal(page).selectOption({ label: MOTIVO_DESFAVORAVEL });
    await campoDaJustificativa(page).fill(JUSTIFICATIVA);
    await informarItensDoEdital(formularioDoParecer(page));

    await page.getByRole('button', { name: 'Registrar parecer' }).click();

    await expect(page.locator('ui-alert').getByText('Parecer registrado.')).toBeVisible();
    expect(servidor.pedidos('POST', '/pareceres-da-votacao')[0].corpo).toMatchObject({
      itensDoEdital: ITENS_INFORMADOS,
    });
  });

  test('no resultado favorável o parecer não pede itens do edital', async ({ page }) => {
    const votacao = { ...votacaoApurada(true), apuracao: APURACAO_FAVORAVEL };
    const servidor = await abrirVotacao(
      page,
      new ServidorDaVotacao({ presidencia: true, votacao }),
    );
    await campoDoMotivoFinal(page).selectOption({ label: MOTIVO_FAVORAVEL });
    await campoDaJustificativa(page).fill(JUSTIFICATIVA);
    await expect(campoDosItens(page)).toHaveCount(0);

    await page.getByRole('button', { name: 'Registrar parecer' }).click();

    await expect(page.locator('ui-alert').getByText('Parecer registrado.')).toBeVisible();
    expect(servidor.pedidos('POST', '/pareceres-da-votacao')[0].corpo).toMatchObject({
      motivoId: 'favoravel',
      itensDoEdital: [],
    });
  });

  test('o integrante lê o resultado e o parecer, sem observações nem registro', async ({
    page,
  }) => {
    const cadastro = cadastroEmVotacao({ parecerVigente: PARECER_DA_VOTACAO });
    await abrirVotacao(page, new ServidorDaVotacao({ votacao: votacaoApurada(), cadastro }));

    const parecer = page.locator('sel-parecer-registrado');
    await expect(parecer).toContainText(MOTIVO_DESFAVORAVEL);
    await expect(parecer).toContainText(PARECER_DA_VOTACAO.fundamentacao ?? '');
    await expect(parecer).not.toContainText('Aceitos');
    await expect(campoEmConsulta(page, 'Forma do resultado')).toContainText('Maioria');
    await expect(campoEmConsulta(page, 'Votos desfavoráveis')).toContainText('2');
    await expect(page.getByRole('heading', { name: 'Observações dos votos' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /parecer/i })).toHaveCount(0);
  });

  test('a foto que o armazenamento recusa avisa, mantém o texto e volta na nova tentativa', async ({
    page,
  }) => {
    const recusarPrimeiraFoto = await abrirParecerComFotoQueNaoAbre(page);
    const alerta = page.locator('sel-fotos-do-parecer ui-alert');
    const justificativa = campoDaJustificativa(page);
    await justificativa.fill(JUSTIFICATIVA);
    await expect(alerta).toHaveCount(0);

    recusarPrimeiraFoto();

    await expect(alerta).toContainText('Não foi possível carregar esta foto.');
    await expect(page.locator('sel-fotos-do-parecer img')).toHaveCount(2);
    await expect(justificativa).toHaveValue(JUSTIFICATIVA);

    await alerta.getByRole('button', { name: /^Tentar de novo\./ }).click();

    await expect(page.locator('sel-fotos-do-parecer img')).toHaveCount(3);
    await expect(alerta).toHaveCount(0);
    await expect(justificativa).toHaveValue(JUSTIFICATIVA);
  });

  test('sem foto no cadastro, a parte das fotos não aparece e os campos continuam', async ({
    page,
  }) => {
    const votacao = votacaoApurada(true);
    await abrirVotacao(page, new ServidorDaVotacao({ presidencia: true, votacao }));

    await expect(page.locator('sel-fotos-do-parecer')).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Pessoa candidata' })).toHaveCount(0);
    await expect(campoDoMotivoFinal(page)).toBeVisible();
    await expect(campoDaJustificativa(page)).toBeVisible();
    await expect(campoDosItens(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Registrar parecer' })).toBeVisible();
  });
});

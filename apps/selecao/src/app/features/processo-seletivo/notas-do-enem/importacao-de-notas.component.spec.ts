import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MudancasNaImportacao } from './fim-da-importacao/mudancas-na-importacao';
import { NotasDoEnemPage } from './notas-do-enem.page';
import { envioAoInep } from './envios-ao-inep.testing';
import {
  ID_DO_LOTE,
  ID_DO_PEDIDO,
  importacao,
  lote,
  problemaDaImportacao as problema,
} from './importacao-de-notas.testing';
import {
  ROTA_EDICAO,
  abrirTela,
  atenderConflitos,
  escolherEdicao,
  providersDaTela,
  tick,
  trocarEdicao,
  type TelaAberta,
} from './notas-do-enem.testing';

const ROTA_LOTES = `${ROTA_EDICAO}/lotes-de-notas`;
const ROTA_ENVIOS = `${ROTA_EDICAO}/envios-ao-inep`;

describe('ImportacaoDeNotasComponent', () => {
  let controller: HttpTestingController;
  let tela: TelaAberta;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotasDoEnemPage], providers: providersDaTela() });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    atenderConflitos(controller);
    controller.verify();
  });

  const secao = (): HTMLElement => {
    const el = tela.host.querySelector<HTMLElement>('sel-importacao-de-notas');
    if (el === null) throw new Error('A seção de importação não foi renderizada.');
    return el;
  };
  const botao = (): HTMLButtonElement => {
    const el = Array.from(secao().querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Importar notas' || b.textContent?.trim() === 'Importando…',
    );
    if (el === undefined) throw new Error('O botão de importação não foi renderizado.');
    return el;
  };
  const leiaute = (): HTMLSelectElement => {
    const el = secao().querySelector<HTMLSelectElement>('#notas-leiaute-retorno');
    if (el === null) throw new Error('O seletor de leiaute não foi renderizado.');
    return el;
  };

  function escolherLeiaute(valor: string): void {
    const select = leiaute();
    select.value = valor;
    select.dispatchEvent(new Event('change'));
  }

  function escolherArquivo(nome = 'retorno.txt'): void {
    const input = secao().querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) throw new Error('O campo de arquivo não foi renderizado.');
    const arquivo = new File(['conteúdo sintético'], nome, { type: 'text/plain' });
    Object.defineProperty(input, 'files', { value: [arquivo], configurable: true });
    input.dispatchEvent(new Event('change'));
    tela.fixture.detectChanges();
  }

  async function prepararPedido(): Promise<void> {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno');
    escolherLeiaute('RETORNO_20|v1');
    escolherArquivo();
  }

  async function responderLotes(): Promise<void> {
    await tick();
    controller.expectOne(ROTA_LOTES).flush([]);
    controller.expectOne(ROTA_ENVIOS).flush([envioAoInep()]);
    tela.fixture.detectChanges();
    await tick();
    controller.expectOne((r) => r.url === `${ROTA_EDICAO}/inscricoes-ainda-sem-linha`).flush([]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
  }

  it('monta as opções do catálogo de retorno sem escolher nenhuma', async () => {
    tela = await abrirTela(controller);

    expect(Array.from(leiaute().options).map((o) => o.text.trim())).toEqual([
      'Selecione o leiaute',
      'Retorno do INEP com 20 campos (v1)',
      'Retorno do INEP com 21 campos (v1)',
    ]);
    expect(leiaute().value).toBe('');
  });

  it('sem edição, o botão fica desabilitado e descrito pelo motivo, e nada é enviado', async () => {
    tela = await abrirTela(controller);

    expect(botao().getAttribute('aria-disabled')).toBe('true');
    expect(secao().querySelector('#notas-importacao-ajuda')?.textContent).toContain(
      'Escolha a edição do ENEM',
    );
    botao().click();
    controller.expectNone((r) => r.method === 'POST');
    controller.expectNone((r) => r.url.includes('inscricoes-ainda-sem-linha'));
    expect(secao().querySelector('sel-inscricoes-ainda-sem-linha')).toBeNull();
  });

  it('com a edição escolhida, sem leiaute e arquivo não envia nada e aponta cada falta', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno');

    botao().click();
    tela.fixture.detectChanges();

    controller.expectNone((r) => r.method === 'POST');
    expect(secao().textContent).toContain('Escolha o leiaute do arquivo de retorno.');
    expect(secao().textContent).toContain('Escolha o arquivo de retorno do INEP.');
    expect(document.activeElement).toBe(leiaute());
    expect(secao().querySelector('ui-referencia-ao-suporte')).toBeNull();
    expect(secao().textContent).not.toContain('Código do erro');
  });

  it('importa o formulário e mostra apenas o resumo sem dados pessoais', async () => {
    await prepararPedido();
    botao().click();
    botao().click();
    tela.fixture.detectChanges();
    expect(botao().getAttribute('aria-busy')).toBe('true');
    const pedido = controller.expectOne(ROTA_LOTES);
    const corpo = pedido.request.body as FormData;
    expect((corpo.get('arquivo') as File).name).toBe('retorno.txt');
    expect(corpo.get('leiauteCodigo')).toBe('RETORNO_20');
    expect(corpo.get('leiauteVersao')).toBe('v1');
    expect(corpo.get('envioId')).toBe(envioAoInep().id);
    expect(corpo.get('numeroDaParte')).toBe('1');
    pedido.flush(importacao(), { status: 201, statusText: 'Created' });
    await responderLotes();
    await tick();
    const resultado = secao().querySelector('[aria-labelledby="notas-resultado-titulo"]');
    expect(resultado?.textContent).toContain('3 CPFs atualizados.');
    expect(resultado?.textContent).toContain(
      'As pessoas que não estão no arquivo mantêm a nota que já tinham.',
    );
    expect(resultado?.textContent).toContain(
      'As ocorrências desta importação ficam em «Ver ocorrências», no histórico abaixo.',
    );
    expect(resultado?.querySelector('[role="tab"]')).toBeNull();
    expect(resultado?.textContent).not.toContain('Diogo Bruno Filipe Souza');
    expect(resultado?.textContent).not.toContain('***.836.371-**');
    expect(secao().querySelector('.uni-uploader__item')).toBeNull();
    expect(document.activeElement?.id).toBe('notas-resultado-titulo');
    expect(TestBed.inject(MudancasNaImportacao).revisao()).toBe(1);
  });

  it('usa o singular para uma pessoa atualizada', async () => {
    await prepararPedido();
    botao().click();
    controller.expectOne(ROTA_LOTES).flush(importacao(1), { status: 201, statusText: 'Created' });
    await responderLotes();
    expect(secao().textContent).toContain('1 CPF atualizado.');
  });

  it('avisa quando nenhuma pessoa foi atualizada', async () => {
    await prepararPedido();
    botao().click();
    controller.expectOne(ROTA_LOTES).flush(importacao(0), { status: 201, statusText: 'Created' });
    await responderLotes();
    expect(secao().textContent).toContain('O arquivo não atualizou nenhuma pessoa.');
    expect(secao().querySelector('ui-alert')).not.toBeNull();
  });

  it('o retorno já recebido para a parte diz que nada mudou, sem alerta', async () => {
    await prepararPedido();
    botao().click();
    const jaRecebido = importacao(0, { registrado: false });
    controller.expectOne(ROTA_LOTES).flush(jaRecebido, { status: 200, statusText: 'OK' });
    await responderLotes();
    expect(secao().textContent).toContain(
      'O retorno desta parte já tinha sido recebido. Nada mudou.',
    );
    expect(secao().querySelector('ui-alert')).toBeNull();
  });

  it('arquivo fora do leiaute diz que nada foi gravado, manda conferir o leiaute e foca o alerta', async () => {
    await prepararPedido();

    botao().click();
    const [corpo, opcoes] = problema(422, 'uniplus.selecao.notas_do_enem.arquivo_fora_do_leiaute', {
      linha: 3,
      coluna: 21,
    });
    controller.expectOne(ROTA_LOTES).flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    await tick();

    const alerta = secao().querySelector<HTMLElement>('[role="alert"]');
    expect(alerta?.textContent).toContain('nenhuma nota foi gravada');
    expect(alerta?.textContent).toContain('Confira se o leiaute selecionado');
    expect(alerta?.textContent).toContain('Linha 3, coluna 21.');
    expect(alerta?.textContent).toContain('Causa original da API.');
    expect(document.activeElement).toBe(alerta);
    expect(secao().querySelector('.uni-uploader__item')).not.toBeNull();
  });

  it('a recusa da API mostra o bloco do suporte fora do alerta, e o foco continua no alerta', async () => {
    await prepararPedido();

    botao().click();
    const [corpo, opcoes] = problema(413, 'uniplus.selecao.notas_do_enem.arquivo_grande_demais');
    controller.expectOne(ROTA_LOTES).flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    await tick();

    const bloco = secao().querySelector('ui-referencia-ao-suporte');
    expect(bloco?.textContent).toContain(ID_DO_PEDIDO);
    expect(bloco?.textContent).toContain('uniplus.selecao.notas_do_enem.arquivo_grande_demais');
    expect(secao().querySelector('[role="alert"] ui-referencia-ao-suporte')).toBeNull();
  });

  it('falha de servidor não afirma que nada foi gravado e relê o histórico que manda conferir', async () => {
    await prepararPedido();

    botao().click();
    controller
      .expectOne(ROTA_LOTES)
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    await tick();
    controller.expectOne((r) => r.method === 'GET' && r.url === ROTA_LOTES).flush([lote()]);
    controller.expectOne(ROTA_ENVIOS).flush([envioAoInep()]);
    tela.fixture.detectChanges();
    await tick();
    controller.expectOne((r) => r.url === `${ROTA_EDICAO}/inscricoes-ainda-sem-linha`).flush([]);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    const alerta = secao().querySelector<HTMLElement>('[role="alert"]');
    expect(alerta?.textContent).not.toContain('nenhuma nota foi gravada');
    expect(alerta?.textContent).toContain('Confira o histórico de lotes');
    expect(tela.host.textContent).toContain('Ver ocorrências');
  });

  it('"Ver ocorrências" lê o lote do histórico e mostra as ocorrências dele', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno', '2025', [lote({ ocorrencias: null })]);

    const ver = Array.from(tela.host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Ver ocorrências',
    );
    ver?.click();
    controller.expectOne(`${ROTA_LOTES}/${ID_DO_LOTE}`).flush(lote());
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    await tick();

    expect(tela.host.textContent).toMatch(/Linhas sem inscrito\s*1/);
    expect(document.activeElement?.id).toBe('notas-detalhe-titulo');
  });

  it('"Ocultar ocorrências" fecha o detalhe e devolve o foco ao "Ver ocorrências" do lote', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno', '2025', [lote({ ocorrencias: null })]);
    const ver = (): HTMLButtonElement | undefined =>
      Array.from(tela.host.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Ver ocorrências',
      );
    ver()?.click();
    controller.expectOne(`${ROTA_LOTES}/${ID_DO_LOTE}`).flush(lote());
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();

    Array.from(tela.host.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Ocultar ocorrências')
      ?.click();
    tela.fixture.detectChanges();
    await tela.fixture.whenStable();

    expect(tela.host.querySelector('#notas-detalhe-titulo')).toBeNull();
    expect(document.activeElement).toBe(ver());
  });

  it('o lote aberto em "Ver ocorrências" fecha quando o histórico é relido depois de uma importação', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno', '2025', [lote({ ocorrencias: null })]);
    escolherLeiaute('RETORNO_20|v1');
    escolherArquivo();
    const ver = Array.from(tela.host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Ver ocorrências',
    );
    ver?.click();
    controller.expectOne(`${ROTA_LOTES}/${ID_DO_LOTE}`).flush(lote());
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('#notas-detalhe-titulo')).not.toBeNull();

    botao().click();
    controller.expectOne(ROTA_LOTES).flush(importacao(), { status: 201, statusText: 'Created' });
    await responderLotes();

    expect(tela.host.querySelector('#notas-detalhe-titulo')).toBeNull();
  });

  it('o resultado e a recusa de uma edição somem ao trocar de edição', async () => {
    await prepararPedido();
    botao().click();
    controller.expectOne(ROTA_LOTES).flush(importacao(), { status: 201, statusText: 'Created' });
    await responderLotes();
    expect(secao().textContent).toContain('Resultado da importação');

    await trocarEdicao(controller, tela, 'retorno', '2024');

    expect(secao().textContent).not.toContain('Resultado da importação');
  });

  it('a recusa de uma edição some ao trocar de edição', async () => {
    await prepararPedido();
    botao().click();
    const [corpo, opcoes] = problema(422, 'uniplus.selecao.notas_do_enem.arquivo_vazio');
    controller.expectOne(ROTA_LOTES).flush(corpo, opcoes);
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    expect(secao().querySelector('[role="alert"]')).not.toBeNull();

    await trocarEdicao(controller, tela, 'retorno', '2024');

    expect(secao().querySelector('[role="alert"]')).toBeNull();
  });

  it.each([201, 503])(
    'a resposta %i após trocar a edição não recarrega a lista',
    async (status) => {
      await prepararPedido();
      botao().click();
      const pedido = controller.expectOne(ROTA_LOTES);

      await trocarEdicao(controller, tela, 'retorno', '2024');
      if (status === 201) pedido.flush(importacao(), { status, statusText: 'Created' });
      else pedido.flush(null, { status, statusText: 'Service Unavailable' });
      await tela.fixture.whenStable();
      tela.fixture.detectChanges();

      expect(secao().textContent).not.toContain('Resultado da importação');
      controller.expectNone((r) => r.url.includes('inscricoes-ainda-sem-linha'));
    },
  );

  it('o erro do leiaute some ao escolher um leiaute válido', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno');
    botao().click();
    tela.fixture.detectChanges();
    expect(leiaute().getAttribute('aria-invalid')).toBe('true');

    escolherLeiaute('RETORNO_20|v1');
    tela.fixture.detectChanges();

    expect(leiaute().getAttribute('aria-invalid')).toBeNull();
  });

  it('o histórico mostra quem importou o lote e, sem o nome, diz que não foi registrado', async () => {
    tela = await abrirTela(controller);
    await escolherEdicao(controller, tela, 'retorno', '2025', [
      lote({ ocorrencias: null }),
      lote({ id: 'anterior', importadoPorNome: null, ocorrencias: null }),
    ]);

    const registros = secao().querySelectorAll('sel-historico-de-importacoes tbody tr');
    const linhas = Array.from(registros, (tr) =>
      (tr.querySelector('td')?.textContent ?? '').replace(/\s+/g, ' '),
    );
    expect(linhas[0]).toContain('26/10/2026');
    expect(registros[0].querySelectorAll('td')[1].textContent?.trim()).toBe('3');
    expect(linhas[0]).toContain('por Diogo Bruno Filipe Souza');
    expect(linhas[1]).toContain('Não registrado');
    expect(linhas[1]).not.toContain('por ');
    const historico = secao().querySelector('sel-historico-de-importacoes')?.textContent ?? '';
    expect(historico).toContain('CPFs atualizados');
    expect(historico).not.toContain('Vigente');
    expect(historico).not.toContain('Inscritos com nota');
    expect(historico).not.toContain('Sem nota');
  });
});

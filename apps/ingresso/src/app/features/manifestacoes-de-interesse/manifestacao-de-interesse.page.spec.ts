import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { faseDoCronograma } from './escolha-da-fase.testing';
import {
  CONSULTAR,
  DEFINIR,
  PRAZO,
  abrir,
  leituraDoPrazo,
  recusar,
  rotaDaLista,
  rotaDoPrazo,
  valoresDoPrazo,
  type TelaDaManifestacao,
  aceitar,
  enviar,
  gravacaoDoPrazo,
} from './manifestacao-de-interesse.testing';

describe('ManifestacaoDeInteressePage', () => {
  let tela: TelaDaManifestacao;

  afterEach(() => tela.api.verify());

  const temFormulario = () => tela.host.querySelector('form input[type="datetime-local"]') !== null;

  it('com as duas permissões, mostra o prazo atual, o formulário preenchido e a lista', async () => {
    tela = await abrir();
    await tela.responder(rotaDoPrazo(), PRAZO);
    await tela.responder(rotaDaLista(), []);

    expect(tela.texto()).toContain('10/02/2027 às 08:00');
    expect(tela.texto()).toContain('12/02/2027 às 18:00:59');
    expect(tela.texto()).toContain('Alterar o prazo mantém as confirmações já recebidas');
    expect(valoresDoPrazo(tela)).toEqual(['2027-02-10T08:00', '2027-02-12T18:00']);
    expect(tela.texto()).toContain('O interesse é confirmado a cada chamada');
  });

  it('só com a consulta, mostra o prazo e a lista, sem formulário', async () => {
    tela = await abrir({ permissoes: [CONSULTAR] });
    await tela.responder(rotaDoPrazo(), PRAZO);
    await tela.responder(rotaDaLista(), []);

    expect(temFormulario()).toBe(false);
    expect(tela.texto()).toContain('10/02/2027 às 08:00');
    expect(tela.texto()).toContain('Ainda não há confirmação de interesse');
  });

  it('só com a definição, oferece o formulário e não pede a lista', async () => {
    tela = await abrir({ permissoes: [DEFINIR] });
    await tela.responder(rotaDoPrazo(), PRAZO);

    expect(temFormulario()).toBe(true);
    expect(tela.host.querySelector('ing-lista-de-confirmacoes')).toBeNull();
  });

  it('deixa a recusa de permissão para o tratamento comum', async () => {
    tela = await abrir({ permissoes: [DEFINIR] });
    const pedido = leituraDoPrazo(tela);
    expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(false);
    await recusar(tela, pedido, 403, 'uniplus.autorizacao.acesso_negado');
    expect(temFormulario()).toBe(false);
  });

  it.each([
    [403, 'uniplus.autorizacao.acesso_negado'],
    [404, 'uniplus.selecao.processo_seletivo.nao_encontrado'],
    [404, 'uniplus.selecao.fase.nao_encontrada'],
    [404, 'uniplus.autorizacao.acesso_negado'],
  ])('quem só define e tem a consulta recusada (%i) vê a recusa', async (status, code) => {
    tela = await abrir({ permissoes: [DEFINIR] });
    await recusar(tela, leituraDoPrazo(tela), status, code);

    expect(temFormulario()).toBe(false);
    expect(tela.texto()).toContain('Recusa');
    expect(tela.texto()).not.toContain('ainda não tem prazo');
  });

  it('quem só consulta e é recusado vê a recusa', async () => {
    tela = await abrir({ permissoes: [CONSULTAR] });
    await recusar(tela, leituraDoPrazo(tela), 403, 'uniplus.autorizacao.acesso_negado');
    await tela.responder(rotaDaLista(), []);

    expect(tela.texto()).toContain('Você não tem acesso a esta consulta');
    expect(temFormulario()).toBe(false);
  });

  it('não oferece o registro em processo cujo edital não prevê a manifestação', async () => {
    tela = await abrir({ previsao: null });

    expect(tela.texto()).toContain('O edital não prevê a manifestação de interesse');
    expect(temFormulario()).toBe(false);
  });

  it('quando vale uma vez, só há a 1ª chamada, ainda que o endereço peça outra', async () => {
    tela = await abrir({ previsao: 'UMA_VEZ', chamada: '3' });
    await tela.responder(rotaDoPrazo(1), PRAZO);
    await tela.responder(rotaDaLista(1), []);

    expect(tela.texto()).toContain('só a 1ª chamada recebe prazo');
    expect(tela.host.querySelector('input[type="number"]')).toBeNull();
  });

  it('a cada chamada, lê a chamada do endereço', async () => {
    tela = await abrir({ chamada: '2' });
    await tela.responder(rotaDoPrazo(2), { ...PRAZO, numeroDaChamada: 2 });
    await tela.responder(rotaDaLista(2), []);

    expect(tela.host.querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe('2');
    expect(tela.texto()).toContain('Prazo da 2ª chamada');
  });

  async function escolherChamada(numero: string) {
    const campo = tela.host.querySelector<HTMLInputElement>('input[type="number"]');
    if (!campo) throw new Error('Sem o campo do número da chamada.');
    campo.value = numero;
    campo.dispatchEvent(new Event('input'));
    await tela.clicar('Ver chamada');
  }

  it('leva o número escolhido ao endereço, e não aceita número que não existe', async () => {
    tela = await abrir({ permissoes: [DEFINIR] });
    await tela.responder(rotaDoPrazo(), PRAZO);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await escolherChamada('0');
    expect(tela.texto()).toContain('Informe o número da chamada');
    expect(navegar).not.toHaveBeenCalled();

    await escolherChamada('2');
    expect(navegar).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { chamada: 2 } }),
    );
  });

  it('não troca de chamada enquanto o prazo é gravado', async () => {
    tela = await abrir({ permissoes: [DEFINIR] });
    await tela.responder(rotaDoPrazo(), PRAZO);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await enviar(tela);

    const pedido = gravacaoDoPrazo(tela);
    await escolherChamada('2');

    expect(navegar).not.toHaveBeenCalled();
    const botao = [...tela.host.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Ver chamada'),
    );
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    await aceitar(tela, pedido);
    await tela.responder(rotaDoPrazo(), PRAZO);
    await escolherChamada('2');
    expect(navegar).toHaveBeenCalled();
  });

  it('não troca de chamada com o registro sem confirmação', async () => {
    tela = await abrir({ permissoes: [DEFINIR] });
    await tela.responder(rotaDoPrazo(), PRAZO);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await enviar(tela);

    gravacaoDoPrazo(tela).error(new ProgressEvent('error'));
    await tela.propagar();
    await tela.responder(rotaDoPrazo(), PRAZO);
    await escolherChamada('2');

    expect(navegar).not.toHaveBeenCalled();
    expect(tela.texto()).toContain('Repita o envio antes de trocar de chamada.');
  });

  it('com uma só fase em chamadas, volta à lista de processos', async () => {
    tela = await abrir({ previsao: null });

    expect(tela.texto()).toContain('Voltar aos processos');
  });

  it('com mais de uma, volta à escolha da fase', async () => {
    const fases = [faseDoCronograma('MATRICULA', true), faseDoCronograma('HABILITACAO', true, 'f')];
    tela = await abrir({ previsao: null, fases });

    expect(tela.texto()).toContain('Voltar às fases');
  });
});

import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFINIR,
  PRAZO,
  abrir,
  aceitar,
  digitar,
  enviar,
  erroDoCampo,
  gravacaoDoPrazo,
  leituraDoPrazo,
  recusar,
  responderSemPrazo,
  rotaDoPrazo,
  valoresDoPrazo,
  type TelaDaManifestacao,
} from './manifestacao-de-interesse.testing';

describe('registro do prazo da manifestação', () => {
  let tela: TelaDaManifestacao;

  afterEach(() => tela.api.verify());

  async function comOPrazo(corpo: unknown = PRAZO) {
    tela = await abrir({ permissoes: [DEFINIR] });
    await tela.responder(rotaDoPrazo(), corpo);
  }

  async function semPrazo() {
    tela = await abrir({ permissoes: [DEFINIR] });
    await responderSemPrazo(tela);
  }

  async function preencherTudo() {
    await digitar(tela, 'inicio', '2027-02-10T08:00');
    await digitar(tela, 'fim', '2027-02-12T18:00');
  }

  it('sem prazo, diz que não há e não envia com os campos vazios: os dois avisos juntos', async () => {
    await semPrazo();
    await enviar(tela);

    expect(tela.texto()).toContain('Esta chamada ainda não tem prazo registrado');
    expect(erroDoCampo(tela, 'inicio')).toContain('em que o prazo começa');
    expect(erroDoCampo(tela, 'fim')).toContain('em que o prazo termina');
    expect(document.activeElement?.getAttribute('aria-invalid')).toBe('true');
  });

  it('registra o prazo, avisa e mostra o que ficou gravado', async () => {
    const sucesso = vi.fn();
    await semPrazo();
    TestBed.inject(NotificationService).success = sucesso;
    await preencherTudo();
    await enviar(tela);

    const pedido = gravacaoDoPrazo(tela);
    expect(pedido.request.body).toEqual({
      inicio: '2027-02-10T08:00:00-03:00',
      fim: '2027-02-12T18:00:59-03:00',
    });
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    await aceitar(tela, pedido);
    await tela.responder(rotaDoPrazo(), PRAZO);

    expect(sucesso).toHaveBeenCalledWith('Prazo registrado');
    expect(tela.texto()).toContain('12/02/2027 às 18:00:59');
    expect(valoresDoPrazo(tela)).toEqual(['2027-02-10T08:00', '2027-02-12T18:00']);
  });

  it('mantém os campos bloqueados até a releitura e preserva a edição seguinte', async () => {
    await comOPrazo();
    await enviar(tela);
    await aceitar(tela, gravacaoDoPrazo(tela));

    expect(tela.host.querySelector<HTMLFieldSetElement>('form fieldset')?.disabled).toBe(true);
    await tela.responder(rotaDoPrazo(), PRAZO);
    expect(tela.host.querySelector<HTMLFieldSetElement>('form fieldset')?.disabled).toBe(false);
    await digitar(tela, 'fim', '2027-02-15T18:00');
    expect(valoresDoPrazo(tela)).toEqual(['2027-02-10T08:00', '2027-02-15T18:00']);
  });

  it('libera os campos quando a releitura após o registro falha', async () => {
    await comOPrazo();
    await enviar(tela);
    await aceitar(tela, gravacaoDoPrazo(tela));
    await recusar(tela, leituraDoPrazo(tela), 500, 'uniplus.internal.unexpected');

    expect(tela.host.querySelector<HTMLFieldSetElement>('form fieldset')?.disabled).toBe(false);
    await digitar(tela, 'fim', '2027-02-15T18:00');
    expect(valoresDoPrazo(tela)).toEqual(['2027-02-10T08:00', '2027-02-15T18:00']);
  });

  it('mantém o formulário bloqueado durante a releitura do primeiro registro', async () => {
    await semPrazo();
    await preencherTudo();
    await enviar(tela);
    await aceitar(tela, gravacaoDoPrazo(tela));

    expect(tela.host.querySelector<HTMLFieldSetElement>('form fieldset')?.disabled).toBe(true);
    await tela.responder(rotaDoPrazo(), PRAZO);
    expect(tela.host.querySelector<HTMLFieldSetElement>('form fieldset')?.disabled).toBe(false);
  });

  it('após o primeiro registro, mantém o formulário editável se a releitura falha e permite tentar de novo', async () => {
    await semPrazo();
    await preencherTudo();
    await enviar(tela);
    await aceitar(tela, gravacaoDoPrazo(tela));
    await recusar(tela, leituraDoPrazo(tela), 500, 'uniplus.internal.unexpected');

    expect(tela.host.querySelector<HTMLFieldSetElement>('form fieldset')?.disabled).toBe(false);
    expect(valoresDoPrazo(tela)).toEqual(['2027-02-10T08:00', '2027-02-12T18:00']);
    expect(
      tela.host.querySelector('ing-prazo-da-chamada ui-falha-de-leitura')?.textContent,
    ).toContain('Recusa');
    await tela.clicar('Tentar novamente');
    await tela.responder(rotaDoPrazo(), PRAZO);
    expect(valoresDoPrazo(tela)).toEqual(['2027-02-10T08:00', '2027-02-12T18:00']);
  });

  it.each([403, 404])('mostra a recusa de acesso %i na releitura', async (status) => {
    await comOPrazo();
    await enviar(tela);
    await aceitar(tela, gravacaoDoPrazo(tela));
    await recusar(tela, leituraDoPrazo(tela), status, 'uniplus.acesso.negado');

    expect(tela.host.querySelector('ing-formulario-do-prazo')).toBeNull();
    expect(tela.host.querySelector('ing-prazo-da-chamada')?.textContent).toContain('Recusa');
  });

  it('ao adiar o fim, devolve o início exatamente como a API o mandou', async () => {
    await comOPrazo();
    await digitar(tela, 'fim', '2027-02-15T18:00');
    await enviar(tela);

    const pedido = gravacaoDoPrazo(tela);
    expect(pedido.request.body).toEqual({
      inicio: PRAZO.inicio,
      fim: '2027-02-15T18:00:59-03:00',
    });
    await aceitar(tela, pedido);
    await tela.responder(rotaDoPrazo(), PRAZO);
  });

  it('altera início e fim antes do prazo e mostra o prazo registrado', async () => {
    await comOPrazo();
    await digitar(tela, 'inicio', '2027-02-11T08:00');
    await digitar(tela, 'fim', '2027-02-15T18:00');
    await enviar(tela);
    const pedido = gravacaoDoPrazo(tela);
    expect(pedido.request.body).toEqual({
      inicio: '2027-02-11T08:00:00-03:00',
      fim: '2027-02-15T18:00:59-03:00',
    });
    await aceitar(tela, pedido);
    await tela.responder(rotaDoPrazo(), {
      ...PRAZO,
      inicio: '2027-02-11T11:00:00+00:00',
      fim: '2027-02-15T21:00:59+00:00',
    });
    expect(tela.texto()).toContain('11/02/2027 às 08:00');
    expect(tela.texto()).toContain('15/02/2027 às 18:00:59');
  });

  it('mostra a recusa de fim anterior ao início e preserva o prazo registrado', async () => {
    await comOPrazo();
    await digitar(tela, 'fim', '2027-02-09T18:00');
    await enviar(tela);
    await recusar(tela, gravacaoDoPrazo(tela), 422, [
      {
        field: 'fim',
        code: 'uniplus.selecao.manifestacao_de_interesse.prazo_com_fim_nao_posterior',
        message: 'O fim deve ser posterior ao início.',
      },
    ]);
    await tela.responder(rotaDoPrazo(), PRAZO);
    expect(erroDoCampo(tela, 'fim')).toContain('O fim deve ser posterior ao início.');
    expect(tela.texto()).toContain('12/02/2027 às 18:00:59');
  });

  it('põe cada recusa no seu campo, junta as do mesmo campo e leva o foco ao aviso', async () => {
    await comOPrazo();
    await enviar(tela);
    await recusar(tela, gravacaoDoPrazo(tela), 422, [
      {
        field: 'inicio',
        code: 'uniplus.selecao.manifestacao_de_interesse.prazo_iniciado_so_pode_ser_adiado',
        message: 'O início não pode mudar.',
      },
      {
        field: 'fim',
        code: 'uniplus.selecao.manifestacao_de_interesse.prazo_iniciado_so_pode_ser_adiado',
        message: 'O fim só pode ser adiado.',
      },
      {
        field: 'fim',
        code: 'uniplus.selecao.manifestacao_de_interesse.prazo_com_fim_nao_posterior',
        message: 'O fim tem de vir depois do início.',
      },
    ]);
    await tela.responder(rotaDoPrazo(), PRAZO);

    expect(erroDoCampo(tela, 'inicio')).toBe('O início não pode mudar.');
    expect(erroDoCampo(tela, 'fim')).toBe(
      'O fim só pode ser adiado. O fim tem de vir depois do início.',
    );
    expect(document.activeElement).toBe(tela.host.querySelector('[data-recusa-geral]'));
  });

  it('mostra no campo da chamada a recusa sobre o número dela', async () => {
    await comOPrazo();
    await enviar(tela);
    await recusar(tela, gravacaoDoPrazo(tela), 422, [
      {
        field: 'numero',
        code: 'uniplus.selecao.manifestacao_de_interesse.chamada_nao_admitida',
        message: 'Essa chamada não existe.',
      },
    ]);
    await tela.responder(rotaDoPrazo(), PRAZO);

    const campo = tela.host.querySelector('input[type="number"]');
    expect(campo?.closest('label')?.textContent).toContain('Essa chamada não existe.');
    expect(document.activeElement).toBe(campo);
  });

  it('leva ao aviso geral a recusa sem campo', async () => {
    await comOPrazo();
    await enviar(tela);
    await recusar(tela, gravacaoDoPrazo(tela), 422, [
      {
        code: 'uniplus.selecao.manifestacao_de_interesse.fase_sem_chamadas',
        message: 'A fase não tem chamadas.',
      },
    ]);
    await tela.responder(rotaDoPrazo(), PRAZO);

    expect(tela.host.querySelector('[data-recusa-geral]')?.textContent).toContain(
      'A fase não tem chamadas.',
    );
  });

  it('na gravação simultânea, mantém o digitado, relê o prazo atual e deixa tentar de novo', async () => {
    await comOPrazo();
    await digitar(tela, 'fim', '2027-02-15T18:00');
    await enviar(tela);
    await recusar(tela, gravacaoDoPrazo(tela), 409, 'uniplus.concorrencia.conflito');
    await tela.responder(rotaDoPrazo(), { ...PRAZO, fim: '2027-02-20T21:00:59+00:00' });

    expect(valoresDoPrazo(tela)).toEqual(['2027-02-10T08:00', '2027-02-15T18:00']);
    expect(tela.texto()).toContain('20/02/2027 às 18:00:59');
    expect(tela.host.querySelector('[data-recusa-geral]')).not.toBeNull();
    await enviar(tela);
    await aceitar(tela, gravacaoDoPrazo(tela));
    await tela.responder(rotaDoPrazo(), PRAZO);
  });

  it('sem resposta do servidor, repete o mesmo envio com a mesma chave', async () => {
    await comOPrazo();
    await enviar(tela);
    const primeiro = gravacaoDoPrazo(tela);
    primeiro.error(new ProgressEvent('error'));
    await tela.propagar();
    await tela.responder(rotaDoPrazo(), PRAZO);
    await tela.clicar('Repetir envio');

    const segundo = gravacaoDoPrazo(tela);
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    await aceitar(tela, segundo);
    await tela.responder(rotaDoPrazo(), PRAZO);
  });

  it('não perde o formulário quando a releitura do prazo falha', async () => {
    await comOPrazo();
    await digitar(tela, 'fim', '2027-02-15T18:00');
    await enviar(tela);
    await recusar(tela, gravacaoDoPrazo(tela), 409, 'uniplus.concorrencia.conflito');
    await recusar(tela, leituraDoPrazo(tela), 500, 'uniplus.internal.unexpected');

    expect(valoresDoPrazo(tela)).toEqual(['2027-02-10T08:00', '2027-02-15T18:00']);
    expect(tela.host.querySelector('ui-falha-de-leitura')).not.toBeNull();
  });
});

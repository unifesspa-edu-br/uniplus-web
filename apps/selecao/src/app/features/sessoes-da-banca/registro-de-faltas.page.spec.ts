import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PERMITIDA, RESUMO_COM_MOTIVO } from './registro-de-presenca.testing';
import {
  BANCA,
  ENDERECO,
  URL_DA_BANCA,
  assentar,
  clicar,
  marcar,
  montar,
  recusar,
  responder,
  responderReleitura,
  sessaoPresencial,
  type Montagem,
} from './sessoes-da-banca.testing';

const DIALOGO = 'dialog[open]';
const BOTAO = 'Registrar falta das pessoas marcadas';
const primeira = sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA });
const segunda = sessaoPresencial({
  id: 's2',
  versaoDaSessao: 3,
  registrarPresenca: PERMITIDA,
  registrarFalta: PERMITIDA,
  participantes: [{ participacaoId: 'x3', convocacaoId: 'v3', numeroInscricao: '20270000789' }],
});

afterEach(() => {
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

async function abrir(): Promise<Montagem> {
  const montagem = await montar();
  await responder(montagem, { sessoes: [primeira, segunda], resumo: RESUMO_COM_MOTIVO });
  await marcar(montagem.tela, '20270000123');
  await marcar(montagem.tela, '20270000789');
  await clicar(montagem.tela, BOTAO);
  return montagem;
}

async function escolher(montagem: Montagem): Promise<void> {
  const campo = document.querySelector<HTMLSelectElement>(`${DIALOGO} select`);
  if (!campo) throw new Error('Motivo ausente.');
  campo.value = 'm1';
  campo.dispatchEvent(new Event('change'));
  await assentar(montagem.tela);
}

function pedido(montagem: Montagem) {
  return montagem.http.expectOne(
    (req) => req.method === 'POST' && req.url === `${URL_DA_BANCA}/chamadas/c1/presencas`,
  );
}

describe('registro de faltas das pessoas marcadas', () => {
  it('envia as pessoas de duas sessões com suas versões', async () => {
    const montagem = await abrir();
    await escolher(montagem);
    await clicar(montagem.tela, 'Registrar 2 faltas', DIALOGO);
    expect(pedido(montagem).request.body).toEqual({
      sessoes: [
        {
          sessaoId: 's1',
          versaoDaSessao: 1,
          registros: [{ participacaoId: 'x1', situacao: 'FALTA', motivoId: 'm1' }],
        },
        {
          sessaoId: 's2',
          versaoDaSessao: 3,
          registros: [{ participacaoId: 'x3', situacao: 'FALTA', motivoId: 'm1' }],
        },
      ],
    });
  });

  it('anuncia o motivo obrigatório e não envia', async () => {
    const montagem = await abrir();
    await clicar(montagem.tela, 'Registrar 2 faltas', DIALOGO);
    const campo = document.querySelector<HTMLSelectElement>(`${DIALOGO} select`);
    expect(
      document.getElementById(campo?.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain('Informe o motivo da falta.');
    expect(document.activeElement).toBe(campo);
    montagem.http.expectNone((req) => req.method === 'POST');
  });

  it('mostra a recusa da segunda sessão somente na pessoa correspondente', async () => {
    const montagem = await abrir();
    await escolher(montagem);
    await clicar(montagem.tela, 'Registrar 2 faltas', DIALOGO);
    recusar(pedido(montagem), 422, {
      errors: [
        {
          field: 'sessoes[1].registros[0].participacaoId',
          code: 'teste',
          message: 'Pessoa recusada.',
        },
      ],
    });
    await assentar(montagem.tela);
    const pessoas = document.querySelectorAll(`${DIALOGO} li`);
    expect(pessoas[0].textContent).not.toContain('Pessoa recusada.');
    expect(pessoas[1].textContent).toContain('Pessoa recusada.');
  });

  it('anuncia e focaliza a recusa da situação da segunda pessoa', async () => {
    const montagem = await abrir();
    await escolher(montagem);
    await clicar(montagem.tela, 'Registrar 2 faltas', DIALOGO);
    recusar(pedido(montagem), 422, {
      errors: [
        {
          field: 'sessoes[1].registros[0].situacao',
          code: 'teste',
          message: 'Situação recusada.',
        },
      ],
    });
    await assentar(montagem.tela);
    const pessoas = document.querySelectorAll(`${DIALOGO} li`);
    expect(pessoas[0].textContent).not.toContain('Situação recusada.');
    expect(pessoas[1].querySelector('[role="alert"]')?.textContent).toContain('Situação recusada.');
    expect(document.activeElement).toBe(pessoas[1]);
  });

  it('mostra uma vez a recusa do motivo', async () => {
    const montagem = await abrir();
    await escolher(montagem);
    await clicar(montagem.tela, 'Registrar 2 faltas', DIALOGO);
    recusar(pedido(montagem), 422, {
      errors: [0, 1].map((i) => ({
        field: `sessoes[${i}].registros[0].motivoId`,
        code: 'teste',
        message: 'Motivo recusado.',
      })),
    });
    await assentar(montagem.tela);
    expect(document.querySelector(DIALOGO)?.textContent?.split('Motivo recusado.')).toHaveLength(2);
  });

  it('fecha, desmarca e relê quando outra pessoa mudou a sessão', async () => {
    const montagem = await abrir();
    await escolher(montagem);
    await clicar(montagem.tela, 'Registrar 2 faltas', DIALOGO);
    recusar(pedido(montagem), 409, {
      code: 'uniplus.selecao.sessao_da_banca.alterada_por_outra_pessoa',
    });
    await assentar(montagem.tela);
    expect(document.querySelector(DIALOGO)).toBeNull();
    expect(montagem.tela.fixture.nativeElement.textContent).toContain(
      'Outra pessoa mudou a sessão',
    );
    await responderReleitura(montagem, { sessoes: [primeira, segunda] });
    expect(document.querySelectorAll('sel-tabela-das-sessoes input:checked')).toHaveLength(0);
  });

  it('repete a resposta incerta com a mesma chave e o mesmo corpo', async () => {
    const montagem = await abrir();
    await escolher(montagem);
    await clicar(montagem.tela, 'Registrar 2 faltas', DIALOGO);
    const primeiro = pedido(montagem);
    primeiro.error(new ProgressEvent('error'));
    await assentar(montagem.tela);
    await clicar(montagem.tela, 'Repetir envio', DIALOGO);
    const repetido = pedido(montagem);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
  });

  it('reabre o pedido incerto depois de desmarcar todas as pessoas', async () => {
    const montagem = await abrir();
    await escolher(montagem);
    await clicar(montagem.tela, 'Registrar 2 faltas', DIALOGO);
    const primeiro = pedido(montagem);
    primeiro.error(new ProgressEvent('error'));
    await assentar(montagem.tela);
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    await marcar(montagem.tela, '20270000123');
    await marcar(montagem.tela, '20270000789');
    expect(document.querySelectorAll('sel-tabela-das-sessoes input:checked')).toHaveLength(0);
    await clicar(montagem.tela, BOTAO);
    expect(document.querySelectorAll(`${DIALOGO} li`)).toHaveLength(2);
    await clicar(montagem.tela, 'Repetir envio', DIALOGO);
    const repetido = pedido(montagem);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
  });

  it('desmarca, avisa a quantidade e devolve o foco à tela ao concluir', async () => {
    const montagem = await abrir();
    const aviso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    await escolher(montagem);
    await clicar(montagem.tela, 'Registrar 2 faltas', DIALOGO);
    pedido(montagem).flush([]);
    await assentar(montagem.tela);
    await responderReleitura(montagem, { sessoes: [primeira, segunda] });
    expect(aviso).toHaveBeenCalledWith('2 faltas registradas');
    expect(document.querySelectorAll('sel-tabela-das-sessoes input:checked')).toHaveLength(0);
    expect(document.activeElement?.tagName).toBe('H1');
  });

  it('oculta o botão de quem não registra', async () => {
    const montagem = await montar(ENDERECO, [{ ...BANCA, podeAgendar: false }]);
    await responder(montagem, { sessoes: [sessaoPresencial()] });
    expect(montagem.tela.fixture.nativeElement.textContent).not.toContain(BOTAO);
  });

  it('associa todos os motivos de indisponibilidade ao botão', async () => {
    const montagem = await montar();
    await responder(montagem, { sessoes: [primeira], resumo: RESUMO_COM_MOTIVO });
    const botao = [...document.querySelectorAll('button')].find(
      (item) => item.textContent?.trim() === BOTAO,
    );
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(
      document.getElementById(botao?.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain('Marque as pessoas que faltaram.');
  });
});

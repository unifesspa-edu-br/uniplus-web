import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ROTA_DA_BANCA_DA_FASE } from '../bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from '../dialogos.testing';
import { ParametrosDaEntrevistaDialogComponent } from './parametros-da-entrevista-dialog.component';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/parametros-da-entrevista`;

const NADA_EM_VIGOR = {
  duracaoEmMinutos: null,
  toleranciaDeAtrasoDaPessoaCandidataEmMinutos: null,
  toleranciaDeAtrasoDaBancaEmMinutos: null,
  antecedenciaMinimaDeAvisoEmHoras: null,
  discussaoGravada: null,
};

const TOLERANCIA_RECUSADA = 'tolerancia_de_atraso_invalida';

describe('ParametrosDaEntrevistaDialogComponent', () => {
  let fixture: ComponentFixture<ParametrosDaEntrevistaDialogComponent>;
  let http: HttpTestingController;
  let atualizar: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    atualizar = vi.fn<() => void>();
    fixture = TestBed.createComponent(ParametrosDaEntrevistaDialogComponent);
    fixture.componentRef.setInput('analise', LOCAL_DA_FASE);
    fixture.componentRef.setInput('nomeDaAnalise', 'Heteroidentificação');
    fixture.componentRef.setInput('atual', NADA_EM_VIGOR);
    fixture.componentRef.setInput('revisao', '"0"');
    fixture.componentInstance.atualizar.subscribe(atualizar);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
  });

  afterEach(() => http.verify());

  const campos = (): HTMLInputElement[] => [
    ...fixture.nativeElement.querySelectorAll('input[type="text"]'),
  ];
  const campo = (): HTMLInputElement => campos()[0];
  const gravacao = (): HTMLInputElement =>
    fixture.nativeElement.querySelector('input[type="checkbox"]');

  async function salvar(...digitados: readonly string[]): Promise<void> {
    digitados.forEach((valor, i) => {
      campos()[i].value = valor;
      campos()[i].dispatchEvent(new Event('input'));
    });
    await clicar(fixture, 'Salvar');
  }

  /** Recusa o envio como a API: cada causa com o campo dela. */
  function recusarCampos(...causas: readonly (readonly [string, string])[]): void {
    const errors = causas.map(([field, sufixo]) => ({
      field,
      code: `uniplus.selecao.cadastro_de_bancas.${sufixo}`,
      message: 'Mensagem da API',
    }));
    const corpo = { type: 'about:blank', title: 'Recusa', status: 422, traceId: '' };
    http.expectOne(ROTA).flush(
      { ...corpo, code: errors[0].code, errors },
      {
        status: 422,
        statusText: 'Recusa',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
  }

  it('abre a gravação marcada para nulo e verdadeiro e desmarcada para falso', async () => {
    expect(gravacao().checked).toBe(true);
    for (const valor of [true, false]) {
      fixture.componentInstance.aberto.set(false);
      await assentar(fixture);
      fixture.componentRef.setInput('atual', { ...NADA_EM_VIGOR, discussaoGravada: valor });
      fixture.componentInstance.aberto.set(true);
      await assentar(fixture);
      expect(gravacao().checked).toBe(valor);
    }
  });

  it('liga a ajuda à caixa e envia a escolha desmarcada', async () => {
    const caixa = gravacao();
    const ajuda = fixture.nativeElement.querySelector(`#${caixa.getAttribute('aria-describedby')}`);
    expect(ajuda.textContent).toContain(
      'A discussão é a sala em que só a banca se reúne. A mudança vale para as discussões que ainda não começaram.',
    );
    expect(textoDe(fixture)).toContain('A entrevista é sempre gravada.');
    caixa.click();
    await salvar('30');
    const pedido = http.expectOne(ROTA);
    expect(pedido.request.body.discussaoGravada).toBe(false);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('mostra a recusa da gravação junto à caixa', async () => {
    await salvar('30');
    recusarCampos(['discussaoGravada', 'gravacao_invalida']);
    await assentar(fixture);
    expect(gravacao().getAttribute('aria-invalid')).toBe('true');
    const ids = gravacao().getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(fixture.nativeElement.querySelector(`#${ids[1]}`).textContent).toContain(
      'Mensagem da API',
    );
  });

  it('descreve cada campo pela explicação dele, junto do erro quando há', async () => {
    const descricao = (input: HTMLInputElement): string =>
      (input.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => fixture.nativeElement.querySelector(`#${id}`)?.textContent?.trim())
        .join(' | ');

    expect(campos().map(descricao)).toEqual([
      expect.stringContaining('Quanto dura cada entrevista'),
      expect.stringContaining('antes de indicar a falta'),
      expect.stringContaining('antes de poder remarcar'),
      expect.stringContaining('inclusive à noite e no fim de semana'),
    ]);
    for (const opcional of campos().slice(1))
      expect(descricao(opcional)).toContain('não há exigência');

    await salvar('');

    expect(descricao(campo())).toContain('cada entrevista, em minutos. | Informe a duração');
  });

  it('grava só a duração, apagando os opcionais, sobre a revisão lida', async () => {
    await salvar('30');

    const pedido = http.expectOne(ROTA);
    expect(pedido.request.headers.get('If-Match')).toBe('"0"');
    expect(pedido.request.body).toEqual({
      duracaoEmMinutos: 30,
      toleranciaDeAtrasoDaPessoaCandidataEmMinutos: null,
      toleranciaDeAtrasoDaBancaEmMinutos: null,
      antecedenciaMinimaDeAvisoEmHoras: null,
      discussaoGravada: true,
    });
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('não envia duração vazia, zero nem com letras', async () => {
    for (const minutos of ['', '0', '30min']) {
      await salvar(minutos);

      expect(textoDe(fixture)).toContain('a partir de 1');
      expect(campo().getAttribute('aria-invalid')).toBe('true');
    }
  });

  it('devolve os opcionais em vigor ao mudar só a duração, aceitando zero', async () => {
    fixture.componentInstance.aberto.set(false);
    await assentar(fixture);
    fixture.componentRef.setInput('atual', {
      duracaoEmMinutos: 30,
      toleranciaDeAtrasoDaPessoaCandidataEmMinutos: 0,
      toleranciaDeAtrasoDaBancaEmMinutos: 15,
      antecedenciaMinimaDeAvisoEmHoras: 24,
      discussaoGravada: true,
    });
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
    await salvar('45');

    const pedido = http.expectOne(ROTA);
    expect(pedido.request.body).toEqual({
      duracaoEmMinutos: 45,
      toleranciaDeAtrasoDaPessoaCandidataEmMinutos: 0,
      toleranciaDeAtrasoDaBancaEmMinutos: 15,
      antecedenciaMinimaDeAvisoEmHoras: 24,
      discussaoGravada: true,
    });
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('não envia tolerância nem antecedência com o que não é número', async () => {
    await salvar('30', '-1', '5,5', 'um dia');

    const invalidos = campos().map((c) => c.getAttribute('aria-invalid'));
    expect(invalidos).toEqual([null, 'true', 'true', 'true']);
    expect(textoDe(fixture)).toContain('Informe a antecedência em horas');
  });

  it('marca a tolerância que a API apontou, e não a outra', async () => {
    await salvar('30', '10', '20', '24');
    recusarCampos(['toleranciaDeAtrasoDaBancaEmMinutos', TOLERANCIA_RECUSADA]);
    await assentar(fixture);

    const invalidos = campos().map((c) => c.getAttribute('aria-invalid'));
    expect(invalidos).toEqual([null, null, 'true', null]);
  });

  it('mostra no campo de cada um as recusas que vêm juntas', async () => {
    await salvar('30', '10', '10', '24');
    recusarCampos(
      ['toleranciaDeAtrasoDaPessoaCandidataEmMinutos', TOLERANCIA_RECUSADA],
      ['antecedenciaMinimaDeAvisoEmHoras', 'antecedencia_minima_de_aviso_invalida'],
    );
    await assentar(fixture);

    const invalidos = campos().map((c) => c.getAttribute('aria-invalid'));
    expect(invalidos).toEqual([null, 'true', null, 'true']);
  });

  it('na resposta incerta, manda conferir a lista sem prometer que repetir confirma', async () => {
    await salvar('45');
    recusar(http.expectOne(ROTA), 503);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('não sabemos se a gravação foi feita');
    expect(textoDe(fixture)).toContain('Repetir envio');
    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('mantém o digitado e diz o que fazer quando o cadastro mudou depois da leitura', async () => {
    await salvar('45');
    recusar(http.expectOne(ROTA), 412, ['uniplus.selecao.cadastro_de_bancas.desatualizado']);
    await assentar(fixture);

    expect(campo().value).toBe('45');
    expect(textoDe(fixture)).toContain('Feche a janela e abra de novo');
    expect(atualizar).toHaveBeenCalledOnce();
  });
});

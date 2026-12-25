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
import { DuracaoDaEntrevistaDialogComponent } from './duracao-da-entrevista-dialog.component';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/parametros-da-entrevista`;

describe('DuracaoDaEntrevistaDialogComponent', () => {
  let fixture: ComponentFixture<DuracaoDaEntrevistaDialogComponent>;
  let http: HttpTestingController;
  let atualizar: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    atualizar = vi.fn<() => void>();
    fixture = TestBed.createComponent(DuracaoDaEntrevistaDialogComponent);
    fixture.componentRef.setInput('analise', LOCAL_DA_FASE);
    fixture.componentRef.setInput('nomeDaAnalise', 'Heteroidentificação');
    fixture.componentRef.setInput('duracaoEmMinutos', null);
    fixture.componentRef.setInput('revisao', '"0"');
    fixture.componentInstance.atualizar.subscribe(atualizar);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
  });

  afterEach(() => http.verify());

  const campo = (): HTMLInputElement => fixture.nativeElement.querySelector('input');

  async function salvar(minutos: string): Promise<void> {
    campo().value = minutos;
    campo().dispatchEvent(new Event('input'));
    await clicar(fixture, 'Salvar');
  }

  it('grava a duração em minutos sobre a revisão lida', async () => {
    await salvar('30');

    const pedido = http.expectOne(ROTA);
    expect(pedido.request.headers.get('If-Match')).toBe('"0"');
    expect(pedido.request.body).toEqual({
      duracaoEmMinutos: 30,
      toleranciaDeAtrasoDaPessoaCandidataEmMinutos: null,
      toleranciaDeAtrasoDaBancaEmMinutos: null,
      antecedenciaMinimaDeAvisoEmHoras: null,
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

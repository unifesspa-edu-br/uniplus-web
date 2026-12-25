import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BANCA_DA_FASE, FASE, PROCESSO } from '../bancas.testing';
import { LISTA, analiseComBancas } from '../cadastro/cadastro-das-bancas.testing';
import {
  assentar,
  clicar,
  escrever,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from '../dialogos.testing';
import { PortariaDialogComponent } from './portaria-dialog.component';
import { ROTA_DAS_PORTARIAS } from './portaria.testing';

describe('PortariaDialogComponent', () => {
  let fixture: ComponentFixture<PortariaDialogComponent>;
  let http: HttpTestingController;
  let atualizar: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    atualizar = vi.fn<() => void>();
    fixture = TestBed.createComponent(PortariaDialogComponent);
    fixture.componentRef.setInput('processoId', PROCESSO);
    fixture.componentRef.setInput('faseIds', [FASE]);
    fixture.componentInstance.atualizar.subscribe(atualizar);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
  });

  afterEach(() => http.verify());

  async function responderAnalises(extra = {}): Promise<void> {
    http.expectOne(LISTA).flush({ analises: [analiseComBancas(extra)] });
    await assentar(fixture);
  }

  const marcar = async (): Promise<void> => {
    fixture.nativeElement.querySelector('input[type="checkbox"]').click();
    await assentar(fixture);
  };

  it('cadastra a portaria com o número, a data e as análises marcadas', async () => {
    await responderAnalises();
    await escrever(fixture, 'Número da portaria', ' 12/2027 ');
    await escrever(fixture, 'Data da portaria', '2026-12-01');
    await marcar();
    await clicar(fixture, 'Cadastrar');

    const pedido = http.expectOne(ROTA_DAS_PORTARIAS);
    expect(pedido.request.body).toEqual({
      numero: '12/2027',
      data: '2026-12-01',
      analises: [BANCA_DA_FASE],
    });
    pedido.flush({ id: 'portaria-1' });
    await assentar(fixture);
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('diz o que falta e não aceita data futura', async () => {
    await responderAnalises();
    await escrever(fixture, 'Data da portaria', '2999-01-01');
    await clicar(fixture, 'Cadastrar');

    expect(textoDe(fixture)).toContain('Informe o número da portaria');
    expect(textoDe(fixture)).toContain('não pode ser futura');
    expect(textoDe(fixture)).toContain('Marque ao menos uma análise.');
  });

  it('marca o número que a API diz repetido e mantém o digitado', async () => {
    await responderAnalises();
    await escrever(fixture, 'Número da portaria', '12/2027');
    await escrever(fixture, 'Data da portaria', '2026-12-01');
    await marcar();
    await clicar(fixture, 'Cadastrar');
    recusar(http.expectOne(ROTA_DAS_PORTARIAS), 422, ['uniplus.selecao.portaria.numero_repetido']);
    await assentar(fixture);

    const numero = fixture.nativeElement.querySelector('input[type="text"]');
    expect(numero.getAttribute('aria-invalid')).toBe('true');
    expect(numero.value).toBe('12/2027');
  });

  it('não oferece a análise que a unidade não pode alterar', async () => {
    await responderAnalises({ podeAlterar: false });

    expect(fixture.nativeElement.querySelector('input[type="checkbox"]')).toBeNull();
    expect(textoDe(fixture)).toContain('Não há análise deste processo');
  });

  it('omite a fase sem permissão de consulta', async () => {
    recusar(http.expectOne(LISTA), 403);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Não há análise deste processo');
  });

  it('não mostra lista incompleta: oferece ler de novo', async () => {
    recusar(http.expectOne(LISTA), 503);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Não foi possível carregar as análises.');
    await clicar(fixture, 'Tentar de novo');
    await responderAnalises();
    expect(fixture.nativeElement.querySelector('input[type="checkbox"]')).not.toBeNull();
  });

  it('sem análise a marcar, leva o foco ao erro das análises', async () => {
    document.body.appendChild(fixture.nativeElement);
    await responderAnalises({ podeAlterar: false });
    await escrever(fixture, 'Número da portaria', '12/2027');
    await escrever(fixture, 'Data da portaria', '2026-12-01');

    await clicar(fixture, 'Cadastrar');

    expect(document.activeElement?.textContent).toContain('Marque ao menos uma análise.');
    fixture.nativeElement.remove();
  });
});

import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import type { PortariaDto } from '@uniplus/shared-data/selecao';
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
import { PORTARIA, ROTA_DAS_PORTARIAS, ROTA_DA_PORTARIA } from './portaria.testing';

const REVISAO = '"revisao-1"';

const DE_OUTRA_UNIDADE = {
  analiseId: 'de-outra-unidade',
  faseId: FASE,
  etapaId: null,
  nome: 'Análise socioeconômica',
};

const COM_DUAS_ANALISES: PortariaDto = {
  ...PORTARIA,
  analises: [{ ...DE_OUTRA_UNIDADE, analiseId: BANCA_DA_FASE }, DE_OUTRA_UNIDADE],
};

describe('PortariaDialogComponent, correção', () => {
  let fixture: ComponentFixture<PortariaDialogComponent>;
  let http: HttpTestingController;
  let atualizar: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    atualizar = vi.fn<() => void>();
  });

  afterEach(() => http.verify());

  async function abrir(portaria: PortariaDto = COM_DUAS_ANALISES): Promise<void> {
    fixture = TestBed.createComponent(PortariaDialogComponent);
    fixture.componentRef.setInput('processoId', PROCESSO);
    fixture.componentRef.setInput('faseIds', [FASE]);
    fixture.componentRef.setInput('portaria', portaria);
    fixture.componentInstance.atualizar.subscribe(atualizar);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
  }

  async function responder(
    portaria: PortariaDto = COM_DUAS_ANALISES,
    cabecalhos: Readonly<Record<string, string>> = { ETag: REVISAO },
  ): Promise<void> {
    http.expectOne(ROTA_DA_PORTARIA).flush({ ...portaria, pessoas: [] }, { headers: cabecalhos });
    http.expectOne(LISTA).flush({ analises: [analiseComBancas()] });
    await assentar(fixture);
  }

  async function abrirLida(portaria: PortariaDto = COM_DUAS_ANALISES): Promise<void> {
    await abrir(portaria);
    await responder(portaria);
  }

  async function salvar(): Promise<TestRequest> {
    await clicar(fixture, 'Salvar');
    return http.expectOne(ROTA_DA_PORTARIA);
  }

  const campo = (tipo: 'text' | 'date'): HTMLInputElement =>
    fixture.nativeElement.querySelector(`input[type="${tipo}"]`);

  it('preenche com os dados atuais e grava sobre a revisão lida', async () => {
    await abrirLida();
    expect(campo('text').value).toBe('12/2027');
    expect(campo('date').value).toBe('2026-12-01');

    await escrever(fixture, 'Número da portaria', '13/2027');
    const pedido = await salvar();
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.headers.get('If-Match')).toBe(REVISAO);
    expect(pedido.request.body).toEqual({
      numero: '13/2027',
      data: '2026-12-01',
      analises: [BANCA_DA_FASE, DE_OUTRA_UNIDADE.analiseId],
    });
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizar).toHaveBeenCalledOnce();
  });

  it('mostra como texto a análise que quem corrige não altera', async () => {
    await abrirLida();

    expect(textoDe(fixture)).toContain('Análises que a sua unidade não altera');
    expect(textoDe(fixture)).toContain('Análise socioeconômica');
    expect(fixture.nativeElement.querySelectorAll('input[type="checkbox"]')).toHaveLength(1);
  });

  it('depois da banca confirmada, deixa número e data só para leitura e diz por quê', async () => {
    await abrirLida({ ...COM_DUAS_ANALISES, numeroEDataPodemMudar: false });

    expect(campo('text').readOnly).toBe(true);
    expect(campo('date').readOnly).toBe(true);
    expect(textoDe(fixture)).toContain('o número e a data não mudam mais');
    expect(campo('text').getAttribute('aria-describedby')).toContain('-aviso');
  });

  it('na portaria sem data, deixa preencher a data mesmo com o número travado', async () => {
    await abrirLida({ ...COM_DUAS_ANALISES, data: null, numeroEDataPodemMudar: false });

    expect(campo('text').readOnly).toBe(true);
    expect(campo('date').readOnly).toBe(false);
    await escrever(fixture, 'Data da portaria', '2026-11-30');
    const pedido = await salvar();
    expect(pedido.request.body.data).toBe('2026-11-30');
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('mostra junto das análises a recusa de retirar uma em uso, sem perder o preenchido', async () => {
    await abrirLida();
    await escrever(fixture, 'Número da portaria', '13/2027');
    recusar(await salvar(), 422, ['uniplus.selecao.portaria.analise_em_uso']);
    await assentar(fixture);

    const grupo = fixture.nativeElement.querySelector('fieldset fieldset');
    expect(grupo.querySelector('.field__error')).not.toBeNull();
    expect(campo('text').value).toBe('13/2027');
  });

  it('quando outra pessoa mudou a portaria, pede para abrir de novo e não troca a revisão', async () => {
    await abrirLida();
    recusar(await salvar(), 412, ['uniplus.selecao.portaria.desatualizada']);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Feche a janela e abra de novo');
    const outra = await salvar();
    expect(outra.request.headers.get('If-Match')).toBe(REVISAO);
    recusar(outra, 412, ['uniplus.selecao.portaria.desatualizada']);
    await assentar(fixture);
  });

  it('repete o envio sem resposta com a mesma chave e a mesma revisão', async () => {
    await abrirLida();
    const primeiro = await salvar();
    primeiro.error(new ProgressEvent('error'));
    await assentar(fixture);

    await clicar(fixture, 'Repetir envio');
    const segundo = http.expectOne(ROTA_DA_PORTARIA);
    const chave = primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN);
    expect(chave).toBeTruthy();
    expect(segundo.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(chave);
    expect(segundo.request.headers.get('If-Match')).toBe(REVISAO);
    expect(segundo.request.body).toEqual(primeiro.request.body);
    segundo.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('sem a revisão na resposta, não oferece salvar e deixa tentar de novo', async () => {
    await abrir();
    await responder(COM_DUAS_ANALISES, {});

    expect(textoDe(fixture)).toContain('Não foi possível carregar a portaria.');
    expect(textoDe(fixture)).not.toContain('Salvar');
    await clicar(fixture, 'Tentar de novo');
    http
      .expectOne(ROTA_DA_PORTARIA)
      .flush({ ...COM_DUAS_ANALISES, pessoas: [] }, { headers: { ETag: REVISAO } });
    await assentar(fixture);
    expect(textoDe(fixture)).toContain('Salvar');
  });

  async function fechar(): Promise<void> {
    fixture.componentInstance.aberto.set(false);
    await assentar(fixture);
  }

  async function reabrirCom(portaria: PortariaDto): Promise<void> {
    fixture.componentRef.setInput('portaria', portaria);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);
  }

  it('retoma o envio com a revisão dele, mesmo depois de ler outra portaria', async () => {
    await abrirLida();
    (await salvar()).error(new ProgressEvent('error'));
    await assentar(fixture);
    await fechar();

    await reabrirCom({ ...COM_DUAS_ANALISES, id: 'outra' });
    http
      .expectOne(`${ROTA_DAS_PORTARIAS}/outra`)
      .flush({ ...COM_DUAS_ANALISES, id: 'outra', pessoas: [] }, { headers: { ETag: '"b"' } });
    http.expectOne(LISTA).flush({ analises: [analiseComBancas()] });
    await assentar(fixture);
    await fechar();

    await reabrirCom(COM_DUAS_ANALISES);
    http.expectOne(LISTA).flush({ analises: [analiseComBancas()] });
    await assentar(fixture);
    await clicar(fixture, 'Repetir envio');
    recusar(http.expectOne(ROTA_DA_PORTARIA), 422, ['uniplus.selecao.portaria.numero_repetido']);
    await assentar(fixture);

    const corrigido = await salvar();
    expect(corrigido.request.headers.get('If-Match')).toBe(REVISAO);
    corrigido.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
  });

  it('descarta as análises que chegam de uma abertura anterior', async () => {
    await abrir();
    const leituraAntiga = http.expectOne(LISTA);
    http.expectOne(ROTA_DA_PORTARIA).flush(COM_DUAS_ANALISES, { headers: { ETag: REVISAO } });
    await fechar();
    await reabrirCom(COM_DUAS_ANALISES);
    await responder();

    leituraAntiga.flush({ analises: [analiseComBancas({ podeAlterar: false })] });
    await assentar(fixture);

    expect(fixture.nativeElement.querySelectorAll('input[type="checkbox"]')).toHaveLength(1);
  });

  it('leva o foco às análises quando nenhuma fica marcada', async () => {
    await abrirLida({ ...COM_DUAS_ANALISES, analises: [COM_DUAS_ANALISES.analises[0]] });
    document.body.appendChild(fixture.nativeElement);
    const caixa: HTMLInputElement = fixture.nativeElement.querySelector('input[type="checkbox"]');
    caixa.click();
    await assentar(fixture);

    await clicar(fixture, 'Salvar');

    expect(document.activeElement).toBe(caixa);
    fixture.nativeElement.remove();
  });
});

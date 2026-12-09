import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { descreverDocumento } from '../hidratacao';
import { AnexoEditalComponent } from './anexo-edital.component';
import {
  abaFalsa,
  DOIS_DOCUMENTOS_CONFIRMADOS as documentos,
  PROCESSO_ID,
  ROTA_DOCUMENTOS,
  URL_LEITURA,
  configurarAnexoEdital,
  nomeAnunciado,
  tick,
} from './anexo-edital.testing';

describe('Escolha entre documentos confirmados', () => {
  let fixture: ComponentFixture<AnexoEditalComponent>;
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;

  beforeEach(async () => {
    await configurarAnexoEdital();
    fixture = TestBed.createComponent(AnexoEditalComponent);
    store = TestBed.inject(ProcessoSeletivoStore);
    controller = TestBed.inject(HttpTestingController);
    store.processoSeletivoId.set(PROCESSO_ID);
    store.documentosParaEscolha.set(documentos);
    fixture.detectChanges();
  });

  afterEach(() => {
    controller.verify();
    vi.restoreAllMocks();
  });

  function botoes(indice: number): HTMLButtonElement[] {
    const host = fixture.nativeElement as HTMLElement;
    return Array.from(
      host.querySelectorAll<HTMLButtonElement>(
        `.ps-doc-escolha li:nth-child(${indice + 1}) button`,
      ),
    );
  }

  it.each([0, 1])('anuncia o texto visível e o resumo do documento %i', (indice) => {
    const [usar, abrir] = botoes(indice);
    const resumo = descreverDocumento(documentos[indice]);
    expect(nomeAnunciado(usar)).toBe(`Usar este documento ${resumo}`);
    expect(nomeAnunciado(abrir)).toBe(`Abrir o documento ${resumo}`);
    expect(nomeAnunciado(usar)).not.toBe(nomeAnunciado(botoes(1 - indice)[0]));
    expect(nomeAnunciado(abrir)).not.toBe(nomeAnunciado(botoes(1 - indice)[1]));
  });

  it('escolhe o documento clicado e fecha a escolha', () => {
    botoes(1)[0].click();
    fixture.detectChanges();
    expect(store.draft().identificacao.uploads[0].documentoAPublicarId).toBe(documentos[1].id);
    expect(store.documentosParaEscolha()).toEqual([]);
    expect((fixture.nativeElement as HTMLElement).querySelector('.ps-doc-escolha')).toBeNull();
  });

  it('pede acesso ao documento clicado e anuncia a abertura', async () => {
    vi.spyOn(window, 'open').mockReturnValue(abaFalsa());
    botoes(1)[1].click();
    fixture.detectChanges();
    const nomeDuranteAbertura = nomeAnunciado(botoes(1)[1]);
    await tick();
    controller
      .expectOne(`${ROTA_DOCUMENTOS}/${documentos[1].id}/acesso`)
      .flush({ url: URL_LEITURA, expiraEm: '2026-08-27T12:05:00Z' });
    await tick();
    expect(nomeDuranteAbertura).toBe(`Abrindo… o documento ${descreverDocumento(documentos[1])}`);
  });
});

import { OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import { ROTULOS_DOS_PASSOS } from '../../processo-seletivo.data';
import { beforeEach, describe, expect, it } from 'vitest';
import { By } from '@angular/platform-browser';
import {
  configurarPagina,
  idsRepetidos,
  montarPagina,
} from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { BasesLegaisDoFada } from './bases-legais-do-fada.service';
import { FadaPassoComponent } from './fada.component';

describe('Identificadores do FADA na página', () => {
  beforeEach(async () => {
    await configurarPagina();
  });

  function paginaDoFada() {
    const montagem = montarPagina();
    const { fixture, store } = montagem;
    store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
    });
    store.patchObjectSection('fada', { aplica: true });
    store.goTo(ROTULOS_DOS_PASSOS.indexOf('Fator de Atenuação'));
    fixture.detectChanges();
    return montagem;
  }

  function verificarDescricoes(pagina: HTMLElement, passo: HTMLElement): void {
    const ids = [...pagina.querySelectorAll('[id]')].map((elemento) => elemento.id);
    const citados = [...passo.querySelectorAll('[aria-describedby]')].flatMap((elemento) =>
      (elemento.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean),
    );
    expect(citados).toContain(IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
    for (const id of citados) expect(ids.filter((existente) => existente === id)).toHaveLength(1);
  }

  it('mantém IDs únicos e resolve as descrições durante gravação', () => {
    const { fixture, store } = paginaDoFada();
    store.salvando.set(true);
    fixture.detectChanges();
    const pagina = fixture.nativeElement as HTMLElement;
    const passo = pagina.querySelector('sel-step-fada') as HTMLElement;
    expect(passo).not.toBeNull();
    expect(idsRepetidos(pagina)).toEqual([]);
    verificarDescricoes(pagina, passo);
  });
  function verificarCatalogos(pagina: HTMLElement): void {
    for (const [id, seletor] of [
      ['f-fada-regras-carregando', '#f-fada-regra'],
      ['f-fada-bases-legais-carregando', '#f-fada-base-legal'],
    ]) {
      expect(pagina.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
      expect(pagina.querySelector(`${seletor}[aria-describedby~="${id}"]`)).not.toBeNull();
    }
  }

  it('resolve as descrições dos catálogos carregando', () => {
    const { fixture } = paginaDoFada();
    const injector = fixture.debugElement.query(By.directive(FadaPassoComponent)).injector;
    injector.get(CatalogosDeClassificacao).fada.carregando.set(true);
    injector.get(BasesLegaisDoFada).carregando.set(true);
    fixture.detectChanges();
    const pagina = fixture.nativeElement as HTMLElement;
    expect(idsRepetidos(pagina)).toEqual([]);
    verificarCatalogos(pagina);
  });
});

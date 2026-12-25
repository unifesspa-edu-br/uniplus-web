import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { composicao, designacao, PRESIDENCIA, ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import { abrirBanca, assentar, clicar, provedoresDaBanca, recusar } from './dialogos.testing';
import { IncluirIntegranteDialogComponent } from './incluir-integrante-dialog.component';
import { portariasDaAnaliseDeTeste } from './portaria/portaria.testing';

let tela: ComponentFixture<unknown>;

beforeEach(() =>
  TestBed.configureTestingModule({
    providers: provedoresDaBanca(
      () => [PERMISSAO.selecao.bancasDesignar],
      [portariasDaAnaliseDeTeste],
    ),
  }),
);

afterEach(() => (tela.nativeElement as HTMLElement).remove());

/** Abre a janela de inclusão a partir do botão dela e devolve a releitura que ela pede. */
async function relerComAJanelaAberta(http: HttpTestingController) {
  const fixture = await abrirBanca(
    http,
    composicao([designacao({ designacaoId: 'a', ...PRESIDENCIA })]),
  );
  tela = fixture;
  document.body.appendChild(fixture.nativeElement as HTMLElement);
  await clicar(fixture, 'Incluir integrante');
  const janela = fixture.debugElement.query(By.directive(IncluirIntegranteDialogComponent));
  (janela.componentInstance as IncluirIntegranteDialogComponent).atualizar.emit();
  return http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`);
}

it.each([403, 404])(
  'fechada a janela depois de um %i na releitura, o foco vai ao título da banca',
  async (status) => {
    const releitura = await relerComAJanelaAberta(TestBed.inject(HttpTestingController));
    recusar(releitura, status, ['uniplus.autorizacao.permissao_negada']);
    await assentar(tela);

    await clicar(tela, 'Cancelar');
    await assentar(tela);

    expect(document.activeElement?.textContent).toContain('Banca A');
  },
);

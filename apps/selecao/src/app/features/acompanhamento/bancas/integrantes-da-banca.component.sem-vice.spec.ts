import { TestBed } from '@angular/core/testing';
import type { DesignacaoDaComposicaoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { BANCA_COM_SUPLENTES, composicao } from './bancas.testing';
import { IntegrantesDaBancaComponent } from './integrantes-da-banca.component';

const SEM_AS_DUAS =
  'Esta banca está sem presidência e sem vice. Enquanto for assim, ninguém pode passar a outra pessoa o trabalho de quem sair.';

const semQuem = (...ids: readonly string[]) =>
  BANCA_COM_SUPLENTES.filter((item) => !ids.includes(item.designacaoId));

function abrir(designacoes: readonly DesignacaoDaComposicaoDto[]): HTMLElement {
  const fixture = TestBed.createComponent(IntegrantesDaBancaComponent);
  fixture.componentRef.setInput('idBase', 'banca');
  fixture.componentRef.setInput('nomeDaBanca', 'Banca A');
  fixture.componentRef.setInput('composicao', composicao(designacoes));
  fixture.componentRef.setInput('podeDesignar', true);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const avisos = (tela: HTMLElement) =>
  tela
    .querySelector('.integrantes__avisos[role="status"]')
    ?.textContent?.replace(/\s+/g, ' ')
    .trim();

describe('IntegrantesDaBancaComponent — presidência e vice ausentes', () => {
  it('sem presidência e sem vice, avisa na região de anúncio e não impede os registros', () => {
    const tela = abrir(semQuem('marlene', 'diogo'));

    expect(avisos(tela)).toBe(`i ${SEM_AS_DUAS}`);
    const registrar = Array.from(tela.querySelectorAll('button')).filter((botao) =>
      /Incluir integrante|Registrar substituição/.test(botao.textContent ?? ''),
    );
    expect(registrar.map((botao) => botao.getAttribute('aria-disabled'))).toEqual([null, null]);
  });

  it('sem presidência e com vice, não avisa nada', () => {
    const tela = abrir(semQuem('marlene'));

    expect(avisos(tela)).toBe('');
  });
});

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PageHeaderComponent } from '@uniplus/shared-ui/components';

import type { AvisoDeVinculoComponent } from './aviso-de-vinculo.component';
import { guardarOFocoSemOEnvio } from './foco-sem-o-envio';
import { VerificacaoDeVinculo } from './verificacao-de-vinculo';

const titulo = { focar: vi.fn() };
const aviso = { focar: vi.fn() };
const recusa = signal<string | null>(null);

@Component({
  selector: 'ptl-pagina-de-teste',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (aceitaEnvio() !== false) {
      <button type="button" id="enviar">Enviar</button>
    }
    <button type="button" id="anexar" [disabled]="aceitaEnvio() === false">Anexar</button>
    <button type="button" id="voltar">Voltar</button>
  `,
})
class PaginaDeTesteComponent {
  readonly aceitaEnvio = signal<boolean | undefined>(true);

  constructor() {
    guardarOFocoSemOEnvio(
      this.aceitaEnvio,
      signal(titulo as unknown as PageHeaderComponent),
      signal(aviso as unknown as AvisoDeVinculoComponent),
    );
  }
}

describe('o foco quando o envio deixa de ser aceito', () => {
  let fixture: ComponentFixture<PaginaDeTesteComponent>;

  beforeEach(async () => {
    titulo.focar.mockReset();
    aviso.focar.mockReset();
    recusa.set(null);
    TestBed.configureTestingModule({
      providers: [{ provide: VerificacaoDeVinculo, useValue: { recusa } }],
    });
    fixture = TestBed.createComponent(PaginaDeTesteComponent);
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
  });

  afterEach(() => fixture.nativeElement.remove());

  const encerrarOEnvioComOFocoEm = async (id: string | null): Promise<void> => {
    if (id) (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`#${id}`)?.focus();
    fixture.componentInstance.aceitaEnvio.set(false);
    await fixture.whenStable();
  };

  it.each(['enviar', 'anexar'])('no botão «%s», que sai de uso, vai ao título', async (id) => {
    await encerrarOEnvioComOFocoEm(id);

    expect(titulo.focar).toHaveBeenCalledOnce();
    expect(aviso.focar).not.toHaveBeenCalled();
  });

  it('com o envio recusado pelo vínculo, vai ao aviso do vínculo', async () => {
    recusa.set('Há um vínculo ativo.');

    await encerrarOEnvioComOFocoEm('enviar');

    expect(aviso.focar).toHaveBeenCalledOnce();
    expect(titulo.focar).not.toHaveBeenCalled();
  });

  it.each(['voltar', null])('não é levado a outro lugar quando está em %s', async (id) => {
    await encerrarOEnvioComOFocoEm(id);

    expect(titulo.focar).not.toHaveBeenCalled();
    expect(aviso.focar).not.toHaveBeenCalled();
  });
});

import { Component, Injector, inject, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { FileUploadComponent } from '../file-upload/file-upload';
import { levarOFocoARecusa } from './foco-da-recusa';

@Component({
  imports: [FileUploadComponent],
  template: `
    <div id="corpo-da-recusa">
      @if (aviso()) {
        <div data-recusa-geral tabindex="-1">Recusa</div>
      }
      @if (campoAntes()) {
        <input aria-invalid="true" />
      }
      <ui-file-upload
        fieldLabel="Arquivo"
        [mensagemExterna]="erroDoArquivo()"
        [ocultarZonaComArquivo]="true"
        [selectedFile]="arquivo()"
      />
      @if (!campoAntes()) {
        <input aria-invalid="true" />
      }
    </div>
  `,
})
class DialogoDeTeste {
  private readonly injector = inject(Injector);
  readonly aviso = signal(false);
  readonly campoAntes = signal(false);
  readonly erroDoArquivo = signal<string | null>(null);
  readonly arquivo = signal<File | null>(null);

  focarRecusa(): void {
    levarOFocoARecusa(this.injector, 'corpo-da-recusa');
  }
}

describe('levarOFocoARecusa', () => {
  let fixture: ComponentFixture<DialogoDeTeste>;
  let corpo: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(DialogoDeTeste);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    corpo = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => {
    fixture.destroy();
    corpo.remove();
  });

  function focar(): void {
    fixture.componentInstance.focarRecusa();
    fixture.detectChanges();
    TestBed.tick();
  }

  it('com a tela já fechada, não lança erro nem muda o foco', () => {
    const fora = document.body.appendChild(document.createElement('button'));
    onTestFinished(() => fora.remove());
    fora.focus();
    fixture.destroy();

    expect(() => focar()).not.toThrow();

    expect(document.activeElement).toBe(fora);
  });

  it('foca o campo comum recusado', () => {
    focar();
    expect(document.activeElement).toBe(corpo.querySelector('input[aria-invalid="true"]'));
  });

  it('foca o aviso geral quando ele aparece primeiro', () => {
    fixture.componentInstance.aviso.set(true);
    focar();
    expect(document.activeElement).toBe(corpo.querySelector('[data-recusa-geral]'));
  });

  it('foca a zona de arquivo quando é o primeiro campo recusado', () => {
    fixture.componentInstance.erroDoArquivo.set('Escolha um arquivo.');
    focar();
    expect(document.activeElement).toBe(corpo.querySelector('.uni-uploader__drop'));
  });

  it('foca o campo comum quando aparece antes do arquivo recusado', () => {
    fixture.componentInstance.campoAntes.set(true);
    fixture.componentInstance.erroDoArquivo.set('Escolha um arquivo.');
    focar();
    expect(document.activeElement).toBe(corpo.querySelector('input[aria-invalid="true"]'));
  });

  it('foca a remoção quando a zona de arquivo está oculta', () => {
    fixture.componentInstance.erroDoArquivo.set('Troque o arquivo.');
    fixture.componentInstance.arquivo.set(new File(['conteúdo'], 'termo.pdf'));
    focar();
    expect(document.activeElement).toBe(
      corpo.querySelector('button[aria-label="Remover arquivo"]'),
    );
  });
});

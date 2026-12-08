import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  DocumentosEAtosDoProcessoApi,
  PublicacaoDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { beforeEach, expect, it } from 'vitest';
import { AnexosDoEdital } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import { LeituraDosAnexosDaVersaoVigente } from './leitura-dos-anexos-da-versao-vigente';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { ArquivosDaRetificacaoComponent } from './arquivos-da-retificacao.component';

beforeEach(() => {
  TestBed.configureTestingModule({
    imports: [ArquivosDaRetificacaoComponent],
    providers: [
      provideHttpClient(),
      ArquivosDaRetificacao,
      AnexosDoEdital,
      LeituraDosAnexosDaVersaoVigente,
      {
        provide: PublicacaoDoProcessoApi,
        useValue: { obterSnapshotVigente: () => of({ ok: true, data: { atoId: 'ato' } }) },
      },
      {
        provide: DocumentosEAtosDoProcessoApi,
        useValue: {
          listarAtosDoProcesso: () => of({ ok: true, data: [{ id: 'ato', anexos: [] }] }),
        },
      },
    ],
  });
});

it('mostra o nome do arquivo confirmado como será baixado', async () => {
  const tela = TestBed.createComponent(ArquivosDaRetificacaoComponent);
  tela.componentRef.setInput('processoSeletivoId', 'processo');
  tela.detectChanges();
  await tela.whenStable();
  const arquivos = TestBed.inject(ArquivosDaRetificacao);
  await arquivos.lerAnexosDaVersaoVigente('processo');
  arquivos.formulario.controls.escolha.setValue('alterar');
  arquivos.novos.arquivos.set([
    {
      id: 'novo',
      nome: 'Edital complementar',
      nomeArquivo: 'anexo.pdf',
      progress: 100,
      fase: 'confirmado',
      documentoAPublicarId: 'documento',
    },
  ]);
  tela.detectChanges();
  expect(tela.nativeElement.textContent).toContain('Baixado como “Edital complementar.pdf”');
});

it('mostra a confirmação pendente no nível da lista', async () => {
  const tela = TestBed.createComponent(ArquivosDaRetificacaoComponent);
  tela.componentRef.setInput('processoSeletivoId', 'processo');
  tela.detectChanges();
  await tela.whenStable();
  const arquivos = TestBed.inject(ArquivosDaRetificacao);
  await arquivos.lerAnexosDaVersaoVigente('processo');
  arquivos.formulario.controls.escolha.setValue('alterar');
  arquivos.novos.arquivos.set([
    { id: 'novo', nome: 'Anexo', nomeArquivo: 'anexo.pdf', progress: 0, fase: 'iniciando' },
  ]);
  tela.detectChanges();
  expect(tela.nativeElement.querySelector('#retificacao-anexos-faltas').textContent).toContain(
    'Aguarde a confirmação do envio do anexo.',
  );
});

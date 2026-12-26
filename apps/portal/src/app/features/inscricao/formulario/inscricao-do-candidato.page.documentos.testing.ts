import { signal, type WritableSignal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { SignedUploadClient, type ProblemValidationError } from '@uniplus/shared-core/http';
import { InscricoesApi } from '@uniplus/shared-data/selecao';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import type { AlteracoesDosArquivos, ArquivoEnviado } from '@uniplus/shared-inscricao/formulario';
import { errorResult, mockProblemDetails, passarOTempo } from '@uniplus/shared-testing';

import type { EnvioDeDocumentosDoProcesso } from './envio-com-descarte';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';

export const CAUSA_DA_EXIGENCIA: ProblemValidationError = {
  field: 'exigenciaId',
  code: 'uniplus.validacao.inexistente',
  message: 'A exigência informada não existe.',
};
export const CAUSA_DO_TAMANHO: ProblemValidationError = {
  field: 'tamanhoBytes',
  code: 'uniplus.validacao.fora_do_limite',
  message: 'O arquivo excede o tamanho permitido.',
};

/** O envio real de documentos na página, com a API que recusa o início do envio com as causas dadas. */
export function recusarOInicioDoEnvio(...causas: ProblemValidationError[]): void {
  const recusa = errorResult(
    mockProblemDetails({ status: 422, title: 'Dados inválidos', errors: causas }),
  );
  TestBed.configureTestingModule({
    providers: [
      EnvioDeDocumentosDaInscricao,
      { provide: InscricoesApi, useValue: { iniciarEnvioDeDocumento: () => of(recusa) } },
      { provide: SignedUploadClient, useValue: { enviar: vi.fn() } },
    ],
  });
}

/** Solta um PDF na zona de envio do documento e espera a tela reagir. */
export async function escolherUmPdf(fixture: ComponentFixture<unknown>): Promise<void> {
  const zona = fixture.debugElement.query(By.directive(FileUploadComponent));
  zona.componentInstance.onDrop([
    new File(['%PDF-1.7'], 'historico.pdf', { type: 'application/pdf' }),
  ]);
  await passarOTempo(0);
  fixture.detectChanges();
}

/** O alerta e o campo de arquivo do primeiro documento da seção. */
export function alertaECampoDoDocumento(secao: HTMLElement): {
  readonly alerta: HTMLElement | null;
  readonly campo: HTMLInputElement | null;
} {
  const documento = secao.querySelector('insc-envio-do-documento') as HTMLElement;
  return {
    alerta: documento.querySelector<HTMLElement>('[role="alert"]'),
    campo: documento.querySelector<HTMLInputElement>('input[type="file"]'),
  };
}

/** O que o teste da página controla do envio. */
type ControladoNoEnvio = Pick<
  EnvioDeDocumentosDoProcesso,
  'mudancas' | 'ocupado' | 'remover' | 'descartarAlteracoes'
>;

/** O envio sem arquivo algum, com o que o teste controla dele. */
export function envioSimulado(controlado: ControladoNoEnvio): EnvioDeDocumentosDoProcesso {
  const alteracoes = signal<AlteracoesDosArquivos>(new Map());
  return {
    ...controlado,
    arquivos: signal<readonly ArquivoEnviado[]>([]),
    nomesEscolhidos: signal<ReadonlyMap<string, string>>(new Map()),
    alteracoes,
    oQueSeEnvia: 'a inscrição',
    enviar: vi.fn(),
    baixar: vi.fn(),
    esquecerOQueFoiEnviado: vi.fn(),
    remover: registrandoARetirada(controlado.remover, alteracoes),
  };
}

function registrandoARetirada(
  remover: EnvioDeDocumentosDoProcesso['remover'],
  alteracoes: WritableSignal<AlteracoesDosArquivos>,
): EnvioDeDocumentosDoProcesso['remover'] {
  return async (id) => {
    const desfecho = await remover(id);
    if (desfecho.ok) alteracoes.update((atual) => new Map(atual).set(id, { tipo: 'RETIRADO' }));
    return desfecho;
  };
}

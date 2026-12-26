import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { avancarAteAConsultaDaVerificacao } from '@uniplus/shared-testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { documentoConfirmado } from '../wizard/shared/anexo-edital/anexo-edital.testing';
import { documentoEmVerificacao } from '../wizard/shared/verificacao.testing';
import {
  DOCUMENTO_PRINCIPAL,
  item,
  PRINCIPAL,
  problema,
  ROTA_DOCUMENTOS_DA_FASE,
  TelaDePublicarDocumento,
  tick,
} from './publicar-documento.component.testing';

describe('PublicarDocumentoComponent — recusa na conferência do arquivo da fase', () => {
  afterEach(() => vi.useRealTimers());

  it.each([403, 404])(
    'mostra a recusa %s no arquivo e encerra a consulta sem navegar',
    async (status) => {
      const navegar = vi.fn();
      TestBed.configureTestingModule({
        providers: [
          { provide: AuthService, useValue: {} },
          {
            provide: Router,
            useValue: { navigate: navegar, url: '/publicacoes', currentNavigation: () => null },
          },
        ],
      });
      const tela = new TelaDePublicarDocumento([authErrorInterceptor, apiResultInterceptor]);
      await tela.abrir({
        tipo: 'previsto',
        item: item(),
        faseId: 'fase-1',
        politica: null,
        corrigido: null,
      });
      const entrada = tela.host.querySelector<HTMLInputElement>(`input[type="file"]${PRINCIPAL}`);
      if (entrada === null) throw new Error('Campo de arquivo ausente.');
      Object.defineProperty(entrada, 'files', {
        value: [new File([new Uint8Array(2048).fill(37)], 'aviso.pdf')],
      });
      entrada.dispatchEvent(new Event('change'));
      await tick();
      const urlUpload = `http://localhost:9000/uniplus-selecao/atos/${DOCUMENTO_PRINCIPAL}?X-Amz-Signature=a`;
      tela.controller.expectOne(ROTA_DOCUMENTOS_DA_FASE).flush(
        {
          documentoAPublicarId: DOCUMENTO_PRINCIPAL,
          urlUpload,
          contentTypeExigido: 'application/pdf',
          expiraEm: new Date(Date.now() + 900_000).toISOString(),
        },
        { status: 201, statusText: 'Created' },
      );
      await tick();
      tela.controller.expectOne(urlUpload).flush(null, { headers: { ETag: 'etag-do-arquivo' } });
      await tick();
      vi.useFakeTimers();
      const documento = documentoConfirmado(
        DOCUMENTO_PRINCIPAL,
        'a'.repeat(64),
        '2026-08-20T12:05:00Z',
      );
      tela.controller
        .expectOne(`${ROTA_DOCUMENTOS_DA_FASE}/${DOCUMENTO_PRINCIPAL}/confirmacao`)
        .flush(documentoEmVerificacao(documento));
      await avancarAteAConsultaDaVerificacao();
      const recusa = problema(
        status,
        'uniplus.teste.recusa',
        'Não foi possível consultar o arquivo.',
      );
      tela.controller.expectOne(ROTA_DOCUMENTOS_DA_FASE).flush(recusa.body, recusa.opts);
      await vi.advanceTimersByTimeAsync(5000);
      TestBed.tick();
      tela.fixture.detectChanges();

      const arquivo = tela.host.querySelector(
        '[aria-labelledby="pub-principal-titulo"] .uni-uploader__item',
      );
      expect(arquivo?.textContent).toContain('aviso.pdf');
      expect(arquivo?.textContent).toContain('Não foi possível consultar o arquivo.');
      tela.controller.expectNone(ROTA_DOCUMENTOS_DA_FASE);
      expect(navegar).not.toHaveBeenCalled();
      tela.controller.verify();
    },
  );
});

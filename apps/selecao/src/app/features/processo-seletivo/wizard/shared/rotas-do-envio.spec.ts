import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import {
  FinalidadeDoDocumentoCodigo,
  type DocumentosEAtosDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { RotasDosDocumentosAPublicar } from './anexos-do-edital/envio-do-anexo.service';

describe('RotasDosDocumentosAPublicar', () => {
  it('consulta a situação pela lista do processo e da finalidade', async () => {
    const resposta = apiOk([], 200, new HttpHeaders());
    const listarDocumentosAPublicar = vi.fn(() => of(resposta));
    const api = { listarDocumentosAPublicar } as unknown as DocumentosEAtosDoProcessoApi;
    const finalidade = FinalidadeDoDocumentoCodigo.DOCUMENTO_DE_ATO;

    const consulta = new RotasDosDocumentosAPublicar(api, 'processo', finalidade);

    await expect(consulta.consultarSituacao()).resolves.toBe(resposta);
    expect(listarDocumentosAPublicar).toHaveBeenCalledWith('processo', finalidade);
  });
});

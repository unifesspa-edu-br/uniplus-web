import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { apiResultInterceptor, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import {
  VocabulariosDeConfiguracaoApi,
  type VocabulariosDeConfiguracao,
} from './vocabularios-de-configuracao.api';
import { CONFIGURACAO_BASE_PATH } from './tokens';
import type { TipoRestricaoValorCodigo } from './schema';
import { ITENS_DE_VOCABULARIO } from './vocabularios-de-configuracao.testing';

const vocabularios: ReadonlyArray<readonly [keyof VocabulariosDeConfiguracao, string]> = [
  ['tipos-do-dado', 'tipo-do-dado'],
  ['quantidades-de-valores', 'quantidade-de-valores'],
  ['origens-dado', 'origem-dado'],
  ['fontes-valores-dado', 'fonte-valores-dado'],
  ['formatos-texto', 'formato-texto'],
  ['tipos-campo', 'tipo-campo'],
  ['escopos-dado', 'escopo-dado'],
  ['componentes-de-exibicao', 'componente-de-exibicao'],
  ['hipoteses-legais-tratamento', 'hipotese-legal-tratamento'],
  ['abrangencias-dia-nao-util', 'codigo-abrangencia-dia-nao-util'],
  ['acoes-quando-indeferido', 'codigo-acao-quando-indeferido'],
  ['composicoes-vagas', 'codigo-composicao-vagas'],
  ['formas-aceite', 'codigo-forma-aceite'],
  ['formatos-pedagogicos', 'codigo-formato-pedagogico'],
  ['naturezas-legais', 'codigo-natureza-legal'],
  ['origens-data-fase', 'codigo-origem-data-fase'],
  ['regras-remanejamento', 'codigo-regra-remanejamento'],
  ['tipos-local-oferta', 'codigo-tipo-local-oferta'],
  ['programas-oferta', 'codigo-programa-de-oferta'],
  ['regimes-funcionamento', 'codigo-regime-de-funcionamento'],
  ['regimes-turno', 'codigo-regime-de-turno'],
  ['turnos-oferta', 'codigo-turno-oferta'],
];

const itensDeRestricao = [
  { codigo: 'FAIXA_NUMERICA' satisfies `${TipoRestricaoValorCodigo}`, rotulo: 'Faixa de valores' },
];

function prepararConsulta() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: CONFIGURACAO_BASE_PATH, useValue: 'http://localhost:5000' },
    ],
  });
  return {
    api: TestBed.inject(VocabulariosDeConfiguracaoApi),
    http: TestBed.inject(HttpTestingController),
  };
}

describe('VocabulariosDeConfiguracaoApi', () => {
  it.each(vocabularios)('consulta %s com a mídia do contrato', async (caminho, mime) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: 'http://localhost:5000' },
      ],
    });
    const resposta = firstValueFrom(TestBed.inject(VocabulariosDeConfiguracaoApi).listar(caminho));
    const http = TestBed.inject(HttpTestingController);
    const req = http.expectOne(`http://localhost:5000/api/configuracao/vocabularios/${caminho}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept(mime, 1));
    req.flush(ITENS_DE_VOCABULARIO);
    const resultado = await resposta;
    expect(resultado.ok && resultado.data).toEqual(ITENS_DE_VOCABULARIO);
    http.verify();
  });

  it('consulta os tipos de restrição do tipo de campo com o parâmetro e a mídia do contrato', async () => {
    const { api, http } = prepararConsulta();
    const resposta = firstValueFrom(api.listarTiposDeRestricaoValor('NUMERO'));
    const req = http.expectOne(
      'http://localhost:5000/api/configuracao/vocabularios/tipos-restricao-valor?tipoDeCampo=NUMERO',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('tipo-restricao-valor', 1),
    );
    req.flush(itensDeRestricao);
    const resultado = await resposta;
    expect(resultado.ok && resultado.data).toEqual(itensDeRestricao);
    http.verify();
  });
});

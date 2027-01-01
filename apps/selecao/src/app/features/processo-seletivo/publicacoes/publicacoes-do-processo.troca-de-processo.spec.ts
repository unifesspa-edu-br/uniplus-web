import { convertToParamMap, type ParamMap } from '@angular/router';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import {
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CAMPOS,
  ERRO_503,
  FASES,
  PROCESSO_ID,
  PaginaDePublicacoes,
  ROTA_ATOS,
  ROTA_CAMPOS,
  ROTA_FASES,
  ROTA_PROCESSO,
  ROTA_TIPOS,
  previstos,
} from './publicacoes-do-processo.page.testing';

const OUTRO_PROCESSO = '01960000-0000-7000-0000-0000000005ee';
const ROTA_DO_OUTRO = ROTA_PROCESSO.replace(PROCESSO_ID, OUTRO_PROCESSO);
const ROTA_ATOS_DO_OUTRO = `${ROTA_DO_OUTRO}/atos`;

describe('PublicacoesDoProcessoPage — troca do processo durante a tentativa', () => {
  let pagina: PaginaDePublicacoes;
  const paramMap = new Subject<ParamMap>();

  const situacao = (): string =>
    pagina.host.querySelector('ui-situacao-da-nova-tentativa')?.textContent?.trim() ?? '';

  async function avancar(): Promise<void> {
    pagina.fixture.detectChanges();
    await passarOTempo(0);
    pagina.fixture.detectChanges();
  }

  beforeEach(() => {
    ligarRelogioControlado();
    pagina = new PaginaDePublicacoes(undefined, paramMap);
  });

  afterEach(() => {
    try {
      for (const req of pagina.controller.match(() => true).filter((r) => !r.cancelled)) {
        req.flush(null, ERRO_503);
      }
      pagina.controller.verify();
    } finally {
      vi.useRealTimers();
    }
  });

  it('a primeira falha do processo novo não é anunciada como nova tentativa repetida', async () => {
    pagina.iniciar();
    paramMap.next(convertToParamMap({ id: PROCESSO_ID }));
    pagina.falharProcesso();
    pagina.controller.expectOne(ROTA_ATOS).flush([]);
    pagina.responderTipos();
    await avancar();

    pagina.botaoDe('Tentar novamente')?.click();
    const tentativaDoAntigo = pagina.controller.expectOne(ROTA_PROCESSO);
    await avancar();

    paramMap.next(convertToParamMap({ id: OUTRO_PROCESSO }));
    await avancar();
    if (!tentativaDoAntigo.cancelled) tentativaDoAntigo.flush(null, ERRO_503);
    pagina.controller.expectOne(ROTA_DO_OUTRO).flush(null, ERRO_503);
    pagina.controller.expectOne(ROTA_ATOS_DO_OUTRO).flush([]);
    pagina.controller.expectOne((r) => r.url === ROTA_TIPOS).flush([]);
    await avancar();

    expect(pagina.host.textContent).not.toContain('também falhou');
    expect(situacao()).toBe('');

    pagina.botaoDe('Tentar novamente')?.click();
    const novaTentativa = pagina.controller.expectOne(ROTA_DO_OUTRO);
    await avancar();
    expect(situacao()).toContain('Tentando novamente');
    novaTentativa.flush({
      id: OUTRO_PROCESSO,
      nome: 'Processo novo',
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: 'Publicado',
      },
    } as ProcessoSeletivoDto);
    await avancar();
    pagina.controller.expectOne(`${ROTA_DO_OUTRO}/produtos-previstos`).flush(previstos());
    pagina.controller.expectOne(ROTA_CAMPOS).flush(CAMPOS);
    pagina.controller.expectOne((r) => r.url === ROTA_FASES).flush(FASES);
    await avancar();
    expect(pagina.host.textContent).toContain('Processo novo');
    expect(situacao()).toBe('');
  });
});

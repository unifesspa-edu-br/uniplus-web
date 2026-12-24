import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService, MotivoDoAcessoNegadoService } from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PaginaDePublicacoes, recusaDaApi } from './publicacoes-do-processo.page.testing';
import {
  TelaDePublicarDocumento,
  DOCUMENTO_PRINCIPAL,
  PRINCIPAL,
} from './publicar-documento.component.testing';

/** Na ordem da aplicação: a reação à recusa fica por fora de quem embrulha a resposta. */
const INTERCEPTORES_DA_APLICACAO = [authErrorInterceptor, apiResultInterceptor];
const MOTIVO = 'Quem tem inscrição no processo seletivo não atua nele.';
const IMPEDIDO = recusaDaApi(403, 'uniplus.auth.impedido_por_inscricao_no_processo', MOTIVO);

function vigiarNavegacao() {
  return vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
}

function motivoRegistrado(): string | null {
  return TestBed.inject(MotivoDoAcessoNegadoService).motivo();
}

describe('Publicações do processo — recusa por impedimento leva ao acesso negado', () => {
  beforeEach(() => {
    TestBed.overrideProvider(AuthService, { useValue: {} });
  });

  it.each([
    ['dos itens previstos', { itens: IMPEDIDO }],
    ['dos atos', { atos: IMPEDIDO }],
  ])('na leitura %s, registra o motivo da API e navega', async (_leitura, recusas) => {
    const pagina = new PaginaDePublicacoes(INTERCEPTORES_DA_APLICACAO);
    const navegar = vigiarNavegacao();

    await pagina.abrirComRecusa(recusas);

    expect(motivoRegistrado()).toBe(MOTIVO);
    expect(navegar).toHaveBeenCalledWith(['/acesso-negado']);
    pagina.controller.verify();
  });

  it('ao publicar, registra o motivo da API e navega', async () => {
    const tela = new TelaDePublicarDocumento(INTERCEPTORES_DA_APLICACAO);
    const navegar = vigiarNavegacao();
    await tela.abrir({ tipo: 'avulso' });
    tela.preencher({ tipoAtoCodigo: 'AVISO', assinante: 'Pró-reitoria de Ensino' });
    await tela.enviar(PRINCIPAL, 'aviso.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');

    await tela.publicarERecusar(IMPEDIDO);

    expect(motivoRegistrado()).toBe(MOTIVO);
    expect(navegar).toHaveBeenCalledWith(['/acesso-negado']);
    tela.controller.verify();
  });
});

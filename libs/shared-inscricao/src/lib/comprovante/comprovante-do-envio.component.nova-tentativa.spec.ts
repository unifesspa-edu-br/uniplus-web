import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { ComprovanteDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';

import {
  abrir,
  atualizar,
  botaoDeTentar,
  de,
  falha,
  fixture,
  ok,
  tela,
  texto,
} from './comprovante-do-envio.testing';

describe('ComprovanteDoEnvioComponent', () => {
  afterEach(() => vi.restoreAllMocks());

  describe('nova tentativa depois da falha', () => {
    const apertarTentarDeNovo = async (): Promise<void> => {
      botaoDeTentar()?.click();
      await atualizar();
      await atualizar();
    };

    it('oferece nova tentativa quando a leitura termina fora do contrato HTTP', async () => {
      const fonte = vi.fn(de(ok())).mockReturnValueOnce(throwError(() => new Error('Transporte')));
      await abrir(fonte);

      expect(texto()).toContain(
        'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
      );
      await apertarTentarDeNovo();

      expect(texto()).toContain('Imprimir comprovante');
      expect(fonte).toHaveBeenCalledTimes(2);
    });

    it('a leitura que dá certo tira o alerta e deixa o foco no título, sem somar o aviso de conclusão', async () => {
      const fonte = vi.fn(de(ok())).mockReturnValueOnce(of(falha(503)));
      await abrir(fonte);
      const anunciar = vi.spyOn(TestBed.inject(AnuncioDaConclusao), 'anunciar');
      (botaoDeTentar() as HTMLButtonElement).focus();

      await apertarTentarDeNovo();

      expect(tela().querySelector('.alert__title')).toBeNull();
      expect(texto()).toContain('Imprimir comprovante');
      expect(document.activeElement).toBe(tela().querySelector('h1'));
      expect(anunciar).not.toHaveBeenCalled();
    });

    it('trocar o envio durante a nova tentativa recomeça o acompanhamento', async () => {
      const pendente = new Subject<ApiResult<ComprovanteDaInscricaoDto>>();
      const outraVersao = new Subject<ApiResult<ComprovanteDaInscricaoDto>>();
      const fonte = vi
        .fn(de(ok()))
        .mockReturnValueOnce(of(falha(503)))
        .mockReturnValueOnce(pendente)
        .mockReturnValueOnce(outraVersao);
      const pagina = await abrir(fonte);

      (botaoDeTentar() as HTMLButtonElement).click();
      fixture.detectChanges();
      pagina.numero.set('1');
      fixture.detectChanges();
      outraVersao.next(falha(503));
      outraVersao.complete();
      fixture.detectChanges();
      await new Promise((resolver) => setTimeout(resolver));
      fixture.detectChanges();

      expect(fonte).toHaveBeenCalledTimes(3);
      expect(texto()).not.toContain('também falhou');
      expect(botaoDeTentar()).toBeDefined();
    });

    it('503 seguido de recusa termina na explicação, sem botão e sem aviso de conclusão', async () => {
      const fonte = vi
        .fn(de(ok()))
        .mockReturnValueOnce(of(falha(503)))
        .mockReturnValueOnce(of(falha(403)));
      await abrir(fonte);
      const anunciar = vi.spyOn(TestBed.inject(AnuncioDaConclusao), 'anunciar');

      await apertarTentarDeNovo();

      expect(texto()).toContain('Sem acesso');
      expect(botaoDeTentar()).toBeUndefined();
      expect(anunciar).not.toHaveBeenCalled();
    });
  });
});

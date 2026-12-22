import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { ATO_DO_PROCESSO, SNAPSHOT_DTO } from '../../passos/revisao/revisao.testing';
import { AnexoEditalComponent } from './anexo-edital.component';
import {
  BASE,
  PROCESSO_ID,
  ROTA_DOCUMENTOS,
  URL_LEITURA,
  abaFalsa,
  configurarAnexoEdital,
  documentoConfirmado,
  tick,
} from './anexo-edital.testing';

const DOCUMENTO_OFICIAL = ATO_DO_PROCESSO.documentoPrincipal.documentoAPublicarId;
const ROTA_PROCESSO = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;

describe('Edital do ato da versão vigente', () => {
  let controller: HttpTestingController;
  let store: ProcessoSeletivoStore;
  let fixture: ReturnType<typeof TestBed.createComponent<AnexoEditalComponent>>;

  beforeEach(async () => {
    await configurarAnexoEdital();
    controller = TestBed.inject(HttpTestingController);
    store = TestBed.inject(ProcessoSeletivoStore);
    fixture = TestBed.createComponent(AnexoEditalComponent);
    store.processoSeletivoId.set(PROCESSO_ID);
  });

  afterEach(() => {
    controller.verify();
    vi.restoreAllMocks();
  });

  async function abrirConsulta(situacao: SituacaoDoProcessoSeletivoCodigo): Promise<void> {
    store.remoteSnapshot.set({ situacao: { codigo: situacao } } as never);
    fixture.detectChanges();
    controller.expectOne(`${ROTA_PROCESSO}/snapshot-vigente`).flush(SNAPSHOT_DTO);
    await tick();
    controller.expectOne(`${ROTA_PROCESSO}/atos`).flush([ATO_DO_PROCESSO]);
    await tick();
    fixture.detectChanges();
  }

  function documentos(quantidade: number): void {
    store.documentosParaEscolha.set(
      Array.from({ length: quantidade }, (_, indice) => ({
        ...documentoConfirmado(
          indice === 0 ? DOCUMENTO_OFICIAL : `outro-${indice}`,
          'a',
          `2026-09-${String(indice + 1).padStart(2, '0')}T12:00:00Z`,
        ),
        nomeArquivo: indice === 0 ? 'edital.pdf' : `mais-recente-${indice}.pdf`,
      })),
    );
  }

  it.each([1, 2, 4])(
    'mostra e abre o documento do ato publicado entre %i confirmados',
    async (quantidade) => {
      documentos(quantidade);
      await abrirConsulta(SituacaoDoProcessoSeletivoCodigo.PUBLICADO);
      expect(fixture.nativeElement.textContent).toContain('edital.pdf');
      expect(fixture.nativeElement.textContent).not.toContain('mais-recente');
      const aba = abaFalsa();
      vi.spyOn(window, 'open').mockReturnValue(aba);
      const botao = Array.from(
        fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
      ).find((item) => item.textContent?.includes('Abrir o edital'));
      expect(botao).toBeDefined();
      botao?.click();
      await tick();
      controller
        .expectOne(`${ROTA_DOCUMENTOS}/${DOCUMENTO_OFICIAL}/acesso`)
        .flush({ url: URL_LEITURA, expiraEm: '2026-08-27T12:05:00Z' });
      await tick();
      expect(aba.location.href).toBe(URL_LEITURA);
    },
  );

  it('mantém o foco e recusa outro clique enquanto abre o edital', async () => {
    await abrirConsulta(SituacaoDoProcessoSeletivoCodigo.PUBLICADO);
    document.body.appendChild(fixture.nativeElement);
    const botao: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
    vi.spyOn(window, 'open').mockReturnValue(abaFalsa());
    botao.focus();
    botao.click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(botao);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(botao.getAttribute('aria-busy')).toBe('true');
    const motivo = botao.getAttribute('aria-describedby');
    expect(motivo).toBeTruthy();
    expect(document.getElementById(motivo ?? '')?.textContent).toContain(
      'Aguarde o documento ser aberto.',
    );
    botao.click();
    const pedidos = controller.match(`${ROTA_DOCUMENTOS}/${DOCUMENTO_OFICIAL}/acesso`);
    expect(pedidos).toHaveLength(1);
    pedidos[0].flush({ url: URL_LEITURA, expiraEm: '2026-08-27T12:05:00Z' });
    await tick();
    fixture.detectChanges();
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
    fixture.nativeElement.remove();
  });

  it.each([SituacaoDoProcessoSeletivoCodigo.ENCERRADO, SituacaoDoProcessoSeletivoCodigo.CANCELADO])(
    'mostra o edital do ato quando o processo está %s',
    async (situacao) => {
      await abrirConsulta(situacao);
      expect(fixture.nativeElement.textContent).toContain('edital.pdf');
      expect(fixture.nativeElement.textContent).toContain('Abrir o edital');
    },
  );
});

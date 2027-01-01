import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { botaoComTexto, situacaoDaNovaTentativa, textoDaTela } from '../../nova-tentativa.testing';
import { OUTRA_CONVOCACAO, recusaDaApi } from './convocacao.testing';
import { PaginaDaConvocacao, abertoComFamilia } from './formulario-da-convocacao.page.testing';

describe('FormularioDaConvocacaoPage na troca de convocação', () => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    ligarRelogioControlado();
    pagina = new PaginaDaConvocacao();
  });
  afterEach(() => {
    pagina.encerrar();
    vi.useRealTimers();
  });

  const assentar = async (): Promise<void> => {
    await passarOTempo(0);
    pagina.fixture.detectChanges();
  };

  const pedidoDaFalha = (): void => {
    pagina.cenario.pedidoDoFormulario().flush(...recusaDaApi(500, 'Erro interno'));
    pagina.cenario.pedidoDaLista().flush([...pagina.cenario.convocacoes]);
  };

  const tentar = (): void => {
    botaoComTexto(pagina.tela, 'Tentar novamente').click();
    pagina.fixture.detectChanges();
  };

  it('a primeira falha da convocação nova não é anunciada como nova tentativa repetida', async () => {
    await assentar();
    pedidoDaFalha();
    await assentar();

    tentar();
    await assentar();
    const formularioAntigo: TestRequest = pagina.cenario.pedidoDoFormulario();
    const listaAntiga: TestRequest = pagina.cenario.pedidoDaLista();

    pagina.mudarConvocacao(OUTRA_CONVOCACAO.id);
    await assentar();
    if (!formularioAntigo.cancelled) formularioAntigo.flush(...recusaDaApi(500, 'Erro interno'));
    if (!listaAntiga.cancelled) listaAntiga.flush([...pagina.cenario.convocacoes]);
    const formularioNovo = pagina.cenario.pedidoDoFormulario(OUTRA_CONVOCACAO.id);
    formularioNovo.flush(...recusaDaApi(500, 'Erro interno'));
    pagina.cenario.pedidoDaLista().flush([...pagina.cenario.convocacoes]);
    await assentar();

    expect(textoDaTela(pagina.tela)).not.toContain('também falhou');
    expect(situacaoDaNovaTentativa(pagina.tela)).toBe('');

    tentar();
    await assentar();
    pagina.cenario.responder(abertoComFamilia(1), OUTRA_CONVOCACAO.id);
    await assentar();
    expect(textoDaTela(pagina.tela)).toContain('Habilitação');
  });
});

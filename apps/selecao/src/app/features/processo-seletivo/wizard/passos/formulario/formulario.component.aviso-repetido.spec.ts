import { beforeEach, describe, expect, it } from 'vitest';
import { observarAvisos } from '@uniplus/shared-testing';
import { RemocaoDoFormulario } from './servicos/remocao-do-formulario.service';
import { usarPasso, type ContextoDoPasso } from './formulario-passo.testing';
import { apoioDeRecusas } from './formulario-recusas.testing';

describe('avisos repetidos do formulário', () => {
  let c: ContextoDoPasso;
  usarPasso((contexto) => {
    c = contexto;
  });
  let apoio: ReturnType<typeof apoioDeRecusas>;
  beforeEach(() => {
    c.comHabilitacao();
    apoio = apoioDeRecusas(c);
  });

  it('anuncia cada recusa igual', async () => {
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) await apoio.recusarRemocao();
    expect(avisos).toEqual(
      Array(3).fill('O formulário HABILITACAO não foi removido. A remoção foi recusada.'),
    );
  });

  it('não anuncia novamente sem ação', async () => {
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) await apoio.recusarRemocao();
    c.fixture.detectChanges();
    c.store.patchObjectSection('formulario', { ...c.store.draft().formulario });
    c.fixture.detectChanges();
    await Promise.resolve();
    expect(avisos).toEqual(
      Array(3).fill('O formulário HABILITACAO não foi removido. A remoção foi recusada.'),
    );
  });
  for (const recusa of [false, true]) {
    it(recusa ? 'repete a recusa do modelo' : 'repete o resumo do modelo', async () => {
      c.comModelosCarregados();
      const avisos = observarAvisos(c.host);
      for (let i = 0; i < 3; i++) await apoio.aplicarModelo(recusa);
      const esperado = recusa
        ? 'O modelo não foi aplicado ao formulário INSCRICAO. O servidor não está respondendo no momento. Tente de novo em alguns minutos.'
        : 'O formulário passou a ser a cópia do modelo Inscrição de Medicina.';
      expect(avisos).toEqual(Array(3).fill(esperado));
    });
  }

  it('repete a recusa de cópia em andamento pelo botão', async () => {
    c.comModelosCarregados();
    c.servicoDeModelos().escolher('HABILITACAO', 'hab');
    apoio.prepararCopiaEmAberto();
    c.fixture.componentInstance.selecionarAba('HABILITACAO');
    c.fixture.detectChanges();
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) await apoio.pedirModeloPeloBotao();
    const esperado =
      'Não foi possível confirmar se o modelo “Inscrição” foi aplicado ao formulário INSCRICAO. Aplique o mesmo modelo de novo ou recarregue o processo antes de continuar, para não gravar por cima da cópia.';
    expect(avisos).toEqual(Array(3).fill(esperado));
  });

  async function acrescentarSemModelo(): Promise<void> {
    await c.fixture.componentInstance.acrescentar({
      faseCodigo: 'HABILITACAO',
      codigo: 'HABILITACAO',
      modelo: null,
    });
    c.fixture.detectChanges();
    await Promise.resolve();
  }

  it('repete o anúncio de acréscimo do mesmo código', async () => {
    const inicial = c.store.draft().formulario.formularios.slice(0, 1);
    c.store.patchObjectSection('formulario', { formularios: inicial });
    c.fixture.detectChanges();
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) {
      await acrescentarSemModelo();
      c.store.patchObjectSection('formulario', { formularios: inicial });
    }
    expect(avisos).toEqual(
      Array(3).fill(
        'Formulário HABILITACAO acrescentado. Ele é criado no processo ao gravar o passo.',
      ),
    );
  });

  it('repete o anúncio de remoção do mesmo código', async () => {
    c.store.processoSeletivoId.set(null);
    const inicial = c.store.draft().formulario.formularios;
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) {
      c.fixture.debugElement.injector.get(RemocaoDoFormulario).pedir('HABILITACAO');
      await c.fixture.componentInstance.confirmarRemocao();
      c.fixture.detectChanges();
      await Promise.resolve();
      c.store.patchObjectSection('formulario', { formularios: inicial });
    }
    expect(avisos).toEqual(Array(3).fill('Formulário HABILITACAO removido.'));
  });

  for (const recusa of [false, true]) {
    it(
      recusa
        ? 'repete a recusa ao acrescentar com modelo'
        : 'repete o resumo ao acrescentar com modelo',
      async () => {
        apoio.prepararAcrescimo();
        const inicial = c.store.draft().formulario.formularios;
        const avisos = observarAvisos(c.host);
        for (let i = 0; i < 3; i++) {
          await apoio.acrescentarComModelo(recusa);
          c.store.patchObjectSection('formulario', { formularios: inicial });
        }
        const esperado = recusa
          ? 'O modelo não foi aplicado ao formulário HABILITACAO. O servidor não está respondendo no momento. Tente de novo em alguns minutos.'
          : 'O formulário passou a ser a cópia do modelo Habilitação padrão.';
        expect(avisos).toEqual(
          Array(3)
            .fill(['Formulário HABILITACAO acrescentado com o modelo escolhido.', esperado])
            .flat(),
        );
      },
    );
  }
});

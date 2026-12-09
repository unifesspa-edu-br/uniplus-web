import { describe, expect, it } from 'vitest';
import { observarAvisos } from '@uniplus/shared-testing';
import { RemocaoDoFormulario } from './servicos/remocao-do-formulario.service';
import { type ContextoDoPasso } from './formulario-passo.testing';
import {
  apoioDeRecusas,
  iniciarAcrescimo,
  usarPassoComHabilitacao,
} from './formulario-recusas.testing';

describe('avisos repetidos do formulário', () => {
  let c: ContextoDoPasso;
  let apoio: ReturnType<typeof apoioDeRecusas>;
  usarPassoComHabilitacao((contexto, suporte) => {
    c = contexto;
    apoio = suporte;
  });

  it('repete o resumo do modelo', async () => {
    c.comModelosCarregados();
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) await apoio.aplicarModelo(false);
    expect(avisos).toEqual(
      Array(3).fill('O formulário passou a ser a cópia do modelo Inscrição de Medicina.'),
    );
  });

  async function acrescentarSemModelo(): Promise<void> {
    await iniciarAcrescimo(c, null);
    await apoio.atualizar();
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
      await apoio.atualizar();
      c.store.patchObjectSection('formulario', { formularios: inicial });
    }
    expect(avisos).toEqual(Array(3).fill('Formulário HABILITACAO removido.'));
  });

  it('repete o resumo ao acrescentar com modelo', async () => {
    apoio.prepararAcrescimo();
    const inicial = c.store.draft().formulario.formularios;
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) {
      await apoio.acrescentarComModelo(false);
      c.store.patchObjectSection('formulario', { formularios: inicial });
    }
    expect(avisos).toEqual(
      Array(3)
        .fill([
          'Formulário HABILITACAO acrescentado com o modelo escolhido.',
          'O formulário passou a ser a cópia do modelo Habilitação padrão.',
        ])
        .flat(),
    );
  });
});

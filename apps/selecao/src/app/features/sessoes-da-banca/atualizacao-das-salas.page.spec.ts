import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import {
  assentar,
  clicar,
  marcar,
  montar,
  pedidoDaLista,
  responder,
  sessaoPorVideo,
  texto,
} from './sessoes-da-banca.testing';

afterEach(() => {
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

function sala(codigo: string): NonNullable<SessaoAgendadaDto['salaDaEntrevista']> {
  return { codigo, rotulo: codigo } as NonNullable<SessaoAgendadaDto['salaDaEntrevista']>;
}

async function abrirComSalaEmCriacao() {
  const montagem = await montar();
  await responder(montagem, { sessoes: [sessaoPorVideo({ salaDaEntrevista: sala('POR_CRIAR') })] });
  return montagem;
}

describe('atualização das salas', () => {
  it.each(['POR_CRIAR', 'AGUARDANDO_CONFERENCIA', 'CONFIGURANDO'])(
    'oferece atualizar quando a sala está em %s',
    async (codigo) => {
      const montagem = await montar();
      await responder(montagem, { sessoes: [sessaoPorVideo({ salaDaDiscussao: sala(codigo) })] });
      expect(texto(montagem.tela).match(/Há salas sendo criadas\./g)).toHaveLength(1);
      expect(texto(montagem.tela)).toContain('Atualizar as sessões');
    },
  );

  it('não oferece atualizar quando as salas estão prontas', async () => {
    const montagem = await montar();
    await responder(montagem, { sessoes: [sessaoPorVideo({ salaDaEntrevista: sala('PRONTA') })] });
    expect(texto(montagem.tela)).not.toContain('Há salas sendo criadas.');
    expect(texto(montagem.tela)).not.toContain('Atualizar as sessões');
  });

  it('mantém o foco quando a sala fica pronta', async () => {
    const montagem = await abrirComSalaEmCriacao();
    const botao = Array.from(document.querySelectorAll('button')).find((item) =>
      item.textContent?.includes('Atualizar as sessões'),
    );
    botao?.focus();
    expect(document.activeElement).toBe(botao);
    await clicar(montagem.tela, 'Atualizar as sessões');
    pedidoDaLista(montagem.http).flush([sessaoPorVideo({ salaDaEntrevista: sala('PRONTA') })]);
    await assentar(montagem.tela);
    expect(texto(montagem.tela)).not.toContain('Há salas sendo criadas.');
    expect(document.activeElement?.tagName).toBe('H1');
  });

  it('relê só as sessões e conserva quem está marcado', async () => {
    const montagem = await abrirComSalaEmCriacao();
    await marcar(montagem.tela, '20270000111');
    await clicar(montagem.tela, 'Atualizar as sessões');
    pedidoDaLista(montagem.http).flush([sessaoPorVideo({ salaDaEntrevista: sala('PRONTA') })]);
    await assentar(montagem.tela);
    expect(
      document.querySelector<HTMLInputElement>('input[type="checkbox"]:checked'),
    ).not.toBeNull();
    montagem.http.expectNone(() => true);
  });
});

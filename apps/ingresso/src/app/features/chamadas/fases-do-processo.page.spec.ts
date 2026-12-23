import { Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PROCESSO_ID,
  ROTA_DO_PROCESSO,
  faseDoCronograma,
  montar,
  processo,
  type Tela,
} from './chamadas.testing';
import { FasesDoProcessoPage } from './fases-do-processo.page';

describe('FasesDoProcessoPage', () => {
  let tela: Tela<FasesDoProcessoPage>;

  afterEach(() => {
    tela.api.verify();
    vi.restoreAllMocks();
  });

  async function abrir(fases: ReturnType<typeof faseDoCronograma>[]) {
    tela = await montar(FasesDoProcessoPage, { processoId: PROCESSO_ID });
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await tela.responder(ROTA_DO_PROCESSO, processo(fases));
    return navegar;
  }

  it('vai direto à única fase em chamadas, sem deixar esta página no histórico', async () => {
    const navegar = await abrir([
      faseDoCronograma('INSCRICAO', false),
      faseDoCronograma('MATRICULA', true),
    ]);

    expect(navegar).toHaveBeenCalledWith(
      ['MATRICULA'],
      expect.objectContaining({ replaceUrl: true }),
    );
  });

  it('com mais de uma, deixa escolher e mostra o período em horário de Belém', async () => {
    const navegar = await abrir([
      faseDoCronograma('MATRICULA', true),
      faseDoCronograma('HABILITACAO', true, 'f2'),
    ]);

    expect(navegar).not.toHaveBeenCalled();
    expect(tela.host.querySelectorAll('li a')).toHaveLength(2);
    expect(tela.texto()).toContain('29/01/2027');
    expect(tela.texto()).toContain('horário de Belém');
  });

  it('diz que o processo não tem fase em chamadas', async () => {
    await abrir([faseDoCronograma('INSCRICAO', false)]);

    expect(tela.texto()).toContain('Este processo não tem fase organizada em chamadas');
  });
});

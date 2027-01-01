import { TestBed } from '@angular/core/testing';
import {
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { SUBCLASSIFICACOES_DOS_MOTIVOS } from '@uniplus/shared-data/selecao';
import { criarVocabulario } from '@uniplus/shared-data/utils';
import { describe, expect, it, vi } from 'vitest';

import { responderALeituraDosMotivos } from '../fase/motivos/motivos-nos-passos.testing';
import { falhaDoServidor, pagina } from './catalogos/catalogos.testing';
import { type ContextoDoCronograma, montarCronograma } from './cronograma-passo.testing';
import { PROCESSO_ID } from './cronograma.testing';

type Listar = Parameters<typeof criarVocabulario>[0];

const TITULO = 'Não foi possível carregar as subclassificações dos motivos';

function processoPublicado(): ProcessoSeletivoDto {
  return {
    id: PROCESSO_ID,
    situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
    cronogramaFases: [],
    etapas: [],
  } as unknown as ProcessoSeletivoDto;
}

async function abrirAConsulta(...listas: Listar[]): Promise<ContextoDoCronograma> {
  TestBed.overrideProvider(SUBCLASSIFICACOES_DOS_MOTIVOS, {
    useFactory: () => {
      const vocabularios = listas.map((listar) =>
        criarVocabulario(listar, 'Nenhuma subclassificação disponível.'),
      );
      const carregar = () => vocabularios.forEach((vocabulario) => vocabulario.carregar());
      return { vocabularios, carregar, doTipo: () => null, rotulo: () => '' };
    },
  });
  const tela = await montarCronograma();
  tela.store.processoSeletivoId.set(PROCESSO_ID);
  tela.store.remoteSnapshot.set(processoPublicado());
  tela.detectar();
  responderALeituraDosMotivos(tela.controller);
  await tela.proximoPasso();
  tela.detectar();
  return tela;
}

const aviso = (tela: ContextoDoCronograma): HTMLElement | undefined =>
  Array.from(tela.nativo.querySelectorAll<HTMLElement>('ui-falha-de-leitura')).find((item) =>
    item.textContent?.includes(TITULO),
  );

describe('Consulta do cronograma: falha das subclassificações dos motivos', () => {
  it('avisa quando só elas falham e pede só essa lista de novo', async () => {
    const listar = vi
      .fn<Listar>()
      .mockReturnValue(pagina([{ codigo: 'SEM_ENVIO', rotulo: 'Sem envio' }]));
    listar.mockReturnValueOnce(falhaDoServidor());
    const tela = await abrirAConsulta(listar);
    document.body.append(tela.nativo);
    expect(aviso(tela)).toBeDefined();
    expect(tela.nativo.querySelectorAll('ui-alert')).toHaveLength(1);
    const botao = aviso(tela)?.querySelector('button');
    botao?.focus();

    botao?.click();
    tela.detectar();
    await tela.proximoPasso();
    tela.detectar();

    expect(listar).toHaveBeenCalledTimes(2);
    expect(aviso(tela)?.querySelector('button')).toBeFalsy();
    expect(document.activeElement?.id).toBe('sel-cronograma-subtitulo');
    tela.controller.verify();
    tela.nativo.remove();
  });

  it('não avisa da lista vazia que chegou bem', async () => {
    const tela = await abrirAConsulta(vi.fn<Listar>().mockReturnValue(pagina([])));

    expect(aviso(tela)).toBeUndefined();
    tela.controller.verify();
  });

  it('ao tentar de novo, não repete a lista vazia que chegou bem', async () => {
    const vazia = vi.fn<Listar>().mockReturnValue(pagina([]));
    const recusada = vi.fn<Listar>().mockReturnValue(pagina([{ codigo: 'A', rotulo: 'A' }]));
    recusada.mockReturnValueOnce(falhaDoServidor());
    const tela = await abrirAConsulta(vazia, recusada);
    document.body.append(tela.nativo);

    aviso(tela)?.querySelector('button')?.click();
    tela.detectar();
    await tela.proximoPasso();
    tela.detectar();

    expect(recusada).toHaveBeenCalledTimes(2);
    expect(vazia).toHaveBeenCalledTimes(1);
    expect(aviso(tela)).toBeUndefined();
    tela.controller.verify();
    tela.nativo.remove();
  });
});

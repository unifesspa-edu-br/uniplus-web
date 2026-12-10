import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { CatalogoDeDocumentos } from '../cronograma/catalogos/catalogo-de-documentos.service';
import { InclusaoNaRetificacao } from './documentos/inclusao-na-retificacao';
import { ContextoDaFase } from './fase-passo.testing';
import { responderModelos } from './documentos/modelos-documento.testing';
import { responderALeituraDosMotivos } from './motivos/motivos-nos-passos.testing';
import { fase, ID_CPF, ID_HOMOLOGACAO, montarFase, TIPOS_DOCUMENTO } from './fase.testing';

async function montar(publicadas: boolean): Promise<ContextoDaFase> {
  if (publicadas)
    TestBed.configureTestingModule({
      providers: [
        {
          provide: InclusaoNaRetificacao,
          useValue: true,
        },
      ],
    });
  const tela = new ContextoDaFase(await montarFase());
  tela.comCronograma(
    fase({}),
    fase({ tipoFaseId: ID_HOMOLOGACAO, codigo: 'HOMOLOGACAO_INSCRICOES', ordem: 2 }),
  );
  return tela;
}

function opcoes(tela: ContextoDaFase): string[] {
  return tela
    .documentos()
    .documentosDisponiveis()
    .flatMap((grupo) => grupo.options.map((opcao) => opcao.value));
}

describe('documentos já publicados', () => {
  let tela: ContextoDaFase;
  afterEach(() => {
    tela.controller
      .match((pedido) => pedido.url.includes('/vocabularios/'))
      .forEach((pedido) => pedido.flush([]));
    responderModelos(tela.controller);
    responderALeituraDosMotivos(tela.controller);
    tela.controller.verify();
  });

  it.each([false, true])(
    'ajusta o editor quando há exigências externas: %s',
    async (publicadas) => {
      tela = await montar(publicadas);
      expect(opcoes(tela)).toContain(ID_CPF);
      expect(tela.nativo.textContent).toContain(
        publicadas ? 'Documentos incluídos nesta retificação' : 'Documentos exigidos nesta fase',
      );
      const outro = { ...TIPOS_DOCUMENTO[0], id: 'outro-documento', codigo: 'OUTRO' };
      TestBed.inject(CatalogoDeDocumentos).tiposDocumento.set([...TIPOS_DOCUMENTO, outro]);
      tela.documentos().escolherDocumento(outro.id);
      tela.documentos().acrescentarDocumento();
      tela.detectar();
      const alcance = tela.nativo.querySelector<HTMLSelectElement>('select[id*="doc-alcance-"]');
      if (alcance === null) throw new Error('Seletor de alcance não encontrado');
      expect([...alcance.options].some((opcao) => opcao.value === 'todas')).toBe(!publicadas);
    },
  );

  it('oferece os tipos nas duas fases durante a retificação', async () => {
    tela = await montar(true);
    expect(opcoes(tela)).toContain(ID_CPF);
    tela.abrirFase(ID_HOMOLOGACAO);
    tela.detectar();
    expect(opcoes(tela)).toContain(ID_CPF);
  });
});

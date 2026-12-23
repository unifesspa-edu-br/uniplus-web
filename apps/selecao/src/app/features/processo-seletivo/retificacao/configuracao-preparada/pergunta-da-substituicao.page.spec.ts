import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { apiOk } from '@uniplus/shared-core/http';
import {
  RegrasCatalogoApi,
  TipoRegraCodigo,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { EscolhaDeDocumentoComponent } from '../../importacao-de-documento/escolha-de-documento.component';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import {
  PROCESSO_ID,
  documentoDaVersao,
  iniciarPagina,
  montarPagina,
  responderLeitura,
  tick,
} from '../retificacao.testing';

const identificacao = { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' };
const publicado = {
  ...documentoDaVersao('Processo Exemplo'),
  identificacao,
  distribuicaoVagas: [{ ofertaCursoCodigo: 'A', modalidades: [{ codigo: 'AC' }] }],
} as unknown as DocumentoDaConfiguracao;
const arquivo = { ...publicado, versao: undefined, etapas: [{ chave: 'do-arquivo' }] };
const REGRAS: Partial<Record<TipoRegraCodigo, object>> = {
  [TipoRegraCodigo.REGRA_OCUPACAO_VAGAS]: { ordemDeOcupacao: ['AC'] },
  [TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO]: {
    quadroDeRemanejamento: [{ modalidadeCodigo: 'AC', destinos: [] }],
  },
};
const catalogoDeRegras = {
  listar: ({ tipo }: { tipo: TipoRegraCodigo }) => {
    const regra = REGRAS[tipo];
    const regras = regra ? [{ codigo: tipo, versao: '1', tipo: { codigo: tipo }, ...regra }] : [];
    return of(apiOk(regras, 200, new HttpHeaders()));
  },
};

describe('Pergunta antes de substituir a configuração', () => {
  async function abrirECarregar(alterar?: (edicao: RetificacaoEmEdicao) => void) {
    montarPagina([{ provide: RegrasCatalogoApi, useValue: catalogoDeRegras }]);
    const pagina = iniciarPagina(false);
    const texto = () => (pagina.nativeElement as HTMLElement).textContent;
    const atualizar = async () => {
      await tick();
      pagina.detectChanges();
    };
    responderLeitura(TestBed.inject(HttpTestingController), PROCESSO_ID, publicado);
    await atualizar();
    await atualizar();
    const edicao = pagina.debugElement.injector.get(RetificacaoEmEdicao);
    expect(edicao.documento()?.preenchimentoDasVagas?.ordemDeOcupacao).toEqual(['AC']);
    expect(texto()).not.toContain('Há alterações não enviadas');
    alterar?.(edicao);
    await atualizar();
    const escolha = pagina.debugElement.query(By.directive(EscolhaDeDocumentoComponent))
      .componentInstance as EscolhaDeDocumentoComponent;
    escolha.iniciada.emit();
    escolha.lido.emit(JSON.stringify(arquivo));
    await atualizar();
    expect(texto()).toContain('Há alterações não enviadas');
    const pergunta = (pagina.nativeElement as HTMLElement).querySelector(
      'sel-carregar-configuracao-preparada dialog',
    );
    return { edicao, pergunta };
  }

  it('não pergunta quando só a tela propôs o preenchimento das vagas', async () => {
    const { edicao, pergunta } = await abrirECarregar();
    expect(pergunta).toBeNull();
    expect(edicao.arquivoCompleto()).toBe(true);
  });

  it('pergunta quando a pessoa alterou a configuração', async () => {
    const { edicao, pergunta } = await abrirECarregar((atual) =>
      atual.aplicar((documento) => ({ ...documento, etapas: [{ chave: 'da-tela' }] })),
    );
    expect(pergunta).not.toBeNull();
    expect(edicao.arquivoCompleto()).toBe(false);
  });
});

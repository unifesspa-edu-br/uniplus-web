import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MotivoDasInscricoesFechadasCodigo,
  SituacaoInscricaoCodigo,
  type MinhaInscricaoDto,
} from '@uniplus/shared-data/selecao';
import { MinhasInscricoesService } from '../minhas-inscricoes.service';
import { apiFailure, ProblemI18nService } from '@uniplus/shared-core/http';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { InscricaoDoCandidatoHttp } from './inscricao-do-candidato.http';
import { itemSimulado } from './minhas-inscricoes.testing';
import {
  botao,
  CenarioDaInscricao,
  inscricao,
  indisponivel,
  ok,
  problema,
  RECIBO,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

const ENVIADA = { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' };
const ENCERRADO = {
  codigo: MotivoDasInscricoesFechadasCodigo.PERIODO_ENCERRADO,
  rotulo: 'Encerrado',
};

function recusaDeCampoDesconhecido() {
  return apiFailure(
    {
      type: 'about:blank',
      title: 'Recusa',
      status: 503,
      code: 'uniplus.teste',
      traceId: '',
      errors: [{ field: 'CAMPO_DESCONHECIDO', code: 'x', message: 'Campo recusado.' }],
    },
    503,
    new HttpHeaders(),
  );
}

describe('retorno à inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  function lista(item: MinhaInscricaoDto) {
    return vi.spyOn(TestBed.inject(MinhasInscricoesService), 'listar').mockReturnValue(ok([item]));
  }
  function fechada(): MinhaInscricaoDto {
    const item = itemSimulado(cenario.servico.inscricao);
    return {
      ...item,
      motivoDasInscricoesFechadas: ENCERRADO,
      acoes: { ...item.acoes, podeContinuar: false, podeCorrigir: false },
    };
  }
  function aviso(tela: HTMLElement): HTMLElement | null {
    return tela.querySelector('ptl-aviso-da-situacao-da-inscricao [role="group"]');
  }
  function comprovante(tela: HTMLElement): HTMLAnchorElement | null {
    return (
      [...tela.querySelectorAll('a')].find(
        (a) => a.textContent?.trim() === 'Ver o comprovante do último envio',
      ) ?? null
    );
  }
  async function abrirRespondida(): Promise<HTMLElement> {
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    return cenario.abrir();
  }

  it('mostra o último comprovante e permite corrigir uma inscrição enviada', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: ENVIADA,
      numeroInscricao: '2027-000001',
    });
    lista({ ...itemSimulado(cenario.servico.inscricao), numeroDoUltimoComprovante: 7 });
    const tela = await cenario.abrir();
    expect(comprovante(tela)?.getAttribute('href')).toBe('/inscricao/comprovante/inscricao-1/7');
    expect(document.activeElement).toBe(aviso(tela));
    expect(cenario.servico.enviados).toHaveLength(0);
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
  });

  it('focaliza apenas quando a situação ou o comprovante muda', async () => {
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, situacao: ENVIADA });
    lista({ ...itemSimulado(cenario.servico.inscricao), numeroDoUltimoComprovante: 7 });
    const tela = await cenario.abrir();
    const leitura = cenario.fixture.debugElement.injector.get(LeituraDaInscricao);
    const item = leitura.inscricaoNaLista();
    if (!item) throw new Error('Inscrição não encontrada');
    await cenario.irAoUltimoPasso(tela);
    botao(tela, 'Reenviar inscrição').focus();
    leitura.inscricaoNaLista.set({ ...item });
    await cenario.atenderOFormulario();
    expect(document.activeElement).toBe(botao(tela, 'Reenviar inscrição'));
    leitura.inscricaoNaLista.set({ ...item, numeroDoComprovante: 8 });
    await cenario.atenderOFormulario();
    expect(document.activeElement).toBe(aviso(tela));
  });

  it('associa a descrição do grupo ao texto do aviso', async () => {
    lista(fechada());
    const tela = await cenario.abrir();
    const grupo = aviso(tela);
    if (!grupo) throw new Error('Aviso não encontrado');
    const descricao = grupo.getAttribute('aria-describedby');
    expect(descricao).toBeTruthy();
    expect(tela.querySelectorAll(`[id="${descricao}"]`)).toHaveLength(1);
    expect(tela.querySelector(`[id="${descricao}"]`)?.textContent).toContain(
      'O prazo de inscrições',
    );
  });

  it('mostra a recusa da lista ao abrir', async () => {
    vi.spyOn(TestBed.inject(ProblemI18nService), 'resolve').mockReturnValue({
      title: 'Recusa da lista',
    } as never);
    vi.spyOn(TestBed.inject(MinhasInscricoesService), 'listar').mockReturnValue(
      of(problema(403, 'uniplus.teste')),
    );
    const tela = await cenario.abrir();
    expect(tela.textContent).toContain('Recusa da lista');
  });

  it('mantém a causa da API quando o processamento termina com envio fechado', async () => {
    const tela = await abrirRespondida();
    cenario.servico.recusaDoEnvio = recusaDeCampoDesconhecido();
    lista(fechada());
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
    expect(tela.textContent).toContain('Campo recusado.');
    expect(tela.textContent).not.toContain('Para repetir o mesmo envio');
  });

  it('não sugere reenviar processamento pendente quando a inscrição encerrou', async () => {
    const tela = await abrirRespondida();
    cenario.servico.recusaDoEnvio = problema(409, 'uniplus.idempotency.processing_conflict');
    lista(fechada());
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(tela.textContent).toContain('Inscrição não enviada');
    expect(tela.textContent).not.toContain('O envio anterior ainda está sendo processado');
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
  });

  it('mostra o comprovante sem edição após o prazo da inscrição enviada', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: ENVIADA,
      numeroInscricao: '2027-000001',
    });
    lista({ ...fechada(), numeroDoUltimoComprovante: 5 });
    const tela = await cenario.abrir();
    expect(comprovante(tela)?.getAttribute('href')).toBe('/inscricao/comprovante/inscricao-1/5');
    expect(tela.querySelector('insc-formulario-do-candidato')).toBeNull();
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
    expect(tela.textContent).toContain('Não é possível corrigir esta inscrição agora.');
  });

  it('envia rascunho aberto com a versão atual', async () => {
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, eTag: '"inscricao-1:9"' });
    const enviar = vi.spyOn(cenario.servico, 'submeter');
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(enviar).toHaveBeenCalledWith(expect.any(String), expect.any(Object), '"inscricao-1:9"');
  });

  it('mostra a situação do rascunho encerrado e focaliza o aviso', async () => {
    lista(fechada());
    const tela = await cenario.abrir();
    expect(tela.querySelector('#inscricao-pendencias-titulo')).toBeNull();
    expect(tela.textContent).toContain('O prazo de inscrições foi encerrado.');
    expect(tela.textContent).toContain('Inscrição não enviada');
    expect(document.activeElement).toBe(aviso(tela));
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
  });

  it.each(['falha', 'ausente'] as const)(
    'tenta ler novamente quando a lista está %s',
    async (causa) => {
      const listar = vi.spyOn(TestBed.inject(MinhasInscricoesService), 'listar');
      listar.mockReturnValueOnce(causa === 'falha' ? of(problema(503, 'uniplus.teste')) : ok([]));
      listar.mockImplementation(() => ok([itemSimulado(cenario.servico.inscricao)]));
      const tela = await cenario.abrir();
      expect(tela.textContent).not.toContain('Inscrição enviada');
      expect(tela.textContent).not.toContain('Inscrição não enviada');
      expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
      await cenario.clicar(botao(tela, 'Tentar novamente'));
      expect(listar).toHaveBeenCalledTimes(2);
      expect(tela.querySelector('insc-formulario-do-candidato')).not.toBeNull();
    },
  );

  async function enviarUmaVez(): Promise<HTMLElement> {
    const tela = await abrirRespondida();
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, situacao: ENVIADA });
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    return tela;
  }

  it('substitui o recibo anterior pelo comprovante relido após correção incerta', async () => {
    const tela = await enviarUmaVez();
    cenario.servico.recusaDoEnvio = problema(0, 'uniplus.client.network_error');
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, situacao: ENVIADA });
    lista({ ...itemSimulado(cenario.servico.inscricao), numeroDoUltimoComprovante: 3 });
    await cenario.clicar(botao(tela, 'Reenviar inscrição'));
    expect(comprovante(tela)?.getAttribute('href')).toBe('/inscricao/comprovante/inscricao-1/3');
    expect(tela.querySelector('a[href$="/2"]')).toBeNull();
  });

  it('não confirma correção incerta com versão nova e mesmo comprovante', async () => {
    const tela = await enviarUmaVez();
    cenario.servico.recusaDoEnvio = problema(0, 'uniplus.client.network_error');
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, situacao: ENVIADA, eTag: '"nova"' });
    lista({ ...itemSimulado(cenario.servico.inscricao), numeroDoUltimoComprovante: 2 });
    await cenario.clicar(botao(tela, 'Reenviar inscrição'));
    expect(comprovante(tela)?.getAttribute('href')).toBe('/inscricao/comprovante/inscricao-1/2');
    expect(tela.textContent).toContain(
      'Não conseguimos confirmar esta correção. Confira o comprovante do último envio.',
    );
  });

  it('confirma correção incerta com comprovante novo', async () => {
    const tela = await enviarUmaVez();
    cenario.servico.recusaDoEnvio = problema(0, 'uniplus.client.network_error');
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, situacao: ENVIADA, eTag: '"nova"' });
    lista({ ...itemSimulado(cenario.servico.inscricao), numeroDoUltimoComprovante: 3 });
    await cenario.clicar(botao(tela, 'Reenviar inscrição'));
    expect(comprovante(tela)?.getAttribute('href')).toBe('/inscricao/comprovante/inscricao-1/3');
    expect(tela.textContent).not.toContain('Não conseguimos confirmar esta correção');
  });

  it('não mostra recibo antigo se a releitura da correção incerta falha', async () => {
    const tela = await enviarUmaVez();
    cenario.servico.recusaDoEnvio = problema(0, 'uniplus.client.network_error');
    lista(fechada()).mockReturnValue(of(problema(503, 'uniplus.teste')));
    await cenario.clicar(botao(tela, 'Reenviar inscrição'));
    expect(tela.textContent).toContain('Não conseguimos confirmar se a inscrição foi gravada');
    expect(tela.querySelector('a[href$="/2"]')).toBeNull();
    expect(comprovante(tela)).toBeNull();
  });

  it('relê a inscrição após espera esgotada e preserva o recibo', async () => {
    const tela = await enviarUmaVez();
    const listar = vi.spyOn(TestBed.inject(MinhasInscricoesService), 'listar');
    cenario.servico.recusaDoEnvio = problema(503, 'uniplus.concorrencia.espera_esgotada');
    await cenario.clicar(botao(tela, 'Reenviar inscrição'));
    expect(listar).toHaveBeenCalledTimes(1);
    expect(tela.textContent).toContain(
      'Este envio não foi gravado. Outra operação estava em andamento.',
    );
    expect(cenario.fixture.debugElement.injector.get(GravacaoDaInscricao).recibo()).toEqual(RECIBO);
  });

  it('informa falha ao consultar a situação após espera esgotada', async () => {
    const tela = await abrirRespondida();
    cenario.servico.recusaDoEnvio = problema(503, 'uniplus.concorrencia.espera_esgotada');
    lista(fechada()).mockReturnValue(of(problema(503, 'uniplus.teste')));
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(tela.textContent).toContain(
      'Este envio não foi gravado. Outra operação estava em andamento. Não conseguimos consultar a situação atual. Recarregue a página antes de continuar.',
    );
    expect(tela.textContent).not.toContain('Não conseguimos confirmar se a inscrição foi gravada');
    expect(indisponivel(botao(tela, 'Enviar inscrição'))).toBe(true);
  });

  it('mantém a incerteza em um 503 genérico', async () => {
    const tela = await abrirRespondida();
    cenario.servico.recusaDoEnvio = problema(503, 'uniplus.teste.falha');
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(tela.textContent).toContain('Não conseguimos confirmar a gravação');
  });

  it('orienta revisar quando processamento pendente encontra outra versão', async () => {
    const tela = await abrirRespondida();
    cenario.servico.recusaDoEnvio = problema(409, 'uniplus.idempotency.processing_conflict');
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, eTag: '"nova"' });
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(tela.textContent).not.toContain('Para repetir o mesmo envio');
    expect(tela.textContent).toContain('Revise');
  });

  it('preserva o recibo anterior após recusa definitiva da correção', async () => {
    const tela = await enviarUmaVez();
    cenario.servico.recusaDoEnvio = problema(422, 'uniplus.teste');
    await cenario.clicar(botao(tela, 'Reenviar inscrição'));
    expect(cenario.fixture.debugElement.injector.get(GravacaoDaInscricao).recibo()).toEqual(RECIBO);
  });

  it('relê envio incerto como enviada e mostra o comprovante', async () => {
    const tela = await abrirRespondida();
    cenario.servico.recusaDoEnvio = problema(0, 'uniplus.client.network_error');
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: ENVIADA,
      numeroInscricao: '2027-000001',
      eTag: '"inscricao-1:2"',
    });
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(comprovante(tela)?.getAttribute('href')).toBe('/inscricao/comprovante/inscricao-1/1');
    expect(document.activeElement).toBe(aviso(tela));
    const descricao = aviso(tela)?.getAttribute('aria-describedby');
    expect(tela.querySelector(`[id="${descricao}"]`)?.textContent).toContain('Inscrição enviada');
    expect(tela.querySelector('[aria-live="polite"]')?.textContent).not.toContain(
      'Inscrição enviada',
    );
    expect(cenario.servico.enviados).toHaveLength(1);
  });

  it('relê envio incerto como rascunho encerrado sem oferecer repetição', async () => {
    const tela = await abrirRespondida();
    cenario.servico.recusaDoEnvio = problema(0, 'uniplus.client.network_error');
    lista(fechada());
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(tela.textContent).toContain('Inscrição não enviada');
    expect(tela.textContent?.toLowerCase()).not.toContain('tente de novo');
    expect(botao(tela, 'Enviar inscrição')).toBeUndefined();
  });

  it('avisa e bloqueia o reenvio quando a releitura da lista falha', async () => {
    const tela = await abrirRespondida();
    cenario.servico.recusaDoEnvio = problema(0, 'uniplus.client.network_error');
    vi.spyOn(TestBed.inject(MinhasInscricoesService), 'listar').mockReturnValue(
      of(problema(503, 'uniplus.teste')),
    );
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(tela.textContent).toContain('Não conseguimos confirmar se a inscrição foi gravada');
    expect(document.activeElement).toBe(aviso(tela));
    expect(indisponivel(botao(tela, 'Enviar inscrição'))).toBe(true);
    expect(cenario.servico.enviados).toHaveLength(1);
    expect(tela.querySelector('insc-formulario-do-candidato')).not.toBeNull();
  });

  it('repete processamento pendente com o mesmo corpo e chave até receber comprovante', async () => {
    TestBed.configureTestingModule({ providers: [InscricaoDoCandidatoHttp] });
    const http = TestBed.inject(InscricaoDoCandidatoHttp);
    Object.defineProperty(cenario.servico, 'submeter', { value: http.submeter.bind(http) });
    const tela = await abrirRespondida();
    const pedidos = TestBed.inject(HttpTestingController);
    await cenario.irAoUltimoPasso(tela);
    botao(tela, 'Enviar inscrição').click();
    const primeiro = pedidos.expectOne((r) => r.url.endsWith('/inscricao/envio'));
    primeiro.flush(
      {
        type: 'about:blank',
        title: 'Em processamento',
        status: 409,
        code: 'uniplus.idempotency.processing_conflict',
        traceId: 't',
      },
      {
        status: 409,
        statusText: 'Conflict',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await cenario.atenderOFormulario();
    expect(tela.textContent).not.toContain('A inscrição não foi gravada');
    expect(tela.textContent).toContain(
      'O envio anterior ainda está sendo processado. Para repetir o mesmo envio, envie novamente sem alterar as respostas.',
    );
    botao(tela, 'Enviar inscrição').click();
    const segundo = pedidos.expectOne((r) => r.url.endsWith('/inscricao/envio'));
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    expect(segundo.request.headers.get('Idempotency-Key')).toBeTruthy();
    segundo.flush(RECIBO);
    await cenario.atenderOFormulario();
    expect(tela.textContent).not.toContain('Inscrição realizada com sucesso!');
    expect(cenario.fixture.debugElement.injector.get(GravacaoDaInscricao).recibo()).toEqual(RECIBO);
  });
});

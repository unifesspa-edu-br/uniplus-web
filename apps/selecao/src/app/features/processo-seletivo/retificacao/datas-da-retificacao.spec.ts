import { TestBed } from '@angular/core/testing';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it, vi } from 'vitest';
import { DatasDaRetificacaoComponent } from './datas-da-retificacao.component';
import { datasAlteradas, editarData, listarDatas } from './datas-da-retificacao';
import { ResumoDasDatasAlteradasComponent } from './resumo-das-datas-alteradas.component';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: {
    fases: [
      {
        chave: 'fase',
        tipoFaseCodigo: 'INSCRICAO',
        tipoFaseNome: 'Inscrição',
        noMesmoMomentoDaAnterior: false,
        inicio: '2027-01-01T03:00:00.000Z',
        fim: '2027-01-03T02:59:59Z',
        outro: 'preservar',
      },
    ],
  },
  etapas: [{ chave: 'etapa', nome: 'Avaliação', inicio: '2027-02-01T03:00:00Z' }],
} as unknown as DocumentoDaConfiguracao;

function montar() {
  TestBed.configureTestingModule({
    imports: [DatasDaRetificacaoComponent, ResumoDasDatasAlteradasComponent],
    providers: [RetificacaoEmEdicao],
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  const tela = TestBed.createComponent(DatasDaRetificacaoComponent);
  const resumo = TestBed.createComponent(ResumoDasDatasAlteradasComponent);
  tela.detectChanges();
  resumo.detectChanges();
  return { edicao, tela, resumo, estado: edicao };
}
function entrada(tela: ReturnType<typeof montar>['tela'], id: string): HTMLInputElement {
  return (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
    `#${id}`,
  ) as HTMLInputElement;
}
function alterar(campo: HTMLInputElement, valor: string): void {
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
}
function recusa(campo: string, mensagem: string): RecusaDoProblema {
  return { campo, mensagem, codigo: 'codigo', pagina: null, ordem: 0, identificadores: [] };
}

describe('Datas da retificação', () => {
  it('apresenta o título da seção e os títulos dos grupos de datas', () => {
    const { tela } = montar();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelector('section h2.form-section__title')?.textContent).toContain(
      'Datas das fases e etapas',
    );
    const grupos = Array.from(elemento.querySelectorAll('fieldset'));
    expect(grupos).toHaveLength(2);
    expect(
      grupos.map((grupo) =>
        grupo.querySelector('legend > h3.form-section__title')?.textContent?.trim(),
      ),
    ).toEqual(['Fase: Inscrição', 'Etapa: Avaliação']);
  });
  it('mantém a falta na fase pela chave quando a ordem muda', () => {
    const { edicao, estado, tela } = montar();
    const campo = entrada(tela, 'retificacao-fase-0-inicio');
    campo.value = '';
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.dispatchEvent(new Event('input'));
    const fase = documento.cronograma?.fases?.[0];
    if (!fase) throw new Error('Fase ausente');
    const atual = { ...documento, cronograma: { fases: [{ ...fase, chave: 'outra' }, fase] } };
    edicao.trocarBase({ id: 'processo', versao: 2, etag: 'nova', documento: atual });
    tela.detectChanges();
    expect(entrada(tela, 'retificacao-fase-1-inicio')).toBe(campo);
    expect(estado.faltasDasDatas()[0].campo).toBe('/cronograma/fases/1/inicio');
  });
  it('retira a falta e informa o nome da fase que saiu', () => {
    const { edicao, estado, tela } = montar();
    const campo = entrada(tela, 'retificacao-fase-0-inicio');
    campo.value = '';
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.dispatchEvent(new Event('input'));
    const atual = { ...documento, cronograma: { fases: [] } };
    const { datas: retiradas } = edicao.trocarBase({
      id: 'processo',
      versao: 2,
      etag: 'nova',
      documento: atual,
    });
    expect(retiradas).toMatchObject([{ nome: 'Inscrição', campo: 'inicio', retirada: true }]);
    expect(estado.faltasDasDatas()).toEqual([]);
  });
  it('avisa quando a data incompleta mudou na versão atual', () => {
    const { edicao, estado, tela } = montar();
    const campo = entrada(tela, 'retificacao-fase-0-inicio');
    campo.value = '';
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.dispatchEvent(new Event('input'));
    const fase = documento.cronograma?.fases?.[0];
    if (!fase) throw new Error('Fase ausente');
    const atual = {
      ...documento,
      cronograma: { fases: [{ ...fase, inicio: '2027-01-04T03:00:00Z' }] },
    };
    const { datas: mudancas } = edicao.trocarBase({
      id: 'processo',
      versao: 2,
      etag: 'nova',
      documento: atual,
    });
    expect(mudancas).toMatchObject([
      { aoAbrirEra: '2027-01-01T03:00:00.000Z', agoraE: '2027-01-04T03:00:00Z', incompleta: true },
    ]);
    expect(estado.faltasDasDatas()).toHaveLength(1);
  });
  it('avisa uma única vez quando a parte de data alterada e incompleta saiu', () => {
    const { edicao, estado, tela } = montar();
    const campo = entrada(tela, 'retificacao-fase-0-inicio');
    alterar(campo, '2027-01-02T00:00');
    campo.value = '';
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.dispatchEvent(new Event('input'));
    const atual = { ...documento, cronograma: { fases: [] } };
    const { datas: mudancas } = edicao.trocarBase({
      id: 'processo',
      versao: 2,
      etag: 'nova',
      documento: atual,
    });
    expect(mudancas).toHaveLength(1);
    expect(mudancas[0]).toMatchObject({
      aoAbrirEra: '2027-01-01T03:00:00.000Z',
      retirada: true,
      incompleta: true,
    });
    expect(estado.faltasDasDatas()).toEqual([]);
  });
  it('não avisa quando a data incompleta não mudou', () => {
    const { edicao, estado, tela } = montar();
    const campo = entrada(tela, 'retificacao-fase-0-inicio');
    campo.value = '';
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.dispatchEvent(new Event('input'));
    expect(edicao.trocarBase({ id: 'processo', versao: 2, etag: 'nova', documento }).datas).toEqual(
      [],
    );
    expect(estado.faltasDasDatas()).toHaveLength(1);
  });
  it('mantém o objeto da base ao abrir e reler sem edição', () => {
    const { edicao } = montar();
    expect(edicao.documento()).toBe(documento);
    const atual = { ...documento };
    edicao.trocarBase({ id: 'processo', versao: 2, etag: 'nova', documento: atual });
    expect(edicao.documento()).toBe(atual);
  });
  it('atualiza o campo não editado ao reler', () => {
    const { edicao, tela } = montar();
    const fase = documento.cronograma?.fases?.[0];
    if (!fase) throw new Error('Fase ausente');
    const atual = {
      ...documento,
      cronograma: { fases: [{ ...fase, inicio: '2027-01-04T03:00:00Z' }] },
    };
    edicao.trocarBase({ id: 'processo', versao: 2, etag: 'nova', documento: atual });
    tela.detectChanges();
    expect(entrada(tela, 'retificacao-fase-0-inicio').value).toContain('2027-01-04');
  });
  it('preserva o campo pela metade na releitura e o recria ao descartar', () => {
    const { edicao, tela } = montar();
    const campo = entrada(tela, 'retificacao-etapa-0-fim');
    campo.value = '';
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.dispatchEvent(new Event('blur'));
    const escrita = vi.spyOn(campo, 'value', 'set');
    const atual = {
      ...documento,
      etapas: [{ ...documento.etapas?.[0], fim: '2027-02-04T03:00:00Z' }],
    } as DocumentoDaConfiguracao;
    edicao.trocarBase({ id: 'processo', versao: 2, etag: 'nova', documento: atual });
    tela.detectChanges();
    expect(escrita).not.toHaveBeenCalled();
    expect(entrada(tela, 'retificacao-etapa-0-fim')).toBe(campo);
    edicao.descartar();
    tela.detectChanges();
    expect(entrada(tela, 'retificacao-etapa-0-fim')).not.toBe(campo);
    expect(entrada(tela, 'retificacao-etapa-0-fim').value).toContain('2027-02-04');
    expect(edicao.faltasDasDatas()).toEqual([]);
  });
  it('preserva todo o documento e o texto original ao desfazer', () => {
    const parte = listarDatas(documento)[0];
    const alterado = editarData(parte, 'inicio', '2027-01-02T00:00', parte)(documento);
    expect(alterado).toEqual({
      ...documento,
      cronograma: {
        fases: [{ ...documento.cronograma?.fases?.[0], inicio: '2027-01-02T03:00:00Z' }],
      },
    });
    const desfeito = editarData(parte, 'inicio', '2027-01-01T00:00', parte)(alterado);
    expect(desfeito).toEqual(documento);
    expect(desfeito.etapas).toBe(documento.etapas);
  });
  it('preserva segundos e lista diferenças de fase e etapa', () => {
    const [fase, etapa] = listarDatas(documento);
    const primeira = editarData(fase, 'fim', '2027-01-03T23:59:59', fase)(documento);
    const segunda = editarData(etapa, 'inicio', '2027-02-02T00:00', etapa)(primeira);
    expect(segunda.cronograma?.fases?.[0].fim).toBe('2027-01-04T02:59:59Z');
    expect(datasAlteradas(documento, segunda).map(({ parte, campo }) => [parte, campo])).toEqual([
      ['fase', 'fim'],
      ['etapa', 'inicio'],
    ]);
  });
  it('aponta campo incompleto sem gravar e limpa falta ao descartar', () => {
    const { tela, edicao, estado } = montar();
    const campo = entrada(tela, 'retificacao-fase-0-inicio');
    campo.value = '';
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.dispatchEvent(new Event('input'));
    tela.detectChanges();
    expect(edicao.documento()).toBe(documento);
    expect(estado.faltasDasDatas()).toEqual([
      {
        campo: '/cronograma/fases/0/inicio',
        mensagem: 'Complete a data e a hora.',
        mostraAntesDoEnvio: false,
      },
    ]);
    edicao.descartar();
    tela.detectChanges();
    expect(estado.faltasDasDatas()).toEqual([]);
    expect(entrada(tela, 'retificacao-fase-0-inicio').value).toContain('2027-01-01');
  });
  it('remove a data ao esvaziar e a linha do resumo ao desfazer', () => {
    const { tela, resumo, edicao } = montar();
    alterar(entrada(tela, 'retificacao-fase-0-fim'), '');
    tela.detectChanges();
    resumo.detectChanges();
    expect(edicao.documento()?.cronograma?.fases?.[0]).not.toHaveProperty('fim');
    expect(resumo.nativeElement.textContent).toContain('sem data');
    alterar(entrada(tela, 'retificacao-fase-0-fim'), '2027-01-02T23:59:59');
    tela.detectChanges();
    resumo.detectChanges();
    expect(resumo.nativeElement.textContent).toContain('Nenhuma data muda');
  });
  it('mostra recusas do campo e do cabeçalho sem perder mensagens', () => {
    const { tela } = montar();
    tela.componentRef.setInput('recusas', [
      recusa('/cronograma/fases/0/fim', 'Campo recusado'),
      recusa('/cronograma/fases/0/outro', 'Fase recusada'),
      recusa('/etapas', 'Etapas recusadas'),
    ]);
    tela.detectChanges();
    const texto = (tela.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Campo recusado');
    expect(texto).toContain('Fase recusada');
    expect(texto).toContain('Etapas recusadas');
    expect(entrada(tela, 'retificacao-fase-0-fim').getAttribute('aria-invalid')).toBe('true');
  });
  it.each([undefined, null])('restaura a base sem data (%s) ao digitar e apagar', (original) => {
    const etapa = {
      chave: 'etapa',
      nome: 'Avaliação',
      ...(original === null ? { fim: null } : {}),
    };
    const base = { ...documento, etapas: [etapa] } as unknown as DocumentoDaConfiguracao;
    const parte = listarDatas(base)[1];
    const preenchido = editarData(parte, 'fim', '2027-02-02T00:00', parte)(base);
    const apagado = editarData(parte, 'fim', '', parte)(preenchido);
    expect(apagado).toEqual(base);
    expect(datasAlteradas(base, apagado)).toEqual([]);
  });
  it('considera ausente e nulo equivalentes no resumo', () => {
    const comNulo = { ...documento, etapas: [{ ...documento.etapas?.[0], fim: null }] };
    expect(datasAlteradas(documento, JSON.parse(JSON.stringify(comNulo)))).toEqual([]);
  });
  it('mostra a falta após sair do campo e mantém a falta desde a digitação', () => {
    const { tela, estado } = montar();
    const campo = entrada(tela, 'retificacao-fase-0-inicio');
    campo.value = '';
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.dispatchEvent(new Event('input'));
    tela.detectChanges();
    expect(estado.faltasDasDatas()).toHaveLength(1);
    expect(campo.getAttribute('aria-invalid')).toBeNull();
    expect(tela.nativeElement.textContent).not.toContain('Complete a data e a hora.');
    campo.dispatchEvent(new Event('blur'));
    tela.detectChanges();
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(
      document.getElementById(campo.getAttribute('aria-describedby') ?? '')?.textContent ??
        tela.nativeElement.textContent,
    ).toContain('Complete a data e a hora.');
  });
  it('mostra faltas quando solicitado e limpa o estado ao abrir ou fechar', () => {
    const { tela, estado, edicao } = montar();
    const campo = entrada(tela, 'retificacao-fase-0-inicio');
    campo.value = '';
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.dispatchEvent(new Event('input'));
    tela.componentRef.setInput('mostrarFaltas', true);
    tela.detectChanges();
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(tela.nativeElement.textContent).toContain('Complete a data e a hora.');
    const revisao = edicao.revisaoDaEdicao();
    edicao.fechar();
    expect(edicao.revisaoDaEdicao()).toBe(revisao + 1);
    expect(estado.faltasDasDatas()).toEqual([]);
    edicao.abrir({ id: 'processo', versao: 2, etag: 'outra', documento });
    tela.detectChanges();
    expect(edicao.revisaoDaEdicao()).toBe(revisao + 2);
    expect(estado.faltasDasDatas()).toEqual([]);
    expect(entrada(tela, 'retificacao-fase-0-inicio')).not.toBe(campo);
  });
  it('leva o foco do resumo ao campo alterado', () => {
    const { tela, resumo } = montar();
    document.body.append(tela.nativeElement, resumo.nativeElement);
    const campo = entrada(tela, 'retificacao-fase-0-fim');
    campo.scrollIntoView = () => undefined;
    alterar(campo, '2027-01-03T23:59:59');
    tela.detectChanges();
    resumo.detectChanges();
    const botao = (resumo.nativeElement as HTMLElement).querySelector('button');
    botao?.click();
    expect(document.activeElement).toBe(campo);
    tela.nativeElement.remove();
    resumo.nativeElement.remove();
  });
});

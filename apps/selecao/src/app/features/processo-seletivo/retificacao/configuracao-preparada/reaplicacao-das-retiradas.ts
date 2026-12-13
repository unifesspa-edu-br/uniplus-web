import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { nomeDoFormulario } from '../nome-do-formulario';

type Documento = DocumentoDaConfiguracao;
type Formulario = NonNullable<Documento['formularios']>[number];

export function reaplicarRetiradas(
  base: Documento,
  atual: Documento,
  editado: Documento,
  faseAberta: (chave: string) => boolean,
) {
  const mantidos = new Set((editado.formularios ?? []).map((item) => item.codigo));
  const retirados = (base.formularios ?? []).filter((item) => !mantidos.has(item.codigo));
  const impedidos = retirados.filter((item) => !podeRetirar(item, atual, faseAberta));
  const chaves = new Set(
    retirados.filter((item) => !impedidos.includes(item)).map((item) => item.codigo),
  );
  return { documento: semFormularios(atual, chaves), conflitos: impedidos.map(descrever) };
}

function podeRetirar(item: Formulario, atual: Documento, faseAberta: (chave: string) => boolean) {
  const chave = item.faseChave;
  return (
    !!chave &&
    !!atual.cronograma?.fases?.some((fase) => fase.chave === chave) &&
    !!atual.formularios?.some(
      (formulario) => formulario.codigo === item.codigo && formulario.faseChave === chave,
    ) &&
    faseAberta(chave)
  );
}

function semFormularios(documento: Documento, chaves: ReadonlySet<string>): Documento {
  return !chaves.size || !documento.formularios
    ? documento
    : {
        ...documento,
        formularios: documento.formularios.filter((item) => !chaves.has(item.codigo)),
      };
}

function descrever(item: Formulario) {
  return {
    parte: 'formulario' as const,
    chave: item.codigo,
    nome: nomeDoFormulario(item.titulo),
  };
}

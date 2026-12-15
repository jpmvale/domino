import { useLayoutEffect, useState } from 'react';
import type { PublicPlayer } from '@domino/protocol';
import type { MatchView, TipoDeBatida } from '@domino/rules';

/** O que as peças da tela da mesa compartilham: cores de dupla, nomes e medida. */

export type Enviar = (tipo: string, payload?: unknown) => void;

export const NOME_BATIDA: Record<TipoDeBatida, string> = {
  SIMPLES: 'batida simples',
  CARROCA: 'batida de carroça',
  LA_E_LO: 'lá-e-lô',
  CRUZADA: 'cruzada',
};

/** A cor de cada equipe, pelo índice em `MatchView.equipes`. */
export const COR_EQUIPE = ['var(--avatar-sky)', 'var(--avatar-orange)', 'var(--avatar-lime)', 'var(--avatar-rose)'];

/** Nome de uma equipe: os apelidos, ou "Você e Fulano". */
export function nomeDaEquipe(equipe: string[], porId: Map<string, PublicPlayer>, eu: string | null): string {
  const nomes = equipe.map((id) => (id === eu ? 'Você' : porId.get(id)?.nickname ?? 'Alguém'));
  return nomes.join(' e ');
}

/** As últimas jogadas em texto, da mais nova para a mais velha. */
export function narrar(view: MatchView, porId: Map<string, PublicPlayer>, eu: string, quantas = 6): string[] {
  const nome = (id: string | null) => (id === null ? '' : id === eu ? 'Você' : porId.get(id)?.nickname ?? 'Alguém');
  return [...view.log].reverse().slice(0, quantas).map((l) => {
    switch (l.tipo) {
      case 'JOGOU': return `${nome(l.playerId)} jogou ${l.tileId?.replace('-', ':')}`;
      case 'COMPROU': return `${nome(l.playerId)} comprou ${l.quantidade}`;
      case 'PASSOU': return `${nome(l.playerId)} passou`;
      case 'PONTUOU': return `${nome(l.playerId)} fez ${l.pontos} pontos`;
      case 'BATEU': return `${nome(l.playerId)} bateu`;
      case 'TRANCOU': return 'Jogo trancado';
      case 'NOVA_MAO': return `Mão ${l.mao}: ${nome(l.playerId)} começa`;
      default: return '';
    }
  }).filter((t) => t !== '');
}

export interface Medida { w: number; h: number }

/**
 * O tamanho de um elemento em px, acompanhando redimensionamento e rotação.
 *
 * Devolve uma função de `ref` (e não um objeto): a bandeja da mão entra e sai
 * da tela, e só assim a medida recomeça quando o elemento volta.
 */
export function useMedida<T extends HTMLElement>(): [(el: T | null) => void, Medida | null] {
  const [el, setEl] = useState<T | null>(null);
  const [medida, setMedida] = useState<Medida | null>(null);
  useLayoutEffect(() => {
    if (!el) return;
    const medir = () => {
      const w = Math.round(el.clientWidth);
      const h = Math.round(el.clientHeight);
      setMedida((m) => (m && m.w === w && m.h === h ? m : { w, h }));
    };
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, medida];
}

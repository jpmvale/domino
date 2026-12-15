import { useEffect, useState } from 'react';
import type { Aviso } from '../state/loja';
import { IconeAlerta, IconeEstrela, IconeInfo } from './Icones';

/** Mais que isto empilhado tapa a mesa; o mais velho cede a vez. */
const MAXIMO = 3;

const ICONE = { info: IconeInfo, erro: IconeAlerta, ponto: IconeEstrela } as const;

/**
 * Os avisos de passagem: quem pontuou, quem passou, o que deu errado.
 *
 * Mora dentro de `.flutuantes` (ver `App`), que é quem posiciona — a tela
 * empurra a pilha com `--avisos-topo`. Aqui só se cuida da entrada e da saída:
 * a loja tira o aviso da lista de uma vez, então quem saiu fica guardado em
 * `saindo` pelo tempo da animação, para os de baixo subirem deslizando em vez
 * de pular.
 */
export function Avisos({ avisos }: { avisos: Aviso[] }) {
  const [anterior, setAnterior] = useState(avisos);
  const [saindo, setSaindo] = useState<Aviso[]>([]);

  // Estado derivado da prop, calculado no próprio render: com `useEffect` o
  // aviso sumiria por um quadro antes de voltar para animar a saída.
  if (anterior !== avisos) {
    const visiveis = avisos.slice(-MAXIMO);
    const foram = anterior.slice(-MAXIMO).filter((v) => !visiveis.some((a) => a.id === v.id));
    setAnterior(avisos);
    if (foram.length > 0) setSaindo((s) => [...s.filter((v) => !foram.some((f) => f.id === v.id)), ...foram].slice(-MAXIMO));
  }

  // Rede de segurança: aba em segundo plano pausa a animação e o
  // `animationend` não vem; o relógio, mesmo atrasado, vem.
  useEffect(() => {
    if (saindo.length === 0) return;
    const t = setTimeout(() => setSaindo([]), 600);
    return () => clearTimeout(t);
  }, [saindo]);

  const visiveis = avisos.slice(-MAXIMO);
  const fila = [
    ...saindo.filter((s) => !visiveis.some((a) => a.id === s.id)).map((a) => ({ a, sai: true })),
    ...visiveis.map((a) => ({ a, sai: false })),
  ].sort((x, y) => x.a.id - y.a.id);

  return (
    <div className="avisos" aria-live="polite">
      {fila.map(({ a, sai }) => {
        const Icone = ICONE[a.tipo];
        return (
          <div
            key={a.id}
            className={`aviso-vaga${sai ? ' aviso-vaga--saindo' : ''}`}
            aria-hidden={sai || undefined}
            onAnimationEnd={sai ? (e) => {
              if (e.target === e.currentTarget) setSaindo((s) => s.filter((v) => v.id !== a.id));
            } : undefined}
          >
            <div className="aviso-recorte">
              <div className={`aviso aviso--${a.tipo}`}>
                <Icone tamanho={16} />
                <span className="aviso-texto">{a.texto}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

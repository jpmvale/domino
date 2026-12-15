import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BOT_DIFFICULTIES, LIMITS, type BotDifficulty, type ChatMessage, type PublicPlayer, type RoomView } from '@domino/protocol';
import { METAS, opcoesDoModo, type MatchOptions } from '@domino/rules';
import { Avatar } from '../components/Avatar';
import { Chat } from '../components/Chat';
import { Gaveta } from '../components/Gaveta';
import {
  IconeChat, IconeCheck, IconeCopiar, IconeCompartilhar, IconeCoroa, IconeLink, IconeLixeira, IconeMais,
  IconeMudo, IconeOlho, IconePessoaFora, IconeRegras, IconeRelogio, IconeRobo, IconeSair, IconeSemConexao,
  IconeSom, IconeTresPontos,
} from '../components/Icones';
import { Pedra } from '../components/Pedra';
import { linkDoConvite } from '../net/sessao';
import { avisar } from '../state/loja';

const NOME_DIFICULDADE: Record<BotDifficulty, string> = { FACIL: 'fácil', MEDIO: 'médio', DIFICIL: 'difícil' };

/** Uma linha sobre o modo escolhido: o bastante para decidir sem abrir as regras. */
const SOBRE_O_MODO: Record<MatchOptions['modo'], string> = {
  BATIDA: 'Só o fim da mão pontua: bater vale de 1 a 4 pontos, conforme a batida.',
  MULTIPLO_DE_5: 'Toda jogada que deixa a soma das pontas em múltiplo de 5 marca essa soma.',
};
const NOME_DO_MODO: Record<MatchOptions['modo'], string> = { BATIDA: 'Batida', MULTIPLO_DE_5: 'Múltiplo de 5' };

/**
 * Onde cada assento fica em volta da mesinha, na ordem da sala. Sentido
 * horário a partir do alto: assim o 1º fica de frente para o 3º e o 2º para o
 * 4º — que é exatamente a regra das duplas.
 */
const LUGARES = ['topo', 'dir', 'base', 'esq'] as const;
type Lugar = (typeof LUGARES)[number];

type Enviar = (tipo: string, payload?: unknown) => void;

/** A partir daqui o chat cabe ao lado da mesa. Casa com `entrada.css`. */
const TELA_LARGA = '(min-width: 900px)';

function useTelaLarga(): boolean {
  return useSyncExternalStore(
    (avisa) => {
      if (typeof window.matchMedia !== 'function') return () => {};
      const mq = window.matchMedia(TELA_LARGA);
      mq.addEventListener('change', avisa);
      return () => mq.removeEventListener('change', avisa);
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(TELA_LARGA).matches,
  );
}

/** A sala de espera: convite, quem senta onde, as regras da partida e o pronto. */
export function Lobby({
  sala, eu, chat, enviar, aoSair, aoAbrirRegras,
}: {
  sala: RoomView;
  eu: string;
  chat: ChatMessage[];
  enviar: Enviar;
  aoSair: () => void;
  aoAbrirRegras: () => void;
}) {
  const souHost = sala.hostId === eu;
  const euJogador = sala.players.find((p) => p.id === eu);
  const porId = new Map(sala.players.map((p) => [p.id, p]));
  const sentados = sala.ordem.map((id) => porId.get(id)).filter((p): p is PublicPlayer => p !== undefined);
  const assistindo = sala.players.filter((p) => p.isSpectator);
  const duplas = sala.options.duplas && sentados.length === 4;
  const faltaPronto = sentados.filter((p) => !p.pronto);
  const podeComecar = sentados.length >= LIMITS.minPlayers && faltaPronto.length === 0 && sentados.some((p) => !p.bot);
  const temVaga = sentados.length < LIMITS.maxPlayers;
  const [dificuldade, setDificuldade] = useState<BotDifficulty>('MEDIO');
  const host = porId.get(sala.hostId ?? '');
  const larga = useTelaLarga();

  // ── Convite ────────────────────────────────────────────────────────────
  // `copiado` troca o ícone do botão por um check por um instante: o aviso
  // some sozinho lá no alto, e o retorno fica também onde o dedo está.
  const [copiado, setCopiado] = useState<'codigo' | 'link' | null>(null);
  const relogioDoCopiado = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(relogioDoCopiado.current), []);
  const marcarCopiado = (o: 'codigo' | 'link') => {
    setCopiado(o);
    window.clearTimeout(relogioDoCopiado.current);
    relogioDoCopiado.current = window.setTimeout(() => setCopiado(null), 1600);
  };

  const link = linkDoConvite(sala.code);
  const copiarLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      avisar('Link copiado');
      marcarCopiado('link');
    } catch {
      avisar(link);
    }
  };
  const copiarCodigo = async () => {
    try {
      await navigator.clipboard.writeText(sala.code);
      avisar('Código copiado');
      marcarCopiado('codigo');
    } catch {
      avisar(sala.code);
    }
  };
  const compartilhar = async () => {
    const texto = `Bora jogar dominó? Entra na mesa ${sala.code}:`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Dominó', text: texto, url: link });
        return;
      }
    } catch { /* cancelou: tenta copiar */ }
    await copiarLink();
  };

  // ── Regras e assentos ──────────────────────────────────────────────────
  const mudarOpcoes = (o: Partial<MatchOptions>) => enviar('host:setOptions', { options: { ...sala.options, ...o } });
  /** Dois sentados trocam de lugar: é assim que o anfitrião monta as duplas. */
  const trocar = (a: string, b: string) => {
    const ordem = [...sala.ordem];
    const i = ordem.indexOf(a);
    const j = ordem.indexOf(b);
    if (i < 0 || j < 0 || i === j) return;
    [ordem[i], ordem[j]] = [ordem[j]!, ordem[i]!];
    enviar('host:setOrdem', { ordem });
  };

  // As opções de um assento abrem numa gaveta. Guarda-se só o id: se a pessoa
  // sair da mesa com a gaveta aberta, `emOpcoes` some e a gaveta fecha.
  const [opcoesDe, setOpcoesDe] = useState<string | null>(null);
  const emOpcoes = opcoesDe ? sentados.find((p) => p.id === opcoesDe) : undefined;
  const temOpcoes = (p: PublicPlayer) => souHost && (sentados.length > 1 || p.id !== eu);

  // ── Chat ───────────────────────────────────────────────────────────────
  // Na tela estreita o chat mora numa gaveta. O que chegou com ela fechada
  // conta como não lido — estado só desta tela, guardado pelo id da última
  // mensagem vista (o histórico da sala é uma janela que desliza).
  const [chatAberto, setChatAberto] = useState(false);
  const ultimaDoChat = chat.at(-1)?.id ?? null;
  const [ultimaVista, setUltimaVista] = useState<string | null>(ultimaDoChat);
  const chatVisivel = larga || chatAberto;
  useEffect(() => {
    if (chatVisivel) setUltimaVista(ultimaDoChat);
  }, [chatVisivel, ultimaDoChat]);
  const desde = ultimaVista ? chat.findIndex((m) => m.id === ultimaVista) : -1;
  const naoLidas = chatVisivel ? 0 : chat.slice(desde + 1).filter((m) => m.playerId !== eu).length;

  const oChat = (
    <Chat
      mensagens={chat}
      jogadores={sala.players}
      eu={eu}
      silenciado={euJogador?.silenciado ?? false}
      aoEnviar={(text) => enviar('chat:send', { text })}
      preencher
    />
  );

  // ── Barra de ação ──────────────────────────────────────────────────────
  const sentado = euJogador !== undefined && !euJogador.isSpectator;
  const pronto = sentado && euJogador.pronto;
  let estado: string;
  if (souHost) {
    if (sentados.length < LIMITS.minPlayers) estado = 'Precisa de pelo menos 2 na mesa.';
    else if (faltaPronto.length > 0) estado = `Esperando: ${faltaPronto.map((p) => p.nickname).join(', ')}`;
    else if (!podeComecar) estado = 'Precisa de pelo menos uma pessoa na mesa.';
    else estado = 'Todo mundo pronto. É só começar.';
  } else if (!sentado) {
    estado = temVaga ? 'Você está assistindo.' : 'Você está assistindo. A mesa está cheia.';
  } else if (host) {
    estado = `Quem começa a partida é ${host.nickname}.`;
  } else {
    estado = pronto ? 'Você está pronto.' : 'Avise quando estiver pronto.';
  }

  // O convite é a ação principal enquanto falta gente; com a mesa cheia,
  // recua para tonal. No celular é uma faixa sob o cabeçalho; na tela larga
  // cabe no próprio cabeçalho, ao lado do código.
  const oConvite = (
    <div className="lobby-convite">
      <button className={temVaga ? 'cresce' : 'tonal cresce'} onClick={() => void compartilhar()}>
        <IconeCompartilhar tamanho={18} />Convidar pelo link
      </button>
      <button
        className="fantasma botao-icone"
        aria-label="Copiar link do convite"
        data-copiado={copiado === 'link' || undefined}
        onClick={() => void copiarLink()}
      >
        {copiado === 'link' ? <IconeCheck traco={2.25} /> : <IconeLink />}
      </button>
    </div>
  );

  return (
    <div className="lobby">
      <header className="lobby-topo">
        <div className="lobby-sala">
          <span className="rotulo">sala</span>
          <button
            className="lobby-codigo"
            onClick={() => void copiarCodigo()}
            aria-label={`Copiar o código da sala, ${sala.code.split('').join(' ')}`}
            data-copiado={copiado === 'codigo' || undefined}
          >
            <strong>{sala.code}</strong>
            {copiado === 'codigo' ? <IconeCheck tamanho={16} traco={2.25} /> : <IconeCopiar tamanho={16} />}
          </button>
        </div>
        <div className="lobby-topo-acoes">
          {larga && oConvite}
          {!larga && (
            <button className="fantasma botao-icone lobby-topo-chat" aria-label="Abrir chat" onClick={() => setChatAberto(true)}>
              <IconeChat />
              {naoLidas > 0 && <span className="selo selo--canto">{naoLidas > 9 ? '9+' : naoLidas}</span>}
            </button>
          )}
          <button className="fantasma lobby-topo-botao" onClick={aoAbrirRegras}>
            <IconeRegras tamanho={18} />Regras
          </button>
          <button className="fantasma lobby-topo-botao" onClick={aoSair}>
            <IconeSair tamanho={18} />Sair
          </button>
        </div>
      </header>

      <div className="lobby-corpo">
        <div className="lobby-principal">
          {!larga && oConvite}

          <div className="lobby-quadros">
            <section className="lobby-mesa" aria-label="Mesa">
              <div className="lobby-mesa-cabeca">
                <span className="rotulo">na mesa · {sentados.length}/{LIMITS.maxPlayers}</span>
                {duplas && <span className="lobby-legenda">de frente = mesma dupla</span>}
              </div>

              <div className="mesinha" data-duplas={duplas || undefined}>
                {LUGARES.map((lugar, i) => {
                  const p = sentados[i];
                  if (!p) {
                    return (
                      <button key={lugar} className={`lugar-vago lugar--${lugar}`} onClick={() => void compartilhar()}>
                        <span className="lugar-vago-mais" aria-hidden><IconeMais tamanho={18} /></span>
                        <span className="lugar-vago-texto">
                          <span className="lugar-vago-titulo">Lugar vago</span>
                          <span className="lugar-vago-acao">Convidar</span>
                        </span>
                      </button>
                    );
                  }
                  return (
                    <Assento
                      key={p.id}
                      jogador={p}
                      lugar={lugar}
                      souEu={p.id === eu}
                      anfitriao={p.id === sala.hostId}
                      dupla={duplas ? (i % 2 === 0 ? 'a' : 'b') : null}
                      parceiro={duplas ? sentados[(i + 2) % 4]!.nickname : null}
                      grande={larga}
                      aoAbrirOpcoes={temOpcoes(p) ? () => setOpcoesDe(p.id) : null}
                    />
                  );
                })}
                <div className="mesinha-tampo" aria-hidden>
                  <Pedra tileId="5-5" largura={larga ? 24 : 18} />
                  <Pedra tileId="5-3" largura={larga ? 24 : 18} deitada />
                </div>
              </div>

              {souHost && temVaga && (
                <div className="lobby-bot">
                  <span className="lobby-bot-rotulo"><IconeRobo tamanho={18} /><span>Completar com bot</span></span>
                  <div className="segmentado lobby-bot-nivel" role="group" aria-label="Dificuldade do bot">
                    {BOT_DIFFICULTIES.map((d) => (
                      <button key={d} aria-pressed={dificuldade === d} onClick={() => setDificuldade(d)}>{NOME_DIFICULDADE[d]}</button>
                    ))}
                  </div>
                  <button className="tonal" onClick={() => enviar('host:addBot', { difficulty: dificuldade })}>+ Bot</button>
                </div>
              )}
              {!souHost && temVaga && (
                <p className="lobby-nota">Tem lugar vago: mande o link para quem falta.</p>
              )}
              {assistindo.length > 0 && (
                <p className="lobby-nota">
                  <IconeOlho tamanho={16} />
                  <span>Assistindo: {assistindo.map((p) => p.nickname).join(', ')}</span>
                </p>
              )}
            </section>

            <RegrasDaPartida
              opcoes={sala.options}
              souHost={souHost}
              host={host}
              aoEscolherModo={(m) => enviar('host:setOptions', { options: opcoesDoModo(m) })}
              aoMudar={mudarOpcoes}
            />
          </div>

          {/* A ação da vez, sempre ao alcance: gruda no pé da tela enquanto o
              resto rola e pousa no fim do conteúdo, sem cobrir nada. */}
          <footer className="lobby-barra">
            <div className="lobby-barra-estado">
              <p role="status">{estado}</p>
              {sentado && (
                <button className="sutil botao--pequeno" onClick={() => enviar('player:setSpectator', { spectator: true })}>
                  <IconeOlho tamanho={16} />Assistir
                </button>
              )}
            </div>
            <div className="lobby-barra-acoes">
              {sentado ? (
                <button
                  // Pronto, "não estou pronto" vira a saída discreta; para o
                  // anfitrião pronto, o destaque passa a ser do começar.
                  className={pronto ? `fantasma botao--grande${souHost ? ' lobby-barra-menor' : ''}` : 'botao--grande'}
                  onClick={() => enviar('player:setPronto', { pronto: !pronto })}
                >
                  {pronto ? 'Não estou pronto' : <><IconeCheck tamanho={18} traco={2.25} />Estou pronto</>}
                </button>
              ) : (
                <button
                  className={souHost ? 'fantasma botao--grande' : 'botao--grande'}
                  disabled={!temVaga}
                  onClick={() => enviar('player:setSpectator', { spectator: false })}
                >
                  Sentar na mesa
                </button>
              )}
              {souHost && (
                <button className="botao--grande" disabled={!podeComecar} onClick={() => enviar('host:startMatch')}>
                  Começar partida
                </button>
              )}
            </div>
          </footer>
        </div>

        {larga && (
          <aside className="lobby-conversa cartao" aria-label="Conversa">
            <span className="rotulo">conversa</span>
            {oChat}
          </aside>
        )}
      </div>

      {!larga && chatAberto && (
        <Gaveta titulo="Conversa" aoFechar={() => setChatAberto(false)} alta>
          {oChat}
        </Gaveta>
      )}

      {emOpcoes && (
        <Gaveta titulo={`Opções de ${emOpcoes.nickname}`} aoFechar={() => setOpcoesDe(null)}>
          <div className="lobby-opcoes">
            {sentados.length > 1 && (
              <div className="lobby-opcoes-grupo">
                <span className="rotulo">trocar de lugar com</span>
                {sentados.filter((o) => o.id !== emOpcoes.id).map((o) => (
                  <button
                    key={o.id}
                    className="tonal lobby-opcao"
                    aria-label={`Trocar ${emOpcoes.nickname} de lugar com ${o.nickname}`}
                    onClick={() => { setOpcoesDe(null); trocar(emOpcoes.id, o.id); }}
                  >
                    <Avatar avatar={o.avatar} tamanho={28} />
                    <span className="truncar cresce">{o.nickname}{o.id === eu && ' (você)'}</span>
                  </button>
                ))}
                {sala.options.duplas && (
                  <p className="fraco">Com 4 na mesa, quem senta de frente forma dupla.</p>
                )}
              </div>
            )}
            {emOpcoes.bot ? (
              <button
                className="perigo"
                aria-label={`Tirar ${emOpcoes.nickname}`}
                onClick={() => { setOpcoesDe(null); enviar('host:removeBot', { playerId: emOpcoes.id }); }}
              >
                <IconeLixeira tamanho={18} />Tirar bot da mesa
              </button>
            ) : emOpcoes.id !== eu ? (
              <div className="lobby-opcoes-grupo">
                <button
                  className="fantasma"
                  onClick={() => { setOpcoesDe(null); enviar('host:silenciar', { playerId: emOpcoes.id, silenciado: !emOpcoes.silenciado }); }}
                >
                  {emOpcoes.silenciado ? <><IconeSom tamanho={18} />Liberar chat</> : <><IconeMudo tamanho={18} />Silenciar</>}
                </button>
                <button
                  className="perigo"
                  onClick={() => { setOpcoesDe(null); enviar('host:kick', { playerId: emOpcoes.id }); }}
                >
                  <IconePessoaFora tamanho={18} />Expulsar
                </button>
              </div>
            ) : null}
          </div>
        </Gaveta>
      )}
    </div>
  );
}

/**
 * Um lugar ocupado. O nome vem inteiro sempre que cabe (quebra em duas linhas
 * antes de cortar); o pronto aparece duas vezes de propósito — a marca no
 * canto do avatar, para bater o olho na mesa toda, e a palavra, para não
 * depender de cor nem de ícone.
 */
function Assento({ jogador, lugar, souEu, anfitriao, dupla, parceiro, grande, aoAbrirOpcoes }: {
  jogador: PublicPlayer;
  lugar: Lugar;
  souEu: boolean;
  anfitriao: boolean;
  dupla: 'a' | 'b' | null;
  parceiro: string | null;
  /** Na tela larga sobra feltro: o avatar cresce. */
  grande: boolean;
  aoAbrirOpcoes: (() => void) | null;
}) {
  const caiu = !jogador.bot && jogador.connection === 'DESCONECTADO';
  return (
    <div
      className={`assento-lobby lugar--${lugar}`}
      data-pronto={jogador.pronto || undefined}
      data-eu={souEu || undefined}
      data-dupla={dupla ?? undefined}
    >
      <span className="assento-lobby-avatar">
        <Avatar avatar={jogador.avatar} tamanho={grande ? 56 : 44} />
        <span className="assento-lobby-marca" aria-hidden>
          {jogador.pronto ? <IconeCheck tamanho={12} traco={3} /> : <IconeRelogio tamanho={12} traco={2.25} />}
        </span>
      </span>
      <span className="assento-lobby-texto">
        <span className="assento-lobby-nome">
          {jogador.nickname}
          {anfitriao && <IconeCoroa tamanho={14} titulo="anfitrião" className="assento-lobby-coroa" />}
        </span>
        <span className="assento-lobby-sub">
          <span className="assento-lobby-estado">{jogador.pronto ? 'Pronto' : 'Esperando'}</span>
          {souEu && <span>você</span>}
          {jogador.bot && <span><IconeRobo tamanho={14} />{NOME_DIFICULDADE[jogador.bot.difficulty]}</span>}
          {caiu && <span className="assento-lobby-caiu"><IconeSemConexao tamanho={14} />caiu</span>}
          {jogador.silenciado && <span><IconeMudo tamanho={14} titulo="silenciado" /></span>}
        </span>
        {parceiro && <span className="sr-only">dupla com {parceiro}</span>}
      </span>
      {aoAbrirOpcoes && (
        <button
          className="sutil botao-icone botao--pequeno assento-lobby-opcoes"
          aria-label={`Opções para ${jogador.nickname}`}
          onClick={aoAbrirOpcoes}
        >
          <IconeTresPontos />
        </button>
      )}
    </div>
  );
}

/**
 * As regras da partida. O anfitrião mexe; os outros leem o mesmo cartão como
 * ficha — valores escritos, sem controle apagado fingindo que dá para tocar.
 */
function RegrasDaPartida({ opcoes, souHost, host, aoEscolherModo, aoMudar }: {
  opcoes: MatchOptions;
  souHost: boolean;
  host: PublicPlayer | undefined;
  aoEscolherModo: (m: MatchOptions['modo']) => void;
  aoMudar: (o: Partial<MatchOptions>) => void;
}) {
  if (!souHost) {
    return (
      <section className="cartao lobby-regras" aria-label="Regras da partida">
        <div className="lobby-regras-cabeca">
          <span className="rotulo">regras da partida</span>
          {host && <span className="lobby-legenda"><IconeCoroa tamanho={14} />quem escolhe é {host.nickname}</span>}
        </div>
        <dl className="lobby-ficha">
          <div className="lobby-ficha-modo">
            <dt>Modo</dt>
            <dd>
              <strong>{NOME_DO_MODO[opcoes.modo]}</strong>
              <span className="fraco">{SOBRE_O_MODO[opcoes.modo]}</span>
            </dd>
          </div>
          <div>
            <dt>Partida até</dt>
            <dd><strong className="num">{opcoes.meta}</strong> pontos</dd>
          </div>
          <div>
            <dt>Duplas com 4 jogadores</dt>
            <dd><SimOuNao valor={opcoes.duplas} /></dd>
          </div>
          <div>
            <dt>Carroças abrem (a partir da segunda)</dt>
            <dd><SimOuNao valor={opcoes.carrocasAbrem} /></dd>
          </div>
        </dl>
      </section>
    );
  }
  return (
    <section className="cartao lobby-regras" aria-label="Regras da partida">
      <span className="rotulo">regras da partida</span>
      <div className="lobby-regras-bloco">
        <div className="segmentado" role="group" aria-label="Modo">
          {(['BATIDA', 'MULTIPLO_DE_5'] as const).map((m) => (
            <button key={m} aria-pressed={opcoes.modo === m} onClick={() => aoEscolherModo(m)}>
              {NOME_DO_MODO[m]}
            </button>
          ))}
        </div>
        <p className="fraco">{SOBRE_O_MODO[opcoes.modo]}</p>
      </div>
      <div className="lobby-regras-bloco">
        <div className="lobby-meta-cabeca">
          <span id="lobby-meta">Partida até</span>
          <span className="fraco num">{opcoes.meta} pontos</span>
        </div>
        <div className="segmentado lobby-meta" role="group" aria-labelledby="lobby-meta">
          {METAS[opcoes.modo].map((m) => (
            <button key={m} className="num" aria-pressed={opcoes.meta === m} onClick={() => aoMudar({ meta: m })}>
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="lobby-interruptores">
        <Interruptor
          rotulo="Duplas com 4 jogadores"
          descricao="Quem senta de frente joga junto."
          ligado={opcoes.duplas}
          aoMudar={(v) => aoMudar({ duplas: v })}
        />
        <Interruptor
          rotulo="Carroças abrem (a partir da segunda)"
          descricao="Elas abrem as laterais e viram três pontas."
          ligado={opcoes.carrocasAbrem}
          aoMudar={(v) => aoMudar({ carrocasAbrem: v })}
        />
      </div>
    </section>
  );
}

function SimOuNao({ valor }: { valor: boolean }) {
  return valor
    ? <span className="lobby-sim"><IconeCheck tamanho={16} traco={2.5} />Sim</span>
    : <span className="lobby-nao">Não</span>;
}

/**
 * O nome acessível do switch é só o rótulo (`aria-label`); a descrição vai
 * por `aria-describedby`, para o leitor de tela não emendar as duas frases.
 */
function Interruptor({ rotulo, descricao, ligado, aoMudar }: {
  rotulo: string; descricao: string; ligado: boolean; aoMudar: (v: boolean) => void;
}) {
  const id = `sw-${rotulo.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <label className="lobby-interruptor">
      <span className="lobby-interruptor-texto">
        <span>{rotulo}</span>
        <span className="fraco" id={id}>{descricao}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={rotulo}
        aria-describedby={id}
        checked={ligado}
        onChange={(e) => aoMudar(e.target.checked)}
      />
    </label>
  );
}

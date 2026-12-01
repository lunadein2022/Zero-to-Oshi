// 실시간 합방(PvP) 규칙: 대기실(누가 접속해 있나 · 빠른 매칭 · 도전 신청) → 방(3라운드 동시 진행)
// 메시지 통로는 src/net/transport.ts. 이 파일은 화면 없이 메시지 규칙만 다룬다(테스트는 메모리 통로로).
//
// 대기실 주제 <root>/lobby
//   hello  { p, queue }        5초마다. 12초 동안 소식이 없으면 나간 것으로 본다
//   invite { to, inv, quick }  도전 신청 (quick: 빠른 매칭끼리는 받는 쪽이 자동 수락)
//   accept { to, inv, room, seed }  수락 → 둘 다 방으로
//   decline { to, inv }
// 방 주제 <root>/room/<room>
//   ready { round } · go { round } (방장이 둘 다 준비되면) · prog { round, score, combo } · done { round, score, maxCombo }
//   ping { round, ready, scores } (3초마다: 놓친 준비 · 점수 메시지를 여기서 다시 맞춘다) · emote { text } · leave
// 방장 = id 가 더 작은 쪽. 같은 종목 · 같은 문제(seed)로 동시에 하고, 둘 다 끝나면 점수를 비교한다.
import type { Json, Transport } from '../net/transport';
import { TOPIC_ROOT } from '../net/transport';

export interface PvpProfile { id: string; name: string; char: string; lv: number; followers: number; title?: string; /** 합방 세팅 기본 능력치 */ pow?: number }
export interface Peer { p: PvpProfile; queue: boolean; seen: number }
export const PVP = {
  /** 라운드 점수 상한 (미니게임 100 + 기본 능력치 추가 점수 15) */
  maxScore: 115,
  helloEvery: 5000, peerTtl: 12000, pingEvery: 3000, dropAfter: 15000, progEvery: 600,
  rounds: ['song', 'game', 'talk'] as const,
};
const lobbyTopic = `${TOPIC_ROOT}/lobby`;
const roomTopic = (room: string) => `${TOPIC_ROOT}/room/${room}`;
const rid = () => Math.random().toString(36).slice(2, 10);

const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length < 80;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** 받은 프로필을 믿지 않고 모양 · 길이를 확인한다 (공개 통로라 아무나 보낼 수 있다) */
export function cleanProfile(v: unknown): PvpProfile | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Json;
  if (!isStr(o.id) || !isStr(o.name) || !isStr(o.char) || !isNum(o.lv) || !isNum(o.followers)) return null;
  return { id: o.id.slice(0, 24), name: o.name.slice(0, 16), char: o.char.slice(0, 16), lv: Math.max(0, Math.floor(o.lv)), followers: Math.max(0, Math.floor(o.followers)), ...(isStr(o.title) ? { title: o.title.slice(0, 16) } : {}), ...(isNum(o.pow) && o.pow > 0 ? { pow: Math.min(1e7, Math.floor(o.pow)) } : {}) };
}

export interface Match { room: string; seed: number; opp: PvpProfile; host: boolean }

/** 대기실: 접속자 목록 · 빠른 매칭 · 도전 신청 */
export class Lobby {
  peers = new Map<string, Peer>();
  queue = false;
  private offs: (() => void)[] = [];
  private timers: ReturnType<typeof setInterval>[] = [];
  private sentInv = new Map<string, { to: string; quick: boolean }>();
  onChange: () => void = () => {};
  onInvite: (from: PvpProfile, inv: string) => void = () => {};
  onDecline: (from: string) => void = () => {};
  onMatch: (m: Match) => void = () => {};
  constructor(private net: Transport, public me: PvpProfile, private now: () => number = Date.now) {}

  start() {
    this.offs.push(this.net.subscribe(lobbyTopic, (m) => this.recv(m)));
    this.hello();
    this.timers.push(globalThis.setInterval(() => { this.hello(); this.prune(); this.tryQuick(); }, PVP.helloEvery));
  }
  stop() {
    this.net.publish(lobbyTopic, { t: 'bye', from: this.me.id });
    this.offs.forEach((f) => f()); this.offs = [];
    this.timers.forEach((t) => clearInterval(t)); this.timers = [];
  }
  /** 지금 접속해 있는 다른 사람들 */
  online(): Peer[] {
    const t = this.now();
    return [...this.peers.values()].filter((x) => t - x.seen < PVP.peerTtl).sort((a, b) => Number(b.queue) - Number(a.queue) || b.seen - a.seen);
  }
  setQueue(v: boolean) { this.queue = v; this.hello(); if (v) this.tryQuick(); this.onChange(); }
  invite(to: string, quick = false) {
    const inv = rid();
    this.sentInv.set(inv, { to, quick });
    this.net.publish(lobbyTopic, { t: 'invite', from: this.me.id, p: this.me, to, inv, quick });
  }
  accept(from: PvpProfile, inv: string) {
    const room = rid(), seed = Math.floor(Math.random() * 2 ** 31);
    this.net.publish(lobbyTopic, { t: 'accept', from: this.me.id, p: this.me, to: from.id, inv, room, seed });
    this.matched({ room, seed, opp: from, host: this.me.id < from.id });
  }
  decline(from: string, inv: string) { this.net.publish(lobbyTopic, { t: 'decline', from: this.me.id, to: from, inv }); }

  private hello() { this.net.publish(lobbyTopic, { t: 'hello', from: this.me.id, p: this.me, queue: this.queue }); }
  private prune() { const t = this.now(); for (const [k, v] of this.peers) if (t - v.seen > PVP.peerTtl * 3) this.peers.delete(k); this.onChange(); }
  /** 빠른 매칭: 매칭 중인 사람끼리, id 가 작은 쪽이 신청한다 (둘이 동시에 신청하지 않게) */
  private tryQuick() {
    if (!this.queue) return;
    const other = this.online().find((x) => x.queue && x.p.id > this.me.id);
    if (other && ![...this.sentInv.values()].some((v) => v.to === other.p.id)) this.invite(other.p.id, true);
  }
  private matched(m: Match) { this.queue = false; this.sentInv.clear(); this.hello(); this.onMatch(m); }
  private recv(m: Json) {
    if (!isStr(m.from) || m.from === this.me.id) return;
    const t = m.t;
    if (t === 'bye') { this.peers.delete(m.from); this.onChange(); return; }
    const p = cleanProfile(m.p);
    if (t === 'hello' && p) { this.peers.set(p.id, { p, queue: !!m.queue, seen: this.now() }); this.onChange(); this.tryQuick(); return; }
    if (m.to !== this.me.id || !isStr(m.inv)) return;
    if (t === 'invite' && p) {
      this.peers.set(p.id, { p, queue: !!m.quick, seen: this.now() });
      if (m.quick && this.queue) this.accept(p, m.inv); else this.onInvite(p, m.inv);
      return;
    }
    if (t === 'accept' && p && this.sentInv.has(m.inv) && isStr(m.room) && isNum(m.seed)) {
      this.matched({ room: m.room.slice(0, 16), seed: m.seed, opp: p, host: this.me.id < p.id });
      return;
    }
    if (t === 'decline' && this.sentInv.has(m.inv)) { this.sentInv.delete(m.inv); this.onDecline(m.from); }
  }
}

export type RoundTopic = typeof PVP.rounds[number];
/** 방: 3라운드를 같은 문제로 동시에. 점수는 각자 기기에서 내고, 끝나면 서로 알린다 */
export class Room {
  round = 0;
  ready = [false, false]; // [나, 상대]
  me: number[] = [];
  them: number[] = [];
  opp = { score: 0, combo: 0, playing: false };
  gone = false;
  private lastHeard: number;
  private offs: (() => void)[] = [];
  private timers: ReturnType<typeof setInterval>[] = [];
  onChange: () => void = () => {};
  onGo: (round: number) => void = () => {};
  onEmote: (text: string) => void = () => {};
  constructor(private net: Transport, public meId: string, public m: Match, private now: () => number = Date.now) { this.lastHeard = now(); }

  get topic(): RoundTopic { return PVP.rounds[Math.min(this.round, PVP.rounds.length - 1)]; }
  /** 이 라운드 문제 번호 (둘이 같은 곡 · 같은 판 · 같은 문장) */
  seedFor(round: number) { return (this.m.seed + round * 7919) >>> 0; }
  /** [내가 이긴 판, 상대가 이긴 판]. 같은 점수는 어느 쪽 승리도 아니다 (두 기기에서 똑같이 보이게) */
  wins() { const w = this.me.filter((v, i) => i < this.them.length && v > this.them[i]).length; const l = this.me.filter((v, i) => i < this.them.length && v < this.them[i]).length; return [w, l] as const; }
  /** 2판 먼저 이기면 끝 */
  over() { const [w, l] = this.wins(); return this.gone || w * 2 > PVP.rounds.length || l * 2 > PVP.rounds.length || (this.me.length >= PVP.rounds.length && this.them.length >= PVP.rounds.length); }
  roundDone() { return this.me.length > this.round && this.them.length > this.round; }

  start() {
    this.offs.push(this.net.subscribe(roomTopic(this.m.room), (x) => this.recv(x)));
    this.ping();
    this.timers.push(globalThis.setInterval(() => {
      this.ping();
      if (!this.gone && this.now() - this.lastHeard > PVP.dropAfter) { this.gone = true; this.onChange(); }
    }, PVP.pingEvery));
  }
  stop(leave = true) {
    if (leave) this.send({ t: 'leave' });
    this.offs.forEach((f) => f()); this.offs = [];
    this.timers.forEach((t) => clearInterval(t)); this.timers = [];
  }
  setReady() {
    if (this.ready[0] || this.over()) return;
    this.ready[0] = true;
    this.send({ t: 'ready', round: this.round });
    this.maybeGo();
    this.onChange();
  }
  progress(score: number, combo: number) { this.send({ t: 'prog', round: this.round, score: Math.round(score), combo }); }
  finishRound(score: number, maxCombo: number) {
    if (this.me.length > this.round) return;
    this.me.push(Math.round(score));
    this.send({ t: 'done', round: this.round, score: Math.round(score), maxCombo });
    this.advance();
  }
  emote(text: string) { this.send({ t: 'emote', text: text.slice(0, 12) }); }

  private send(x: Json) { this.net.publish(roomTopic(this.m.room), { ...x, from: this.meId }); }
  private ping() { this.send({ t: 'ping', round: this.round, ready: this.ready[0], scores: this.me }); }
  private maybeGo() {
    if (this.m.host && this.ready[0] && this.ready[1]) { this.send({ t: 'go', round: this.round }); this.go(this.round); }
  }
  private go(round: number) {
    if (round !== this.round) return;
    this.ready = [false, false];
    this.opp = { score: 0, combo: 0, playing: true };
    this.onGo(round);
    this.onChange();
  }
  private advance() {
    if (!this.roundDone()) { this.onChange(); return; }
    this.round++;
    this.opp.playing = false;
    this.onChange();
  }
  private recv(x: Json) {
    if (x.from !== this.m.opp.id) return;
    this.lastHeard = this.now();
    if (this.gone) { this.gone = false; }
    const round = isNum(x.round) ? x.round : -1;
    switch (x.t) {
      case 'ready': if (round === this.round) { this.ready[1] = true; this.maybeGo(); } break;
      case 'go': if (!this.m.host) this.go(round); break;
      case 'ping':
        if (round === this.round && x.ready === true && !this.ready[1] && !this.opp.playing) { this.ready[1] = true; this.maybeGo(); }
        if (Array.isArray(x.scores)) for (let i = this.them.length; i < x.scores.length && i < PVP.rounds.length; i++) {
          const v = x.scores[i]; if (!isNum(v)) break;
          this.them.push(Math.max(0, Math.min(PVP.maxScore, Math.round(v)))); this.opp.playing = false; this.advance();
        }
        break;
      case 'prog':
        // 방장의 시작 신호를 놓쳤어도 상대가 이미 하고 있으면 나도 시작
        if (round === this.round && !this.m.host && this.ready[0] && !this.opp.playing) this.go(round);
        if (round === this.round && isNum(x.score)) { this.opp.score = Math.max(0, Math.min(PVP.maxScore, x.score)); this.opp.combo = isNum(x.combo) ? x.combo : 0; } break;
      case 'done':
        if (round === this.them.length && isNum(x.score)) { this.them.push(Math.max(0, Math.min(PVP.maxScore, Math.round(x.score)))); this.opp.playing = false; this.advance(); }
        break;
      case 'emote': if (isStr(x.text)) this.onEmote(x.text.slice(0, 12)); break;
      case 'leave': this.gone = true; break;
    }
    this.onChange();
  }
}

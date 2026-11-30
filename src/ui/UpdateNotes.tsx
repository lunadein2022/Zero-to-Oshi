// 업데이트 내역 팝업 (src/data/changelog.ts)
import type { Release } from '../data/changelog';
import { Modal } from './common';
import { sfx } from './sound';

export function UpdateNotes({ list, onClose }: { list: Release[]; onClose: () => void }) {
  const close = () => { sfx.tap(); onClose(); };
  return (
    <Modal onClose={close} className="update-notes">
      <h2>✨ v{list[0].version} 업데이트</h2>
      {list.map((r, i) => (
        <section key={r.version} className={i ? 'older' : ''}>
          {i > 0 && <b>v{r.version}</b>}
          <small>{r.date}</small>
          <ul>{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </section>
      ))}
      <button className="btn primary big" data-skin="btn_primary" onClick={close}>확인</button>
    </Modal>
  );
}

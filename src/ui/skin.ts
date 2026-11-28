// public/ui/ 에 이름 맞춰 넣은 이미지 → 자동으로 화면에 적용
// 사용법: 컴포넌트에 data-skin="이름" 을 달아 두면, 파일이 있을 때만 이미지로 교체된다.
import files from 'virtual:skin';

const BASE = `${import.meta.env.BASE_URL}ui/`;
// 아이콘형: 요소 안의 .ico 를 이미지로 교체
const ICON = /^(side_|tab_(home|cards|crew|upgrade|menu)$|react_|ctrl_|hud_plus|quest_node_|quest_chest|guide_finger|gacha_btn)/;
// 그림 교체형: 글자를 숨기고 그림만 보이기
const PICTURE = /^(logo_title|fx_|live_badge|card_back|card_slot_empty)/;

export const SKIN: Record<string, string> = {};

export function applySkin() {
  if (!files.length) return;
  const rules: string[] = [];
  for (const f of files) {
    const name = f.replace(/\.[a-z]+$/i, '');
    const url = `url("${BASE}${f}")`;
    SKIN[name] = BASE + f;
    let sel = `[data-skin~="${name}"]`;
    const on = name.match(/^(.*)_on$/);
    const off = name.match(/^(.*)_off$/);
    if (on) sel = `[data-skin~="${on[1]}"].on`;
    else if (off) sel = `[data-skin~="${off[1]}"]:not(.on)`;
    if (ICON.test(name)) {
      rules.push(`${sel} .ico{background:${url} center/contain no-repeat!important}`, `${sel} .ico>*{visibility:hidden}`);
    } else if (PICTURE.test(name)) {
      rules.push(`${sel}{background:${url} center/contain no-repeat!important;color:transparent!important;text-shadow:none!important;-webkit-text-stroke:0!important;border:0!important;box-shadow:none!important}`, `${sel}>*{visibility:hidden}`);
    } else if (name === 'gauge_fill_stamina') {
      rules.push(`.g-sta .gauge-bar i{background:${url} left/auto 100% repeat-x!important}`);
    } else if (name === 'gauge_frame') {
      rules.push(`.gauge-bar{background:${url} center/100% 100% no-repeat!important;border:0!important}`);
    } else if (name === 'tabbar_bg') {
      rules.push(`.tabbar{background:${url} center/100% 100% no-repeat!important;border:0!important}`);
    } else if (name === 'bubble') {
      rules.push(`.bubble{background:${url} center/100% 100% no-repeat!important;border:0!important}`);
    } else {
      // 프레임형 (버튼·패널·타일): 9분할 늘리기
      rules.push(`${sel}{border:18px solid transparent!important;border-image:${url} 30% fill / 18px stretch!important;background:none!important;box-shadow:none!important}`);
    }
  }
  const st = document.createElement('style');
  st.id = 'ui-skin';
  st.textContent = rules.join('\n');
  document.head.appendChild(st);
  document.documentElement.classList.add('skinned');
}

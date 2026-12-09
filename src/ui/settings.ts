// 설정: the save code (export, copy, import; moved here from 뽑기 when it was replaced by the 상점, 2026-12-09).
import { $ } from '../core/dom';
import { exportCode, importCode } from '../core/profile';
import { showBank, showBest } from './hud';
import { showLobby } from './lobby';

function closeSettings() {
  $('settings').classList.add('hidden');
  $('intro').inert = false;
  $('openSettings').focus();
}
$('openSettings').onclick = () => {
  ($('saveCode') as HTMLTextAreaElement).value = exportCode();
  $('saveMsg').textContent = '';
  $('intro').inert = true;
  $('settings').classList.remove('hidden');
  $('settingsBack').focus();
};
$('settingsBack').onclick = closeSettings;
$('saveCopy').onclick = async () => {
  const box = $('saveCode') as HTMLTextAreaElement;
  box.value = exportCode();
  box.select();
  try {
    await navigator.clipboard.writeText(box.value);
    $('saveMsg').textContent = '복사했어요.';
  } catch {
    $('saveMsg').textContent = '복사가 막혀 있어요. 위 코드를 직접 길게 눌러 복사하세요.';
  }
};
$('saveLoad').onclick = () => {
  const box = $('saveCode') as HTMLTextAreaElement,
    ok = importCode(box.value);
  $('saveMsg').textContent = ok ? '불러왔어요.' : '이 게임의 저장 코드가 아니에요.';
  if (ok) {
    showBest();
    showBank();
    showLobby();
    box.value = exportCode();
  }
};
window.addEventListener(
  'keydown',
  e => {
    if (e.key !== 'Escape' || $('settings').classList.contains('hidden')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    closeSettings();
  },
  true,
);

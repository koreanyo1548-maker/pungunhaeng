import { $ } from '../core/dom';
import { exportCode } from '../core/profile';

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

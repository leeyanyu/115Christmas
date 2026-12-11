import './event-program.css';

const eventProgram = document.querySelector('#event-program');
const eventFilter = document.querySelector('#event-filter');
function filterProgram() {
  for (const row of eventProgram.querySelectorAll('[data-classes]')) {
    row.hidden = Boolean(eventFilter.value) && !row.dataset.classes.split(' ').includes(eventFilter.value);
  }
}
function jumpToLineup() {
  const title = document.querySelector('#event-list-title');
  title.focus({ preventScroll: true });
  title.scrollIntoView({ block: 'start' });
}
const eventJump = document.querySelector('#event-list-jump');
eventJump.addEventListener('click', jumpToLineup);
eventFilter.addEventListener('change', filterProgram);
document.querySelector('#event-copy').addEventListener('click', async () => {
  const url = new URL('./program.html', location.href).href;
  const status = document.querySelector('#event-copy-status');
  const input = document.querySelector('#event-url');
  try {
    await navigator.clipboard.writeText(url);
    input.hidden = true;
    status.textContent = '已複製節目表網址';
  } catch {
    input.value = url;
    input.hidden = false;
    input.focus();
    input.select();
    status.textContent = '請複製下方網址';
  }
});

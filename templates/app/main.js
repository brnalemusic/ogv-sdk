const { createSaves, getOgv } = OGVKit;

const ogv = getOgv();
const saves = createSaves({ ogv, version: 1, defaults: { tasks: [] } });
const input = document.getElementById('text');
const list = document.getElementById('list');
const status = document.getElementById('status');

const button = (label, run, name) => {
  const element = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
  if (name) element.setAttribute('aria-label', name);
  element.addEventListener('click', run);
  return element;
};

async function change(update, focusIndex) {
  update();
  render();
  (list.children[focusIndex]?.firstChild ?? input).focus();
  if (!(await saves.save())) status.textContent = 'Não foi possível salvar. A lista vale só até fechar o aplicativo.';
}

function render() {
  const { tasks } = saves.data;
  const left = tasks.filter((task) => !task.done).length;
  status.textContent = tasks.length ? `${left} de ${tasks.length} por fazer` : 'Nenhuma tarefa ainda.';
  list.replaceChildren(
    ...tasks.map((task, index) => {
      const item = document.createElement('li');
      const toggle = button(task.text, () => change(() => (task.done = !task.done), index));
      toggle.setAttribute('aria-pressed', String(task.done));
      const remove = button('Apagar', () => change(() => tasks.splice(index, 1), Math.max(0, index - 1)), `Apagar ${task.text}`);
      item.append(toggle, remove);
      return item;
    })
  );
}

function add() {
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  change(() => saves.data.tasks.push({ text, done: false }), -1);
}
document.getElementById('add').addEventListener('click', add);
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.isComposing) add();
});

// Navegação por controle: o direcional move o foco e A ativa.
ogv?.input.onGamepadAction(async ({ action, pressed }) => {
  if (!pressed) return;
  const items = [...document.querySelectorAll('input, button')];
  const at = items.indexOf(document.activeElement);
  if (action === 'down' || action === 'right') items[Math.min(items.length - 1, at + 1)].focus();
  else if (action === 'up' || action === 'left') items[Math.max(0, at - 1)].focus();
  else if (action === 'confirm' && document.activeElement === input) {
    const result = await ogv.keyboard.requestInput({ initialValue: input.value, placeholder: 'Nova tarefa', maxLength: 120 });
    if (result.submitted) input.value = result.value;
    input.focus();
  } else if (action === 'confirm') document.activeElement?.click();
});

saves.load().then(() => {
  render();
  input.focus();
  return ogv?.lifecycle.ready();
});

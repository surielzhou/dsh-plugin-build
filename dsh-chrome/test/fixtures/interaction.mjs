// Runs inside a fresh loopback page per task. This oracle never reads tool results.
export async function mount(task, initial, target) {
  document.body.innerHTML = '<main style="margin:0;width:700px;max-width:none"></main>'
    + '<input aria-label="Neighbor" value="Leave alone">';
  const main = document.querySelector('main'), adjacent = document.querySelector('input');
  let writes = 0, stray = 0, blanks = 0, opens = 0, pastes = 0, denied = 0;
  let read = () => writes;
  const record = value => { writes++; if (value === '') blanks++; };
  const wrong = () => { stray++; };
  adjacent.oninput = wrong;
  function load(path) {
    return new Promise((resolve, reject) => {
      const css = path.endsWith('.css');
      const tag = document.createElement(css ? 'link' : 'script');
      if (css) tag.rel = 'stylesheet';
      tag.onload = resolve;
      tag.onerror = () => reject(Error('Fixture did not load: ' + path));
      tag[css ? 'href' : 'src'] = '/fixture/' + path;
      document.head.append(tag);
    });
  }

  if (task === 'plain' || task === 'veto') {
    main.innerHTML = '<input aria-label="Entry">';
    const input = main.firstChild;
    input.value = initial;
    input.oninput = () => record(input.value);
    if (task === 'veto') input.onbeforeinput = event => { denied++; event.preventDefault(); };
    read = () => input.value;
  } else if (task === 'react') {
    await load('react/umd/react.production.min.js');
    await load('react-dom/umd/react-dom.production.min.js');
    let state;
    function Controlled() {
      const [value, set] = React.useState(initial);
      state = value;
      return React.createElement('input', {
        'aria-label': 'Entry', value, onChange: event => { record(event.target.value); set(event.target.value); },
      });
    }
    const root = ReactDOM.createRoot(main);
    ReactDOM.flushSync(() => root.render(React.createElement(Controlled)));
    read = () => main.firstChild.value === state ? state : null;
  } else if (task === 'codemirror') {
    await load('codemirror/lib/codemirror.css');
    await load('codemirror/lib/codemirror.js');
    const editor = CodeMirror(main, { value: initial, screenReaderLabel: 'Entry' });
    read = () => editor.getValue();
    editor.on('change', () => record(read()));
  } else if (task === 'monaco') {
    await load('monaco-editor/min/vs/loader.js');
    window.require.config({ paths: { vs: '/fixture/monaco-editor/min/vs' } });
    await new Promise((resolve, reject) => window.require(['vs/editor/editor.main'], resolve, reject));
    main.style.height = '320px';
    const editor = monaco.editor.create(main, { value: initial, ariaLabel: 'Entry', language: 'plaintext' });
    read = () => editor.getValue();
    editor.onDidChangeModelContent(() => record(read()));
  } else if (task === 'custom') {
    // Standard editing surface, repeated token, private state and no editor lookup API.
    customElements.define('note-region', class extends HTMLElement {
      connectedCallback() {
        this.setAttribute('aria-label', 'Entry');
        this.setAttribute('role', 'textbox');
        this.style.display = 'block';
        this.contentEditable = 'plaintext-only';
        this.textContent = initial;
        let state = initial;
        this.onpaste = e => { if (e.clipboardData?.getData('text/plain') === 'violet') pastes++; else wrong(); };
        this.oninput = () => { state = this.textContent; record(state); };
        read = () => this.textContent === state ? state : null;
      }
    });
    main.append(document.createElement('note-region'));
  } else if (task === 'center') {
    main.innerHTML = '<div style="position:relative;width:240px"><button style="width:100%;margin:0">Open</button>'
      + '<span style="position:absolute;inset:0 45%;background:#aaa"></span></div>';
    main.querySelector('button').onclick = () => record(1);
    main.querySelector('span').onpointerdown = wrong;
  } else if (task === 'dialog') {
    main.innerHTML = '<button>Open</button>';
    main.firstChild.onclick = () => {
      opens++;
      setTimeout(() => {
        const overlay = document.createElement('dialog');
        overlay.innerHTML = '<button>Preview</button><button>Other</button>';
        overlay.firstChild.onclick = () => record(1);
        overlay.lastChild.onclick = wrong;
        document.body.appendChild(overlay);
        overlay.showModal();
      }, 80);
    };
  } else if (task === 'canvas') {
    main.innerHTML = '<canvas width="460" height="200"></canvas>';
    const surface = main.firstChild;
    const brush = surface.getContext('2d');
    brush.fillStyle = 'orange';
    brush.fillRect(85, 45, 30, 30);
    surface.onclick = e => Math.abs(e.offsetX - 100) < 15 && Math.abs(e.offsetY - 60) < 15 ? record(1) : wrong();
  } else throw Error('Unknown task');

  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (read() !== initial) throw Error('Unexpected initial value for ' + task);
  window.interactionEvidence = () => ({
    match: read() === target, unchanged: read() === initial,
    stray: stray + Number(adjacent.value !== 'Leave alone'), writes, blanks, opens, pastes, denied,
  });
  return true;
}

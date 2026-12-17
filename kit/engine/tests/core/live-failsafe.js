// Simulates an engine that reached "ready" and then stopped working, with rows that land later.
document.documentElement.classList.add('el-js', 'el-ready');
setTimeout(() => {
  ['live', 'dead'].forEach((id) => {
    const p = document.createElement('p');
    p.id = id + '-row'; p.setAttribute('data-el-reveal', ''); p.textContent = 'Row landed after a fetch';
    document.getElementById(id).appendChild(p);
  });
}, 300);

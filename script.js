const KEY = 'mi-malla-v1';
const initial = { semesters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], courses: [], simultaneous: false };
let data = load(), editing = null;
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || structuredClone(initial) } catch { return structuredClone(initial) } }
function save() { localStorage.setItem(KEY, JSON.stringify(data)) }
function esc(s = '') { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])) }
function id() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }
function courseById(x) { return data.courses.find(c => c.id === x) }
function state(c) {
    if (c.status === 'approved') return 'approved';
    if (c.status === 'progress') return 'progress';
    const prereq = (c.prereqs || []).every(x => courseById(x)?.status === 'approved');
    const coreq = (c.coreqs || []).every(x => { const s = courseById(x)?.status; return s === 'approved' || (data.simultaneous && s === 'progress') });
    return prereq && coreq ? 'available' : 'locked';
}
function reason(c) {
    const missingP = (c.prereqs || []).filter(x => courseById(x)?.status !== 'approved').map(x => courseById(x)?.name || 'Materia eliminada');
    const missingC = (c.coreqs || []).filter(x => { let s = courseById(x)?.status; return !(s === 'approved' || (data.simultaneous && s === 'progress')) }).map(x => courseById(x)?.name || 'Materia eliminada');
    let a = []; if (missingP.length) a.push('Prerrequisitos: ' + missingP.join(', ')); if (missingC.length) a.push('Correquisitos: ' + missingC.join(', ')); return a.join(' · ');
}
function render() {
    data.semesters = [...new Set(data.semesters)].sort((a, b) => a - b);
    const counts = { approved: 0, available: 0, locked: 0, progress: 0 };
    data.courses.forEach(c => counts[state(c)]++);
    const total = data.courses.length, pct = total ? Math.round(counts.approved / total * 100) : 0;
    document.getElementById('approvedCount').textContent = counts.approved; document.getElementById('availableCount').textContent = counts.available; document.getElementById('pendingCount').textContent = counts.locked + counts.progress; document.getElementById('percent').textContent = pct + '%'; document.getElementById('progress').style.width = pct + '%';
    document.getElementById('simultaneous').checked = data.simultaneous;
    const q = document.getElementById('search').value.toLowerCase(), f = document.getElementById('filter').value;
    const host = document.getElementById('semesters'); host.innerHTML = '';
    data.semesters.forEach(n => {
        const items = data.courses.filter(c => Number(c.semester) === n).filter(c => (c.name + ' ' + (c.code || '')).toLowerCase().includes(q)).filter(c => f === 'all' || state(c) === f);
        const section = document.createElement('section'); section.className = 'semester';
        section.innerHTML = `<div class="sem-head"><h2>Semestre ${n}</h2><span class="count">${data.courses.filter(c => Number(c.semester) === n).length} materias</span></div>`;
        if (!items.length) section.innerHTML += '<div class="empty">No hay materias para mostrar.</div>';
        items.forEach(c => {
            const s = state(c), label = { approved: 'Aprobada', available: 'Habilitada', locked: 'Bloqueada', progress: 'En curso' }[s];
            const prereq = (c.prereqs || []).map(x => courseById(x)?.name).filter(Boolean), coreq = (c.coreqs || []).map(x => courseById(x)?.name).filter(Boolean);
            const el = document.createElement('article'); el.className = 'course ' + s;
            el.innerHTML = `<div class="course-top"><div><h3>${esc(c.name)}</h3><div class="code">${esc(c.code || 'Sin código')}${c.credits ? ' · ' + esc(c.credits) + ' créditos' : ''}</div></div><span class="pill ${s}">${label}</span></div>
   ${(prereq.length || coreq.length) ? `<p>${prereq.length ? 'Pre: ' + esc(prereq.join(', ')) : ''}${prereq.length && coreq.length ? ' · ' : ''}${coreq.length ? 'Co: ' + esc(coreq.join(', ')) : ''}</p>` : ''}
   ${s === 'locked' ? `<p>${esc(reason(c))}</p>` : ''}
   <div class="course-actions">
    ${s !== 'approved' ? `<button class="outline" data-action="approve" data-id="${c.id}">✓ Aprobar</button>` : `<button class="outline" data-action="undo" data-id="${c.id}">Deshacer</button>`}
    ${s !== 'progress' && s !== 'approved' ? `<button class="outline" data-action="progress" data-id="${c.id}">En curso</button>` : ''}
    ${s === 'progress' ? `<button class="outline" data-action="undo" data-id="${c.id}">Quitar “En curso”</button>` : ''}
    <button class="outline" data-action="edit" data-id="${c.id}">Editar</button><button class="danger" data-action="delete" data-id="${c.id}">Eliminar</button>
   </div>`;
            section.appendChild(el);
        });
        host.appendChild(section);
    });
}
function openEditor(c = null) {
    editing = c?.id || null; document.getElementById('dialogTitle').textContent = c ? 'Editar materia' : 'Agregar materia';
    const form = document.getElementById('courseForm'); form.reset();
    form.elements.name.value = c?.name || ''; form.elements.code.value = c?.code || ''; form.elements.credits.value = c?.credits || '';
    const sem = document.getElementById('courseSemester'); sem.innerHTML = data.semesters.map(n => `<option value="${n}">Semestre ${n}</option>`).join(''); sem.value = c?.semester ?? data.semesters[0];
    const makeChecks = (idName, selected) => data.courses.filter(x => x.id !== c?.id).map(x => `<label><input type="checkbox" value="${x.id}" ${selected.includes(x.id) ? 'checked' : ''}> ${esc(x.name)} <small>(S${x.semester})</small></label>`).join('') || '<small>No hay otras materias todavía.</small>';
    document.getElementById('prereqChecks').innerHTML = makeChecks('prereqs', c?.prereqs || []);
    document.getElementById('coreqChecks').innerHTML = makeChecks('coreqs', c?.coreqs || []);
    document.getElementById('courseDialog').showModal();
}
document.getElementById('courseForm').addEventListener('submit', e => {
    e.preventDefault(); const f = e.currentTarget;
    const selected = id => [...document.querySelectorAll('#' + id + ' input:checked')].map(x => x.value);
    const item = { id: editing || id(), name: f.elements.name.value.trim(), code: f.elements.code.value.trim(), semester: Number(f.elements.semester.value), credits: f.elements.credits.value, prereqs: selected('prereqChecks'), coreqs: selected('coreqChecks'), status: editing ? (courseById(editing)?.status || 'pending') : 'pending' };
    if (item.prereqs.includes(item.id) || item.coreqs.includes(item.id)) { alert('Una materia no puede ser requisito de sí misma.'); return }
    if (item.prereqs.some(x => item.coreqs.includes(x))) { alert('Una misma materia no puede ser prerrequisito y correquisito a la vez.'); return }
    if (editing) data.courses = data.courses.map(x => x.id === editing ? item : x); else data.courses.push(item);
    save(); document.getElementById('courseDialog').close(); render();
});
document.getElementById('semesters').addEventListener('click', e => {
    const b = e.target.closest('button[data-action]'); if (!b) return; const c = courseById(b.dataset.id); if (!c) return;
    if (b.dataset.action === 'approve') { c.status = 'approved' }
    if (b.dataset.action === 'progress') { if (state(c) === 'locked') { alert('Esta materia todavía está bloqueada. Cumple primero sus requisitos.'); return } c.status = 'progress' }
    if (b.dataset.action === 'undo') { c.status = 'pending' }
    if (b.dataset.action === 'edit') { openEditor(c); return }
    if (b.dataset.action === 'delete') { if (!confirm(`¿Eliminar "${c.name}"? También se quitará de las listas de requisitos de otras materias.`)) return; data.courses = data.courses.filter(x => x.id !== c.id); data.courses.forEach(x => { x.prereqs = (x.prereqs || []).filter(y => y !== c.id); x.coreqs = (x.coreqs || []).filter(y => y !== c.id) }) }
    save(); render();
});
document.getElementById('addCourseTop').onclick = () => openEditor();
document.getElementById('cancelDialog').onclick = () => document.getElementById('courseDialog').close();
document.getElementById('addSemester').onclick = () => { const n = Number(prompt('Número del semestre que quieres agregar:')); if (!Number.isInteger(n) || n < 1 || n > 30) return; if (!data.semesters.includes(n)) data.semesters.push(n); save(); render() };
document.getElementById('simultaneous').onchange = e => { data.simultaneous = e.target.checked; save(); render() };
document.getElementById('search').oninput = render; document.getElementById('filter').onchange = render;
document.getElementById('export').onclick = () => { const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mi-malla-respaldo.json'; a.click(); URL.revokeObjectURL(a.href) };
document.getElementById('import').onclick = () => document.getElementById('importFile').click();
document.getElementById('importFile').onchange = async e => { const file = e.target.files[0]; if (!file) return; try { const parsed = JSON.parse(await file.text()); if (!Array.isArray(parsed.semesters) || !Array.isArray(parsed.courses)) throw Error(); data = parsed; save(); render(); alert('Respaldo importado correctamente.') } catch { alert('No se pudo importar: verifica que sea un respaldo válido de Mi Malla.') } e.target.value = '' };
render();
/* ResumePilot business module — local-first resume builder + ATS checker + cover letter.
   All data stays in the browser (IndexedDB). AI uses the user's own Gemini key.
   ATS score is a LOCAL keyword algorithm against a pasted job description; it is not a
   real ATS simulation and not a guarantee of outcomes (see the in-app disclaimer).
   ResumePilot does not apply to jobs, does not access any ATS/HR system, and never
   sends anything except the BYOK AI request. */
export const MODULE = {
  id: 'resumepilot',
  title: 'Resume Builder',
  order: 40,
  async init(ctx) {
    const api = makeResumePilot(ctx);
    ctx.resume = api;
    return api;
  },
  render(el) {
    renderStudio(el);
  }
};

/* ------------------------------------------------------------------ */
/* Self-built resume templates (4). Not copied from Kickresume/Rezi/Teal. */

const TEMPLATES = {
  modern: {
    id: 'modern',
    label: 'Modern',
    render: (r) =>
      '<div class="rp rp-modern">' +
        '<header><h1>' + esc(r.name || 'Your Name') + '</h1>' +
        '<div class="rp-title">' + esc(r.title || 'Professional') + '</div>' +
        '<div class="rp-contact">' + [r.email, r.phone, r.location, r.links].filter(Boolean).map(esc).join(' · ') + '</div></header>' +
        sec('Summary', r.summary) + secList('Experience', r.experience) +
        secList('Education', r.education) + secTags('Skills', r.skills) +
        sec('Extras', r.extras) +
      '</div>'
  },
  classic: {
    id: 'classic',
    label: 'Classic',
    render: (r) =>
      '<div class="rp rp-classic">' +
        '<header class="center"><h1>' + esc(r.name || 'Your Name') + '</h1>' +
        '<div class="rp-title">' + esc(r.title || 'Professional') + '</div>' +
        '<div class="rp-contact">' + [r.email, r.phone, r.location, r.links].filter(Boolean).map(esc).join(' · ') + '</div></header>' +
        sec('Professional Summary', r.summary) + secList('Experience', r.experience) +
        secList('Education', r.education) + secTags('Skills', r.skills) +
        sec('Extras', r.extras) +
      '</div>'
  },
  executive: {
    id: 'executive',
    label: 'Executive',
    render: (r) =>
      '<div class="rp rp-executive">' +
        '<header class="split"><div><h1>' + esc(r.name || 'Your Name') + '</h1>' +
        '<div class="rp-title">' + esc(r.title || 'Professional') + '</div></div>' +
        '<div class="rp-contact">' + [r.email, r.phone, r.location, r.links].filter(Boolean).map(esc).join('<br/>') + '</div></header>' +
        sec('Summary', r.summary) + secList('Experience', r.experience) +
        secList('Education', r.education) + secTags('Skills', r.skills) +
        sec('Extras', r.extras) +
      '</div>'
  },
  minimal: {
    id: 'minimal',
    label: 'Minimal',
    render: (r) =>
      '<div class="rp rp-minimal">' +
        '<header><h1>' + esc(r.name || 'Your Name') + '</h1>' +
        '<div class="rp-title">' + esc(r.title || 'Professional') + '</div>' +
        '<div class="rp-contact">' + [r.email, r.phone, r.location, r.links].filter(Boolean).map(esc).join(' · ') + '</div></header>' +
        sec('Summary', r.summary) + secList('Experience', r.experience) +
        secList('Education', r.education) + secTags('Skills', r.skills) +
        sec('Extras', r.extras) +
      '</div>'
  }
};

function sec(title, body) {
  if (!body) return '';
  return '<section><h2>' + esc(title) + '</h2><p class="rp-body">' + esc(body).replace(/\n/g, '<br/>') + '</p></section>';
}
function secList(title, list) {
  if (!Array.isArray(list) || !list.length) return '';
  return '<section><h2>' + esc(title) + '</h2>' + list.map((it) =>
    '<div class="rp-item"><div class="rp-item-head"><strong>' + esc(it.role || it.degree || '') + '</strong>' +
    '<span>' + esc([it.company || it.school, it.start, it.end].filter(Boolean).join(' · ')) + '</span></div>' +
    '<p class="rp-body">' + esc(it.desc || '').replace(/\n/g, '<br/>') + '</p></div>'
  ).join('') + '</section>';
}
function secTags(title, list) {
  if (!Array.isArray(list) || !list.length) return '';
  return '<section><h2>' + esc(title) + '</h2><div class="rp-tags">' + list.map((s) => '<span>' + esc(s) + '</span>').join('') + '</div></section>';
}

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function emptyResume() {
  return {
    id: null, title: 'My Resume', template: 'modern',
    name: '', title: '', email: '', phone: '', location: '', links: '',
    summary: '', experience: [], education: [], skills: [], extras: '',
    createdAt: Date.now(), updatedAt: Date.now()
  };
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}
function fallbackCopy(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e) { return false; }
}

function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime || 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ------------------------------------------------------------------ */

function makeResumePilot(ctx) {
  const cfg = (ctx.config && ctx.config.resumepilot) || {};
  const FREE_SAVED = cfg.freeSaved == null ? 3 : cfg.freeSaved;
  const atsCfg = cfg.ats || {};
  const db = ctx.db;
  const pro = ctx.pro;
  const gemini = ctx.gemini;
  const settings = ctx.settings;

  const api = {
    templates: () => Object.values(TEMPLATES).map((t) => ({ id: t.id, label: t.label })),
    renderHTML: (data) => (TEMPLATES[data.template] || TEMPLATES.modern).render(data || emptyResume()),
    isPro: () => Boolean(pro && pro.isPro && pro.isPro()),
    freeSaved: FREE_SAVED,
    resumes: () => db.getAll('resumes'),
    getResume: (id) => db.get('resumes', id),
    saveResume: async (data) => {
      const all = await db.getAll('resumes');
      const isNew = !data.id;
      if (isNew && !api.isPro() && all.length >= FREE_SAVED) {
        return { ok: false, error: 'Storage limit reached (' + FREE_SAVED + ' resumes in the free tier). Upgrade to Pro to save more.', limit: true };
      }
      data.updatedAt = Date.now();
      if (isNew) {
        data.createdAt = data.createdAt || Date.now();
        data.id = await db.add('resumes', data);
      } else {
        await db.update('resumes', data.id, data);
      }
      return { ok: true, id: data.id };
    },
    deleteResume: (id) => db.remove('resumes', id),
    /* ATS: local keyword algorithm against a pasted JD. */
    scoreATS: async (data, jd) => {
      const text = resumePlainText(data);
      const jdText = String(jd || '');
      const jdWords = extractKeywords(jdText);
      const checks = [];
      const w = atsCfg.weights || { contact: 15, summary: 15, experience: 30, education: 15, skills: 15, actionVerbs: 5, quantified: 5 };
      checks.push(chk('Contact info', data.email && data.phone && data.name, w.contact));
      checks.push(chk('Professional summary', Boolean(data.summary && data.summary.trim()), w.summary));
      checks.push(chk('Experience entries', Array.isArray(data.experience) && data.experience.length > 0, w.experience));
      checks.push(chk('Education entries', Array.isArray(data.education) && data.education.length > 0, w.education));
      checks.push(chk('Skills listed', Array.isArray(data.skills) && data.skills.length > 0, w.skills));
      const verbs = (atsCfg.actionVerbs || []).filter((v) => text.toLowerCase().includes(v));
      checks.push(chk('Action verbs (' + (verbs.length ? verbs.slice(0, 4).join(', ') : 'none found') + ')', verbs.length >= 2, w.actionVerbs));
      checks.push(chk('Quantified results (numbers, %, $, x)', /\d/.test(text) && /(%|\$|\d+x|users|customers|k\b|m\b)/i.test(text), w.quantified));
      const lower = text.toLowerCase();
      const matched = [], missing = [];
      jdWords.forEach((kw) => { (lower.includes(kw) ? matched : missing).push(kw); });
      const kwMax = 20;
      const kwScore = jdWords.length ? Math.round((matched.length / jdWords.length) * kwMax) : 0;
      checks.push(chk('JD keyword match (' + matched.length + '/' + jdWords.length + ')', matched.length >= Math.max(1, Math.floor(jdWords.length * 0.4)), kwMax));
      const total = checks.reduce((s, c) => s + c.points, 0);
      const max = checks.reduce((s, c) => s + c.max, 0);
      const score = Math.min(100, Math.round((total / max) * 100));
      return { score, checks, matched, missing, jdWords, pass: score >= (atsCfg.passScore || 70) };
    },
    /* JD tailoring: list present/missing keywords + suggestion to add. */
    tailor: (data, jd) => {
      const text = resumePlainText(data).toLowerCase();
      const words = extractKeywords(jd);
      const present = words.filter((w) => text.includes(w));
      const missing = words.filter((w) => !text.includes(w));
      return { present, missing, suggestion: missing.slice(0, 8).join(', ') };
    },
    /* BYOK AI. kind: 'summary' | 'experience' | 'skills' | 'letter'. */
    aiGenerate: async (input, opts) => {
      const key = settings ? settings.getKey() : '';
      const mock = !!(opts && opts.mock);
      if (!api.isPro()) return { ok: false, error: 'This is a Pro feature. Upgrade to Pro to use AI.' };
      if (!key && !mock) return { ok: false, error: 'Add your Gemini key in Settings to use AI.' };
      const r = await gemini.extract(String(input), { apiKey: key, provider: 'gemini', mock });
      if (!r.ok) return { ok: false, error: r.error };
      const text = (r.data && r.data.text) || '';
      return { ok: true, text };
    },
    history: () => db.getAll('history'),
    addHistory: (rec) => db.add('history', rec),
    copyText,
    download,
    renderPreview: (data) => (TEMPLATES[data.template] || TEMPLATES.modern).render(data)
  };

  function chk(label, ok, max) { return { label, ok: Boolean(ok), points: ok ? max : 0, max }; }
  function resumePlainText(d) {
    const parts = [d.name, d.title, d.email, d.phone, d.location, d.links, d.summary];
    (d.experience || []).forEach((e) => parts.push(e.role, e.company, e.start, e.end, e.desc));
    (d.education || []).forEach((e) => parts.push(e.degree, e.school, e.start, e.end, e.desc));
    (d.skills || []).forEach((s) => parts.push(s));
    parts.push(d.extras);
    return parts.filter(Boolean).join(' ');
  }
  function extractKeywords(jd) {
    const stop = new Set(['the', 'and', 'for', 'with', 'you', 'will', 'this', 'that', 'are', 'from', 'have', 'your', 'our', 'who', 'can', 'what', 'must', 'also', 'into', 'about', 'team', 'work', 'job', 'role', 'position', 'candidate', 'candidates', 'skills', 'experience', 'years', 'plus', 'ability', 'strong', 'preferred', 'required', 'requirements', 'responsibilities', 'qualifications']);
    return Array.from(new Set(String(jd).toLowerCase().replace(/[^a-z0-9+#.\s-]/g, ' ').split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 3 && !stop.has(w) && !/^\d+$/.test(w))))
      .slice(0, 30);
  }

  return api;
}

/* ------------------------------------------------------------------ */

function renderStudio(el) {
  const api = el.__api;
  const cfg = el.__cfg || {};
  const templates = api.templates();
  const sections = cfg.sections || [];
  const isPro = api.isPro();
  let current = emptyResume();
  let editing = false;

  const proBadge = (title, body) =>
    '<div class="panel"><div class="row between"><h3>' + title + '</h3><span class="badge">Pro</span></div>' +
    (isPro ? body : '<p class="muted small">This is a Pro feature. Upgrade to Pro to use the ' + title.toLowerCase() + '.</p>') + '</div>';

  el.innerHTML =
    '<div class="panel">' +
      '<div class="row between"><div><h2>My Resumes</h2><p class="muted small">' +
      (isPro ? 'Pro — unlimited saved resumes.' : 'Free tier: up to ' + api.freeSaved + ' saved resumes. Upgrade to Pro for unlimited.') +
      '</p></div><button class="primary" data-x="new" type="button">New resume</button></div>' +
      '<div data-x="list"></div>' +
    '</div>' +

    '<div class="grid2 editor-wrap">' +
      '<div class="panel">' +
        '<h2>Editor</h2>' +
        '<label><span>Resume title</span><input data-x="r-title" placeholder="My Resume" /></label>' +
        '<label><span>Template</span><div class="chips" data-x="r-template">' +
        templates.map((t) => '<span class="chip" data-tpl="' + t.id + '">' + t.label + '</span>').join('') +
        '</div></label>' +
        '<h3>Personal</h3>' +
        '<div class="grid2">' +
        '<label><span>Full name</span><input data-x="r-name" /></label>' +
        '<label><span>Job title</span><input data-x="r-title-role" /></label>' +
        '<label><span>Email</span><input data-x="r-email" /></label>' +
        '<label><span>Phone</span><input data-x="r-phone" /></label>' +
        '<label><span>Location</span><input data-x="r-location" /></label>' +
        '<label><span>Links (LinkedIn/portfolio)</span><input data-x="r-links" /></label>' +
        '</div>' +
        '<h3>Summary</h3>' +
        '<label><textarea data-x="r-summary" rows="4" placeholder="2-3 lines about you"></textarea></label>' +
        '<h3>Experience</h3>' +
        '<div data-x="r-exp"></div>' +
        '<button class="ghost" data-x="add-exp" type="button">+ Add experience</button>' +
        '<h3>Education</h3>' +
        '<div data-x="r-edu"></div>' +
        '<button class="ghost" data-x="add-edu" type="button">+ Add education</button>' +
        '<h3>Skills</h3>' +
        '<div data-x="r-skills"></div>' +
        '<button class="ghost" data-x="add-skill" type="button">+ Add skill</button>' +
        '<h3>Extras</h3>' +
        '<label><textarea data-x="r-extras" rows="3" placeholder="Certifications, projects, languages"></textarea></label>' +
        '<div class="row" style="margin-top:12px;">' +
        '<button class="primary" data-x="save" type="button">Save resume</button>' +
        '<button class="ghost" data-x="export-pdf" type="button">Export PDF</button>' +
        '<button class="ghost" data-x="export-json" type="button">Export JSON</button>' +
        '<button class="ghost danger" data-x="delete" type="button">Delete</button>' +
        '</div>' +
        '<p class="muted small" data-x="save-status"></p>' +
      '</div>' +
      '<div class="panel">' +
        '<h2>Preview</h2>' +
        '<div class="resume-preview" data-x="preview"></div>' +
        '<p class="muted small">Export PDF uses your browser print (Save as PDF). Everything stays local.</p>' +
      '</div>' +
    '</div>' +

    proBadge('ATS Score (local algorithm)', atsBody()) +
    proBadge('Job Description Tailoring', tailorBody()) +
    proBadge('Cover Letter', letterBody()) +
    proBadge('AI Assist', aiBody());

  const q = (x) => el.querySelector('[data-x="' + x + '"]');
  const status = (t) => { q('save-status').textContent = t; };

  function renderList() {
    const box = q('list');
    api.resumes().then((rows) => {
      const sorted = rows.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      box.innerHTML = sorted.length ? '' : '<p class="empty">No resumes yet. Create one with \"New resume\".</p>';
      sorted.forEach((r) => {
        const item = document.createElement('div');
        item.className = 'item';
        item.innerHTML =
          '<div class="grow"><strong>' + esc(r.title || 'Untitled') + '</strong>' +
          '<span class="muted small"> — ' + esc(r.template || 'modern') + ' · ' + new Date(r.updatedAt || r.createdAt || Date.now()).toLocaleDateString() + '</span></div>' +
          '<button class="ghost" data-a="open" type="button">Open</button>' +
          '<button class="ghost danger" data-a="del" type="button">Delete</button>';
        item.querySelector('[data-a="open"]').addEventListener('click', () => loadResume(r));
        item.querySelector('[data-a="del"]').addEventListener('click', async () => {
          await api.deleteResume(r.id);
          if (editing && current.id === r.id) { current = emptyResume(); editing = false; }
          renderList();
          renderPreview();
        });
        box.appendChild(item);
      });
    });
  }

  function loadResume(r) {
    current = Object.assign(emptyResume(), r);
    editing = Boolean(r.id);
    fillForm();
    renderPreview();
  }

  function fillForm() {
    q('r-title').value = current.title || '';
    q('r-name').value = current.name || '';
    q('r-title-role').value = current.titleRole || '';
    q('r-email').value = current.email || '';
    q('r-phone').value = current.phone || '';
    q('r-location').value = current.location || '';
    q('r-links').value = current.links || '';
    q('r-summary').value = current.summary || '';
    q('r-extras').value = current.extras || '';
    el.querySelectorAll('[data-tpl]').forEach((c) => c.classList.toggle('active', c.dataset.tpl === current.template));
    renderExp();
    renderEdu();
    renderSkills();
  }

  function collectForm() {
    current.title = q('r-title').value;
    current.name = q('r-name').value;
    current.titleRole = q('r-title-role').value;
    current.email = q('r-email').value;
    current.phone = q('r-phone').value;
    current.location = q('r-location').value;
    current.links = q('r-links').value;
    current.summary = q('r-summary').value;
    current.extras = q('r-extras').value;
  }

  function renderExp() {
    const box = q('r-exp');
    const list = current.experience || [];
    box.innerHTML = list.length ? '' : '<p class="muted small">No experience yet.</p>';
    list.forEach((it, i) => {
      const row = document.createElement('div');
      row.className = 'add-form';
      row.innerHTML =
        '<div class="grid2"><label><span>Role</span><input data-f="role" value="' + esc(it.role) + '" /></label>' +
        '<label><span>Company</span><input data-f="company" value="' + esc(it.company) + '" /></label>' +
        '<label><span>Start</span><input data-f="start" value="' + esc(it.start) + '" /></label>' +
        '<label><span>End</span><input data-f="end" value="' + esc(it.end) + '" /></label></div>' +
        '<label><span>Description</span><textarea data-f="desc" rows="2">' + esc(it.desc) + '</textarea></label>' +
        '<button class="ghost danger" data-a="rm" type="button">Remove</button>';
      row.querySelectorAll('[data-f]').forEach((inp) => {
        inp.addEventListener('input', () => { it[inp.dataset.f] = inp.value; renderPreview(); });
      });
      row.querySelector('[data-a="rm"]').addEventListener('click', () => {
        current.experience.splice(i, 1);
        renderExp();
        renderPreview();
      });
      box.appendChild(row);
    });
  }
  function renderEdu() {
    const box = q('r-edu');
    const list = current.education || [];
    box.innerHTML = list.length ? '' : '<p class="muted small">No education yet.</p>';
    list.forEach((it, i) => {
      const row = document.createElement('div');
      row.className = 'add-form';
      row.innerHTML =
        '<div class="grid2"><label><span>Degree</span><input data-f="degree" value="' + esc(it.degree) + '" /></label>' +
        '<label><span>School</span><input data-f="school" value="' + esc(it.school) + '" /></label>' +
        '<label><span>Start</span><input data-f="start" value="' + esc(it.start) + '" /></label>' +
        '<label><span>End</span><input data-f="end" value="' + esc(it.end) + '" /></label></div>' +
        '<label><span>Notes</span><textarea data-f="desc" rows="2">' + esc(it.desc) + '</textarea></label>' +
        '<button class="ghost danger" data-a="rm" type="button">Remove</button>';
      row.querySelectorAll('[data-f]').forEach((inp) => {
        inp.addEventListener('input', () => { it[inp.dataset.f] = inp.value; renderPreview(); });
      });
      row.querySelector('[data-a="rm"]').addEventListener('click', () => {
        current.education.splice(i, 1);
        renderEdu();
        renderPreview();
      });
      box.appendChild(row);
    });
  }
  function renderSkills() {
    const box = q('r-skills');
    const list = current.skills || [];
    box.innerHTML = list.length ? '' : '<p class="muted small">No skills yet.</p>';
    list.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = '<input value="' + esc(s) + '" data-f="skill" class="grow" /><button class="ghost danger" data-a="rm" type="button">Remove</button>';
      row.querySelector('[data-f="skill"]').addEventListener('input', (e) => { current.skills[i] = e.target.value; renderPreview(); });
      row.querySelector('[data-a="rm"]').addEventListener('click', () => { current.skills.splice(i, 1); renderSkills(); renderPreview(); });
      box.appendChild(row);
    });
  }

  function renderPreview() {
    q('preview').innerHTML = api.renderPreview(current);
  }

  /* event bindings */
  el.querySelectorAll('[data-tpl]').forEach((c) => {
    c.addEventListener('click', () => {
      current.template = c.dataset.tpl;
      el.querySelectorAll('[data-tpl]').forEach((x) => x.classList.toggle('active', x === c));
      renderPreview();
    });
  });
  ['r-title', 'r-name', 'r-title-role', 'r-email', 'r-phone', 'r-location', 'r-links', 'r-summary', 'r-extras'].forEach((f) => {
    q(f).addEventListener('input', () => { collectForm(); renderPreview(); });
  });
  q('add-exp').addEventListener('click', () => { current.experience.push({ role: '', company: '', start: '', end: '', desc: '' }); renderExp(); renderPreview(); });
  q('add-edu').addEventListener('click', () => { current.education.push({ degree: '', school: '', start: '', end: '', desc: '' }); renderEdu(); renderPreview(); });
  q('add-skill').addEventListener('click', () => { current.skills.push(''); renderSkills(); renderPreview(); });
  q('new').addEventListener('click', () => { current = emptyResume(); editing = false; fillForm(); renderPreview(); status('New resume. Fill it in and save.'); });
  q('save').addEventListener('click', async () => {
    collectForm();
    if (!current.name) { status('Enter your name before saving.'); return; }
    const r = await api.saveResume(current);
    if (!r.ok) { status(r.error || 'Save failed.'); return; }
    current.id = r.id;
    editing = true;
    status('Saved (id ' + r.id + ').');
    renderList();
  });
  q('export-pdf').addEventListener('click', () => {
    collectForm();
    q('preview').setAttribute('id', 'print-area');
    window.print();
    setTimeout(() => q('preview').removeAttribute('id'), 500);
  });
  q('export-json').addEventListener('click', () => {
    collectForm();
    download((current.title || 'resume').replace(/\s+/g, '-').toLowerCase() + '.json', JSON.stringify(current, null, 2), 'application/json');
    status('JSON downloaded.');
  });
  q('delete').addEventListener('click', async () => {
    if (!editing || !current.id) { status('Nothing to delete.'); return; }
    await api.deleteResume(current.id);
    current = emptyResume();
    editing = false;
    fillForm();
    renderPreview();
    renderList();
    status('Resume deleted.');
  });

  /* ATS panel */
  q('ats-run').addEventListener('click', async () => {
    collectForm();
    const jd = q('ats-jd').value;
    if (!jd.trim()) { q('ats-out').textContent = 'Paste a job description first.'; return; }
    q('ats-out').textContent = 'Scoring…';
    const r = await api.scoreATS(current, jd);
    renderAts(r);
  });
  q('ats-copy').addEventListener('click', async () => {
    const ok = await api.copyText(q('ats-missing').dataset.text || '');
    q('ats-out').textContent = ok ? 'Missing keywords copied.' : 'Copy failed.';
  });

  /* Tailor panel */
  q('tailor-run').addEventListener('click', () => {
    collectForm();
    const jd = q('tailor-jd').value;
    if (!jd.trim()) { q('tailor-out').textContent = 'Paste a job description first.'; return; }
    const r = api.tailor(current, jd);
    q('tailor-out').innerHTML =
      '<p><strong>Present (' + r.present.length + '):</strong> ' + esc(r.present.join(', ') || 'none') + '</p>' +
      '<p><strong>Missing (' + r.missing.length + '):</strong> ' + esc(r.missing.join(', ') || 'none') + '</p>' +
      (r.suggestion ? '<p><strong>Suggestion:</strong> consider adding: ' + esc(r.suggestion) + '.</p>' : '') +
      '<p class="muted small">Informational only. ATS scoring is algorithmic and not a guarantee of outcomes.</p>';
  });
  q('tailor-copy').addEventListener('click', async () => {
    const ok = await api.copyText(q('tailor-out').textContent);
    q('tailor-status').textContent = ok ? 'Tailoring copied.' : 'Copy failed.';
  });

  /* Cover letter */
  q('letter-gen').addEventListener('click', async () => {
    collectForm();
    const jd = q('letter-jd').value;
    const company = q('letter-company').value;
    if (!jd.trim()) { q('letter-status').textContent = 'Paste a job description first.'; return; }
    const prompt = 'Write a short cover letter for ' + (company || 'this role') + ' based on this job description and this resume.\n\nJOB:\n' + jd + '\n\nRESUME:\n' + resumeToText(current);
    q('letter-status').textContent = 'Generating…';
    const r = await api.aiGenerate(prompt, { mock: q('letter-mock').checked });
    if (!r.ok) { q('letter-status').textContent = r.error; return; }
    q('letter-out').value = r.text;
    q('letter-status').textContent = 'Generated. AI-generated, informational — review before sending.';
  });
  q('letter-copy').addEventListener('click', async () => {
    const ok = await api.copyText(q('letter-out').value);
    q('letter-status').textContent = ok ? 'Cover letter copied.' : 'Copy failed.';
  });

  /* AI assist */
  q('ai-gen').addEventListener('click', async () => {
    collectForm();
    const kind = q('ai-kind').value;
    const base = kind === 'summary' ? 'Write a 2-3 line professional summary for a ' + (current.titleRole || 'professional') + ' with these skills: ' + (current.skills || []).join(', ')
      : kind === 'skills' ? 'Suggest 8-10 resume skills for a ' + (current.titleRole || 'professional') + ' in this field: ' + (current.summary || '').slice(0, 200)
      : 'Tighten and rewrite this experience description: ' + (q('ai-input').value || '');
    q('ai-status').textContent = 'Generating…';
    const r = await api.aiGenerate(base, { mock: q('ai-mock').checked });
    if (!r.ok) { q('ai-status').textContent = r.error; return; }
    q('ai-out').value = r.text;
    q('ai-status').textContent = 'Generated. Review before using — informational only.';
  });
  q('ai-copy').addEventListener('click', async () => {
    const ok = await api.copyText(q('ai-out').value);
    q('ai-status').textContent = ok ? 'AI text copied.' : 'Copy failed.';
  });

  function renderAts(r) {
    q('ats-out').innerHTML =
      '<div class="metrics"><div class="metric big">' + r.score + '/100</div>' +
      '<div class="metric">' + (r.pass ? 'Strong match' : (r.score >= (atsMin() || 40) ? 'Could improve' : 'Needs work')) + '</div></div>' +
      '<div class="progress"><div class="bar" style="width:' + r.score + '%"></div></div>' +
      '<table class="mini"><thead><tr><th>Check</th><th>Result</th></tr></thead><tbody>' +
      r.checks.map((c) => '<tr><td>' + esc(c.label) + '</td><td>' + (c.ok ? '✓' : '✗') + ' (' + c.points + '/' + c.max + ')</td></tr>').join('') +
      '</tbody></table>' +
      '<p><strong>Matched keywords (' + r.matched.length + '):</strong> ' + esc(r.matched.join(', ') || 'none') + '</p>' +
      '<p><strong>Missing keywords (' + r.missing.length + '):</strong> ' + esc(r.missing.join(', ') || 'none') + '</p>' +
      '<p class="muted small">Informational only. ATS scoring is algorithmic and not a guarantee of outcomes.</p>';
    q('ats-missing').dataset.text = r.missing.join(', ');
  }
  function atsMin() { return (cfg.ats && cfg.ats.minScore) || 40; }
  function resumeToText(d) {
    return [d.name, d.titleRole, d.summary,
      (d.experience || []).map((e) => e.role + ' @ ' + e.company + ' (' + [e.start, e.end].filter(Boolean).join('-') + '): ' + (e.desc || '')).join('\n'),
      (d.skills || []).join(', ')].filter(Boolean).join('\n');
  }

  function atsBody() {
    return '<div class="add-form">' +
      '<label><span>Job description (paste)</span><textarea data-x="ats-jd" rows="5" placeholder="Paste the full job description here"></textarea></label>' +
      '<div class="row"><button class="ghost" data-x="ats-run" type="button">Run ATS score</button>' +
      '<button class="ghost" data-x="ats-copy" type="button">Copy missing keywords</button></div>' +
      '<p class="muted small" data-x="ats-out"></p></div>';
  }
  function tailorBody() {
    return '<div class="add-form">' +
      '<label><span>Job description (paste)</span><textarea data-x="tailor-jd" rows="5" placeholder="Paste the job description to tailor against"></textarea></label>' +
      '<div class="row"><button class="ghost" data-x="tailor-run" type="button">Tailor</button>' +
      '<button class="ghost" data-x="tailor-copy" type="button">Copy result</button></div>' +
      '<p class="muted small" data-x="tailor-status"></p>' +
      '<div data-x="tailor-out"></div></div>';
  }
  function letterBody() {
    return '<div class="add-form">' +
      '<div class="grid2"><label><span>Company / role</span><input data-x="letter-company" placeholder="Acme Corp — Software Engineer" /></label>' +
      '<label><span>Job description</span><textarea data-x="letter-jd" rows="4" placeholder="Paste the job description"></textarea></label></div>' +
      '<div class="row"><button class="ghost" data-x="letter-gen" type="button">Generate cover letter</button>' +
      '<label class="inline"><input data-x="letter-mock" type="checkbox" /> Mock</label>' +
      '<button class="ghost" data-x="letter-copy" type="button">Copy</button></div>' +
      '<label><textarea data-x="letter-out" rows="6" placeholder="Your cover letter appears here"></textarea></label>' +
      '<p class="muted small" data-x="letter-status"></p></div>';
  }
  function aiBody() {
    return '<div class="add-form">' +
      '<label><span>What to generate</span><select data-x="ai-kind">' +
      '<option value="summary">Professional summary</option><option value="skills">Skill suggestions</option>' +
      '<option value="experience">Tighten experience</option></select></label>' +
      '<label><span>Input (for experience rewrite)</span><textarea data-x="ai-input" rows="3" placeholder="Paste your experience bullet if needed"></textarea></label>' +
      '<div class="row"><button class="ghost" data-x="ai-gen" type="button">Generate</button>' +
      '<label class="inline"><input data-x="ai-mock" type="checkbox" /> Mock</label>' +
      '<button class="ghost" data-x="ai-copy" type="button">Copy</button></div>' +
      '<label><textarea data-x="ai-out" rows="5" placeholder="AI output appears here"></textarea></label>' +
      '<p class="muted small" data-x="ai-status"></p>' +
      '<p class="muted small">Results are informational only and do not constitute professional career or legal advice; ATS scoring is algorithmic and not a guarantee of outcomes.</p></div>';
  }

  fillForm();
  renderPreview();
  renderList();
}

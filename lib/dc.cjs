// Tiny template engine for the Fail @ Duke pages.
// Same code runs at build time (to write real HTML) and in the browser (to make pages interactive).
// Template syntax: {{ path }} in text and attributes, <sc-for list="{{ x }}" as="item">, <sc-if value="{{ x }}">,
// and onClick / onSubmit="{{ handler }}" for events.
(function (root) {
  const ONE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  const ANY = /\{\{\s*([^}]+?)\s*\}\}/g;

  function lookup(expr, scope) {
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    const parts = expr.split('.');
    let v;
    for (let i = scope.length - 1; i >= 0; i--) {
      if (scope[i] && Object.prototype.hasOwnProperty.call(scope[i], parts[0])) { v = scope[i][parts[0]]; break; }
    }
    for (let i = 1; i < parts.length && v != null; i++) v = v[parts[i]];
    return v;
  }
  const str = (v) => (v == null || v === false ? '' : String(v));

  function renderChildren(src, doc, scope, out) {
    for (const n of Array.from(src.childNodes)) renderNode(n, doc, scope, out);
  }

  function renderNode(n, doc, scope, out) {
    if (n.nodeType === 3) {
      out.appendChild(doc.createTextNode(n.data.replace(ANY, (_, e) => str(lookup(e, scope)))));
      return;
    }
    if (n.nodeType !== 1) return;
    const tag = n.tagName.toLowerCase();
    if (tag === 'helmet') return;
    if (tag === 'sc-for') {
      const m = (n.getAttribute('list') || '').match(ONE);
      const list = m ? lookup(m[1], scope) : [];
      const as = n.getAttribute('as') || 'item';
      (list || []).forEach((item) => renderChildren(n, doc, scope.concat([{ [as]: item }]), out));
      return;
    }
    if (tag === 'sc-if') {
      const m = (n.getAttribute('value') || '').match(ONE);
      if (m && lookup(m[1], scope)) renderChildren(n, doc, scope, out);
      return;
    }
    const el = doc.createElement(tag);
    for (const a of Array.from(n.attributes)) {
      const name = a.name;
      if (name.startsWith('hint-')) continue;
      const m = a.value.match(ONE);
      if (/^on[a-z]/i.test(name)) {
        const fn = m ? lookup(m[1], scope) : null;
        if (typeof fn === 'function') { (el.__dc || (el.__dc = {}))[name.slice(2).toLowerCase()] = fn; }
        continue;
      }
      if (m) {
        const v = lookup(m[1], scope);
        if (v == null || v === false) continue;
        el.setAttribute(name, String(v));
      } else {
        el.setAttribute(name, a.value.replace(ANY, (_, e) => str(lookup(e, scope))));
      }
    }
    // <template> content lives in .content in browsers
    renderChildren(tag === 'template' && n.content ? n.content : n, doc, scope, el);
    out.appendChild(el);
  }

  function render(tplRoot, doc, vals) {
    const frag = doc.createDocumentFragment();
    renderChildren(tplRoot, doc, [vals], frag);
    return frag;
  }

  // Browser only: update the live page in place so focus, typed text and scroll position survive.
  function listen(el) {
    if (!el.__dc) return;
    el.__dcLive = el.__dcLive || {};
    for (const ev of Object.keys(el.__dc)) {
      if (!el.__dcLive[ev]) {
        el.__dcLive[ev] = true;
        el.addEventListener(ev, (e) => { const f = el.__dcFns && el.__dcFns[ev]; if (f) f(e); });
      }
    }
    el.__dcFns = el.__dc;
  }
  function morph(oldP, newP) {
    const o = Array.from(oldP.childNodes), n = Array.from(newP.childNodes);
    for (let i = 0; i < n.length; i++) {
      const a = o[i], b = n[i];
      if (!a) { oldP.appendChild(b); walkListen(b); continue; }
      if (a.nodeType !== b.nodeType || (a.nodeType === 1 && a.tagName !== b.tagName)) { oldP.replaceChild(b, a); walkListen(b); continue; }
      if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; continue; }
      if (a.nodeType !== 1) continue;
      for (const at of Array.from(a.attributes)) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
      for (const at of Array.from(b.attributes)) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
      a.__dc = b.__dc; if (a.__dc) listen(a); else a.__dcFns = null;
      morph(a, b);
    }
    for (let i = n.length; i < o.length; i++) oldP.removeChild(o[i]);
  }
  function walkListen(node) {
    if (node.nodeType !== 1) return;
    listen(node);
    for (const c of Array.from(node.children)) walkListen(c);
  }

  function makeLogic(onChange) {
    return class DCLogic {
      constructor(props) { this.props = props || {}; this.state = {}; }
      setState(p) { Object.assign(this.state, typeof p === 'function' ? p(this.state) : p); onChange(this); }
      renderVals() { return {}; }
    };
  }

  function loadComponent(source, DCLogic) {
    return new Function('DCLogic', source + '\n;return Component;')(DCLogic);
  }

  // Browser boot: <template id="dc-tpl">, <script type="application/json" id="dc-props">, window.__dcSource
  function boot() {
    const tpl = document.getElementById('dc-tpl');
    const mount = document.getElementById('dc-root');
    if (!tpl || !mount || !root.__dcSource) return;
    const props = JSON.parse((document.getElementById('dc-props') || {}).textContent || '{}');
    let scheduled = false, inst;
    const draw = () => { scheduled = false; morph(mount, render(tpl.content, document, inst.renderVals())); };
    const DCLogic = makeLogic(() => { if (!scheduled) { scheduled = true; (root.requestAnimationFrame || setTimeout)(draw); } });
    const C = loadComponent(root.__dcSource, DCLogic);
    inst = new C(props);
    morph(mount, render(tpl.content, document, inst.renderVals()));
    if (inst.componentDidMount) inst.componentDidMount();
  }

  const api = { render, makeLogic, loadComponent, boot };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.DC = api; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot(); }
})(typeof window !== 'undefined' ? window : globalThis);

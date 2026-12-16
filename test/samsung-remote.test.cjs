const test=require('node:test'),assert=require('node:assert/strict'),createRemote=require('../samsung/remote.js');
function fixture(){
 const doc={activeElement:null},calls=[];let playing=false;
 function node(name,x,y,tag='BUTTON'){return{name,tagName:tag,disabled:false,hidden:false,getClientRects(){return this.hidden?[]:[1];},getBoundingClientRect:()=>({left:x,top:y,width:80,height:40}),focus(){doc.activeElement=this;},blur(){doc.activeElement=null;},click(){calls.push(name);},scrollIntoView(){}};}
 const nav=node('Ao vivo',0,0),movies=node('Filmes',100,0),search=node('Busca',100,70,'INPUT'),tile=node('Canal',100,140),back=node('Voltar',0,300),pause=node('Pausar',100,300);
 const main={querySelectorAll:()=>[nav,movies,search,tile]},controls={querySelectorAll:()=>[back,pause]};
 const remote=createRemote({document:doc,scope:()=>playing?controls:main,playing:()=>playing,back:()=>{calls.push('back');playing=false;},toggle:()=>calls.push('toggle'),seek:d=>calls.push(d),favorite:()=>calls.push('favorite')});
 function key(code,extra={}){let prevented=false;const handled=remote.handle({keyCode:code,preventDefault(){prevented=true;},...extra});return{handled,prevented};}
 return{doc,calls,nav,movies,search,tile,back,pause,remote,key,start(){playing=true;}};
}
test('Samsung: teclas numéricas movem foco e OK ativa navegação uma vez',()=>{const f=fixture();f.remote.ensure();assert.equal(f.doc.activeElement,f.nav);assert.equal(f.key(39).prevented,true);assert.equal(f.doc.activeElement,f.movies);f.key(13);assert.deepEqual(f.calls,['Filmes']);f.key(13,{repeat:true});assert.deepEqual(f.calls,['Filmes']);});
test('Samsung: seta vertical sai da busca; foco removido é recuperado',()=>{const f=fixture();f.search.focus();assert.equal(f.key(39).handled,false);f.key(40);assert.equal(f.doc.activeElement,f.tile);f.tile.hidden=true;f.remote.ensure();assert.equal(f.doc.activeElement,f.nav);});
test('Samsung: controles durante vídeo e Voltar ao catálogo',()=>{const f=fixture();f.start();f.remote.ensure();assert.equal(f.doc.activeElement,f.back);f.key(39);assert.equal(f.doc.activeElement,f.pause);f.key(13);f.key(10252);f.key(417);f.key(412);f.key(10009);assert.deepEqual(f.calls,['Pausar','toggle',10,-10,'back']);assert.equal(f.doc.activeElement,f.nav);});
test('Samsung: nome de tecla funciona sem keyCode',()=>{const f=fixture();f.remote.ensure();f.key(0,{key:'ArrowRight'});assert.equal(f.doc.activeElement,f.movies);f.key(0,{key:'Enter'});assert.deepEqual(f.calls,['Filmes']);});

test('Samsung: modal de confirmação sobre #tv-remote-modal recebe foco, setas e OK em Permitir', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const tvJs = fs.readFileSync(path.join(__dirname, '..', 'samsung', 'tv.js'), 'utf8');
  const remoteJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'tv-remote.js'), 'utf8');
  const scopeMatch = tvJs.match(/scope:function\(\)\{([\s\S]*?)return document;\}/);
  assert.ok(scopeMatch, 'scope function encontrada em samsung/tv.js');

  const modals = [];
  let activeEl = null;
  const listeners = [];

  function makeBtn(label, x, y, parentModal) {
    return {
      tagName: 'BUTTON',
      textContent: label,
      disabled: false,
      hidden: false,
      isConnected: true,
      dataset: {},
      onclick: null,
      getClientRects() { return this.hidden || !this.isConnected ? [] : [1]; },
      getBoundingClientRect() { return { left: x, top: y, width: 120, height: 48, right: x + 120, bottom: y + 48 }; },
      focus() { activeEl = this; },
      blur() { if (activeEl === this) activeEl = null; },
      click() { if (typeof this.onclick === 'function') this.onclick(); },
      scrollIntoView() {},
      closest() { return null; },
      _modal: parentModal
    };
  }

  function makeModal(id) {
    const m = {
      id,
      className: 'tv-sync-modal',
      isConnected: true,
      _attrs: {},
      _buttons: [],
      setAttribute(k, v) { this._attrs[k] = v; },
      appendChild(child) { this._dialog = child; },
      addEventListener() {},
      remove() {
        this.isConnected = false;
        this._buttons.forEach(b => { b.isConnected = false; });
        const i = modals.indexOf(this);
        if (i >= 0) modals.splice(i, 1);
      },
      contains(el) { return !!el && this._buttons.includes(el); },
      querySelectorAll() { return this._buttons.slice(); },
      querySelector(sel) {
        if (sel === '[data-allow-yes]') return this._buttons.find(b => b._role === 'yes') || null;
        if (sel === '[data-allow-no]') return this._buttons.find(b => b._role === 'no') || null;
        return this._buttons[0] || null;
      }
    };
    return m;
  }

  const backModal = makeModal('tv-remote-modal');
  const closeBtn = makeBtn('Fechar', 100, 400, backModal);
  backModal._buttons.push(closeBtn);
  modals.push(backModal);
  closeBtn.focus();

  const doc = {
    get activeElement() { return activeEl; },
    body: {
      classList: { contains: () => false },
      appendChild(el) { modals.push(el); }
    },
    readyState: 'complete',
    getElementById(id) { return modals.find(m => m.id === id) || null; },
    querySelector(sel) { return sel === '.tv-sync-modal' ? (modals[0] || null) : null; },
    querySelectorAll(sel) { return sel === '.tv-sync-modal' ? modals.slice() : []; },
    createElement(tag) {
      if (tag === 'section') return makeModal('');
      const d = {
        tagName: tag.toUpperCase(),
        className: '',
        tabIndex: -1,
        _html: '',
        set innerHTML(v) {
          this._html = v;
          if (v.includes('data-allow-yes')) {
            const yes = makeBtn('Permitir', 200, 260, null); yes._role = 'yes';
            const no = makeBtn('Recusar', 350, 260, null); no._role = 'no';
            this._buttons = [yes, no];
          }
        },
        get innerHTML() { return this._html; },
        querySelector(sel) {
          if (sel === '[data-allow-yes]') return (this._buttons || []).find(b => b._role === 'yes') || null;
          if (sel === '[data-allow-no]') return (this._buttons || []).find(b => b._role === 'no') || null;
          return null;
        }
      };
      return d;
    },
    addEventListener() {}
  };

  // Patch appendChild on section so dialog buttons attach to modal
  const origCreate = doc.createElement.bind(doc);
  doc.createElement = function(tag) {
    const el = origCreate(tag);
    if (tag === 'section') {
      const origAppend = el.appendChild.bind(el);
      el.appendChild = function(child) {
        origAppend(child);
        if (child && child._buttons) {
          el._buttons = child._buttons;
          el._buttons.forEach(b => { b._modal = el; });
        }
      };
    }
    return el;
  };

  const win = {
    document: doc,
    setTimeout: () => 0,
    clearTimeout: () => {},
    addEventListener(t, fn) { listeners.push({ t, fn }); },
    removeEventListener(t, fn) {
      const i = listeners.findIndex(l => l.t === t && l.fn === fn);
      if (i >= 0) listeners.splice(i, 1);
    }
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(remoteJs, ctx);

  // Build scope function from samsung/tv.js
  const scopeFn = vm.runInContext('(function(){ var $ = function(){ return { hidden: true }; }; var playing = false, section = "home", detailsHost = null; return function(){ ' + scopeMatch[1] + ' return document; }; })()', ctx);
  const remote = createRemote({
    document: doc,
    scope: scopeFn,
    playing: () => false,
    back: () => {},
    toggle: () => {},
    seek: () => {},
    favorite: () => {}
  });

  const confirmPromise = win.LangaRemote.confirmAllowPhone();
  assert.equal(doc.activeElement.textContent, 'Recusar', 'foco inicial deve cair em Recusar');

  // ArrowLeft moves from Recusar (x=350) to Permitir (x=200)
  remote.handle({ keyCode: 37, preventDefault() {} });
  assert.equal(doc.activeElement.textContent, 'Permitir', 'seta esquerda deve focar Permitir no aviso');

  // OK clicks Permitir and resolves true
  remote.handle({ keyCode: 13, preventDefault() {} });
  const allowed = await confirmPromise;
  assert.equal(allowed, true, 'OK em Permitir deve resolver true');
  assert.equal(doc.activeElement, closeBtn, 'ao fechar o aviso o foco deve voltar ao modal do controle');
});

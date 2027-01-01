(function(){
'use strict';
var ADMIN=document.currentScript.hasAttribute('data-admin');
var app=document.getElementById('app'), cfg={}, data=null, src='', tries=0, ask=0;
/* 見本や、LINEの確認なしで見せる形のときだけ、外から差しかえる（ふだんは使わない） */
var SM=window.SM_SIMPLE||null, query=function(){ return SM?SM.query:location.search; }, pageUrl=function(no,p){ return SM?SM.page(no,p):'/api/page/'+no+'/'+p; };
function el(tag,attrs,kids){
  var n=document.createElement(tag);
  Object.keys(attrs||{}).forEach(function(k){ if(k==='on') n.addEventListener('click',attrs[k]); else if(k==='text') n.textContent=attrs[k]; else if(attrs[k]!==null&&attrs[k]!==undefined) n.setAttribute(k,attrs[k]); });
  (kids||[]).forEach(function(c){ if(c) n.appendChild(c); }); return n;
}
function show(kids){ app.textContent=''; kids.forEach(function(k){ if(k) app.appendChild(k); }); }
function api(method,path,body,keep){
  if(SM) return SM.api(method,path,body);
  return fetch('/api/'+path,{method:method,credentials:'same-origin',keepalive:!!keep,headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined}).then(function(r){
    return r.json().catch(function(){ return {}; }).then(function(d){ if(r.ok) return d; var e=new Error(d.message||'うまく開けませんでした'); e.code=d.code; throw e; });
  },function(){ throw new Error('通信できませんでした。電波のいい所で、もう一度開いてください'); });
}
function day(ms){
  var d=new Date(ms+9*3600e3), m=d.getUTCMinutes(), h=d.getUTCHours();
  return (d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日の'+(h<12?'朝':h<18?'昼':'夜')+(h>12?h-12:h)+'時'+(m?m+'分':'');
}
function fail(e){
  show([el('div',{class:'pad'},[el('h1',{class:'logo',text:'S氏物語'}),el('p',{class:'lead',text:e.message}),el('button',{class:'btn',text:'もう一度開く',on:function(){ location.reload(); }})])]);
}
/* ---- 入り口：LINEで本人と友だちを確かめる ---- */
function login(){
  return api('POST','auth',{idToken:liff.getIDToken(),accessToken:liff.getAccessToken(),source:src}).then(function(r){ tries=0; return r; },function(e){
    if(e.code!=='login_again'||++tries>1||sessionStorage.getItem('relogin')) throw e;
    sessionStorage.setItem('relogin','1'); try{ liff.logout(); }catch(x){} liff.login({redirectUri:location.href}); return new Promise(function(){});
  });
}
function boot(){
  if(SM) return start();
  api('GET','config').then(function(c){
    cfg=c; if(!c.liffId) throw new Error('まだ準備中です');
    if(!window.liff) throw new Error('LINEの読み込みに失敗しました。もう一度開いてください');
    return liff.init({liffId:c.liffId});
  }).then(function(){
    var m=location.search.match(/[?&]s=([a-z0-9_-]{1,20})(?:&|$)/i); src=m?m[1]:'';
    if(!liff.isLoggedIn()){ liff.login({redirectUri:location.href}); return new Promise(function(){}); }
    return enter();
  }).catch(fail);
}
/* リンクの ?ep=2 は、その話をすぐ開く。まだ出ていない話なら、一覧に日にちを出す */
function start(){ var g=query().match(/[?&]ep=(\d{1,3})(?:&|$)/); ask=g?+g[1]:0; return home().catch(fail); }
function enter(){ return login().then(function(r){ sessionStorage.removeItem('relogin'); if(!r.friend) return gate(); return ADMIN?admin():start(); }); }
function gate(again){
  show([el('div',{class:'pad'},[
    el('h1',{class:'logo',text:'S氏物語'}),
    el('p',{class:'lead',text:again?'まだ友だち追加を確認できませんでした。追加したあとに、もう一度押してください。':'この漫画は、公式LINEの友だちだけが読めます。追加も、読むのも無料です。'}),
    cfg.addUrl?el('a',{class:'btn',href:cfg.addUrl,text:'友だち追加する'}):null,
    el('button',{class:'btn sub',text:'追加したので読む',on:function(ev){ ev.target.disabled=true; login().then(function(r){ if(!r.friend) return gate(true); return ADMIN?admin():start(); }).catch(fail); }})
  ])]);
}
/* ---- 話の一覧 ---- */
function home(){
  return api('GET','episodes').then(function(d){
    data=d; var open=d.episodes, cur=open.filter(function(e){ return !e.done&&!e.preview; })[0], want=ask, hit=open.filter(function(e){ return e.no===want; })[0]; ask=0;
    if(hit) return read(hit.no);
    show([el('div',{class:'pad'},[
      el('h1',{class:'logo',text:'S氏物語'}),
      el('p',{class:'lead',text:'これは、東京で恋愛にもがく、\n一人の男の物語。'}),
      want?el('p',{class:'note',text:(d.next&&d.next.no===want?nextText():'第'+want+'話は、まだ出ていません。')+(open.length?'\nいま出ている話は、ここから読めます。':'')}):null,
      cur?el('button',{class:'btn',text:(cur.page?'第'+cur.no+'話のつづきを読む':'第'+cur.no+'話を読む'),on:function(){ read(cur.no); }}):null,
      open.length?el('ul',{class:'eps'},open.map(function(e){
        return el('li',{},[el('button',{on:function(){ read(e.no); }},[el('span',{class:'no',text:'第'+e.no+'話'}),el('span',{class:'ti',text:e.title||'（題は未定）'}),el('span',{class:'st',text:e.preview?'公開前':e.done?'読んだ':e.page?e.page+'/'+e.pages:''})])]);
      })):null,
      want&&d.next&&d.next.no===want?null:nextLine(),
      SM&&SM.small?el('p',{class:'small',text:SM.small}):el('p',{class:'small'},[document.createTextNode('実話をもとにした物語です。一部は演出です。絵はAIで制作しています。'),el('br'),document.createTextNode('LINEの表示名と、どこから来たか、何話のどこまで読んだかを記録し、漫画の案内と個別相談の準備に使います。記録を消したいときは、公式LINEで「記録を消して」と送ってください。'),el('br'),el('a',{href:'https://s-class-program.com/privacy.html',text:'プライバシーポリシー'})])
    ])]);
    window.scrollTo(0,0);
  });
}
function nextText(){ var n=data.next; return n.late?'第'+n.no+'話は、いま準備しています。':'第'+n.no+'話は、'+day(n.at)+'。'; }
function nextLine(){ return data&&data.next?el('p',{class:'next',text:nextText()}):null; }
/* ---- 読む ---- */
var stop=null, renewing=null;
function renew(){ return renewing||(renewing=login().catch(function(){}).then(function(){ setTimeout(function(){ renewing=null; },3000); })); }
function read(no){
  var e=data.episodes.filter(function(x){ return x.no===no; })[0]; if(!e) return;
  var best=e.page||0, sent=best, t=null, from=e.done?0:e.page, pos=el('span',{}), boxes=[];
  function send(now){ clearTimeout(t); t=null; if(best<=sent) return; var p=best; sent=p; api('POST','progress',{ep:no,page:p},now).catch(function(){ sent=Math.min(sent,p-1); }); }
  function back(){ send(true); stop(); home().catch(fail); }
  for(var i=1;i<=e.pages;i++) boxes.push(box(i));
  function box(p){
    var w=el('div',{class:'pw','data-p':p}), img=el('img',{class:'pg',alt:'第'+no+'話 '+p+'ページ目',width:1080,height:1477,loading:p<=2||Math.abs(p-from)<2?'eager':'lazy',decoding:'async',draggable:'false',src:pageUrl(no,p)});
    img.addEventListener('load',function(){ img.height=Math.round(1080*img.naturalHeight/img.naturalWidth); w.setAttribute('data-ok','1'); see(); });
    /* 1回目の失敗は、入り直してから自動で読み直す。それでもだめならボタンを出す */
    img.addEventListener('error',function(){
      function retry(){ renew().then(function(){ img.src=pageUrl(no,p)+(SM?'':'?r='+Date.now()); }); }
      if(!w.getAttribute('data-retry')){ w.setAttribute('data-retry','1'); return retry(); }
      if(!w.querySelector('.again')) w.appendChild(el('button',{class:'btn again',text:'この絵を読み直す',on:function(ev){ ev.target.remove(); retry(); }}));
    });
    w.appendChild(img); return w;
  }
  /* 絵が出ていて、画面のまん中をすぎたページまでを「読んだ」とする */
  function see(){
    var mid=innerHeight/2, cur=1;
    for(var k=0;k<boxes.length;k++){ var r=boxes[k].getBoundingClientRect(); if(r.top<=mid) cur=k+1; else break; }
    pos.textContent=cur+' / '+e.pages;
    if(boxes[cur-1]&&boxes[cur-1].getAttribute('data-ok')&&cur>best){ best=cur; e.page=cur; if(cur===e.pages) e.done=true; if(cur===e.pages) send(); else if(!t) t=setTimeout(send,1500); }
  }
  function hide(){ if(document.visibilityState==='hidden') send(true); }
  stop=function(){ removeEventListener('scroll',see); document.removeEventListener('visibilitychange',hide); clearTimeout(t); };
  var nx=data.episodes.filter(function(x){ return x.no===no+1; })[0];
  show([
    el('div',{class:'bar'},[SM&&SM.single?el('span',{class:'name',text:'S氏物語'}):el('button',{text:'← もどる',on:back}),pos,el('span',{style:'padding-right:12px',text:'第'+no+'話'})])
  ].concat(boxes,[SM&&SM.single?el('div',{class:'end'},[
    el('h2',{text:'つづく'}), el('p',{text:SM.endText()}),
    el('a',{class:'btn',href:SM.endUrl(),text:SM.endLabel()}), el('p',{class:'small',text:SM.small})
  ]):el('div',{class:'end'},[
    el('h2',{text:'つづく'}),
    nx?null:nextLine(),
    nx?el('button',{class:'btn',text:'第'+nx.no+'話を読む',on:function(){ send(true); stop(); read(nx.no); }}):null,
    cfg.oaId?el('a',{class:'btn sub',href:'https://line.me/R/oaMessage/'+encodeURIComponent(cfg.oaId)+'/?'+encodeURIComponent('S氏物語 第'+no+'話の感想：'),text:'感想をLINEで送る'}):null,
    el('button',{class:'btn sub',text:'一覧にもどる',on:back})
  ])]));
  addEventListener('scroll',see,{passive:true}); document.addEventListener('visibilitychange',hide);
  if(from>1&&boxes[from-1]) boxes[from-1].scrollIntoView(); else window.scrollTo(0,0);
  see();
}
/* ---- 足あと（本人だけ） ---- */
function admin(){
  return api('GET','admin').then(function(d){
    function row(cells,tag){ return el('tr',{},cells.map(function(c,i){ return c&&c.nodeType?el('td',{},[c]):el(tag||'td',{class:typeof c==='number'?'n':null,text:String(c)}); })); }
    var friends=d.readers.filter(function(r){ return r.progress.length; }).length;
    show([el('div',{class:'pad'},[
      el('h1',{text:'足あと'}), el('p',{class:'lead',text:'開いた人 '+d.readers.length+'人　読み始めた人 '+friends+'人'}),
      el('h2',{text:'話ごと'}),
      el('table',{},[row(['話','読み始めた','最後まで'],'th')].concat(d.episodes.map(function(e){ return row(['第'+e.no+'話 '+e.title,e.started,e.done]); }))),
      el('h2',{text:'1人ずつ'}),
      el('div',{class:'scroll'},[el('table',{},[row(['名前','どこから','どこまで','最後に来た日',''],'th')].concat(d.readers.map(function(r){
        var p=r.progress[r.progress.length-1], dt=new Date(r.lastAt+9*3600e3);
        return row([r.name||'（名前なし）',r.source||'—',p?'第'+p.ep+'話 '+(p.done?'最後まで':p.page+'ページ'):'まだ',(dt.getUTCMonth()+1)+'/'+dt.getUTCDate(),
          el('button',{text:'消す',on:function(){ if(confirm((r.name||'この人')+'の記録を消します。元に戻せません。')) api('POST','admin/forget',{id:r.id}).then(admin).catch(fail); }})]);
      })))])
    ])]);
  });
}
boot();
})();

/* すぐ読める形：LINEの確認なし。どこまで読んだかは、読む人の端末の中だけに残す */
(function(){
'use strict';
var KEY='s-shi-manga', eps=[];
function load(){ try{ return JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){ return {}; } }
function save(o){ try{ localStorage.setItem(KEY,JSON.stringify(o)); }catch(e){} }
function two(n){ return ('0'+n).slice(-2); }
/* 時間は、読む人の端末の時計ではなく、置き場所の時計で見る */
function list(){
  return fetch('episodes.json?t='+Date.now(),{cache:'no-store'}).then(function(r){
    if(!r.ok) throw new Error('うまく開けませんでした。もう一度開いてください');
    var now=Date.parse(r.headers.get('date'))||Date.now();
    return r.json().then(function(all){
      var pg=load(), ready=function(e){ return e.pages&&Date.parse(e.at)<=now; }, nx=all.filter(function(e){ return !ready(e); })[0];
      eps=all.filter(ready);
      return { episodes:eps.map(function(e){ var o=pg[e.no]||{}; return {no:e.no,title:e.title,pages:e.pages,page:Math.min(o.page||0,e.pages),done:!!o.done}; }),
        next:nx?{no:nx.no,at:Date.parse(nx.at),late:Date.parse(nx.at)<=now}:null };
    });
  },function(){ throw new Error('通信できませんでした。電波のいい所で、もう一度開いてください'); });
}
function progress(b){
  var e=eps.filter(function(x){ return x.no===b.ep; })[0], pg=load(), o=pg[b.ep]||{page:0,done:false};
  o.page=Math.max(o.page,b.page); if(e&&o.page>=e.pages) o.done=true; pg[b.ep]=o; save(pg); return Promise.resolve({ok:true});
}
window.SM_SIMPLE={
  query:location.search,
  page:function(no,p){ var e=eps.filter(function(x){ return x.no===no; })[0]; return e.dir+'/'+two(p)+'.webp'; },
  api:function(m,path,b){ return path==='progress'?progress(b):list(); },
  addUrl:'https://lin.ee/TniNWVB',
  small:'実話をもとにした物語です。一部は演出です。絵はAIで制作しています。\nどこまで読んだかは、お使いの端末の中だけに残ります。'
};
})();

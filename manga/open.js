/* すぐ読める形：1ページに1話だけ。ほかの話へのリンクは出さず、つづきは公式LINEで受け取ってもらう。
   話の中身は、各ページの window.EP に入っている。どこまで読んだかは、読む人の端末の中だけに残す */
(function(){
'use strict';
var KEY='s-shi-manga', E=window.EP, now=Date.now();
function load(){ try{ return JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){ return {}; } }
function save(o){ try{ localStorage.setItem(KEY,JSON.stringify(o)); }catch(e){} }
function two(n){ return ('0'+n).slice(-2); }
var word='第'+(E.no+1)+'話', out=function(){ return E.next&&now>=Date.parse(E.next); };
function day(t){ var d=new Date(Date.parse(t)+9*3600e3); return (d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日の朝'+d.getUTCHours()+'時'; }
window.SM_SIMPLE={
  single:true, query:'?ep='+E.no,
  page:function(no,p){ return two(p)+'.webp'; },
  api:function(m,path,b){
    var pg=load(), o=pg[E.no]||{page:0,done:false};
    if(path==='progress'){ o.page=Math.max(o.page,b.page); if(o.page>=E.pages) o.done=true; pg[E.no]=o; save(pg); return Promise.resolve({ok:true}); }
    return Promise.resolve({episodes:[{no:E.no,title:E.title,pages:E.pages,page:Math.min(o.page||0,E.pages),done:!!o.done}],next:null});
  },
  /* 次の話が出る前は日にち、出たあとは「第2話」と送ってもらう */
  endText:function(){ return out()?word+'は、公式LINEで読めます。\n「'+word+'」と送ってください。':word+'は、'+day(E.next)+'。\n公式LINEに届きます。'; },
  endLabel:function(){ return out()?'公式LINEで'+word+'を読む':'公式LINEをひらく'; },
  endUrl:function(){ return out()?'https://line.me/R/oaMessage/%40798mfpbl/?'+encodeURIComponent(word):'https://lin.ee/TniNWVB'; },
  small:'実話をもとにした物語です。一部は演出です。絵はAIで制作しています。\nどこまで読んだかは、お使いの端末の中だけに残ります。'
};
})();

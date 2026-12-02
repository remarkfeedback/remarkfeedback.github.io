/* Sticky mobile call-to-action bar. Configure with data-a-text, data-a-href, data-b-text, data-b-href on the script tag. */
(function(){
  var s=document.currentScript; if(!s) return;
  function mk(){
    var bar=document.createElement('div'); bar.className='m-cta'; bar.setAttribute('role','region'); bar.setAttribute('aria-label','Quick actions');
    [['a','aText','aHref'],['b','bText','bHref']].forEach(function(k){
      var t=s.dataset[k[1]], h=s.dataset[k[2]]; if(!t||!h) return;
      var a=document.createElement('a'); a.className=k[0]; a.href=h; a.textContent=t; bar.appendChild(a);
    });
    document.body.appendChild(bar); document.body.classList.add('has-mcta');
    var foot=document.querySelector('footer, .sl-foot'), nearFoot=false;
    if(foot && 'IntersectionObserver' in window){ new IntersectionObserver(function(e){nearFoot=e[0].isIntersecting; tick();}).observe(foot); }
    function tick(){ var on=window.scrollY>520 && !nearFoot; bar.classList.toggle('on',on); }
    window.addEventListener('scroll',tick,{passive:true}); tick();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mk); else mk();
})();

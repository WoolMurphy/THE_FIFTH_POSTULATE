(function () {
  'use strict';
  const nav = document.getElementById('navigation');
  const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
  const entries = links.map(link => {
    const element = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    return {link, element, row:link.closest('li')};
  }).filter(e=>e.element);
  const small = matchMedia('(max-width:750px)');
  const layout = () => {nav.open=!small.matches;};
  layout();
  small.addEventListener('change', layout);
  nav.addEventListener('click',e=>{
    if (small.matches && e.target.closest('a')) nav.open=false;
  });
  let active, pending=false;
  function update() {
    pending=false;
    let selected;
    for(const entry of entries) {
      if(entry.element.getBoundingClientRect().top>65) break;
      selected=entry;
    }
    if(!entries.length || selected===active) return;
    if(active) {
      active.link.removeAttribute('aria-current');
      active.row.classList.remove('active');
    }
    if(selected) {
      selected.link.setAttribute('aria-current','location');
      selected.row.classList.add('active');
      if(!small.matches && nav.open) {
        const sidebar=nav.closest('aside'), box=sidebar.getBoundingClientRect();
        const item=selected.link.getBoundingClientRect();
        if(item.top<box.top || item.bottom>box.bottom) sidebar.scrollTop+=item.top-box.top-48;
      }
    }
    active=selected;
  }
  function queue() {
    if(!pending) {pending=true; requestAnimationFrame(update);}
  }
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue);
  window.addEventListener('load',queue);
  queue();
})();

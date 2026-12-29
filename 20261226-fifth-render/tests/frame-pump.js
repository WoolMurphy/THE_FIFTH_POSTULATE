// Deterministic requestAnimationFrame clock, only for synthetic page events.
(() => {
  const queue=new Map();
  let slot=0,t=performance.now();
  window.requestAnimationFrame=callback=>{queue.set(++slot,callback);return slot;};
  window.cancelAnimationFrame=index=>queue.delete(index);
  globalThis.advancePreviewFrame=ms=>{
    t+=ms;
    const tasks=Array.from(queue.values());queue.clear();
    for (const run of tasks) run(t);
  };
})();

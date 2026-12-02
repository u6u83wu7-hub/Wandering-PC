(() => {
  // Keep the original select values as the form state. The compact buttons expose the same choices.
  for (const id of ['radius','mood','time']) {
    const select=document.getElementById(id);
    if(!select) continue;
    const group=document.createElement('div');
    group.className='choice-tokens';
    group.setAttribute('role','group');
    group.setAttribute('aria-label',select.getAttribute('aria-label')||'探索半徑');
    for(const option of select.options) {
      const button=document.createElement('button');
      button.type='button';
      button.textContent=option.text;
      button.dataset.value=option.value;
      button.onclick=()=>{
        select.value=option.value;
        select.dispatchEvent(new Event('change',{bubbles:true}));
      };
      group.append(button);
    }
    const update=()=>[...group.children].forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.value===select.value)));
    select.hidden=true;
    select.after(group);
    select.addEventListener('change',update);
    update();
  }
})();
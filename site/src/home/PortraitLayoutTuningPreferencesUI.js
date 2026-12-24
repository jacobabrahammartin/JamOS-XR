import { getPortraitLayoutTuning, setPortraitLayoutTuning, resetPortraitLayoutTuning } from '../web/portrait/PortraitLayoutTuning.js?v=grid-gap-1';
export function mountPortraitLayoutTuningPreferences(container) {
    const details = document.createElement('details'); details.className = 'portrait-layout-tuning'; details.open = localStorage.getItem('jamxr.portrait-layout-tuning-open') === '1';
    details.addEventListener('toggle', () => localStorage.setItem('jamxr.portrait-layout-tuning-open', details.open ? '1' : '0'));
    const summary = document.createElement('summary'); summary.textContent = 'Portrait Layout Tuning'; details.append(summary);
    const hint = document.createElement('p'); hint.textContent = 'Developer controls for portrait rail/grid spacing and spotlight placement. Changes apply immediately.'; details.append(hint);
    const fields = [['railY','Rail Y spacing',0.25,8,.01],['railZ','Rail Z depth',0.25,10,.01],['gridY','Grid Y spacing',0.25,3,.01],['railSpotScale','Rail spotlight scale',.25,3,.01],['railSpotY','Rail spotlight Y',-3,3,.01],['railSpotZ','Rail spotlight Z',-3,3,.01],['gridSpotScale','Grid spotlight scale',.25,3,.01],['gridSpotY','Grid spotlight Y',-3,3,.01],['gridSpotZ','Grid spotlight Z',-3,3,.01]];
    const inputs = new Map();
    fields.forEach(([key,label,min,max,step]) => { const row=document.createElement('label'); row.className='portrait-tuning-row'; const title=document.createElement('span'); title.textContent=label; const range=document.createElement('input'); range.type='range'; Object.assign(range,{min,max,step}); const input=document.createElement('input'); input.type='number'; Object.assign(input,{min,max,step}); const commit=value=>setPortraitLayoutTuning(key,value); range.addEventListener('input',()=>commit(range.value)); input.addEventListener('change',()=>commit(input.value)); row.append(title,range,input); details.append(row); inputs.set(key,{range,input}); });
    const reset=document.createElement('button'); reset.type='button'; reset.textContent='Restore portrait tuning defaults'; reset.onclick=resetPortraitLayoutTuning; details.append(reset);
    const sync=()=>{ const s=getPortraitLayoutTuning(); inputs.forEach((controls,key)=>{ controls.range.value=s[key]; controls.input.value=s[key]; }); }; sync(); window.addEventListener('jamos:portrait-layout-tuning',sync);
    container.append(details); return ()=>{ window.removeEventListener('jamos:portrait-layout-tuning',sync); details.remove(); };
}

 t9(){ const M=[['You',0,1],['Rachel',2,1],['Gideon',1,1],['Naomi',4,1],['Ezra',3,0],['Lydia',0,0]];
   const tint=['','sepia(.55) saturate(1.5)','brightness(.65)','grayscale(.7) brightness(.95)','sepia(.3) hue-rotate(-14deg) saturate(1.5)'];
   const faceOf=k=>face.replace('width="21" height="21"','width="26" height="26"');
   const lit=()=>M.filter(m=>m[2]).length;
   const fl=n=>`<svg viewBox="0 0 24 24"><path d="M12 2c1 4 6 6.500 6 12a6 6 0 0 1-12 0c0-3 1.500-4.500 3-6 .3 1.800 1 2.800 2 3.200C11 8.500 10.500 5 12 2z" fill="#F0883E"/><path d="M12 12c.8 2 3 3 3 5.200a3 3 0 0 1-6 0c0-1.500 1-2.500 1.800-3.500.4.800.8 1 1.200 1-.2-1 0-1.800 0-2.700z" fill="#FFD75E"/></svg>`;
   const paint=()=>{ const n=lit();
     $('#p9pips').innerHTML=M.map(m=>`<span class="${m[2]?'on':''}">${fl()}</span>`).join('');
     $('#p9mem').innerHTML=M.map((m,i)=>`<button type="button" class="m ${m[2]?'':'wait'}" data-i="${i}"><span class="av" style="--t:${tint[m[1]]}"><span style="display:grid;filter:${tint[m[1]]||'none'}">${faceOf(i)}</span>${m[2]?'<i class="tick"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7"/></svg></i>':''}</span>${m[0]}</button>`).join('');
     $('#p9s').textContent=n==6?'Everyone is here. Bonfire!':n+' of 6 shepherds have lit it';
     $('#p9h').textContent=n==6?'Bonfire night':'Tonight’s fire';
     $('#firesvg').classList.toggle('bon',n==6);
     $('#p9who1').innerHTML=`<span style="display:flex">${[2,1,4].map(k=>`<span style="display:grid;margin-right:-5px;filter:${tint[k]||'none'}">${faceOf(0).replace('width="26" height="26"','width="17" height="17"')}</span>`).join('')}</span><span style="margin-left:7px">Rachel · ${prayed?4:3} prayed</span>`;
     $('#p9who2').innerHTML=`<span style="display:grid;filter:${tint[1]}">${faceOf(0).replace('width="26" height="26"','width="17" height="17"')}</span><span>Gideon · ${cheered?6:5} cheers</span>`; };
   let prayed=0, cheered=0;
   const toast=t=>{ const e=$('#p9toast'); e.textContent=t; e.classList.add('on'); clearTimeout(toast.t); toast.t=setTimeout(()=>e.classList.remove('on'),2200) };
   paint();
   $('#p9mem').onclick=e=>{ const b=e.target.closest('.m'); if(!b) return; const i=+b.dataset.i, m=M[i]; if(m[2]){ toast(i==0?'You lit the fire at 7:40 am':m[0]+' lit the fire'); mood(1); later(0,1500); return }
     toast('Bleat sent to '+m[0]); mood(2); later(0,1600);
     setTimeout(()=>{ if(!port.isConnected||!$('#p9mem')) return; m[2]=1; paint(); toast(m[0]+' lit the fire!'); if(lit()==6){ mood(3); later(0,3200) } else { mood(1); later(0,1500) } },1800) };
   $('#p9pray').onclick=e=>{ prayed=1; window.__circleDone=1; const b=e.currentTarget; b.textContent='Prayed  +5'; b.classList.add('done'); b.disabled=true; paint(); toast('Rachel will see you prayed'); mood(8); later(0,2600) };
   $('#p9cheer').onclick=e=>{ cheered=1; const b=e.currentTarget; b.textContent='Cheered'; b.style.cssText='background:#FFF0C8;box-shadow:0 3px 0 #EBD08A;color:#9A6B00'; b.disabled=true; paint(); toast('Gideon felt that'); mood(2); later(0,2200) } },

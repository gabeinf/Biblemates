 t1(){ const g=[...port.querySelectorAll('.goal')], T=[0,.2,.5,.8];
   const P=t=>{ const u=1-t; return [u*u*22+2*u*t*137.5+t*t*253, u*u*20+2*u*t*58+t*t*20] };
   const put=(e,t)=>{ const [x,y]=P(t); e.style.left=(x-12.5)+'px'; e.style.top=(y+24-12.5)+'px' };
   port.querySelectorAll('.node[data-t]').forEach(e=>put(e,+e.dataset.t)); put($('#p1me'),0);
   const msgs=['Read, pray, love. Three small steps today.','Morning Word is in. He goes ahead of you.','Halfway. The sun is high and you are not alone.','You reached the evening. A star is waiting for you.'];
   const W=[['Sunny','#FFD75E','<circle cx="12" cy="12" r="5" fill="#FFD75E"/><g stroke="#F2A93B" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></g>','Glad to walk with you in the sun, baa!',1],
    ['Partly cloudy','#fff','<circle cx="9" cy="9" r="4.500" fill="#FFD75E"/><path d="M8 19a4 4 0 0 1 .5-8 5 5 0 0 1 9.500 1.500A3.300 3.300 0 0 1 17 19z" fill="#fff" stroke="#9BB0C4" stroke-width="1.500"/>','A little cloud never hid the sun for long.',0],
    ['Cloudy','#fff','<path d="M6 19a4.500 4.500 0 0 1 .6-9 6 6 0 0 1 11.400 1.800A3.600 3.600 0 0 1 17.500 19z" fill="#E4EAF0" stroke="#9BB0C4" stroke-width="1.500"/>','Clouds pass. He stays.',11],
    ['Rainy','#fff','<path d="M6 14a4.500 4.500 0 0 1 .6-9 6 6 0 0 1 11.400 1.800A3.600 3.600 0 0 1 17.500 14z" fill="#CBD6E2" stroke="#8CA2B8" stroke-width="1.500"/><g stroke="#5AA5D8" stroke-width="2" stroke-linecap="round"><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/></g>','Even in the rain, he restores my soul.',13],
    ['Stormy','#fff','<path d="M6 13a4.500 4.500 0 0 1 .6-9 6 6 0 0 1 11.400 1.800A3.600 3.600 0 0 1 17.500 13z" fill="#9AA6BC" stroke="#6E7A92" stroke-width="1.500"/><path d="M13 13l-3 4h3l-2 5 5-7h-3l2-2z" fill="#FFD75E" stroke="#C99A1E" stroke-width="1" stroke-linejoin="round"/>','I am right here. You are not alone in the valley.',13]];
   $('#p1hw').innerHTML=W.map((w,k)=>`<button type="button" aria-label="${w[0]}" data-k="${k}"><svg width="19" height="19" viewBox="0 0 24 24">${w[2]}</svg></button>`).join('');
   let heart=null;
   const setMsg=m=>{ $('#p1msg').textContent=m };
   port.querySelectorAll('#p1hw button').forEach(b=>b.onclick=()=>{ const w=W[+b.dataset.k]; heart=+b.dataset.k; port.querySelectorAll('#p1hw button').forEach(x=>x.classList.toggle('on',x===b)); setMsg(w[3]); mood(w[4]); later(0,2600) });
   g.forEach(b=>b.onclick=()=>{ b.classList.toggle('done'); const n=g.filter(x=>x.classList.contains('done')).length;
     put($('#p1me'),T[n]); $('#p1prog').setAttribute('stroke-dasharray',(T[n]*100)+' 100');
     port.querySelectorAll('.stop').forEach((e,k)=>e.classList.toggle('on',k<n)); $('#p1end').classList.toggle('on',n==3);
     $('#p1count').textContent=n==3?'Evening rest':['Good morning','Midday','Afternoon'][n];
     $('#p1left').textContent=n==3?'All done for today!':(3-n)+(n==2?' goal':' goals')+' left for today!';
     setMsg(msgs[n]);
     if(n==3) mood(3); else if(b.classList.contains('done')){ mood(10); later(n==2?13:1,2300) } else mood(0) }) },

function pines(root){
  const P=[[18,190,.95],[58,152,.8],[88,186,1],[124,148,.75],[158,156,.8],[190,146,.7],[222,190,1.02],[258,158,.82],[286,188,.95]];
  P.sort((a,b)=>a[1]-b[1]);
  root.querySelectorAll('#pines').forEach(g=>g.innerHTML=(g.closest('#p1')?P.filter(p=>p[0]<110||p[0]>205):P).map(([x,y,s])=>`<g transform="translate(${x} ${y}) scale(${s})"><ellipse cy="1" rx="17" ry="4" fill="#0002"/><rect x="-4.5" y="-15" width="9" height="16" rx="3" fill="#6B3F22"/><path d="M0-78L17-52H9L24-31H13L29-10H-29L-13-31H-24L-9-52H-17Z" fill="#2E6B2A" stroke="#2E6B2A" stroke-width="5" stroke-linejoin="round"/><path d="M0-78L17-52H9L24-31H13L29-10H0Z" fill="#235A22"/></g>`).join(''));
}

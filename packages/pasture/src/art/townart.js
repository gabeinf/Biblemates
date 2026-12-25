import { PA, artCss } from './pa.js'
/* Town art: shopkeepers, shop fronts, fountain, pond, decorations, bag. Extends PA. */
;(() => {
  const A = PA,
    INK = '#2B1B12',
    S = `stroke="${INK}" stroke-width="3.600" stroke-linejoin="round" stroke-linecap="round"`
  const eye = (x, y, M, ring) =>
    `${ring ? `<ellipse cx="${x}" cy="${y - 1}" rx="13" ry="12.500" fill="${ring}"/>` : ''}<g class="bn-eye"><ellipse cx="${x}" cy="${y}" rx="6" ry="8" fill="${INK}"/><circle cx="${x + 2}" cy="${y - 3.5}" r="2.300" fill="#fff"/><circle cx="${x - 2}" cy="${y + 3.5}" r="1.100" fill="#fff" opacity=".7"/></g><path class="bn-smile" d="M${x - 7} ${y + 2}q7-9 14 0" fill="none" stroke="${INK}" stroke-width="3.600" stroke-linecap="round"/><path d="M${x - 7} ${x < 100 ? y - 15 : y - 17}q7-4 14 ${x < 100 ? -2 : 2}" fill="none" stroke="${M}" stroke-width="3" stroke-linecap="round"/>`
  const mouth = (y, w = 11) =>
    `<path class="bn-m0" d="M${100 - w} ${y}q${w} 7 ${2 * w} 0" fill="none" ${S}/><path class="bn-m1" d="M${100 - w} ${y - 1}q${w}-2 ${2 * w} 0q-2 11-${w} 11t-${w}-11z" fill="#8C3F3F" ${S}/>`
  const wrap = (cls, back, body, head) =>
    `<svg class="bn ${cls}" viewBox="0 0 200 200" aria-hidden="true"><ellipse cx="100" cy="190" rx="52" ry="7" fill="#0003"/>${back}<g class="bn-body">${body}</g><g class="bn-head">${head}</g></svg>`
  const body4 = (F, L, M) =>
    `<path d="M58 150C56 124 74 114 100 114S144 124 142 150C141 172 130 182 100 182S59 172 58 150Z" fill="${F}" ${S}/><path d="M76 156C76 142 86 136 100 136S124 142 124 156 116 180 100 180 76 170 76 156Z" fill="${L}"/><path d="M66 164V186H90V164M110 164V186H134V164" fill="${F}" ${S}/><path d="M66 178H90V188H66ZM110 178H134V188H110Z" fill="${M}" ${S}/>`
  const headP = (F) =>
    `<path d="M100 44C138 44 151 68 149 94C147 124 126 138 100 138S53 124 51 94C49 68 62 44 100 44Z" fill="${F}" ${S}/>`
  const blush = (y) =>
    `<ellipse cx="60" cy="${y}" rx="7.500" ry="5" fill="#EE8F86" opacity=".6"/><ellipse cx="140" cy="${y}" rx="7.500" ry="5" fill="#EE8F86" opacity=".6"/>`
  /* Tubal the goat, tools */
  const tubal = ({ cls = '' } = {}) => {
    const F = '#EDE3D2',
      D = '#CDBBA1',
      M = '#8A7763'
    const ear = (s) =>
      `<g transform="translate(${s < 0 ? 58 : 142} 80)"><g class="bn-ear ${s < 0 ? 'l' : 'r'}"><path d="M0 -6C${s * 16}-14 ${s * 36}-6 ${s * 40} 8C${s * 26} 16 ${s * 8} 14 0 8Z" fill="${F}" ${S}/><path d="M${s * 6} 0C${s * 16}-5 ${s * 27}-1 ${s * 31} 6C${s * 20} 10 ${s * 11} 8 ${s * 6} 4Z" fill="#E9B7A8"/></g></g>`
    const horn = (s) =>
      `<path d="M${100 + s * 16} 54C${100 + s * 18} 34 ${100 + s * 34} 20 ${100 + s * 52} 24C${100 + s * 44} 32 ${100 + s * 38} 42 ${100 + s * 37} 58Z" fill="#B79A74" ${S}/><path d="M${100 + s * 24} 42l${s * 12} 6M${100 + s * 32} 32l${s * 9} 6" stroke="#8A6E4C" stroke-width="2.600" stroke-linecap="round"/>`
    return wrap(
      cls,
      '',
      body4(F, '#FFF8EC', M) +
        `<path d="M74 134Q100 146 126 134L130 172Q100 184 70 172Z" fill="#8A5A3A" ${S}/><path d="M84 156H116V168Q100 174 84 168Z" fill="#A8714A" ${S} /><path d="M108 158V146M102 145h13" stroke="#57657A" stroke-width="5" stroke-linecap="round"/>`,
      ear(-1) +
        ear(1) +
        horn(-1) +
        horn(1) +
        headP(F) +
        `<path d="M64 60Q74 48 88 47L84 66Q72 72 60 80Z" fill="${D}" opacity=".55"/>` +
        eye(77, 92, M) +
        eye(123, 92, M) +
        blush(107) +
        `<path d="M84 130Q88 162 100 170Q112 162 116 130Z" fill="#fff" ${S}/><path d="M94 142q2 10 6 16M105 142q0 8-2 12" stroke="${D}" stroke-width="2.600" stroke-linecap="round" fill="none"/><path d="M100 100C120 100 132 106 132 117S118 135 100 135 68 129 68 117 80 100 100 100Z" fill="#FFF8EC" ${S}/><path d="M92 108l8 6 8-6" fill="none" ${S}/>` +
        mouth(121) +
        `<path d="M52 66Q100 50 148 66" fill="none" stroke="#5B4636" stroke-width="7"/><circle cx="80" cy="60" r="13" fill="#8FC7EA" ${S}/><circle cx="120" cy="60" r="13" fill="#8FC7EA" ${S}/><path d="M73 57q3-5 8-5M113 57q3-5 8-5" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    )
  }
  /* Lydia the rabbit, seller of purple and pretty things */
  const lydia = ({ cls = '' } = {}) => {
    const F = '#CFA17E',
      L = '#FCEBDC',
      M = '#8C6144'
    const ear = (s) =>
      `<g transform="translate(${s < 0 ? 74 : 126} 62)"><g class="bn-ear ${s < 0 ? 'l' : 'r'}"><g transform="rotate(${s * 13})"><path d="M-12 4C-18-24-14-60 0-64C14-60 18-24 12 4Z" fill="${F}" ${S}/><path d="M-6-4C-9-24-6-48 0-52C6-48 9-24 6-4Z" fill="#EFB9AE"/></g></g></g>`
    return wrap(
      cls,
      `<circle cx="146" cy="160" r="13" fill="${L}" ${S}/>`,
      body4(F, L, '#B98563'),
      `<path d="M60 124Q100 150 140 124L150 158Q126 170 104 154L98 162L90 154Q70 168 50 156Z" fill="#8B5BB5" ${S}/><path d="M64 146q12 4 22-2M116 146q12 5 24 0" stroke="#C9A6E6" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="100" cy="148" r="6.500" fill="#F6C443" ${S}/>` +
        ear(-1) +
        ear(1) +
        headP(F) +
        eye(78, 92, M) +
        eye(122, 92, M) +
        blush(108) +
        `<path d="M100 102C116 102 126 107 126 117S114 132 100 132 74 127 74 117 84 102 100 102Z" fill="${L}" ${S}/><path d="M94 106h12l-6 7z" fill="#E07F86" ${S} />` +
        mouth(119, 9) +
        `<path d="M96 122h8v6h-8z" fill="#fff" stroke="${INK}" stroke-width="2"/>
  <g transform="translate(104 50)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-9" rx="7" ry="9" transform="rotate(${a})" fill="#F7C2DC" ${S}/>`).join('')}<circle r="6" fill="#F6C443" ${S}/></g><g transform="translate(80 54) scale(.62)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-9" rx="7" ry="9" transform="rotate(${a})" fill="#C9A6E6" ${S}/>`).join('')}<circle r="6" fill="#fff" ${S}/></g>`,
    )
  }
  /* Tabitha the gazelle, who sews for everyone. At night: a shawl, and something warm on her horns */
  const tabitha = ({ night = 0, cls = '' } = {}) => {
    const F = '#D9A066',
      L = '#FFF3E2',
      M = '#8F5E38'
    const ear = (s) =>
      `<g transform="translate(${s < 0 ? 58 : 142} 74)"><g class="bn-ear ${s < 0 ? 'l' : 'r'}"><g transform="rotate(${s * 66})"><path d="M-10 4C-16-16-11-42 0-48C11-42 16-16 10 4Z" fill="${F}" ${S}/><path d="M-5-2C-8-16-5-32 0-37C5-32 8-16 5-2Z" fill="#EFB9AE"/></g></g></g>`
    const horn = (s) =>
      `<path d="M${100 + s * 9} 54C${100 + s * 8} 38 ${100 + s * 26} 30 ${100 + s * 19} 6C${100 + s * 36} 16 ${100 + s * 38} 38 ${100 + s * 25} 56Z" fill="#7A5F4A" ${S}/><path d="M${100 + s * 16} 40l${s * 13} 4M${100 + s * 20} 32l${s * 13} 2M${100 + s * 23} 23l${s * 9} 0" stroke="#A98B6C" stroke-width="2.600" stroke-linecap="round"/>${night ? `<path d="M${100 + s * 20} 27C${100 + s * 22} 18 ${100 + s * 20} 12 ${100 + s * 18} 4C${100 + s * 30} 6 ${100 + s * 36} 16 ${100 + s * 35} 28Z" fill="#6C7BD9" ${S}/><circle cx="${100 + s * 18}" cy="5" r="5.500" fill="#EDEBFA" ${S}/>` : ''}`
    return wrap(
      cls,
      `<path d="M138 164C154 164 166 152 162 134C152 138 144 146 138 152Z" fill="${M}" ${S}/>`,
      body4(F, L, M),
      `<path d="M72 132Q100 144 128 132L132 172Q100 184 68 172Z" fill="#D96C86" ${S}/><path d="M86 154H114V168Q100 173 86 168Z" fill="#F0A3B5" ${S}/><path d="M94 156V142H106V156" fill="#6DB0A6" ${S}/><path d="M90 141H110" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M91 141H109" stroke="#D29A5E" stroke-width="3.600" stroke-linecap="round"/>` +
        (night
          ? `<path d="M60 124Q100 150 140 124L150 158Q126 170 104 154L98 162L90 154Q70 168 50 156Z" fill="#6C7BD9" ${S}/><path d="M64 146q12 4 22-2M116 146q12 5 24 0" stroke="#B9C2F2" stroke-width="3" stroke-linecap="round" fill="none"/>`
          : `<path d="M64 126Q56 148 66 170M136 126Q144 148 134 170" fill="none" stroke="${INK}" stroke-width="12.500" stroke-linecap="round"/><path d="M64 126Q56 148 66 170M136 126Q144 148 134 170" fill="none" stroke="#F6C443" stroke-width="6" stroke-linecap="round"/><path d="M58 140h4M58.500 149h4M60.500 158h4M142 140h-4M141.500 149h-4M139.500 158h-4" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`) +
        horn(-1) +
        horn(1) +
        ear(-1) +
        ear(1) +
        headP(F) +
        `<path d="M100 46C112 48 113 66 108 86Q100 94 92 86C87 66 88 48 100 46Z" fill="${M}" opacity=".45"/><path d="M66 103Q67 116 77 124M134 103Q133 116 123 124" fill="none" stroke="${M}" stroke-width="5" stroke-linecap="round"/>` +
        eye(77, 92, M, '#F6E3C4') +
        eye(123, 92, M, '#F6E3C4') +
        blush(108) +
        `<path d="M100 101C116 101 126 107 126 117S114 133 100 133 74 127 74 117 84 101 100 101Z" fill="${L}" ${S}/><path d="M91 103Q100 98 109 103Q108 111 100 112Q92 111 91 103Z" fill="#3B2116" ${S}/>` +
        mouth(119, 9) +
        `<path d="M55 70Q100 46 145 70" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M55 70Q100 46 145 70" fill="none" stroke="#3F8F86" stroke-width="6.500" stroke-linecap="round"/><circle cx="126" cy="62" r="9" fill="#F6C443" ${S}/><path d="M123 60v.1M129 60v.1M123 65v.1M129 65v.1" stroke="${INK}" stroke-width="2.800" stroke-linecap="round"/>`,
    )
  }
  /* Hattie the hen, bakery */
  const hattie = ({ cls = '' } = {}) => {
    const F = '#FFF5E3',
      D = '#EBD6B2'
    return wrap(
      cls,
      `<path d="M140 150C166 150 176 128 170 110C160 116 150 118 142 126Z" fill="${D}" ${S}/>`,
      `<path d="M84 176V188M78 188H92M116 176V188M108 188H122" fill="none" stroke="#E08A2E" stroke-width="7" stroke-linecap="round"/><path d="M50 126C50 100 72 92 100 92S150 100 150 126C150 162 130 180 100 180S50 162 50 126Z" fill="${F}" ${S}/><path d="M70 134Q100 146 130 134L134 166Q100 184 66 166Z" fill="#F3A7B4" ${S}/><path d="M78 142V170M90 145V174M102 146V176M114 145V174M126 141V168" stroke="#fff" stroke-width="3" opacity=".6"/><path d="M52 124C36 132 36 158 50 164C62 160 66 142 62 128Z" fill="${D}" ${S}/><path d="M148 124C164 132 164 158 150 164C138 160 134 142 138 128Z" fill="${D}" ${S}/>`,
      `<path d="M100 52C136 52 146 74 145 96C143 120 126 128 100 128S57 120 55 96C54 74 64 52 100 52Z" fill="${F}" ${S}/>` +
        eye(76, 92, '#A8875C') +
        eye(124, 92, '#A8875C') +
        blush(106) +
        `<path d="M92 118Q86 134 95 136Q101 130 100 119M108 118Q114 134 105 136Q99 130 100 119" fill="#D9483E" ${S}/><path class="bn-m1" d="M88 108Q100 128 112 108Z" fill="#C9701C" ${S}/><path d="M100 94L117 108Q100 117 83 108Z" fill="#F2A33A" ${S}/>
  <g class="bn-hat"><path d="M66 46C48 40 52 16 72 20C78 2 116 0 124 16C146 10 154 36 134 46Z" fill="#fff" ${S}/><path d="M84 24q-4 8 0 16M112 22q5 8 1 18" stroke="#DDD3C2" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M64 44Q100 54 136 44V60Q100 70 64 60Z" fill="#F3A7B4" ${S}/></g>`,
    )
  }
  const F = {
    barn: (o) => A.barnaby(o),
    smith: tubal,
    bakery: hattie,
    market: lydia,
    tailor: tabitha,
    story: (o) => A.barnaby(o),
  }
  /* shop fronts, 100 x 104, ground y 96 */
  const sign = (x, y, ic) =>
    `<path d="M${x - 12} ${y - 13}h24" stroke="#5A3322" stroke-width="3" stroke-linecap="round"/><path d="M${x - 7} ${y - 12}v5M${x + 7} ${y - 12}v5" stroke="#5A3322" stroke-width="1.500"/><circle cx="${x}" cy="${y + 3}" r="11" fill="#FFF7E4" stroke="#5A3322" stroke-width="2.200"/>${ic}`
  const stripes = (x, y, w, h, n, a, b) =>
    Array.from({ length: n }, (_, i) => {
      const k = w / n,
        X = x + i * k
      return `<path d="M${X} ${y}h${k}v${h - k / 2}a${k / 2} ${k / 2} 0 0 1-${k} 0z" fill="${i % 2 ? b : a}" stroke="#5A332266" stroke-width=".8"/>`
    }).join('')
  const front = {
    smith: () =>
      `<ellipse cx="52" cy="96" rx="46" ry="5" fill="#1d3b10" opacity=".22"/><rect x="68" y="6" width="14" height="34" fill="#8E98A0" stroke="#5F6A73" stroke-width="1.600"/><rect x="66" y="3" width="18" height="6" rx="2" fill="#6D7780"/>${[0, 1, 2].map((i) => `<circle class="smk" style="animation-delay:${i * 0.9}s" cx="75" cy="0" r="4" fill="#fff"/>`).join('')}<path d="M10 96V46H90V96Z" fill="#B9BFC2" stroke="#6D7780" stroke-width="1.800"/><g stroke="#98A1A6" stroke-width="1.500" fill="none"><path d="M10 58H90M10 70H90M10 82H90M26 46v12M50 46v12M74 46v12M18 58v12M82 58v12M26 70v12M74 70v12M18 82v14M82 82v14"/></g><path d="M2 50L22 20H78L98 50Z" fill="#4F6075" stroke="#38465A" stroke-width="1.800" stroke-linejoin="round"/><path d="M9 41H91M16 31H84" stroke="#6C7F96" stroke-width="1.800"/><path d="M32 96V72Q32 58 48 58T64 72V96Z" fill="#3B2116"/><path d="M37 96V80Q48 70 59 80V96Z" fill="#FF8A3A"/><path class="frg" d="M42 96Q40 86 48 78Q50 86 54 84Q57 90 54 96Z" fill="#FFD95A"/><path d="M32 96V72Q32 58 48 58T64 72V96" fill="none" stroke="#6D7780" stroke-width="3.500"/><path d="M14 96v-9h-3v-4h14v4h-3v9z" fill="#57657A"/>`,
    bakery: () =>
      `<ellipse cx="52" cy="96" rx="46" ry="5" fill="#1d3b10" opacity=".22"/><rect x="18" y="8" width="12" height="26" fill="#C98E6A" stroke="#8A5338" stroke-width="1.600"/>${[0, 1, 2].map((i) => `<circle class="smk" style="animation-delay:${i * 0.9 + 0.4}s" cx="24" cy="4" r="4" fill="#fff"/>`).join('')}<path d="M10 96V44H90V96Z" fill="#FBEBD0" stroke="#B98A5A" stroke-width="1.800"/><path d="M4 48C6 26 26 16 50 16S94 26 96 48Z" fill="#D9734E" stroke="#8E4128" stroke-width="1.800" stroke-linejoin="round"/><path d="M12 38Q50 29 88 38M24 27Q50 20 76 27" stroke="#EE9A78" stroke-width="2" fill="none"/><circle cx="50" cy="32" r="6" fill="#FFE9A8" stroke="#8E4128" stroke-width="1.800"/><rect x="16" y="60" width="40" height="22" rx="2" fill="#FFE6A6" stroke="#B98A5A" stroke-width="2"/>${[
        [24, 77],
        [36, 77],
        [48, 77],
      ]
        .map(
          ([x, y]) =>
            `<path d="M${x - 6} ${y + 4}Q${x - 6} ${y - 5} ${x} ${y - 5}T${x + 6} ${y + 4}Z" fill="#D9964A" stroke="#8E5D31" stroke-width="1.200"/>`,
        )
        .join(
          '',
        )}${stripes(13, 53, 46, 12, 6, '#F3A7B4', '#fff')}<path d="M66 96V66Q66 58 75 58T84 66V96Z" fill="#A9653C" stroke="#6F4524" stroke-width="1.800"/><circle cx="80" cy="80" r="1.500" fill="#F6C443"/><path d="M12 86H60V92H12Z" fill="#B87C46"/>${[18, 28, 38, 48, 56].map((x, i) => `<circle cx="${x}" cy="85" r="3.200" fill="${['#F27F9B', '#fff', '#F5C842'][i % 3]}"/>`).join('')}`,
    market: () =>
      `<ellipse cx="52" cy="96" rx="46" ry="5" fill="#1d3b10" opacity=".22"/><path d="M12 96V44H88V96Z" fill="#7A5A8E" stroke="#4E3560" stroke-width="1.800"/><path d="M12 44H88V60H12Z" fill="#5F4373"/><g>${[
        [22, 62, '#6F9DEB'],
        [34, 62, '#F27F9B'],
        [66, 62, '#8B5BB5'],
        [78, 62, '#F6C443'],
      ]
        .map(
          ([x, y, c]) =>
            `<path d="M${x - 5} ${y - 6}h10v17l-2.500-2-2.500 2-2.500-2-2.500 2z" fill="${c}" stroke="#4E3560" stroke-width="1"/>`,
        )
        .join(
          '',
        )}</g><g transform="translate(50 60)"><path d="M0-8V0" stroke="#3B2116" stroke-width="1.500"/><rect x="-4" y="0" width="8" height="10" rx="2.500" fill="#FFD66B" stroke="#3B2116" stroke-width="1.500"/></g><rect x="8" y="78" width="84" height="18" rx="2" fill="#B87C46" stroke="#6F4524" stroke-width="1.800"/><path d="M8 84H92" stroke="#8E5D31" stroke-width="1.500"/>${[
        [20, '#F27F9B'],
        [32, '#F5C842'],
        [70, '#9A86EA'],
        [82, '#fff'],
      ]
        .map(
          ([x, c]) =>
            `<path d="M${x - 4} 71h8l-1.500 7h-5z" fill="#C8553D" stroke="#7B2C1E" stroke-width="1"/><circle cx="${x}" cy="67" r="4" fill="${c}"/><circle cx="${x}" cy="67" r="1.300" fill="#F6A93A"/>`,
        )
        .join(
          '',
        )}<path d="M46 78v-7h9v7z" fill="#E3C08C" stroke="#6F4524"/><path d="M4 40L12 18H88L96 40Z" fill="#8B5BB5"/>${[0, 1, 2, 3].map((i) => `<path d="M${17 + i * 18} 18h9l${(i - 1.5) * 2 + 1} 22h-10z" fill="#fff" opacity=".9"/>`).join('')}<path d="M4 40L12 18H88L96 40Z" fill="none" stroke="#4E3560" stroke-width="1.800" stroke-linejoin="round"/>${stripes(4, 39, 92, 11, 9, '#8B5BB5', '#fff')}<path d="M50 18V6M50 6l12 4-12 4z" stroke="#4E3560" stroke-width="1.800" fill="#F6C443" stroke-linejoin="round"/>`,
    tailor: () =>
      `<ellipse cx="52" cy="96" rx="46" ry="5" fill="#1d3b10" opacity=".22"/><path d="M10 96V44H90V96Z" fill="#FBEFD9" stroke="#8A6A3A" stroke-width="1.800"/><path d="M2 48L16 18H84L98 48Z" fill="#3F8F86" stroke="#28605C" stroke-width="1.800" stroke-linejoin="round"/><path d="M8 38H92M12 28H88" stroke="#6DB0A6" stroke-width="1.800"/><path d="M71 6H85V18H71Z" fill="#E0788F" stroke="#7E3247" stroke-width="1.600"/><path d="M71 9.500H85M71 13H85" stroke="#B4506A" stroke-width="1.400"/><rect x="68" y="2" width="20" height="5" rx="2" fill="#D29A5E" stroke="#6F4524" stroke-width="1.600"/><rect x="38" y="60" width="46" height="24" rx="2" fill="#FFE6A6" stroke="#8A6A3A" stroke-width="2"/><path d="M50 84V77" stroke="#6F4524" stroke-width="2.200"/><ellipse cx="50" cy="76" rx="9" ry="2.600" fill="#E8C36A" stroke="#6F4524" stroke-width="1.200"/><path d="M44.500 75.500Q44.500 68 50 68T55.500 75.500Z" fill="#F0D283" stroke="#6F4524" stroke-width="1.200"/><path d="M45 73.500Q50 75.500 55 73.500" stroke="#D9534A" stroke-width="2" fill="none"/><path d="M71 84V79" stroke="#6F4524" stroke-width="2.200"/><path d="M66 67Q71 70 76 67L74 73 77 80H65L68 73Z" fill="#D96C86" stroke="#7E3247" stroke-width="1.200" stroke-linejoin="round"/>${stripes(35, 53, 52, 12, 6, '#3F8F86', '#fff')}<path d="M15 96V68Q15 60 24 60T33 68V96Z" fill="#A9653C" stroke="#6F4524" stroke-width="1.800"/><circle cx="29" cy="80" r="1.500" fill="#F6C443"/><path d="M38 88H88V95H38Z" fill="#B87C46" stroke="#6F4524" stroke-width="1.500"/>${[
        [44, '#8B5BB5'],
        [53, '#F5C842'],
        [62, '#6F9DEB'],
        [71, '#F27F9B'],
        [80, '#7CC05A'],
      ]
        .map(
          ([x, c]) =>
            `<circle cx="${x}" cy="88" r="4" fill="${c}" stroke="#6F4524" stroke-width="1.200"/><circle cx="${x}" cy="88" r="1.200" fill="#FFF7E4"/>`,
        )
        .join('')}`,
  }
  const fountain = () =>
    `<svg width="76" height="58" viewBox="0 0 76 58" aria-hidden="true"><ellipse cx="38" cy="46" rx="37" ry="11" fill="#0002"/><path d="M4 36V44Q38 60 72 44V36Z" fill="#B4BCC2" stroke="#6D7780" stroke-width="1.600"/><ellipse cx="38" cy="36" rx="34" ry="10" fill="#D3D9DC" stroke="#6D7780" stroke-width="1.600"/><ellipse cx="38" cy="36" rx="29" ry="7.500" fill="#6FC0E8"/><path class="pa-rip" d="M18 37q5-2 10 0t10 0M40 40q5-2 10 0" stroke="#D6F0FF" stroke-width="1.600" fill="none" stroke-linecap="round"/><path d="M34 36V18h8V36Z" fill="#C3CACE" stroke="#6D7780" stroke-width="1.500"/><ellipse cx="38" cy="18" rx="13" ry="4" fill="#D3D9DC" stroke="#6D7780" stroke-width="1.500"/><g fill="none" stroke="#9AD6F4" stroke-width="2.200" stroke-linecap="round" class="wtr"><path d="M38 14Q36 4 28 8T22 32"/><path d="M38 14Q40 4 48 8T54 32"/><path d="M38 14V5"/></g></svg>`
  const pond = (w = 150, h = 64) =>
    `<svg width="${w}" height="${h}" viewBox="0 0 150 64" aria-hidden="true"><path d="M12 36C6 14 40 4 74 6S146 12 142 36 110 60 74 60 18 56 12 36Z" fill="#CDB57E"/><path d="M18 35C14 17 44 9 74 10S139 16 136 35 108 55 74 55 23 52 18 35Z" fill="#69B8E0"/><path d="M30 28Q60 18 94 22" stroke="#A9DCF4" stroke-width="3" stroke-linecap="round" fill="none"/><path class="pa-rip" d="M60 38q6-2 12 0t12 0M36 44q5-2 10 0" stroke="#D6F0FF" stroke-width="1.800" fill="none" stroke-linecap="round"/><g fill="#6BA84A" stroke="#3F7A34" stroke-width="1"><path d="M104 40a9 4.500 0 1 0 9-4l-3 4z"/><path d="M44 34a7 3.500 0 1 0 7-3l-2 3z"/></g><circle cx="112" cy="37" r="3" fill="#F7A9C4"/><g class="pa-sw" style="--d:.2s"><path d="M134 30V8M139 32V14M129 30V14" stroke="#5B8A3C" stroke-width="2" stroke-linecap="round"/><path d="M134 14V6M139 19V12M129 19V12" stroke="#8A5A32" stroke-width="4" stroke-linecap="round"/></g></svg>`
  /* placeable things, 28 x 34, ground y 31 */
  const D = {
    path: {
      name: 'Stone path',
      price: 4,
      tip: 'Lay it anywhere',
      art: '<g fill="#D8D2C2" stroke="#A39A84" stroke-width="1.200"><rect x="1.500" y="12" width="13" height="8.500" rx="3.500"/><rect x="16" y="11.500" width="10.500" height="9" rx="3.500"/><rect x="2" y="22" width="9.500" height="8.500" rx="3.500"/><rect x="13" y="22" width="13" height="8.500" rx="3.500"/></g>',
    },
    fence: {
      name: 'Fence',
      price: 8,
      tip: 'Pieces join up',
      art: '<path d="M0 18H28M0 25H28" stroke="#B98347" stroke-width="3.500"/><path d="M0 17H28M0 24H28" stroke="#E0B377" stroke-width="1.500"/><path d="M6 31V13L8.500 10L11 13V31ZM18 31V13L20.500 10L23 13V31Z" fill="#D6A763" stroke="#7B5530" stroke-width="1.200" stroke-linejoin="round"/>',
    },
    flowers: {
      name: 'Flower pot',
      price: 12,
      tip: 'A little color',
      art: '<g class="pa-sw" style="--d:.3s"><path d="M10 22L7 13M14 22V9M18 22L21 13" stroke="#5FA544" stroke-width="1.800"/><circle cx="7" cy="12" r="4" fill="#F27F9B"/><circle cx="14" cy="8" r="4.300" fill="#F5C842"/><circle cx="21" cy="12" r="4" fill="#9A86EA"/><g fill="#fff"><circle cx="7" cy="12" r="1.400"/><circle cx="14" cy="8" r="1.500"/><circle cx="21" cy="12" r="1.400"/></g></g><path d="M6 20H22L20 31H8Z" fill="#C8553D" stroke="#7B2C1E" stroke-width="1.400" stroke-linejoin="round"/><path d="M5 19H23V22H5Z" fill="#E0755C" stroke="#7B2C1E" stroke-width="1.200"/>',
    },
    lantern: {
      name: 'Lantern',
      price: 35,
      tip: 'Glows after dark',
      art: '<ellipse cx="14" cy="31" rx="7" ry="2" fill="#0002"/><path d="M14 31V13" stroke="#5A3322" stroke-width="3"/><rect x="8.500" y="3" width="11" height="12" rx="3" fill="#FFD66B" stroke="#5A3322" stroke-width="1.700"/><path d="M7 3H21L14-2Z" fill="#5A3322"/><path d="M11.500 6v5" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/>',
    },
    bench: {
      name: 'Bench',
      price: 45,
      tip: 'For sitting awhile',
      art: '<ellipse cx="14" cy="30.500" rx="13" ry="2" fill="#0002"/><path d="M4 31V21M24 31V21" stroke="#6F4524" stroke-width="2.600"/><path d="M2 13H26V16.500H2ZM2 18H26V20H2Z" fill="#D29A5E" stroke="#6F4524" stroke-width="1.200"/><path d="M0.500 22H27.500V26H.5Z" fill="#DDA766" stroke="#6F4524" stroke-width="1.300"/>',
    },
    scarecrow: {
      name: 'Scarecrow',
      price: 60,
      tip: 'Good company',
      art: '<ellipse cx="14" cy="31" rx="7" ry="2" fill="#0002"/><path d="M14 31V12M3 16H25" stroke="#8A5E38" stroke-width="2.400" stroke-linecap="round"/><g class="pa-sw" style="--d:.1s"><path d="M7 14H21L23 26H5Z" fill="#6C7BD9" stroke="#39458F" stroke-width="1.300" stroke-linejoin="round"/><path d="M13 20h4v4h-4z" fill="#F5C842" stroke="#39458F" stroke-width=".8"/><circle cx="14" cy="8" r="6" fill="#F6DDA8" stroke="#8A6A3A" stroke-width="1.300"/><circle cx="12" cy="8" r=".9" fill="#2B1B12"/><circle cx="16.500" cy="8" r=".9" fill="#2B1B12"/><path d="M12 11h4" stroke="#2B1B12"/><path d="M5 4H23M9 4Q10-3 14-3T19 4Z" fill="#EFC564" stroke="#A97B22" stroke-width="1.600" stroke-linejoin="round" stroke-linecap="round"/></g>',
    },
  }
  const decor = (k, w = 28) =>
    `<svg class="pa" width="${w}" height="${(w * 34) / 28}" viewBox="0 0 28 34" aria-hidden="true">${D[k].art}</svg>`
  const bag = (w = 34) =>
    `<svg width="${w}" height="${w}" viewBox="0 0 40 40" aria-hidden="true"><path d="M13 13C13 3 27 3 27 13" fill="none" stroke="#6F4524" stroke-width="3.400"/><path d="M6 15Q6 11 11 11H29Q34 11 34 15L36 32Q36 37 31 37H9Q4 37 4 32Z" fill="#C98E52" stroke="#6F4524" stroke-width="2.200" stroke-linejoin="round"/><path d="M6 14H34L33 22Q20 29 7 22Z" fill="#DDA766" stroke="#6F4524" stroke-width="2" stroke-linejoin="round"/><rect x="16.500" y="20" width="7" height="8" rx="2" fill="#F6C443" stroke="#6F4524" stroke-width="1.800"/><path d="M10 28v5M30 28v5" stroke="#A96F3A" stroke-width="2" stroke-linecap="round"/></svg>`
  const css9 = `.sg9{position:absolute;left:50%;margin-left:-23px;top:14px;width:46px;height:39px;transform-origin:50% 0;pointer-events:none}.sg9.barn{top:32px}.sg9.bakery{top:15px}.sg9.market{top:12px}.sg9 svg{display:block;overflow:visible}.sg9.new{animation:sg9 2.4s ease-in-out infinite alternate}@keyframes sg9{from{rotate:-4deg}to{rotate:4deg}}.sg9 i{position:absolute;right:-3px;top:-3px;width:11px;height:11px;background:#FFF6C8;clip-path:polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%);animation:sgt 1.8s ease-in-out infinite}@keyframes sgt{0%,100%{scale:.2;opacity:0}50%{scale:1.3;opacity:1}}@media(prefers-reduced-motion:reduce){.sg9,.sg9 i{animation:none!important}}.smk{animation:smk 3s ease-out infinite;opacity:0}@keyframes smk{0%{translate:0 0;scale:.4;opacity:0}20%{opacity:.75}100%{translate:9px -20px;scale:1.700;opacity:0}}.frg{transform-box:fill-box;transform-origin:50% 100%;animation:frg .5s ease-in-out infinite alternate}@keyframes frg{to{scale:1.080 .82}}.wtr{animation:wtr .7s ease-in-out infinite alternate}@keyframes wtr{to{translate:0 1.500px;opacity:.75}}`
  artCss.push(css9)
  /* carved shop signs, no words: the picture says what is inside. fresh = never visited (sways, glints); slips = orders still pinned to it */
  const SG = {
    barn: [
      '#E3B878',
      'M4 6Q34 0 64 6L66 34Q34 40 2 34Z',
      '<path d="M34 32V18" stroke="#3F7A34" stroke-width="3" stroke-linecap="round"/><path d="M34 21C22 22 19 14 20 9 30 8 35 13 34 21ZM34 18C36 9 43 6 50 8 50 15 44 20 34 18Z" fill="#6DB24C" stroke="#2F6B33" stroke-width="1.600" stroke-linejoin="round"/><path d="M23 32H45" stroke="#7A4A26" stroke-width="3" stroke-linecap="round"/>',
    ],
    smith: [
      '#8FA0B4',
      'M6 4H62V24Q60 36 34 40Q8 36 6 24Z',
      '<path d="M23 31L40 14" stroke="#9A6A3C" stroke-width="4" stroke-linecap="round"/><path d="M33 7L48 20 43 26 28 13Z" fill="#E8EDF2" stroke="#38465A" stroke-width="1.700" stroke-linejoin="round"/>',
    ],
    bakery: [
      '#F3D49A',
      'M10 4H58Q67 4 67 20T58 36H10Q1 36 1 20T10 4Z',
      '<path d="M16 27Q12 12 24 11 34 6 44 11 56 12 52 27 50 31 34 31T16 27Z" fill="#D9964A" stroke="#7A4720" stroke-width="1.800"/><path d="M25 14l3 8M34 12l2 9M43 14l1 8" stroke="#F7D9A0" stroke-width="2.600" stroke-linecap="round"/>',
    ],
    market: [
      '#C9A6DE',
      'M34 0L64 12V34H4V12Z',
      '<path d="M34 9V13" stroke="#4E3560" stroke-width="2"/><path d="M26 14H42L39 9H29Z" fill="#4E3560"/><rect x="26" y="14" width="16" height="15" rx="4" fill="#FFD66B" stroke="#4E3560" stroke-width="1.800"/><path d="M31 18v6" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/><circle cx="15" cy="25" r="4" fill="#F27F9B"/><circle cx="15" cy="25" r="1.400" fill="#fff"/><circle cx="53" cy="25" r="4" fill="#F5C842"/><circle cx="53" cy="25" r="1.400" fill="#fff"/>',
    ],
    tailor: [
      '#BFE3DB',
      'M34 0C55 0 67 8 67 19S55 39 34 39 1 30 1 19 13 0 34 0Z',
      '<path d="M43 25Q52 34 53 13" stroke="#B4506A" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M53 9L57 31" stroke="#38465A" stroke-width="4" stroke-linecap="round"/><path d="M53 9L57 31" stroke="#E8EDF2" stroke-width="1.600" stroke-linecap="round"/><path d="M19 12H41V27H19Z" fill="#E0788F" stroke="#5A3322" stroke-width="1.800"/><path d="M20 17H40M20 22H40" stroke="#B4506A" stroke-width="1.600"/><path d="M16 7H44V12H16ZM16 27H44V32H16Z" fill="#D29A5E" stroke="#5A3322" stroke-width="1.800" stroke-linejoin="round"/>',
    ],
  }
  const sgn = (k, fresh, slips = 0) =>
    `<span class="sg9 ${k} ${fresh ? 'new' : ''}"><svg width="46" height="39" viewBox="-2 -6 72 62" aria-hidden="true"><path d="M16-6V6M52-6V6" stroke="#5A3322" stroke-width="3"/>${Array.from({ length: slips }, (_, i) => `<g transform="rotate(${[-6, 3, 7][i]} ${17 + i * 17} 34)"><path d="M${10 + i * 17} 34h14v17h-14z" fill="#FFFBEF" stroke="#8A6A3A" stroke-width="1.400"/><path d="M${13 + i * 17} 42h8M${13 + i * 17} 46h5" stroke="#C9B48A" stroke-width="1.600"/></g>`).join('')}<path d="${SG[k][1]}" fill="#0003" transform="translate(0 3)"/><path d="${SG[k][1]}" fill="${SG[k][0]}" stroke="#5A3322" stroke-width="2.600" stroke-linejoin="round"/>${SG[k][2]}</svg>${fresh ? '<i></i>' : ''}</span>`
  Object.assign(A, {
    sign: sgn,
    keeper: F,
    front: (k) =>
      `<svg width="100" height="104" viewBox="0 0 100 104" aria-hidden="true">${front[k]()}</svg>`,
    fountain,
    pond,
    D,
    decor,
    bagIc: bag,
  })
})()

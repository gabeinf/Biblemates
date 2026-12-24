import { PA } from './pa.js'
/* The animals you can talk to. Extends PA. First talk of a day: one or two lines of lore, then a verse (KJV). After that, simple hellos.
   Talks rotate by farm day, so the same animal says something new tomorrow. Every verse is checked word for word by a script. */
;(() => {
  const A = PA,
    K = '#4A3626'
  const wrap = (vb, s) => `<svg class="q" viewBox="${vb}" aria-hidden="true">${s}</svg>`,
    sh = (x, w) => `<ellipse cx="${x}" cy="30" rx="${w}" ry="2.200" fill="#0003"/>`
  const leg = (x, c, k, y = 22) =>
    `<path class="lg ${c}" d="M${x} ${y}V29" stroke="${k}" stroke-width="2.600" stroke-linecap="round" style="transform-origin:${x}px ${y}px"/>`
  /* small walkers, 44 x 32, facing right like the sheep */
  A.critter = {
    hen: () =>
      wrap(
        '0 0 44 32',
        sh(22, 12) +
          leg(19, 'a', '#E0922E', 23) +
          leg(24, 'b', '#E0922E', 23) +
          `<g class="bd"><path d="M9 11C6 9 5 14 8 17 9 24 16 26 22 26 30 26 33 21 32 14 31 10 27 9 25 13 20 17 13 15 9 11Z" fill="#FFF8EC" stroke="${K}" stroke-width="1.500" stroke-linejoin="round"/><path d="M14 18q6 5 11 0" stroke="#D9C9AC" stroke-width="1.500" fill="none" stroke-linecap="round"/><g class="hd"><path d="M27 8q-1-4 2-3 1-3 3 0 3-1 2 3" fill="#E0483E" stroke="${K}" stroke-width="1"/><circle cx="30" cy="11" r="4.600" fill="#FFF8EC" stroke="${K}" stroke-width="1.500"/><path d="M34 11l5 1.500-5 1.500z" fill="#F2B632" stroke="${K}" stroke-width="1"/><circle cx="31.500" cy="10.300" r="1" fill="${K}"/><path d="M32 15q1 3-1 3" stroke="#E0483E" stroke-width="1.800" fill="none" stroke-linecap="round"/></g></g>`,
      ),
    duck: () =>
      wrap(
        '0 0 44 32',
        sh(21, 12) +
          leg(18, 'a', '#E0922E', 24) +
          leg(24, 'b', '#E0922E', 24) +
          `<g class="bd"><path d="M5 15C7 20 6 26 18 26 29 26 33 22 31 17 27 13 20 17 14 15 10 14 7 12 5 15Z" fill="#B98A5A" stroke="${K}" stroke-width="1.500" stroke-linejoin="round"/><path d="M13 20q6 4 12-1" stroke="#7E5A34" stroke-width="1.700" fill="none" stroke-linecap="round"/><g class="hd"><path d="M26 18Q27 13 27 10" stroke="#fff" stroke-width="6"/><circle cx="29" cy="8.500" r="5" fill="#2F7D5B" stroke="${K}" stroke-width="1.500"/><path d="M33 8q5 0 6 2-3 2-6 1z" fill="#F2B632" stroke="${K}" stroke-width="1"/><circle cx="30.500" cy="7.500" r="1" fill="#fff"/><circle cx="30.800" cy="7.500" r=".6" fill="${K}"/></g></g>`,
      ),
    kid: () =>
      wrap(
        '0 0 44 32',
        sh(22, 14) +
          leg(14, 'a', '#6F5A48', 20) +
          leg(18, 'b', '#6F5A48', 20) +
          leg(26, 'b', '#6F5A48', 20) +
          leg(30, 'a', '#6F5A48', 20) +
          `<g class="bd"><path d="M9 12q-4-1-3-5" stroke="${K}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M9 11Q22 7 32 11V20Q21 25 10 20Z" fill="#C9A27A" stroke="${K}" stroke-width="1.500" stroke-linejoin="round"/><path d="M14 13q4 4 9 0" fill="#F3E3CC"/><path class="nk9" d="M28 15L31 11" stroke="${K}" stroke-width="9.500" stroke-linecap="round"/><path class="nk9" d="M27.500 15.500L31 11" stroke="#C9A27A" stroke-width="6.600" stroke-linecap="round"/><g class="hd"><path d="M31 5l-2-4M35 5l1-4" stroke="#8C7A62" stroke-width="2" stroke-linecap="round"/><path d="M28 8q-4 0-5 3 3 1 6-1z" fill="#A9805A" stroke="${K}" stroke-width="1"/><path d="M28 6Q33 2 37 7L41 12Q40 16 35 15 29 14 28 6Z" fill="#C9A27A" stroke="${K}" stroke-width="1.500" stroke-linejoin="round"/><circle cx="34" cy="8.500" r="1.100" fill="${K}"/><path d="M36 15l-1 4" stroke="#F3E3CC" stroke-width="2" stroke-linecap="round"/></g></g>`,
      ),
    hare: () =>
      wrap(
        '0 0 44 32',
        sh(22, 11) +
          leg(16, 'a', '#9C8F86', 23) +
          leg(27, 'b', '#9C8F86', 23) +
          `<g class="bd"><circle cx="10" cy="19" r="3.200" fill="#fff" stroke="${K}" stroke-width="1.200"/><path d="M11 21Q12 12 21 13T31 21Q31 26 21 26T11 21Z" fill="#CDBFB4" stroke="${K}" stroke-width="1.500"/><g class="hd"><path d="M27 9Q23-1 26-1 29 0 29 8ZM31 8Q30-2 33-1 35 1 33 9Z" fill="#CDBFB4" stroke="${K}" stroke-width="1.300" stroke-linejoin="round"/><circle cx="31" cy="13" r="5.600" fill="#CDBFB4" stroke="${K}" stroke-width="1.500"/><circle cx="33" cy="12" r="1.100" fill="${K}"/><path d="M36 14.500h1.500" stroke="#E98BA6" stroke-width="2" stroke-linecap="round"/><path d="M30 16q2 2 4 0" stroke="#fff" stroke-width="1.500" fill="none"/></g></g>`,
      ),
  }
  /* n name, k sprite (s0 to s4 = the sheep coats), w where, ch from which chapter, hi hellos, t talks: [lore, verse, reference] */
  const S = (n, s, t, hi) => ({ n, k: 's' + s, w: 'farm', t, hi })
  A.FOLK = [
    S(
      'Clover',
      0,
      [
        [
          'I was the first one home. I smelled the hay from two hills over.',
          'My sheep hear my voice, and I know them, and they follow me.',
          'John 10:27',
        ],
        [
          'Barnaby counts us every night. Twice, if it is windy.',
          'The LORD is my shepherd; I shall not want.',
          'Psalm 23:1',
        ],
        [
          'I got lost once. It was a very short song of a day until someone came looking.',
          'Rejoice with me; for I have found my sheep which was lost.',
          'Luke 15:6',
        ],
      ],
      ['Baa! Hello again.', 'Back already? Good.', 'Still chewing.'],
    ),
    S(
      'Soot',
      1,
      [
        [
          'I like the evening. Everything goes quiet, and nothing is gone.',
          'The darkness and the light are both alike to thee.',
          'Psalm 139:12',
        ],
        [
          'Three dry summers, I slept under the cart. The lamp was enough.',
          'Thy word is a lamp unto my feet, and a light unto my path.',
          'Psalm 119:105',
        ],
        [
          'Folks look once and think they know you. Stay for the second look.',
          'The LORD looketh on the heart.',
          '1 Samuel 16:7',
        ],
      ],
      ['Mm. Hello.', 'Quiet today. I like it.', 'You found me.'],
    ),
    S(
      'Blossom',
      2,
      [
        [
          'I planted a flower by accident. I sneezed. It came up anyway.',
          'Consider the lilies of the field, how they grow.',
          'Matthew 6:28',
        ],
        [
          'The old field had poppies up to my chin. They will come back.',
          'The desert shall rejoice, and blossom as the rose.',
          'Isaiah 35:1',
        ],
        [
          'I tried eating a crocus. Do not recommend.',
          'He hath made every thing beautiful in his time.',
          'Ecclesiastes 3:11',
        ],
      ],
      ['Hello, hello!', 'Smell this. No, this one.', 'Lovely day for flowers.'],
    ),
    S(
      'Bell',
      3,
      [
        [
          'I walk at the back, so nobody gets left behind.',
          'He shall gather the lambs with his arm, and carry them in his bosom.',
          'Isaiah 40:11',
        ],
        [
          'If you cannot find me, try the lettuce.',
          'Make a joyful noise unto the LORD, all ye lands.',
          'Psalm 100:1',
        ],
        [
          'Tubal bent our gate by mistake. Now it closes better.',
          'All things work together for good to them that love God.',
          'Romans 8:28',
        ],
      ],
      ['Hi! All here.', 'One, two, three...', 'Nobody missing.'],
    ),
    S(
      'Amos',
      4,
      [
        [
          'I am named for a shepherd from Tekoa. He said hard things, kindly meant.',
          'Two are better than one; because they have a good reward for their labour.',
          'Ecclesiastes 4:9',
        ],
        [
          'A neighbor moved away in the dry years. She wrote to me last week.',
          'A friend loveth at all times.',
          'Proverbs 17:17',
        ],
        ['I walk slowly on purpose. You see more.', 'Be still, and know that I am God.', 'Psalm 46:10'],
      ],
      ['Evening. Or morning. Hello.', 'Slow and steady.', 'Good to see you.'],
    ),
    S(
      'Dinah',
      0,
      [
        [
          'I counted your rows. They are nearly straight.',
          'Whatsoever ye do, do it heartily, as to the Lord, and not unto men.',
          'Colossians 3:23',
        ],
        [
          'One seed at a time. That is the whole trick.',
          'For who hath despised the day of small things?',
          'Zechariah 4:10',
        ],
        [
          'You came back today. That is most of farming.',
          'Let us not be weary in well doing: for in due season we shall reap, if we faint not.',
          'Galatians 6:9',
        ],
      ],
      ['Nice rows!', 'Keep going.', 'I am supervising.'],
    ),
    S(
      'Micah',
      1,
      [
        [
          'I stepped on a carrot. We have both forgiven each other.',
          'Be ye kind one to another, tenderhearted, forgiving one another.',
          'Ephesians 4:32',
        ],
        [
          'Barnaby says I am stubborn. From a donkey, that is something.',
          'Do justly, and to love mercy, and to walk humbly with thy God.',
          'Micah 6:8',
        ],
        [
          'I was grumpy this morning. Then the sun came up anyway.',
          'They are new every morning: great is thy faithfulness.',
          'Lamentations 3:23',
        ],
      ],
      ['Hmph. Hi.', 'Fine. Hello.', 'I like you. Do not tell.'],
    ),
    S(
      'Junia',
      2,
      [
        [
          'I say good morning to every plant. The melons are shy.',
          'This is the day which the LORD hath made; we will rejoice and be glad in it.',
          'Psalm 118:24',
        ],
        [
          'When it rained at last, we all stood out in it.',
          'He shall come down like rain upon the mown grass.',
          'Psalm 72:6',
        ],
        [
          'I planned to worry today, but I got distracted by grass.',
          'Take therefore no thought for the morrow.',
          'Matthew 6:34',
        ],
      ],
      ['Hi hi hi!', 'Good morning! Is it morning?', 'Dance? No? Later.'],
    ),
    S(
      'Tola',
      3,
      [
        [
          'I was here before the fence. The fence is new. It is thirty.',
          'The grass withereth, the flower fadeth: but the word of our God shall stand for ever.',
          'Isaiah 40:8',
        ],
        [
          'Folk used to leave the corners of the field for anyone hungry.',
          'Thou shalt leave them for the poor and stranger.',
          'Leviticus 19:10',
        ],
        [
          'Rest is not lazy, young one. Even the field does it.',
          'He maketh me to lie down in green pastures.',
          'Psalm 23:2',
        ],
      ],
      ['Eh? Oh, hello.', 'Sit a minute.', 'In my day, more grass.'],
    ),
    S(
      'Phoebe',
      4,
      [
        [
          'I carry news between the farm and town. Today’s news: hello.',
          'How beautiful are the feet of them that preach the gospel of peace.',
          'Romans 10:15',
        ],
        [
          'Hattie gave me a crust. I gave her a leaf. Fair trade.',
          'It is more blessed to give than to receive.',
          'Acts 20:35',
        ],
        [
          'Two houses in town have their lamps on again. I went to look.',
          'Let your light so shine before men.',
          'Matthew 5:16',
        ],
      ],
      ['News: you are here!', 'On my way, always.', 'Hello, neighbor.'],
    ),
    S(
      'Obed',
      0,
      [
        [
          'I am the smallest, so I get the best view of the beetles.',
          'Go to the ant, thou sluggard; consider her ways, and be wise.',
          'Proverbs 6:6',
        ],
        [
          'Someday I will be big. Today I will be under this leaf.',
          'Suffer little children, and forbid them not, to come unto me.',
          'Matthew 19:14',
        ],
        [
          'I asked Tola how big God is. She just looked up.',
          'The heavens declare the glory of God.',
          'Psalm 19:1',
        ],
      ],
      ['Boo!', 'Look, a beetle!', 'I am taller today.'],
    ),
    S(
      'Selah',
      2,
      [
        [
          'I mostly listen. You can hear the roots if you try.',
          'My soul, wait thou only upon God.',
          'Psalm 62:5',
        ],
        [
          'At night I hum. Nobody has complained.',
          'I will both lay me down in peace, and sleep.',
          'Psalm 4:8',
        ],
        [
          'Some days there is nothing to say. That is allowed.',
          'In quietness and in confidence shall be your strength.',
          'Isaiah 30:15',
        ],
      ],
      ['...hello.', 'Shh. Listen.', 'Mmm.'],
    ),
    {
      n: 'Jordan',
      k: 'duck',
      w: 'pond',
      ch: 2,
      t: [
        [
          'The pond was a puddle, then dust. Now look at it. I live in a palace.',
          'He leadeth me beside the still waters.',
          'Psalm 23:2',
        ],
        [
          'I do not sow. I do not reap. I am very well fed.',
          'Behold the fowls of the air: for they sow not, neither do they reap, nor gather into barns.',
          'Matthew 6:26',
        ],
        [
          'The river I am named for is bigger. Slightly.',
          'Whosoever drinketh of the water that I shall give him shall never thirst.',
          'John 4:14',
        ],
      ],
      hi: ['Quack.', 'Water is lovely.', 'Quack quack!'],
    },
    {
      n: 'Pip',
      k: 'hen',
      w: 'town',
      t: [
        ['Hattie is my aunt. I am in charge of crumbs.', 'Give us this day our daily bread.', 'Matthew 6:11'],
        [
          'I ran under the porch in the big storm. All of us fit.',
          'He shall cover thee with his feathers, and under his wings shalt thou trust.',
          'Psalm 91:4',
        ],
        [
          'I counted the shops. Four! There used to be one.',
          'Thou crownest the year with thy goodness.',
          'Psalm 65:11',
        ],
      ],
      hi: ['Peep!', 'Crumbs?', 'Hello, tall one!'],
    },
    {
      n: 'Zeke',
      k: 'kid',
      w: 'town',
      t: [
        [
          'Uncle Tubal lets me hold the small hammer. Only the small one.',
          'The hand of the diligent maketh rich.',
          'Proverbs 10:4',
        ],
        [
          'I can jump over the bench. Do not ask about the fountain.',
          'He maketh my feet like hinds’ feet, and setteth me upon my high places.',
          'Psalm 18:33',
        ],
        [
          'We fixed the gate together. It squeaks, but it is ours.',
          'Except the LORD build the house, they labour in vain that build it.',
          'Psalm 127:1',
        ],
      ],
      hi: ['Watch this!', 'Boing. Hi.', 'Meh-eh-eh!'],
    },
    {
      n: 'Hazel',
      k: 'hare',
      w: 'town',
      ch: 3,
      t: [
        [
          'We came back when we saw smoke in the chimneys. Mother cried a little.',
          'I was glad when they said unto me, Let us go into the house of the LORD.',
          'Psalm 122:1',
        ],
        [
          'Nobody here asked where we had been. They just set out plates.',
          'Be not forgetful to entertain strangers.',
          'Hebrews 13:2',
        ],
        [
          'Aunt Lydia sells purple things. I am saving up for a small purple thing.',
          'Lay up for yourselves treasures in heaven.',
          'Matthew 6:20',
        ],
      ],
      hi: ['Oh! Hello.', 'I am new. Sort of.', '*wiggles nose*'],
    },
    {
      n: 'Barnaby',
      k: 'dk',
      w: 'dk',
      t: [
        [
          'A donkey in my family once spoke to a prophet. We are still talking about it.',
          'And the LORD opened the mouth of the ass.',
          'Numbers 22:28',
        ],
        [
          'The best thing a donkey ever did was carry someone quietly.',
          'Lowly, and riding upon an ass.',
          'Zechariah 9:9',
        ],
        [
          'I kept the lamp lit three summers. People ask why. Someone might have come.',
          'The light shineth in darkness; and the darkness comprehended it not.',
          'John 1:5',
        ],
        [
          'You planted. You watered. Then you went to bed, and it grew. Think about that.',
          'I have planted, Apollos watered; but God gave the increase.',
          '1 Corinthians 3:6',
        ],
        [
          'Tired is not the same as finished.',
          'Come unto me, all ye that labour and are heavy laden, and I will give you rest.',
          'Matthew 11:28',
        ],
      ],
      hi: [
        'Hee-haw. Ahem. Hello.',
        'Mind the cart.',
        'Good to see you out.',
        'Left ear, if you are offering.',
      ],
    },
  ]
  /* a season line now and then, said by any sheep */
  A.SEATALK = [
    [
      'The almond trees went white overnight. Did you see?',
      'For, lo, the winter is past, the rain is over and gone.',
      'Song of Solomon 2:11',
    ],
    ['Too warm for wool. I have made my complaint.', 'A shadow in the daytime from the heat.', 'Isaiah 4:6'],
    [
      'Everything smells like supper. I love this part.',
      'They that sow in tears shall reap in joy.',
      'Psalm 126:5',
    ],
    ['I match the hill now. Find me if you can.', 'He giveth snow like wool.', 'Psalm 147:16'],
  ]
  A.bread = (w = 28) =>
    `<svg width="${w}" height="${w}" viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="33" rx="15" ry="3" fill="#0002"/><path d="M5 27Q2 14 13 13 18 8 26 11 37 12 35 27 34 32 20 32T5 27Z" fill="#D9964A" stroke="#7A4720" stroke-width="1.800"/><path d="M13 16l4 8M20 14l3 9M27 15l2 8" stroke="#F7D9A0" stroke-width="2.800" stroke-linecap="round"/></svg>`
  A.bolt = (w = 12) =>
    `<svg width="${w}" height="${w * 1.25}" viewBox="0 0 16 20" aria-hidden="true"><path d="M9.500 1L2 11.500H7L5.500 19 14 7.500H8.500Z" fill="#FBD05A" stroke="#7A4F0C" stroke-width="1.500" stroke-linejoin="round"/></svg>`

  /* who they are, in four words or fewer */
  const RL = {
    Clover: 'First one home',
    Soot: 'The quiet one',
    Blossom: 'Loves the flowers',
    Bell: 'Walks at the back',
    Amos: 'Takes his time',
    Dinah: 'Counts the rows',
    Micah: 'Stubborn and kind',
    Junia: 'Always cheerful',
    Tola: 'The eldest',
    Phoebe: 'Carries the news',
    Obed: 'The smallest',
    Selah: 'Listens',
    Jordan: 'Lives on the pond',
    Pip: 'Hattie’s niece',
    Zeke: 'Tubal’s nephew',
    Hazel: 'New in town',
    Barnaby: 'Keeper of the lamp',
  }
  A.FOLK.forEach((f) => (f.role = RL[f.n]))
  /* Close-up portraits for everyone who is not a sheep. Sheep always use the live Rive Woolly, never a drawing. These share Barnaby's 200 box, ink and states, ready to become Rive files */
  const INK = '#2B1B12',
    I = `stroke="${INK}" stroke-width="3.600" stroke-linejoin="round" stroke-linecap="round"`,
    cut = (s, a, b) => {
      const i = s.indexOf(a)
      if (i < 0) return s
      const j = b ? s.indexOf(b, i) : s.length
      return s.slice(0, i) + s.slice(j)
    }
  A.portrait = {
    dk: (o) => A.barnaby(o),
    hen: (o) => {
      let s = A.keeper.bakery(o)
      s = cut(s, '<path d="M70 134Q100 146', '<path d="M52 124C36')
      s = cut(s, '<g class="bn-hat">', '</g></svg>')
      return s.replace(
        '</g></svg>',
        `<path d="M80 56C74 38 88 34 92 44 94 28 108 28 109 43 116 35 126 42 120 56Q100 48 80 56Z" fill="#E0483E" ${I}/></g></svg>`,
      )
    },
    kid: (o) => {
      let s = A.keeper.smith(o)
      s = cut(s, '<path d="M74 134Q100 146', '</g><g class="bn-head">')
      s = cut(s, '<path d="M84 130Q88 162', '<path d="M100 100C120')
      s = cut(s, '<path d="M52 66Q100 50', '</g></svg>')
      return s.replace(/#EDE3D2/g, '#D9B48C').replace(/#CDBBA1/g, '#A9805A')
    },
    hare: (o) => {
      let s = A.keeper.market(o)
      s = cut(s, '<path d="M60 124Q100 150', '<g transform="translate(74')
      s = cut(s, '<g transform="translate(104 50)">', '</g></svg>')
      return s
        .replace(/#CFA17E/g, '#CDBFB4')
        .replace(/#8C6144/g, '#7F7066')
        .replace(/#B98563/g, '#A89A8E')
    },
    duck: ({ cls = '' } = {}) => {
      const eye = (x) =>
        `<g class="bn-eye"><ellipse cx="${x}" cy="88" rx="6" ry="8" fill="${INK}"/><circle cx="${x + 2}" cy="84.500" r="2.300" fill="#fff"/></g><path class="bn-smile" d="M${x - 7} 90q7-9 14 0" fill="none" stroke="${INK}" stroke-width="3.600" stroke-linecap="round"/>`
      return `<svg class="bn ${cls}" viewBox="0 0 200 200" aria-hidden="true"><ellipse cx="100" cy="190" rx="52" ry="7" fill="#0003"/><g class="bn-body"><path d="M84 176V188M76 188H92M116 176V188M108 188H124" stroke="#E08A2E" stroke-width="7" stroke-linecap="round"/><path d="M48 142C48 118 70 112 100 112S152 118 152 142 132 182 100 182 48 166 48 142Z" fill="#B98A5A" ${I}/><path d="M70 126Q100 152 130 126L126 150Q100 172 74 150Z" fill="#8E5F38"/><path d="M50 138C38 146 40 166 54 168 64 162 66 148 62 136ZM150 138C162 146 160 166 146 168 136 162 134 148 138 136Z" fill="#D9B48C" ${I}/></g><g class="bn-head"><path d="M62 116Q100 140 138 116L140 128Q100 150 60 128Z" fill="#fff" ${I}/><path d="M100 40C136 40 146 64 145 88 143 112 126 124 100 124S57 112 55 88C54 64 64 40 100 40Z" fill="#2F7D5B" ${I}/><path d="M66 66Q76 50 92 48" stroke="#5FB08A" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M92 42Q94 26 106 30M100 40Q106 28 116 34" fill="none" ${I}/><ellipse cx="77" cy="87" rx="13" ry="12.500" fill="#4E9B78"/><ellipse cx="123" cy="87" rx="13" ry="12.500" fill="#4E9B78"/>${eye(77)}${eye(123)}<path class="bn-m1" d="M80 112Q100 134 120 112Z" fill="#C9701C" ${I}/><path d="M72 106Q86 94 100 94T128 106Q120 118 100 118T72 106Z" fill="#F2B632" ${I}/><path d="M94 101v3M106 101v3" stroke="#A9700C" stroke-width="3" stroke-linecap="round"/></g></svg>`
    },
  }
})()

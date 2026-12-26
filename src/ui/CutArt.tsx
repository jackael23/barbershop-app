// Orihinal na drawing para sa mga gupit na wala pang litrato. Pinipili ayon sa pangalan ng gupit.
type Look = 'fade' | 'part' | 'bowl' | 'beard' | 'bald' | 'long' | 'crop';

const WORDS: [Look, RegExp][] = [
  ['beard', /balbas|beard|bigote|shave|ahit/i], ['bowl', /bata|kid|child|bowl/i], ['bald', /kalbo|semi|bald|zero/i],
  ['fade', /fade|undercut|taper|mohawk/i], ['long', /mahaba|long|layer|mullet|wolf|babae/i], ['part', /barber|side|classic|slick|pomp/i],
];
export const lookFor = (name: string): Look => WORDS.find(([, re]) => re.test(name))?.[0] ?? 'crop';

const HAIR = '#1a1d33', SHADE = '#2c3154', SKIN = '#c98d62', DEEP = '#ad7249';

function Hair({ look }: { look: Look }) {
  switch (look) {
    case 'fade': return <><path d="M61 92c-2-20 2-34 8-40h62c6 6 10 20 8 40l-6 4-3-26H70l-3 26z" fill={SKIN} /><path d="M61 92c-2-20 2-34 8-40h62c6 6 10 20 8 40l-6 4-3-26H70l-3 26z" fill={HAIR} opacity=".42" /><path d="M64 70c-6-30 14-46 40-46 25 0 41 14 34 46-10-9-22-12-37-12s-27 3-37 12z" fill={HAIR} /><path d="M76 44c12-10 32-12 48-4" stroke={SHADE} strokeWidth="5" strokeLinecap="round" fill="none" /></>;
    case 'part': return <><path d="M60 94c-4-42 10-66 42-66 30 0 44 22 38 66l-7 2c0-16-3-26-9-32-20 2-38-2-49-12-6 10-8 24-8 44z" fill={HAIR} /><path d="M75 52c4-9 11-15 20-18" stroke={SKIN} strokeWidth="2.6" strokeLinecap="round" fill="none" /><path d="M92 47c14 6 28 6 38 2" stroke={SHADE} strokeWidth="5" strokeLinecap="round" fill="none" /></>;
    case 'bowl': return <><path d="M55 90c-5-42 14-64 45-64s50 22 45 64c-4 2-9 2-12 0V76H67v14c-3 2-8 2-12 0z" fill={HAIR} /><path d="M70 50c10-12 26-15 40-11" stroke={SHADE} strokeWidth="6" strokeLinecap="round" fill="none" /></>;
    case 'beard': return <><path d="M62 88c-4-38 10-60 39-60s43 20 37 60l-6 2c-1-14-4-22-10-26-14 3-30 3-44 0-6 4-9 12-10 26z" fill={HAIR} /><path d="M65 98c3 12 10 14 18 11 9-5 25-5 34 0 8 3 15 1 18-11 3 32-11 54-35 54s-38-22-35-54z" fill={HAIR} /><path d="M88 123h24" stroke={DEEP} strokeWidth="5" strokeLinecap="round" /></>;
    case 'bald': return <><path d="M65 86c-2-36 11-52 35-52s37 16 35 52z" fill={SKIN} /><path d="M65 86c-2-36 11-52 35-52s37 16 35 52c-2-14-6-22-12-26-14-3-32-3-46 0-6 4-10 12-12 26z" fill={DEEP} opacity=".55" /><path d="M84 44c5-4 11-6 18-6" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".45" fill="none" /></>;
    case 'long': return <><path d="M58 136c-8-24-10-52-4-74 6-24 23-36 46-36s40 12 46 36c6 22 4 50-4 74-6 4-12 3-15-2 7-20 8-44 2-62-16 0-28-6-36-16-6 10-14 15-22 16-6 18-5 42 2 62-3 5-9 6-15 2z" fill={HAIR} /><path d="M100 36c12 1 22 7 28 17" stroke={SHADE} strokeWidth="5" strokeLinecap="round" fill="none" /></>;
    default: return <><path d="M61 90c-4-40 11-62 39-62s43 22 39 62l-6 3c0-12-2-19-6-23l-8-6-9 7-9-7-9 7-9-7-9 6c-4 4-6 11-6 23z" fill={HAIR} /><path d="M78 47c10-9 25-11 38-6" stroke={SHADE} strokeWidth="5" strokeLinecap="round" fill="none" /></>;
  }
}

export function CutArt({ name }: { name: string }) {
  const look = lookFor(name);
  return (
    <svg className={`art ${look}`} viewBox="0 0 200 200" aria-hidden="true">
      <path d="M12 200c4-34 34-46 68-50h40c34 4 64 16 68 50z" fill="#fff" />
      <path d="M78 149c4 14 12 20 22 20s18-6 22-20l10 3c-3 20-15 30-32 30s-29-10-32-30z" fill="#d9e0f5" />
      <path d="M82 124h36v28c0 8-8 14-18 14s-18-6-18-14z" fill={DEEP} />
      {look === 'long' && <path d="M58 70h84v66H58z" fill={HAIR} />}
      <ellipse cx="62" cy="99" rx="8" ry="12" fill={DEEP} /><ellipse cx="138" cy="99" rx="8" ry="12" fill={DEEP} />
      <path d="M65 78c0-24 14-38 35-38s35 14 35 38v28c0 24-16 40-35 40s-35-16-35-40z" fill={SKIN} />
      {look !== 'beard' && <path d="M90 124c6 5 14 5 20 0" stroke={DEEP} strokeWidth="4" strokeLinecap="round" fill="none" />}
      <path d="M77 90c4-4 11-4 15 0M108 90c4-4 11-4 15 0" stroke={HAIR} strokeWidth="4.5" strokeLinecap="round" fill="none" />
      <path d="M80 99h9M111 99h9" stroke={HAIR} strokeWidth="4" strokeLinecap="round" /><path d="M100 98v11" stroke={DEEP} strokeWidth="4" strokeLinecap="round" />
      <Hair look={look} />
    </svg>
  );
}

export function CutPhoto({ name, photo }: { name: string; photo: string }) {
  return <span className="cutphoto">{photo ? <img src={photo} alt="" /> : <CutArt name={name} />}</span>;
}

import React from 'react'

const palette=[
  ['#602914','#ffe6bd','#f2a378'],
  ['#243f35','#f4f3cd','#b9ce91'],
  ['#362759','#f9e9da','#beb0e5'],
  ['#15425c','#f5edcd','#95c7d9']
]

export function CodePrint({index}:{index:number}){
  const [ink,paper,base]=palette[index]
  const hatch='url(#hatch'+index+')'
  return <svg className="print" viewBox="0 0 240 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{background:base,color:ink}}>
    <defs>
      <filter id={'grain'+index}><feTurbulence type="fractalNoise" baseFrequency=".67" numOctaves="3" stitchTiles="stitch"/></filter>
      <pattern id={'hatch'+index} patternUnits="userSpaceOnUse" width="3" height="3" patternTransform="rotate(32)"><path d="M1 0V3" stroke={ink} strokeWidth=".8"/></pattern>
    </defs>
    <g stroke={ink} fill={paper} strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round">
      {index===0&&<g transform="translate(118 63) rotate(-8)">
        <path d="M-59-28l-13-6m11 14-21-2m24 13-12 2M57-18l10-6m-8 15 19-1m-20 11 12 4" fill="none"/>
        <path d="M-19 20l-5 21h49l-6-21" fill={base}/>
        <path d="M-14 20l-4 21h40l-5-21" fill={hatch}/>
        <rect x="-32" y="40" width="64" height="6" rx="3"/>
        <rect x="-50" y="-38" width="106" height="68" rx="7" fill={ink}/>
        <rect x="-54" y="-41" width="106" height="68" rx="7"/>
        <rect x="-47" y="-34" width="92" height="50" rx="3" fill={ink}/>
        <path d="M-19-20l-13 11 13 11M5-24-7 6M17-20 30-9 17 2" fill="none" stroke={paper} strokeWidth="4.5"/>
        <path d="M-1 22h1" strokeWidth="3.5"/>
        <path d="M31 8l33 12-14 4 9 15-8 4-9-15-8 11Z" fill={ink} transform="translate(2 2)"/>
        <path d="M31 8l33 12-14 4 9 15-8 4-9-15-8 11Z" fill={base}/>
      </g>}
      {index===1&&<g transform="translate(113 62) rotate(-11)">
        <path d="M-45-39h64l16 16v66H-45Z" fill={ink} transform="translate(-5 4)"/>
        <path d="M-45-39h64l16 16v66H-45Z"/>
        <path d="M19-39v16h16Z" fill={base}/>
        <path d="M-32-24h31" strokeWidth="5"/>
        <path d="M-32-10h52m-52 8h43m-43 8h48m-48 8h26m-26 8h18" strokeWidth="1.4"/>
        <path d="M-32 31q9-7 12-2c4 4 8-3 15-1" fill="none"/>
        <g transform="translate(35 3) rotate(47)">
          <path d="M-8-44h16v74L0 49l-8-19Z" fill={ink} transform="translate(3 2)"/>
          <path d="M-8-44h16v74L0 49l-8-19Z" fill={base}/>
          <path d="M-2-29h5v59h-5Z" fill={hatch}/>
          <path d="M-8 30Q-5 26-2 30Q0 26 3 30Q5 26 8 30L0 49Z"/>
          <path d="M-3 42h6L0 49Z" fill={ink}/>
          <rect x="-9" y="-37" width="18" height="8" rx="1"/>
        </g>
        <path d="M-76-18q11 0 11-13 0 13 11 13-11 0-11 13 0-13-11-13M46 35q8 0 8-10 0 10 8 10-8 0-8 10 0-10-8-10" fill={ink} strokeWidth="1"/>
      </g>}
      {index===2&&<g transform="translate(116 62) rotate(-9)">
        <rect x="-55" y="-34" width="101" height="74" rx="4" fill={ink}/>
        <rect x="-59" y="-39" width="101" height="74" rx="4"/>
        <path d="M-46-27h28m-28 6h13" strokeWidth="2.4"/>
        <path d="M-47 23h77"/>
        <rect x="-43" y="6" width="10" height="17" rx="1" fill={base}/>
        <rect x="-25" y="-5" width="10" height="28" rx="1" fill={hatch}/>
        <rect x="-7" y="-12" width="10" height="35" rx="1" fill={ink}/>
        <path d="M54-20l9-10m-5 18 18-5m-142 16-11-4m12 13-17 1m16 8-8 6" fill="none"/>
        <g transform="translate(25 -4)">
          <g transform="rotate(-39)">
            <rect x="-5" y="23" width="10" height="39" rx="5" fill={ink}/>
            <path d="M-1 34v21" stroke={paper} strokeWidth="1.5"/>
          </g>
          <circle r="30" fill={ink}/>
          <circle cy="-3" r="29" fill={base}/>
          <circle cy="-3" r="23"/>
          <path d="M-16 5l10-11 6 6 13-14m-8 0h8v8" fill="none" strokeWidth="3.6"/>
          <path d="M-14 11H9l9-15Q18 19-6 15Z" stroke="none" fill={hatch}/>
        </g>
      </g>}
      {index===3&&<g transform="translate(118 61) rotate(13)">
        <path d="M-43-32l-11-10m6 22-25-6m24 19h-12m17 14-24 10M44-32l11-12m-5 25 19-7M47-6l27 2M46 7l12 6M-32 30l-11 11M33 31l9 9" fill="none"/>
        <path d="M-15 26C-15 10-34 9-34-12a34 34 0 1 1 68 0C34 9 15 10 15 26Z" fill={ink} transform="translate(4 1)"/>
        <path d="M-15 26C-15 10-34 9-34-12a34 34 0 1 1 68 0C34 9 15 10 15 26Z"/>
        <path d="M-15 26C-15 10-34 9-34-12Q-28 8 29 4Q15 18 15 26Z" fill={hatch} stroke="none"/>
        <path d="M-6 27V-2q0-12-8-10t0 10h28q8-2 0-10t-8 10v29" fill="none" strokeWidth="2.5"/>
        <path d="M-15 26h30l-4 17q-11 16-22 0Z" fill={ink}/>
        {[-2,5,12].map(y=><rect key={y} x="-16" y={26+y} width="32" height="6" rx="3" fill={base} transform="rotate(-9 0 28)"/>)}
        <path d="M-22-17q2-12 15-16" fill="none" strokeWidth="3.2"/>
        <path d="M35 21q11 0 11-12 0 12 11 12-11 0-11 12 0-12-11-12" fill={ink} strokeWidth="1"/>
      </g>}
    </g>
    <rect width="100%" height="100%" filter={'url(#grain'+index+')'} style={{mixBlendMode:'multiply',opacity:.23}}/>
  </svg>
}

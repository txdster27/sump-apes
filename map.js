const MAP=["###############",".R..#.....#..G#","....#.###.#.#.#","........#...#.#","###.###.#.###.#","#G....#.......#","#.###.#.##.##.#","#.#.....#...#.#","#.#.###.#.G.#.#","#...#G..#...#.#","#.###.#.##.##.#","#.....#.......#","#.#.#####.###.#","#G#.......#..M#","###############"];
const S=4;
const cell=(x,z)=>(MAP[Math.round(z/S)]||"")[Math.round(x/S)]||"#";
const solid=(x,z)=>cell(x,z)=="#";
const find=ch=>MAP.flatMap((r,z)=>[...r].map((c,x)=>c==ch?[x*S,z*S]:null)).filter(Boolean);
if(typeof module!="undefined")module.exports={S,solid,find};

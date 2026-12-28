// 🎖️ Fanpass-Stufen: alle 5 Ränge ein edleres Aussehen (Kristall → Silber → Gold → Saphir → Diamant → Legende)
export const STUFEN = [
  { ab: 1,  name: 'Kristall', ring: ['#ffffff', '#cfe4ff', '#8fb8ea'], plakette: ['#ffffff', '#9cc3f0'], schrift: '#12234a', akzent: '#cfe4ff' },
  { ab: 6,  name: 'Silber',   ring: ['#ffffff', '#d7dee8', '#8e9bb0'], plakette: ['#ffffff', '#a9b4c4'], schrift: '#1d2535', akzent: '#e3e9f2' },
  { ab: 11, name: 'Gold',     ring: ['#fff3c4', '#f3dc8c', '#b8892c'], plakette: ['#fff3c4', '#c99a3c'], schrift: '#2a1a00', akzent: '#f3dc8c' },
  { ab: 16, name: 'Saphir',   ring: ['#fff3c4', '#f3dc8c', '#b8892c'], plakette: ['#9cc3ff', '#2453a3'], schrift: '#ffffff', akzent: '#9cc3ff', stein: '#3a7bef' },
  { ab: 21, name: 'Diamant',  ring: ['#ffffff', '#e6f2ff', '#b7d6ff', '#ffe0f4'], plakette: ['#ffffff', '#cfe4ff'], schrift: '#12234a', akzent: '#ffffff', stein: '#e8f4ff' },
  { ab: 26, name: 'Legende',  ring: ['#fffaf0', '#f3dc8c', '#c99a3c', '#8a6420'], plakette: ['#fff3c4', '#a8741f'], schrift: '#2a1a00', akzent: '#f3dc8c', stein: '#f3dc8c', krone: true },
];
export const stufeVon = level => [...STUFEN].reverse().find(s => (level || 1) >= s.ab) || STUFEN[0];

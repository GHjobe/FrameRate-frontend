// Mock profile activity. Positions refer to the movie list (see api/profile.js),
// so the page always shows real posters and titles. Replace with real data later.
export const profileMock = {
  joined: '2023-03-15',
  favoritePositions: [0, 1, 2, 3, 4, 5, 6, 7],
  ratings: [
    { position: 0, score: 5, date: '2026-11-20' },
    { position: 1, score: 5, date: '2026-11-12' },
    { position: 2, score: 4, date: '2026-10-30' },
    { position: 3, score: 4, date: '2026-10-18' },
    { position: 4, score: 3, date: '2026-10-02' },
    { position: 5, score: 4, date: '2026-09-21' },
  ],
  reviews: [
    { position: 0, date: '2026-11-21', text: 'Big heart and big ideas. The friendship at the center carries the whole film.' },
    { position: 1, date: '2026-11-13', text: 'Still hits just as hard on a rewatch. The score alone is worth it.' },
    { position: 3, date: '2026-10-19', text: 'Quiet, beautiful and patient. Not for everyone, but it stayed with me.' },
  ],
}
import type { ReactionAction } from './types'

export const DEFAULT_ACTIONS: ReactionAction[] = [
  { id: 'ludo.cut', game: 'ludo', title: 'Cut a piece', blurb: 'You sent a rival home.', fallback: '😂', caption: { en: 'Gotcha!', ta: 'அடேய்!', hi: 'काट दिया!' }, at: 'piece' },
  { id: 'ludo.cut_victim', game: 'ludo', title: 'Got cut — sent home', blurb: 'Your coin was eaten.', fallback: '😭', caption: { en: 'Aiyayo!', ta: 'ஐயையோ!', hi: 'अरे राम!' }, at: 'piece' },
  { id: 'ludo.leave_home', game: 'ludo', title: 'New piece out', blurb: 'A coin left the yard.', fallback: '🎉', caption: { en: 'I am out!', ta: 'புறப்பட்டேன்!', hi: 'निकला!' }, at: 'piece' },
  { id: 'ludo.star', game: 'ludo', title: 'Star / safe square', blurb: 'Landed on a star. Safe.', fallback: '⭐', caption: { en: 'Safe!', ta: 'சேஃப்!', hi: 'सेफ!' }, at: 'piece' },
  { id: 'ludo.home', game: 'ludo', title: 'Reached home', blurb: 'Coin finished.', fallback: '🏠', caption: { en: 'Home!', ta: 'வீடு!', hi: 'घर!' }, at: 'piece' },
  { id: 'ludo.six', game: 'ludo', title: 'Six', blurb: '', fallback: '🤩', caption: { en: 'Six!', ta: 'ஆறு!', hi: 'छक्का!' }, at: 'dice' },
  { id: 'ludo.no_move', game: 'ludo', title: 'No move', blurb: '', fallback: '😩', caption: { en: 'Stuck!', ta: 'போக முடியல!', hi: 'फँसा!' }, at: 'dice' },
  { id: 'ludo.three_sixes', game: 'ludo', title: 'Three sixes', blurb: '', fallback: '😵', caption: { en: 'Oh no!', ta: 'ஐயோ பாவம்!', hi: 'हाय राम!' }, at: 'dice' },
  { id: 'ludo.win', game: 'ludo', title: 'Win', blurb: '', fallback: '🏆', caption: { en: 'Winner!', ta: 'ஜெயிச்சாச்சு!', hi: 'जीत गए!' }, at: 'center' },
  { id: 'snakes.ladder', game: 'snakes-ladders', title: 'Ladder', blurb: '', fallback: '😎', caption: { en: 'Up we go!', ta: 'மேலே போ!', hi: 'ऊपर चढ़ो!' }, at: 'square' },
  { id: 'snakes.snake', game: 'snakes-ladders', title: 'Snake', blurb: '', fallback: '😱', caption: { en: 'Snake!', ta: 'பாம்பு!', hi: 'साँप!' }, at: 'square' },
  { id: 'snakes.six', game: 'snakes-ladders', title: 'Six', blurb: '', fallback: '🤩', caption: { en: 'Six!', ta: 'ஆறு!', hi: 'छक्का!' }, at: 'dice' },
  { id: 'snakes.win', game: 'snakes-ladders', title: 'Win', blurb: '', fallback: '🏆', caption: { en: 'Winner!', ta: 'ஜெயிச்சாச்சு!', hi: 'जीत गए!' }, at: 'square' },
]

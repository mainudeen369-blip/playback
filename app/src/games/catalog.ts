export type HomeGameId =
  | 'raja-rani'
  | 'finger-cricket'
  | 'book-cricket'
  | 'dots-boxes'
  | 'sps'
  | 'tic-tac-toe'
  | 'game-21'
  | 'connect-four'
  | 'memory'
  | 'hangman'
  | 'snakes-ladders'
  | 'ludo'
  | 'charades'
  | 'paper-football'
  | 'hopscotch'
  | 'lagori'
  | 'kho-kho'
  | 'antakshari'

export type CatalogGame = {
  id: HomeGameId
  name: string
  icon: string
  tone: string
  play: string
  category: 'Paper Games' | 'Hand Games' | 'Guessing Games' | 'Board Games'
  players: string
  rules: string
}

const CATALOG_ALL: CatalogGame[] = [
  {
    id: 'raja-rani',
    name: 'Raja Rani',
    icon: 'crown',
    tone: 'bg-[#FFE8E5]',
    play: 'bg-[#C2410C]',
    category: 'Guessing Games',
    players: '4–6 Players',
    rules: 'Draw slips for 4 to 6 players. Raja 1000, Rani 500, Mantri 300, Sipahi 200, Police 100, Thief 0. Only Sipahi may guess who is the Thief.',
  },
  {
    id: 'finger-cricket',
    name: 'Finger Cricket',
    icon: 'cricket',
    tone: 'bg-[#E0F7F4]',
    play: 'bg-[#006A61]',
    category: 'Hand Games',
    players: '2 Players',
    rules: 'The batter and bowler show one to six fingers at the same time. Different numbers add the batter’s number to the score. Matching numbers mean out. Swap roles and chase the score.',
  },
  {
    id: 'book-cricket',
    name: 'Book Cricket',
    icon: 'book',
    tone: 'bg-[#FFF3D1]',
    play: 'bg-[#9A5B00]',
    category: 'Paper Games',
    players: '2–4 Players',
    rules: 'Take turns opening a book to a random even-numbered page. The last digit counts as runs, except a zero means out. Swap turns and see who can score more.',
  },
  {
    id: 'dots-boxes',
    name: 'Dots & Boxes',
    icon: 'dots',
    tone: 'bg-[#FFEDE5]',
    play: 'bg-[#C2410C]',
    category: 'Board Games',
    players: '2–4 Players',
    rules: 'Take turns connecting two neighboring dots. Finish the fourth side of a box to claim it and take another turn. The player with the most boxes wins.',
  },
  {
    id: 'sps',
    name: 'Stone Paper Scissors',
    icon: 'sps',
    tone: 'bg-[#E8F0FF]',
    play: 'bg-[#1D4ED8]',
    category: 'Hand Games',
    players: '2 Players',
    rules: 'Both throw stone, paper, or scissors. Stone beats scissors, scissors beat paper, paper beats stone. Best of five rounds.',
  },
  {
    id: 'tic-tac-toe',
    name: 'Tic-Tac-Toe',
    icon: 'ttt',
    tone: 'bg-[#F3E8FF]',
    play: 'bg-[#7C3AED]',
    category: 'Board Games',
    players: '2 Players',
    rules: 'Take turns placing X or O on a 3×3 grid. First to make a line of three wins. The computer never misses a winning or blocking square.',
  },
  {
    id: 'game-21',
    name: 'Last Number 21',
    icon: 'twentyone',
    tone: 'bg-[#FFF4D6]',
    play: 'bg-[#9A5B00]',
    category: 'Guessing Games',
    players: '2 Players',
    rules: 'Count upward from 1. Each turn you may say one, two, or three numbers. Whoever is forced to say 21 is out.',
  },
  {
    id: 'connect-four',
    name: 'Four in a Row',
    icon: 'four',
    tone: 'bg-[#FFE4D6]',
    play: 'bg-[#C2410C]',
    category: 'Board Games',
    players: '2 Players',
    rules: 'Drop a disc into a column. Discs fall to the lowest empty slot. Line up four of your colour in any direction to win.',
  },
  {
    id: 'memory',
    name: 'Memory',
    icon: 'memory',
    tone: 'bg-[#E0F7F4]',
    play: 'bg-[#006A61]',
    category: 'Guessing Games',
    players: '1 Player',
    rules: 'Flip two cards at a time. Matching childhood icons stay open. Clear the board in as few moves as you can.',
  },
  {
    id: 'hangman',
    name: 'Hangman',
    icon: 'hangman',
    tone: 'bg-[#FDE8D0]',
    play: 'bg-[#9A3412]',
    category: 'Guessing Games',
    players: '1 Player',
    rules: 'Guess letters to reveal a playground word. English and a small Tamil list we wrote ourselves. Six wrong guesses and the round is over.',
  },
  {
    id: 'snakes-ladders',
    name: 'Snakes & Ladders',
    icon: 'snakes',
    tone: 'bg-[#DCFCE7]',
    play: 'bg-[#15803D]',
    category: 'Board Games',
    players: '2–6 Players',
    rules: 'Roll a die and race to square 100. Ladders lift you up. Snakes slide you down. You must land exactly on 100.',
  },
  {
    id: 'ludo',
    name: 'Ludo',
    icon: 'ludo',
    tone: 'bg-[#DBEAFE]',
    play: 'bg-[#1D4ED8]',
    category: 'Board Games',
    players: '2–6 Players',
    rules: 'Roll a 6 to leave the yard. Walk four tokens around the board and into home. Land on a rival to send them back. Three sixes in a row lose the turn.',
  },
  {
    id: 'charades',
    name: 'Charades',
    icon: 'charades',
    tone: 'bg-[#FCE7F3]',
    play: 'bg-[#BE185D]',
    category: 'Guessing Games',
    players: '2–8 Players',
    rules: 'One player sees a word and acts it without speaking. The others guess before the timer ends. Dum Charades-lite adds a mime hint on screen.',
  },
  {
    id: 'paper-football',
    name: 'Paper Football',
    icon: 'football',
    tone: 'bg-[#ECFCCB]',
    play: 'bg-[#3F6212]',
    category: 'Paper Games',
    players: '2 Players',
    rules: 'Fold a paper triangle and flick it through the goal made by the opponent’s fingers. Aim near centre with medium power. Five shots each.',
  },
  {
    id: 'hopscotch',
    name: 'Hopscotch',
    icon: 'hop',
    tone: 'bg-[#FEF3C7]',
    play: 'bg-[#B45309]',
    category: 'Hand Games',
    players: '1 Player',
    rules: 'The chalk court runs 1 to 10. Tap squares in order as if hopping on one foot. A wrong square costs a life. Three lives, then the round ends.',
  },
  {
    id: 'lagori',
    name: 'Lagori',
    icon: 'lagori',
    tone: 'bg-[#FFEDD5]',
    play: 'bg-[#C2410C]',
    category: 'Hand Games',
    players: '1–2 Players',
    rules: 'Time the throw to knock the stone tower. Stack all seven stones before time runs out, then dodge the returning ball.',
  },
  {
    id: 'kho-kho',
    name: 'Kho-Kho',
    icon: 'kho',
    tone: 'bg-[#E0E7FF]',
    play: 'bg-[#3730A3]',
    category: 'Hand Games',
    players: '2 Players',
    rules: 'Eight seats sit in a ring. Tap a sitting friend to give kho and become the chaser. Catch the runner only when you sit next to them, before the clock ends.',
  },
  {
    id: 'antakshari',
    name: 'Antakshari',
    icon: 'music',
    tone: 'bg-[#FAE8FF]',
    play: 'bg-[#A21CAF]',
    category: 'Guessing Games',
    players: '2 Players',
    rules: 'Play a word that starts with the last letter of the previous word. No licensed song lyrics — original words only. First player who cannot continue is out.',
  },
]

/** Ludo and Snakes & Ladders lead the featured slider; everything else keeps its order. */
const FRONT: HomeGameId[] = ['ludo', 'snakes-ladders']

export const CATALOG: CatalogGame[] = [
  ...FRONT.map((id) => CATALOG_ALL.find((game) => game.id === id)).filter((game): game is CatalogGame => Boolean(game)),
  ...CATALOG_ALL.filter((game) => !FRONT.includes(game.id)),
]

export const FEATURED = CATALOG.slice(0, 4)

export const gameIdByName: Record<string, HomeGameId> = Object.fromEntries(CATALOG.map((game) => [game.name, game.id]))

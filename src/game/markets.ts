/** Target markets: who a company builds for. Ids are used in lesson idea cards and on the server. */
export interface Market {
  id: string
  icon: string
  name: string
  /** Who the customers are, in one short sentence. */
  who: string
  /** Three things these customers need or struggle with. */
  needs: string[]
  color: string
}

export const MARKETS: Market[] = [
  { id: 'students', icon: '🎒', name: 'Students', who: 'Kids and teens at school.', needs: ['Keeping track of homework', 'Studying for tests', 'Staying organized'], color: '#2f6bff' },
  { id: 'families', icon: '🏠', name: 'Families', who: 'Parents, kids and grandparents at home.', needs: ['Sharing chores fairly', 'Planning meals and trips', 'Remembering events'], color: '#f07f12' },
  { id: 'pets', icon: '🐾', name: 'Pet owners', who: 'People who care for dogs, cats and other pets.', needs: ['Feeding and walking on time', 'Tracking vet visits', 'Teaching tricks'], color: '#8b45d6' },
  { id: 'athletes', icon: '⚽', name: 'Athletes and teams', who: 'Players, coaches and fans.', needs: ['Keeping score', 'Logging practice', 'Timing drills'], color: '#27b04e' },
  { id: 'gamers', icon: '🎮', name: 'Gamers', who: 'People who play games for fun.', needs: ['Quick fun in short breaks', 'Beating a high score', 'Playing with a friend'], color: '#e2394b' },
  { id: 'creators', icon: '🎨', name: 'Artists and musicians', who: 'People who draw, record, film or perform.', needs: ['Capturing ideas fast', 'Practicing a skill', 'Sharing their work'], color: '#ee5aa6' },
  { id: 'shops', icon: '🏪', name: 'Local shops', who: 'Small businesses in your town.', needs: ['Taking orders', 'Tracking what is in stock', 'Rewarding loyal customers'], color: '#11a391' },
  { id: 'community', icon: '🤝', name: 'Clubs and community', who: 'School clubs, volunteers and neighbors.', needs: ['Signing people up', 'Counting who came', 'Collecting ideas and votes'], color: '#f2ab00' },
]

export const getMarket = (id?: string | null) => MARKETS.find((m) => m.id === id)

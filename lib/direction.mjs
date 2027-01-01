// Each row follows the previous reply, in Maya, Leo, Nina order.
const beats = {
  hello: [
    'Maya dries her hands on her apron and reaches across the coffee bar to shake yours.',
    'Leo comes around the pastry case to introduce himself, a streak of flour across his cheek.',
    'Nina peeks around a curtain of vines, then steps into the aisle to introduce herself.'
  ],
  listen: [
    'Maya waves you over to a window seat with a clear view of the door.',
    'Leo has a whole week sketched out in pencil on a sheet of bakery paper.',
    'Nina beckons you behind the counter for a look at her calendar.'
  ],
  menu: [
    'Maya raises a finger before you can get another word in about the package.',
    'Leo folds his arms, leaving a dusty white handprint on each sleeve.',
    'Nina looks up from the price you quoted, one eyebrow raised.'
  ],
  count: [
    'Maya slides her notes beside the register and pulls up a stool for you.',
    'Leo tucks a pencil behind his ear and clears a spot beside the register.',
    'Nina has marked the quiet hours in green, with room for a tally underneath.'
  ],
  reach: [
    'Maya has circled the word “views” twice in the margin of her notebook.',
    'Leo mouths the word “views” as he twists a paper bag shut.',
    'Nina draws a little eye beside “views” and gives you a questioning look.'
  ],
  traffic: [
    'Maya taps a fingertip against the counter, her eyes on the front door.',
    'Leo traces the arrow he drew from “clicks” to a question mark.',
    'Nina glances from her notes on link taps to the empty stretch of aisle between you.'
  ],
  pledge: [
    'Maya has written your number in big letters across the top of the shift schedule.',
    'Leo whistles softly at the number you promised and reaches for his staffing notes.',
    'Nina counts on her fingers, glancing between your promised number and the shift calendar.'
  ],
  pilot: [
    'Maya draws a neat box around seven days and turns the page toward you.',
    'Leo traces the week ahead on the calendar, leaving a faint trail of flour.',
    'Nina marks the end of the trial with a tiny pencil sketch of a sprout.'
  ],
  broad: [
    'Maya flips back to the hours she underlined at your last meeting.',
    'Leo reads the offer again, slowly brushing crumbs off the same spot.',
    'Nina holds your proposal up beside the calendar and squints.'
  ],
  trim: [
    'Maya runs her thumb over the faint outline of the second ad she erased.',
    'Leo checks the lower figure and folds the paper so only one ad shows.',
    'Nina crosses out a second little rectangle on her sketch of the ads.'
  ],
  full: [
    'Maya taps the two ad sketches in turn with the tip of her pen.',
    'Leo smooths out the original quote on the glass pastry case.',
    'Nina brackets both ads together and writes the original price beside them.'
  ],
  cut: [
    'Maya greets you with a grin and two bold lines under the lower price.',
    'Leo holds up two fingers and flashes a quick smile over the pastry case.',
    'Nina proudly turns her notes around to show you both ads under the new price.'
  ],
  sign: [
    'Maya rescues the signed agreement from a spreading ring of coffee with a little laugh.',
    'Leo sets the signed pages well away from the flour and rolls up his sleeves.',
    'Nina slips the signed copy into a folder and scoots her chair closer.'
  ],
  'as-is': [
    'Maya opens the agreement to a page bristling with little paper flags.',
    'Leo keeps a finger between the signed pages as he greets you.',
    'Nina uncaps her pen over a blank patch beside yesterday’s signature.'
  ],
  withdraw: [
    'Maya rubs the last traces of your guarantee off the shift board.',
    'Leo lets out a long breath as he puts the staffing notes away.',
    'Nina brushes eraser crumbs from the spot where your promised number used to be.'
  ],
  onTime: [
    'Maya rolls up a printout of the approved ad and gives you a little salute.',
    'Leo grins at the finished ad and nudges a stool your way with his foot.',
    'Nina has tucked a printout of the live ad between two pots on the counter.'
  ],
  delayed: [
    'Maya drums her nails on the two crossed-out days at the start of the trial.',
    'Leo counts the days left on the calendar, then counts them again.',
    'Nina gives the calendar a rueful smile and peels off the old launch date.'
  ],
  stretch: [
    'Maya leaves the milk pitcher untouched, waiting for you to mention the extra ad.',
    'Leo stops halfway through tying a pastry box, his eyes fixed on you.',
    'Nina taps the empty space she left for the extra ad.'
  ],
  scope: [
    'Maya tucks the extra ad sketch away and unrolls a strip of register tape.',
    'Leo folds his extra ad sketch into a bookmark for the day’s figures.',
    'Nina slips the extra ad notes under a pot and leans over the register.'
  ],
  guarantee: [
    'Maya lays the shift schedule beside the register tape without a word.',
    'Leo takes the pencil from behind his ear and points to the number you promised.',
    'Nina studies the shift calendar, lips pressed together as she adds up the scans.'
  ],
  audit: [
    'Maya pulls two stools together at the counter, just like yesterday.',
    'Leo brings out yesterday’s tally, your pencil marks still visible beside his.',
    'Nina smiles at the matching totals and draws a tiny leaf beside yours.'
  ],
  report: [
    'Maya turns to a fresh page, keeping yesterday’s total in view.',
    'Leo carries your final count over to a clean sheet of bakery paper.',
    'Nina copies the figure you gave her onto the next page of her notebook.'
  ],
  careful: [
    'Maya brings yesterday’s tally back to the coffee bar, her own count neatly penciled alongside yours.',
    'Leo checks your shared tally against the register tape, line by line.',
    'Nina turns yesterday’s notes toward you, keeping a fingertip on the total you checked together.'
  ],
  wary: [
    'Maya checks yesterday’s figures once more before she meets your eyes.',
    'Leo flattens a crease in the tally sheet with the back of his thumbnail.',
    'Nina keeps the calendar closed, one hand resting lightly on the cover.'
  ],
  unresolved: [
    'Maya turns back a few pages to a promise still circled in red.',
    'Leo pushes yesterday’s figures aside and waits for you to look up.',
    'Nina lays a finger across the promise in her notes, holding your gaze.'
  ]
};

export function direction(b, s, i, last) {
  let beat = last?.decision ?? last?.action.option ?? 'hello';
  if (i === 2 && s.personal) beat='count';
  if (beat==='protect') beat='scope';
  if (i === 6) beat = s.delayed ? 'delayed' : 'onTime';
  if (i === 7 && !s.extra && s.promise === 'Open') beat = 'guarantee';
  if (i === 8) {
    if (s.extra || s.promise === 'Open') beat = 'unresolved';
    else if (s.trust < 3) beat = beat === 'audit' ? 'careful' : 'wary';
  }
  return beats[beat][{Maya: 0, Leo: 1, Nina: 2}[b.owner]];
}

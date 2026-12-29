'use strict';
// Accurate Tradez notes. Content only. Lines marked inference are not the speaker's words.

const VIDEOS = {
  M: { id: '80j1W2haLRQ', title: 'The Trading System That Removed All Guessing.', date: 'Sep 20, 2026', length: '34:12' },
  R: { id: '-JqGqGk8D4Y', title: 'Weekly Trading Recap — The Trades I Took This Week', date: 'Oct 4, 2026', length: '27:37' },
  B: { id: 'xG3KVSNXdKE', title: 'I Finally Backtested My Trading Model...', date: 'Jun 7, 2026', length: '33:06' },
};

function stampSeconds(stamp) {
  const parts = String(stamp || '').split(':').map(Number);
  if (parts.some(n => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}
function videoUrl(tag, stamp) {
  const video = VIDEOS[tag];
  if (!video) return '';
  const t = stamp ? stampSeconds(stamp) : 0;
  return 'https://www.youtube.com/watch?v=' + video.id + (t ? '&t=' + t + 's' : '');
}

const CHECKLIST = [
  { id: 'daily', title: 'Daily framework: did price hit a relevant high or low?', detail: 'Start on the daily chart. Price should have reached a relevant high or low. If there is no relevant level nearby, use the previous day\'s high and low as the key levels. Yes: go on. No: no higher-timeframe idea yet.', refs: [['M', '1:08'], ['M', '1:41']] },
  { id: 'reaction', title: 'What was the reaction at that level?', detail: 'Did price wick the level and expand away (reversal), or expand through it (breakout)? Note which one happened.', refs: [['M', '1:41']] },
  { id: 'htf', title: 'Higher-timeframe context: monthly and weekly', detail: 'Check the monthly and weekly for SMT, order flow (for example, bullish gaps being disrespected) and the weekly profile. In the examples this sets the bigger draw, such as the previous month\'s low.', refs: [['M', '15:58'], ['M', '16:32'], ['M', '28:27']] },
  { id: 'draw', title: 'Name the draw', detail: 'Pick the target: previous month\'s, previous week\'s, previous day\'s, or previous session / 6-hour high or low. He calls the previous day\'s high and low his favorite draws.', refs: [['M', '2:15'], ['M', '4:31'], ['M', '26:05']] },
  { id: 'onesided', title: 'Is the market one-sided with a clear directional bias?', detail: 'Yes: go on. No, or you don\'t know where it\'s going: no trade.', refs: [['M', '13:06']] },
  { id: 'hunt', title: 'Has the matching stop hunt happened?', detail: 'Previous month draw needs a previous week stop hunt. Previous week draw needs a previous day stop hunt. Previous day draw needs a previous session / 6-hour (H6) stop hunt. Previous session / 6-hour draw needs a previous 90-minute stop hunt. No stop hunt or no draw means no trade.', refs: [['M', '2:48'], ['M', '4:31'], ['M', '14:14']] },
  { id: 'profile', title: 'Profile the daily candle on the 6-hour', detail: 'Check how Asia, London and New York formed the day\'s high and low. New York\'s 6-hour candle opens at 6:00. In the main example, by 6:00 he could tell the high of day should be in.', refs: [['M', '17:42'], ['M', '18:17'], ['M', '18:52']] },
  { id: 'daytype', title: 'Reversal day or continuation day?', detail: 'Small wick after hitting the relevant level: the reversal day can be traded. Large wick: skip the reversal and wait for the continuation day, unless the opposite extreme of the day has no established (manipulated) high or low. If it was manipulated, he does not recommend fading; if you still do, target less (the previous 6-hour or 90-minute candle).', refs: [['M', '9:43'], ['M', '12:33']] },
  { id: 'key', title: 'Is there a key level, or a sequential SMT?', detail: 'Key level means a higher-timeframe gap or a relevant high or low. Sometimes the stop-hunted candle\'s own high or low is also a gap. No key level: you need an SMT between the previous and current candle of that timeframe (sequential SMT). Neither: skip this candle, wait for it to close, and trade candle 3 as a continuation if it closes back inside with a V-shape.', refs: [['M', '6:12'], ['M', '9:43']] },
  { id: 'wick', title: 'Where should the new candle form its wick?', detail: 'Look for the key level inside the new 6-hour candle, such as an hourly gap that is also a 15-minute high.', refs: [['M', '18:52'], ['M', '19:31']] },
  { id: 'entry', title: 'Entry trigger: SMT and a V-shape?', detail: 'He says to demand SMT and a V-shape at the entry. In the examples the entry is the CSD (likely CISD, change in state of delivery) after the V-shape. He shows the 5-minute and 3-minute for intraday entries.', refs: [['M', '6:47'], ['M', '14:14'], ['M', '19:31'], ['M', '20:11']] },
  { id: 'stop', title: 'Stop', detail: 'The main video gives no general stop rule. In the examples: stop above the entry area on the ES short (he says "stop above there"), and stop at the gap low on the gold higher-timeframe gap entry.', refs: [['M', '20:11'], ['M', '23:13']] },
  { id: 'target', title: 'Target', detail: 'Target the draw that matches the sequence you traded. If the sequence only supports a closer draw, take that one. In the last example he targeted the previous 6-hour high, not the previous day\'s high, because there was no sequence for the previous day\'s high.', refs: [['M', '20:11'], ['M', '31:54'], ['M', '33:39']] },
  { id: 'risk', title: 'Trade count and risk', detail: 'Max two trades per day. If you\'re wrong twice, stop for the day. Size so you have at least a five-trade buffer on a prop account, more on a live account.', refs: [['M', '12:33'], ['M', '13:06'], ['M', '13:41']] },
];

const NO_TRADE = [
  { text: 'No sequence: no stop hunt, or no draw.', refs: [['M', '14:14']] },
  { text: 'Not one-sided, or no clear directional bias.', refs: [['M', '13:06']] },
  { text: 'Already wrong twice today.', refs: [['M', '12:33']] },
  { text: 'Reversal day with a large wick, when the opposite extreme of the day was manipulated. Wait for the continuation day.', refs: [['M', '10:17'], ['M', '12:33']] },
  { text: 'Stop hunt with no key level and no sequential SMT: skip that candle and wait for candle 3.', refs: [['M', '9:11']] },
  { text: 'From the recap: a search-and-destroy profile, where price takes out lows, then highs, then lows. He dropped ES and NQ that day.', refs: [['R', '16:08'], ['R', '16:42']] },
  { text: 'From the backtest: no SMT and ugly structure full of failure swings. He was fine missing that move.', refs: [['B', '16:06']] },
];

const SEQUENCES = [
  ['Previous month\'s high or low', 'Previous week\'s high or low'],
  ['Previous week\'s high or low', 'Previous day\'s high or low'],
  ['Previous day\'s high or low', 'Previous session or 6-hour'],
  ['Previous session or 6-hour high or low', 'Previous 90-minute'],
];

const MODEL = [
  { text: 'Framework. Start on the higher timeframes, mainly the daily, which he calls the most important for day traders. Price needs to hit a relevant high or low, or the previous day\'s high or low if nothing relevant is close. Then watch the reaction: a wick and expansion away, or a breakout through it.', refs: [['M', '1:08'], ['M', '1:41']] },
  { text: 'Sequences. Once you have a higher-timeframe idea and a draw, you trade only after the matching stop hunt one level down. The previous week draw with a previous day stop hunt is "often" where the high-probability move of the week shows up. The previous day draw with a previous session or 6-hour stop hunt is the most common for day traders, and he says all his trades in the two weeks before the video were this sequence.', refs: [['M', '2:15'], ['M', '4:31']] },
  { text: 'Confirming a sequence. Pair the stop hunt with a key level, a higher-timeframe gap or a relevant low, then look for a V-shape on the lower timeframe. If there is no key level, he "absolutely" demands an SMT between two consecutive candles of those timeframes, which he calls a sequential SMT, and still wants the V-shape. He ties these timeframes to quarterly theory: the previous 90-minute, 6-hour, previous day and previous week are time-based.', refs: [['M', '6:12'], ['M', '6:47'], ['M', '7:21'], ['M', '8:01'], ['M', '8:37']] },
  { text: 'Candle 3 fallback. With a stop hunt but no key level and no SMT, let that candle close. If the next candle closes back inside and gives a V-shape, trade it as a continuation.', refs: [['M', '9:11'], ['M', '9:43']] },
  { text: 'Reversal-day rules. After price hits a relevant low, a nice reaction with a small daily wick means the reversal day can be traded. A very large wick means skip the reversal and wait for continuation, because the daily range (ADR) is largely used up. The exception is when there is no established high of day, meaning the high was never manipulated and price only left failure swings. Then he can fade the daily candle toward the current day high or previous session high, using a previous 90-minute stop hunt, a key level and a V-shape. If the high was manipulated, he does not recommend trading it; if you do, target the previous 6-hour or 90-minute candle instead.', refs: [['M', '9:43'], ['M', '12:33']] },
  { text: 'Rules slide. Max two trades a day. Only trade one-sided markets with a clear bias. Keep at least a five-trade buffer on prop accounts. No sequence, no trade. Demand SMT and a V-shape at the entry.', refs: [['M', '12:33'], ['M', '14:47']] },
];

const EXAMPLES = [
  { text: 'ES short to the previous day\'s low. Monthly SMT at the high, with NQ taking the previous month\'s high and ES not. Bearish order flow. Asia went higher and left failure swings. A previous 6-hour (H6) stop hunt into a 6-hour gap and an hourly relevant high. At 6:00, the New York 6-hour open, he judged the high of day was in. Entry on the CSD after SMT (NQ did not take a high, ES did) and a V-shape, stop above, target previous day\'s low. He says London offered the same setup earlier, but he missed it and took the continuation entry.', refs: [['M', '15:20'], ['M', '21:20']] },
  { text: 'Gold long the same day, to the previous day\'s high. SMT at the previous day\'s low, then a previous 6-hour stop hunt, V-shape and expansion. He entered from a higher-timeframe gap with the stop at the gap low, and skipped a lower-timeframe entry.', refs: [['M', '21:20'], ['M', '24:21']] },
  { text: 'Euro short on a Friday, a London trade to the previous day\'s low. Daily range market: the week opened higher into the range high, reversed, and Thursday confirmed. He wanted Asia to manipulate the previous 6-hour high. It didn\'t, but GBP took that high, giving an SMT between the candles at a relevant hourly high. Entry on the V-shape, target previous day\'s low. He did not hold to the range low.', refs: [['M', '24:21'], ['M', '27:54']] },
  { text: 'Late reversal exception. The previous day reversed late, at 1500, around FOMC, so Asia and London expanded without a stop hunt to form the daily low. With no sequence to the previous day\'s high, he targeted the previous 6-hour high instead. That trade used a 90-minute stop hunt, a key level (a 90-minute gap), SMT with silver at 4:30, a V-shape and the CSD.', refs: [['M', '27:54'], ['M', '33:39']] },
];

const RECAP = [
  { text: 'His focus is the daily range: he tries to catch most of the daily candle, mostly with the previous day draw and previous 6-hour stop hunt sequence.', refs: [['R', '0:32'], ['R', '26:33']] },
  { text: 'Check ES, not only NQ. On Monday ES showed the bearish idea. Let the profile confirm the idea.', refs: [['R', '2:17'], ['R', '8:03']] },
  { text: 'When a 90-minute candle expands into the key level, wait for the next 90-minute candle. He waited for 9:00, entered after a closure, and targeted the previous day\'s low.', refs: [['R', '5:10'], ['R', '6:18'], ['R', '7:29']] },
  { text: 'A two-stage SMT that is not at the actual previous week\'s low is lower probability.', refs: [['R', '9:46']] },
  { text: 'After SMT in a consolidation, he wants the consolidation high taken, ideally with a two-stage SMT, before trading continuation. He waited for that confirmation instead of trading the reversal.', refs: [['R', '11:28'], ['R', '13:14'], ['R', '13:50']] },
  { text: 'He does not manage trades unless there is a reason. A Wednesday short was up about 3.7R, then news stopped him out for a full loss.', refs: [['R', '15:00'], ['R', '15:36']] },
  { text: 'Search-and-destroy days (taking lows, then highs, then lows) are not for trading.', refs: [['R', '16:08'], ['R', '16:42']] },
  { text: 'He trades YM only when it shows a better framework than ES and NQ. Decoupling can be expected when assets show different profiles, but the other assets still need to hit something.', refs: [['R', '18:33'], ['R', '19:42']] },
  { text: 'Friday was a positional trade entered when Asia opened, with the stop at an immediate rebalance and the target at the weekly opening price. He says he has no session restrictions because he trades the daily candle, and calls this an untraditional trade.', refs: [['R', '23:39'], ['R', '24:12'], ['R', '25:23'], ['R', '25:59']] },
  { text: 'The higher timeframe is always key, even when the day\'s delivery is poor.', refs: [['R', '21:21']] },
];

const BACKTEST = [
  { text: 'Setup. Indices, with NQ in the middle, ES on the left and YM on the right of the daily chart. Micros, on a 50K account, starting from a random day in 2023. Rules for the session: trade from 9:00 to 12:00, which he stresses for beginners, and max two trades per day. Risk 0.5%, which is $250 on 50K.', refs: [['B', '0:00'], ['B', '1:07'], ['B', '10:39']] },
  { text: 'Order he works in. Daily first, always. Then the 6-hour to profile the daily candle, the 90-minute to profile the 6-hour candle, then the 15-minute, 5-minute and 3-minute for the entry.', refs: [['B', '5:39'], ['B', '7:19'], ['B', '14:13'], ['B', '18:55'], ['B', '31:54']] },
  { text: 'Daily SMT: one asset takes the external high and the other takes an internal high. Without that internal manipulation on the weaker asset, he ignores the SMT.', refs: [['B', '1:41'], ['B', '2:14']] },
  { text: 'Wick size: a small daily wick supports an expansion day and lets you trade the reversal candle itself. To fade a big wick you need an unprotected opposite extreme of the day.', refs: [['B', '2:14'], ['B', '5:39'], ['B', '27:54']] },
  { text: 'Asia making the low of day is fine; an Asia manipulation is a valid low of day.', refs: [['B', '5:39']] },
  { text: 'After expansion comes consolidation, then manipulation of the consolidation low, then continuation.', refs: [['B', '6:46'], ['B', '7:19']] },
  { text: 'Two-stage sequential SMT, including in a gap or as a PSP, is described as the highest form of SMT. A high-quality two-stage can justify trading away from failure swings.', refs: [['B', '5:06'], ['B', '30:09'], ['B', '30:43']] },
  { text: 'Target: 3R is his minimum when he enters, and a good rule of thumb for partials. On one trade he took 75% off at 3R and moved to break even.', refs: [['B', '10:39'], ['B', '25:44'], ['B', '26:16']] },
  { text: 'Which asset: when YM is weak, ES is the strongest; when YM is strong, ES is second.', refs: [['B', '20:01'], ['B', '20:36']] },
  { text: 'If Friday manipulates, Monday is a good continuation day.', refs: [['B', '21:15']] },
  { text: 'If the weekly candle opened without a protected low and hit nothing relevant, that is not ideal, and he treated it as a range.', refs: [['B', '27:21']] },
];

const BACKTEST_LOG = {
  inference: true,
  text: 'The video never lists journal fields. Inference, based on what he checks on each day: date; daily SMT and whether the internal high or low was taken; daily wick size; whether the day\'s extreme was protected; the 6-hour and 90-minute profile; the key level; SMT type (sequential, two-stage, PSP); entry timeframe and trigger; stop; target or R; partials and stop moves; result; and why a day was skipped.',
};

const CONFLICTS = [
  { text: 'Session window. The backtest uses 9:00 to 12:00, especially for beginners. The recap says he has no session restrictions and entered at the Asia open. The main video includes a London trade. None of the videos names a time zone.', refs: [['B', '1:07'], ['R', '23:39'], ['M', '26:05']] },
  { text: 'Trade management. The recap says he does not manage trades without a reason. The backtest partials at 3R and moves to break even.', refs: [['R', '15:36'], ['B', '25:44']] },
  { text: 'Targets. The main video and recap target the draw, such as the previous day\'s low or high. The backtest uses 3R as a minimum and sometimes as the target when no draw is close.', refs: [['B', '10:39']] },
  { text: 'SMT at entry. The main video says to demand SMT and a V-shape at the entry. On the gold trade he entered from a higher-timeframe gap and does not mention an entry SMT.', refs: [['M', '14:14'], ['M', '23:13']] },
  { text: 'Dates. The backtest was published Jun 7, 2026, before the main model video on Sep 20, 2026. It uses the same ideas (SMT, profiles, 6-hour, V-shape) but talks more about 9:00 entries and 3R.', refs: [] },
  { text: 'Captions. "CSD" is likely CISD; the backtest says "change in state". "Star hunt" and "stop huntment" are stop hunt. "S&T" and "S&M" are SMT. "Previous H6" is the previous 6-hour candle. "50-minut Vshape" is unclear, possibly 15-minute. "Half day" is unclear, possibly high in the day. "Foreseen distribution" is unclear.', refs: [['B', '18:55'], ['M', '27:15'], ['B', '11:25'], ['B', '9:34']] },
  { text: 'Charts. The transcripts don\'t show the charts, so anything he only pointed at is not described here.', refs: [] },
];

const TIMESTAMPS = [
  ['Daily framework: relevant high or low, previous day\'s high/low as fallback', 'M', '1:08'],
  ['Sequences introduced; the four draw and stop-hunt pairs run to 4:31', 'M', '2:15'],
  ['Sequences inside sequences; alignment raises probability', 'M', '5:06'],
  ['Confirming a sequence: key level plus V-shape', 'M', '6:12'],
  ['No key level: demand sequential SMT; candle 3 fallback at 9:11', 'M', '7:21'],
  ['Reversal-day rules: wick size and established high of day, through 12:33', 'M', '9:43'],
  ['Rules: max two trades, one-sided bias, five-trade buffer, no sequence no trade, SMT and V-shape at entry', 'M', '12:33'],
  ['Example: ES short to previous day\'s low', 'M', '15:20'],
  ['Example: gold long, higher-timeframe gap entry', 'M', '21:20'],
  ['Example: Euro short, London, SMT between candles', 'M', '24:21'],
  ['Example: late previous-day reversal, target previous 6-hour high', 'M', '27:54'],
  ['Focus on capturing the daily range', 'R', '0:32'],
  ['Wait for the next 90-minute candle after expansion into the key level', 'R', '5:10'],
  ['Two-stage SMT not at the real previous week\'s low is lower probability', 'R', '9:46'],
  ['Does not manage trades without a reason', 'R', '15:36'],
  ['Search-and-destroy profile: don\'t trade', 'R', '16:08'],
  ['Decoupling when assets show different profiles', 'R', '19:42'],
  ['No session restrictions; positional Asia-open entry', 'R', '23:39'],
  ['Backtest rules: 9:00 to 12:00 window, max two trades a day', 'B', '1:07'],
  ['Daily SMT needs internal manipulation on the weaker asset', 'B', '1:41'],
  ['Big daily wick: need an unprotected opposite extreme to fade', 'B', '2:14'],
  ['6-hour profiles the daily candle; small wick; Asia low of day', 'B', '5:39'],
  ['3R minimum; 0.5% risk on 50K', 'B', '10:39'],
  ['Which asset to trade when YM is weak or strong', 'B', '20:01'],
  ['Partial at 3R, move to break even', 'B', '25:44'],
  ['Trading away from failure swings with a high-quality two-stage SMT', 'B', '30:09'],
];

const DIAGRAMS = [
  { id: 'sweep', title: 'Stop hunt', note: 'Price takes a prior high or low, then the reaction the notes describe. Simplified illustration, not a real trade or a frame from the video.' },
  { id: 'smt', title: 'SMT', note: 'One asset takes the external high and the other does not. The backtest also says the weaker asset needs an internal high or low taken, or he ignores the SMT. Simplified illustration, not a real trade or a frame from the video.' },
  { id: 'wick', title: 'Daily wick', note: 'A small wick after the relevant level, and a large wick that has used much of the daily range. Simplified illustration, not a real trade or a frame from the video.' },
  { id: 'daytype', title: 'Reversal day and continuation day', note: 'Small wick: the reversal day can be traded. Large wick: skip the reversal and wait for the continuation day, with the exception the notes give. Simplified illustration, not a real trade or a frame from the video.' },
  { id: 'sequence', title: 'Draw and the matching stop hunt', note: 'Each draw is traded only after the stop hunt one level down. Simplified illustration, not a real trade or a frame from the video.' },
  { id: 'search', title: 'Search and destroy', note: 'Price takes lows, then highs, then lows. The recap says that profile is not for trading. Simplified illustration, not a real trade or a frame from the video.' },
];

const accuratePlaybookApi = {
  VIDEOS, CHECKLIST, NO_TRADE, SEQUENCES, MODEL, EXAMPLES, RECAP, BACKTEST, BACKTEST_LOG, CONFLICTS, TIMESTAMPS, DIAGRAMS,
  stampSeconds, videoUrl,
  attribution: 'Notes on Accurate Tradez videos. These are notes on what the speaker says, not trade calls. Times point to the video: M is the main model video, R is the weekly recap, B is the backtest. The transcripts are auto-generated captions, so some terms are misheard. Lines marked Inference are a reading of the notes, not something the speaker said.',
};
if (typeof module !== 'undefined' && module.exports) module.exports = accuratePlaybookApi;
if (typeof window !== 'undefined') window.accuratePlaybookApi = accuratePlaybookApi;

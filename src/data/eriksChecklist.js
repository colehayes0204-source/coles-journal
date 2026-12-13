'use strict';
// Erik's checklist. Static copy from "How to Stop Pattern Trading".
// Loaded in the page as eriksChecklistApi (not `api`).

const ERIK_VERDICTS = ['SKIP', 'Worth a shot', 'A+'];

const eriksChecklist = {
  title: "Erik's Checklist",
  subtitle: 'How to Stop Pattern Trading',
  source: 'https://youtu.be/E99WPZOrKyY',
  steps: [
    {
      id: 'objective',
      n: 1,
      title: 'Objective',
      kicker: 'draw on liquidity',
      question: 'Where is price going and how far?',
      items: [
        { id: 'reach', text: 'I know where price is reaching (a draw on liquidity), not just up or down.' },
        { id: 'kind', text: 'The draw is either an external / relevant swing high or low, or a fair value gap.' },
        { id: 'external', text: 'If the target is a high or low: it is the external (relevant) swing, not an internal or failure swing.' },
        { id: 'smooth', text: 'The draw is low-resistance liquidity (smooth, unswept highs or lows price can cut through), not a protected swing.' },
        { id: 'fvg', text: 'If the target is an FVG: there were 3+ consecutive expansion candles (overextended), I am targeting only the first gap (a retracement, not a reversal), and the gap is a relevant swing on the lower timeframe.' },
        { id: 'reference', text: 'I am not trading into nothing (for example at all-time highs with no reference point).' },
      ],
    },
    {
      id: 'framework',
      n: 2,
      title: 'Framework',
      kicker: 'key level',
      question: "How does price get there, and why won't it go the other way first?",
      items: [
        { id: 'level', text: 'I have identified the exact key level where price should stop going against me and turn toward the draw.' },
        { id: 'gxt', text: 'The key level is one of the two GxT levels: a relevant high or low (used for reversals) or a fair value gap (used for continuations).' },
        { id: 'type', text: 'I know if this is a reversal (it needs much more alignment: profile, wick size, two-stage plus a strength switch) or a continuation (the high or low is already established by displacement and gaps; easier).' },
        { id: 'displace', text: 'If there is no key level at the turn, I waited for displacement with higher-timeframe FVGs to confirm the high or low is established.' },
        { id: 'lethargic', text: 'Price came into my key level lethargically (slow, building low-resistance liquidity on the other side), not expanding into it with gaps.' },
        { id: 'immediate', text: 'Price reacted immediately off the key level (no stalling or consolidating for many candles). If it stalled, I am waiting for an AMD reversal: consolidation, engineered liquidity swept, then an immediate reaction.' },
        { id: 'range', text: "The range is not invalidated: price has not displaced through equilibrium (50%) of the range or gap with an FVG toward the other side, and an FVG key level has not been inversed." },
        { id: 'delivery', text: "I can frame the whole delivery A to B (for example, from this high to this low). Any valid entry inside that leg works: reversal, gap continuation, or retracement sweep." },
      ],
    },
    {
      id: 'filters',
      n: 3,
      title: 'Filters',
      kicker: 'trading is 99% filtering',
      question: 'Is this trade low probability?',
      groups: [
        {
          title: 'Phases of price',
          items: [
            { id: 'after', text: 'I am not trading after expansion (no buying highs of day or selling lows after a run). I am entering after a retracement, a reversal, or a consolidation that swept.' },
            { id: 'fade', text: 'I am not fading an expansion (no catching falling knives). I only fade expansion with new expansion after equilibrium is invalidated.' },
            { id: 'consol', text: 'I am not in consolidation or seek and destroy (taking highs and lows with no FVGs). If I am, I only trade from the external back into the range, or I skip.' },
            { id: 'shallow', text: 'Retracements are shallow (expansion), not deep.' },
          ],
        },
        {
          title: 'Wick size',
          note: 'Daily and weekly, plus the 4H you are trading in.',
          items: [
            { id: 'wick', text: 'The candle I am trading has a small wick on my side, or, if it is a large wick, I am only targeting back to the open (18:00 daily open or weekly open) and not entering past the open.' },
            { id: 'indecision', text: 'Indecision candle (large wicks on both sides): I only trade back toward the open.' },
            { id: 'delayed', text: "Delayed protraction is OK: a deep intraday retracement that did not change the daily wick size, with the objective still open." },
          ],
        },
        {
          title: 'Market profile',
          items: [
            { id: 'amd', text: 'Profile aligns: open, manipulate (form the wick), then expand (AMD / power of three).' },
            { id: 'notsd', text: 'Not a seek and destroy or consolidation profile.' },
          ],
        },
      ],
    },
    {
      id: 'confirm',
      n: 4,
      title: 'Confirmations',
      kicker: 'cracks in correlation',
      question: 'Confirm the bias. Never get the bias from these.',
      items: [
        { id: 'bias', text: 'My bias came from steps 1 to 3. The SMT or PSP only confirms it.' },
        { id: 'reversal', text: "Reversal: two-stage SMT with a strength switch (the asset that swept closes against it, the one that did not sweep closes with you)." },
        { id: 'continuation', text: 'Continuation: one-stage SMT fill at the gap (an SMT with a gap). PSP plus a gap is acceptable but weaker.' },
        { id: 'sync', text: 'If assets are decoupled: one asset fails to manipulate a key level, then a strength switch lets the other catch up.' },
        { id: 'sweep', text: 'SMTs are drawn sweep-style so I know exactly when it formed, and price reacted immediately after.' },
        { id: 'closest', text: 'I picked the asset closest to the draw, the strongest toward it.' },
      ],
    },
    {
      id: 'entry',
      n: 5,
      title: 'Entry',
      kicker: 'lower timeframe',
      question: 'Does the lower timeframe agree?',
      items: [
        { id: 'ltf', text: 'Low resistance toward my draw on the lower timeframe, and price did not expand directly into my key level.' },
        { id: 'csd', text: 'Meaningful CSD (change in the state of delivery: a close through the opposing candles).' },
        { id: 'wait', text: 'If I am unsure: I wait for a propulsion block (a second CSD) or a lower-timeframe FVG to form first.' },
        { id: 'gaps', text: 'Lower-timeframe gaps are present. No gaps means low probability.' },
        { id: 'orders', text: 'Stop at the logical high or low. Take profit at the external draw, not an internal level. Trail the stop rather than exiting by hand.' },
      ],
    },
  ],
  redFlags: [
    { id: 'pattern', text: 'Taking a pattern (FVG, CSD, IFVG, SMT, two-stage, gap fill) with no reason or narrative for price to move.' },
    { id: 'no-objective', text: 'No clear objective, or targeting a random level inside a range.' },
    { id: 'internal', text: 'Targeting an internal or failure swing instead of the external.' },
    { id: 'protected', text: 'Trading into a protected swing (a level already swept or defended).' },
    { id: 'failure-swing', text: 'Reversing off a failure swing (unless there is an SMT there).' },
    { id: 'second-fvg', text: 'Targeting a second FVG beyond the first in a retracement idea.' },
    { id: 'expanded-in', text: 'Price expanded into the key level with gaps. It is likely a draw, not a key level, and the bias may be wrong.' },
    { id: 'stall', text: 'Price stalls or consolidates at the key level instead of reacting immediately.' },
    { id: 'after-expansion', text: 'Buying after expansion (high of day, high of everything) or selling after expansion lower.' },
    { id: 'fade', text: 'Fading an expansion (catching a falling knife).' },
    { id: 'deep', text: 'A deep retracement in what should be expansion.' },
    { id: 'seek', text: "Consolidation or seek and destroy. Don't drop below the 4H hunting 15m SMT fills." },
    { id: 'wick', text: 'A large wick on the daily or weekly, and the entry is beyond the open (buying above or selling below the 18:00 or weekly open).' },
    { id: 'already-taken', text: 'The intraday high or low is already taken. The daily already had its expansion.' },
    { id: 'smt-bias', text: "Bias taken from an SMT ('there is an SMT so we are going down')." },
    { id: 'two-stage', text: "A two-stage without a strength switch, or 'two stages' that are really one SMT." },
    { id: 'inversed', text: 'An inversed FVG followed by consolidation or no follow-through.' },
    { id: 'eq-no-follow', text: 'Displacement through equilibrium but no follow-through. Price is not actually expanding.' },
    { id: 'invalidated', text: 'The range is invalidated (equilibrium broken with an FVG, or the gap inversed) and the old bias is still held.' },
    { id: 'no-gaps', text: 'No lower-timeframe gaps on entry.' },
    { id: 'no-structure', text: 'Shorting very low, or longing very high, in the range on a 15m gap with no structure.' },
    { id: 'other-side', text: "Overlooking an open relevant swing on the other side (Erik's own invalid gold short)." },
    { id: 'fomo', text: 'Taking a trade just to be in a trade (FOMO, first day back).' },
    { id: 'lagging', text: 'Trading the lagging asset when the leader was available.' },
  ],
  greenFlags: [
    { id: 'objective', text: 'A clear objective at an external, low-resistance draw, or the first FVG after 3+ expansion candles.' },
    { id: 'structure', text: 'Clean higher-timeframe structure, one-sided across all correlated assets.' },
    { id: 'continuation', text: 'Continuation: the high or low is already established by displacement and higher-timeframe gaps, and the trade is toward the draw.' },
    { id: 'lethargic', text: 'A lethargic move into the key level that builds low resistance on the other side, then an immediate sharp reaction.' },
    { id: 'timing', text: 'Entering after a retracement, a reversal, or a swept consolidation. Never after expansion.' },
    { id: 'shallow', text: 'Shallow retracements and respected PDAs (expansion).' },
    { id: 'wick', text: 'A small wick on the daily, weekly, or 4H in your direction, or a large wick but the trade is back to the open.' },
    { id: 'amd', text: 'Profile: open, manipulate, expand (AMD). Delayed protraction with the objective still open.' },
    { id: 'confirm', text: 'A reversal confirmed by two-stage plus a strength switch, or a continuation confirmed by a one-stage SMT fill at the gap.' },
    { id: 'sync', text: 'Asset sync: one asset fails to manipulate, a strength switch, then the lagging one catches up.' },
    { id: 'open', text: 'Aligned with a new higher-timeframe open (for example the 10:00 4H open).' },
    { id: 'amd-reversal', text: 'An AMD reversal with engineered liquidity swept and an immediate reaction.' },
    { id: 'csd', text: 'A meaningful CSD, a propulsion block, and lower-timeframe gaps.' },
    { id: 'closest', text: 'Trading the asset closest to its draw.' },
    { id: 'eq', text: 'Equilibrium of the range invalidated with a higher-timeframe FVG toward a close-proximity draw.' },
  ],
  rules: [
    'Objective first, then framework. No objective or no framework means no trade.',
    "A trade is a story you build into: Objective, then Framework, then Filters, then Confirmations, then Entry. Don't skip ahead.",
    'You need two things: a reason for price to go to your draw, and a reason for it not to go the other way first.',
    'Highs and lows are reversals. FVGs are continuations.',
    'If you question whether a swing is relevant, it is probably a failure swing.',
    'Never fade expansion. Trade from consolidation, retracement, or reversal.',
    'A large wick means you only trade back to the open.',
    'SMTs confirm bias. They never create it.',
    'Equilibrium rule: if price displaces through equilibrium of the range with an FVG and the other side is a close-proximity draw, the other side is now more probable.',
  ],
  probabilities: 'Trading is a probability game. A perfect setup can still lose, and a terrible one can still win. Judge yourself over 100 to 200 trades, not the last 3. Don\'t grade B, C, or D. Just ask: is it valid and worth a shot, or a skip? The fewer checklist items present, the lower the probability.',
};

function itemsOf(step) {
  if (!step) return [];
  if (Array.isArray(step.items)) return step.items;
  return (step.groups || []).flatMap(g => g.items || []);
}
function itemKey(stepId, itemId) { return stepId + ':' + itemId; }
function stepComplete(step, checks) {
  const on = checks || {};
  return itemsOf(step).every(item => on[itemKey(step.id, item.id)] === true);
}
function stepOpen(index, checks) {
  const steps = eriksChecklist.steps;
  for (let i = 0; i < index; i++) if (!stepComplete(steps[i], checks)) return false;
  return true;
}
function checklistVerdict(checks) {
  const steps = eriksChecklist.steps;
  const done = steps.map(step => stepComplete(step, checks));
  if (!done[0] || !done[1]) return 'SKIP';
  return done.every(Boolean) ? 'A+' : 'Worth a shot';
}
function redFlagOn(red) {
  return Object.keys(red || {}).some(k => red[k] === true);
}

const eriksChecklistApi = {
  ERIK_VERDICTS,
  checklist: eriksChecklist,
  itemsOf,
  itemKey,
  stepComplete,
  stepOpen,
  verdict: checklistVerdict,
  redFlagOn,
};
if (typeof module !== 'undefined' && module.exports) module.exports = eriksChecklistApi;
if (typeof window !== 'undefined') window.eriksChecklistApi = eriksChecklistApi;

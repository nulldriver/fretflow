import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MORNING_ROUTINE,
  compileRoutineSegments,
  estimateRoutineDurationSec,
  generateDefaultStepTitle,
  sanitizeRoutine,
  type PatternCategory,
  type PracticeRoutine,
} from './patterns';

const SCALE_INTERVALS: Record<Exclude<PatternCategory, 'spider'>, readonly number[]> = {
  'major-caged': [0, 2, 4, 5, 7, 9, 11],
  'major-3nps': [0, 2, 4, 5, 7, 9, 11],
  'minor-pentatonic': [0, 3, 5, 7, 10],
  'major-pentatonic': [0, 2, 4, 7, 9],
  'natural-minor': [0, 2, 3, 5, 7, 8, 10],
};

describe('patterns engine', () => {
  it('ships the built-in Morning Warmup routine with exact tempo rounds and steps', () => {
    expect(DEFAULT_MORNING_ROUTINE.id).toBe('morning-warmup');
    expect(DEFAULT_MORNING_ROUTINE.name).toBe('Morning Warmup');
    expect(DEFAULT_MORNING_ROUTINE.isBuiltIn).toBe(true);
    expect(DEFAULT_MORNING_ROUTINE.tempoLevels).toEqual([110, 176, 220]);
    expect(DEFAULT_MORNING_ROUTINE.steps).toHaveLength(4);
    expect(DEFAULT_MORNING_ROUTINE.steps[0].category).toBe('spider');
    expect(DEFAULT_MORNING_ROUTINE.steps[0].fingerPattern).toEqual([1, 4, 2, 3]);
    expect(DEFAULT_MORNING_ROUTINE.steps[0].direction).toBe('asc-desc');
    expect(DEFAULT_MORNING_ROUTINE.steps[1].roots).toEqual([7, 9, 11, 0, 2, 4]);
    expect(DEFAULT_MORNING_ROUTINE.steps[2].category).toBe('minor-pentatonic');
    expect(DEFAULT_MORNING_ROUTINE.steps[3].category).toBe('major-3nps');
    expect(DEFAULT_MORNING_ROUTINE.steps[3].roots).toEqual([0]);
  });

  it('compiles C Major (Ionian) 3NPS starting on fret 8 with all 7 natural notes', () => {
    const routine: PracticeRoutine = {
      id: 'c-ionian-test',
      name: 'C Ionian Test',
      tempoLevels: [120],
      steps: [
        {
          id: 'step-1',
          title: 'C Major 3NPS',
          category: 'major-3nps',
          roots: [0],
          direction: 'asc',
          repeats: 1,
        },
      ],
    };

    const [segment] = compileRoutineSegments(routine);
    expect(segment.keyLabel).toBe('C Major (Ionian) 3NPS');
    expect(segment.sequence).toHaveLength(18);
    expect(segment.minFret).toBe(8);
    expect(segment.maxFret).toBe(13);

    const coords = segment.sequence.map((n) => [n.stringNumber, n.fret]);
    expect(coords).toEqual([
      [6, 8],
      [6, 10],
      [6, 12],
      [5, 8],
      [5, 10],
      [5, 12],
      [4, 9],
      [4, 10],
      [4, 12],
      [3, 9],
      [3, 10],
      [3, 12],
      [2, 10],
      [2, 12],
      [2, 13],
      [1, 10],
      [1, 12],
      [1, 13],
    ]);

    for (const note of segment.sequence) {
      expect(note.isNatural).toBe(true);
      expect(note.isRoot).toBe(note.pc === 0);
    }

    for (let i = 1; i < segment.sequence.length; i++) {
      expect(segment.sequence[i].midi).toBeGreaterThan(segment.sequence[i - 1].midi);
    }
  });

  it('generates mathematically valid ascending scales across all 5 categories and 12 pitch classes', () => {
    const categories = Object.keys(SCALE_INTERVALS) as Array<Exclude<PatternCategory, 'spider'>>;

    for (const category of categories) {
      const allowedIntervals = new Set(SCALE_INTERVALS[category]);
      for (let root = 0; root < 12; root++) {
        const routine: PracticeRoutine = {
          id: `${category}-${root}`,
          name: 'Test',
          tempoLevels: [100],
          steps: [
            {
              id: 's1',
              title: 'Scale',
              category,
              roots: [root],
              direction: 'asc',
              repeats: 1,
            },
          ],
        };

        const [seg] = compileRoutineSegments(routine);
        expect(seg.sequence.length).toBeGreaterThan(0);

        for (let i = 0; i < seg.sequence.length; i++) {
          const note = seg.sequence[i];
          expect(note.fret).toBeGreaterThanOrEqual(0);
          const interval = (note.pc - root + 12) % 12;
          expect(allowedIntervals.has(interval)).toBe(true);
          expect(note.isRoot).toBe(note.pc === root);
          if (i > 0) {
            expect(note.midi).toBeGreaterThan(seg.sequence[i - 1].midi);
          }
        }
      }
    }
  });

  it('compiles spider warmups accurately for 1-4-2-3 and 1-3-2-4 across directions', () => {
    const makeSpider = (pattern: number[], direction: 'asc' | 'desc' | 'asc-desc') =>
      compileRoutineSegments({
        id: 'sp',
        name: 'Spider',
        tempoLevels: [110],
        steps: [
          {
            id: 's1',
            title: 'Warmup',
            category: 'spider',
            roots: [],
            fingerPattern: pattern,
            startFret: 1,
            direction,
            repeats: 1,
          },
        ],
      })[0];

    const asc1423 = makeSpider([1, 4, 2, 3], 'asc');
    expect(asc1423.sequence).toHaveLength(24);
    expect(asc1423.sequence.slice(0, 4).map((n) => [n.stringNumber, n.fret])).toEqual([
      [6, 1],
      [6, 4],
      [6, 2],
      [6, 3],
    ]);
    expect(asc1423.sequence.slice(20, 24).map((n) => [n.stringNumber, n.fret])).toEqual([
      [1, 1],
      [1, 4],
      [1, 2],
      [1, 3],
    ]);

    const desc1324 = makeSpider([1, 3, 2, 4], 'desc');
    expect(desc1324.sequence).toHaveLength(24);
    expect(desc1324.sequence.slice(0, 4).map((n) => [n.stringNumber, n.fret])).toEqual([
      [1, 1],
      [1, 3],
      [1, 2],
      [1, 4],
    ]);

    const both = makeSpider([1, 4, 2, 3], 'asc-desc');
    expect(both.sequence).toHaveLength(48);
  });

  it('expands multi-key sequences, omits duplicate turnaround on asc-desc, and handles repeats', () => {
    const routine: PracticeRoutine = {
      id: 'multi',
      name: 'Multi',
      tempoLevels: [100],
      steps: [
        {
          id: 'maj',
          title: 'Major Scales (G → E)',
          category: 'major-caged',
          roots: [7, 9, 11, 0, 2, 4],
          direction: 'asc-desc',
          repeats: 2,
        },
      ],
    };

    const segments = compileRoutineSegments(routine);
    expect(segments).toHaveLength(6);
    expect(segments.map((s) => s.keyLabel)).toEqual([
      'G Major',
      'A Major',
      'B Major',
      'C Major',
      'D Major',
      'E Major',
    ]);
    // E Major uses fret 12 root (no negative frets) -> frets 11..14
    expect(segments[5].minFret).toBe(11);
    expect(segments[5].maxFret).toBe(14);
    // 15 notes ascending -> asc-desc is 29 notes -> repeats 2 = 58 notes
    expect(segments[0].sequence).toHaveLength(58);
  });

  it('estimates duration, builds default titles, and sanitizes corrupt routines', () => {
    expect(estimateRoutineDurationSec(DEFAULT_MORNING_ROUTINE)).toBeGreaterThan(60);
    expect(generateDefaultStepTitle('spider', [], [1, 3, 2, 4])).toBe(
      'Loosen Up Fingers (1-3-2-4)',
    );
    expect(generateDefaultStepTitle('major-3nps', [0])).toBe('C Major (C Ionian) 3NPS');
    expect(sanitizeRoutine(null)).toBeNull();
    expect(sanitizeRoutine({ id: 'x', name: 'Bad', tempoLevels: [], steps: [] })).toBeNull();

    const cleaned = sanitizeRoutine({
      id: 'ok',
      name: 'Clamped',
      tempoLevels: [10, 500],
      steps: [
        {
          id: 's',
          title: '',
          category: 'spider',
          fingerPattern: [1, 3, 2, 4],
          startFret: 99,
          direction: 'invalid',
          repeats: 0,
        },
      ],
    });
    expect(cleaned?.tempoLevels).toEqual([40, 220]);
    expect(cleaned?.steps[0].startFret).toBe(9);
    expect(cleaned?.steps[0].direction).toBe('asc-desc');
    expect(cleaned?.steps[0].repeats).toBe(1);
    expect(cleaned?.steps[0].playbackOrder).toBeUndefined();
    expect(cleaned?.steps[0].sequencePattern).toBeUndefined();
  });

  it('compiles sequenced scale orders (3s, 4s, thirds) across asc, desc, and asc-desc', () => {
    const makeMinorPent = (
      direction: 'asc' | 'desc' | 'asc-desc',
      playbackOrder: 'linear' | 'sequenced',
      sequencePattern?: 'groups-of-3' | 'groups-of-4' | 'thirds',
    ) =>
      compileRoutineSegments({
        id: 'seq-test',
        name: 'Sequence Test',
        tempoLevels: [120],
        steps: [
          {
            id: 'pent',
            title: 'A Minor Pentatonic',
            category: 'minor-pentatonic',
            roots: [9],
            direction,
            playbackOrder,
            sequencePattern,
            repeats: 1,
          },
        ],
      })[0];

    const linearAsc = makeMinorPent('asc', 'linear');
    const n = linearAsc.sequence.length; // 12 notes
    expect(n).toBe(12);
    expect(linearAsc.playbackOrder).toBe('linear');
    expect(linearAsc.sequencePattern).toBeUndefined();

    // 3s ascending: (12 - 2) * 3 = 30 notes -> [0,1,2, 1,2,3, ...]
    const threesAsc = makeMinorPent('asc', 'sequenced', 'groups-of-3');
    expect(threesAsc.playbackOrder).toBe('sequenced');
    expect(threesAsc.sequencePattern).toBe('groups-of-3');
    expect(threesAsc.sequence).toHaveLength((n - 2) * 3);
    expect(threesAsc.sequence.slice(0, 6).map((x) => [x.stringNumber, x.fret])).toEqual(
      [0, 1, 2, 1, 2, 3].map((idx) => [
        linearAsc.sequence[idx].stringNumber,
        linearAsc.sequence[idx].fret,
      ]),
    );

    // 4s descending: (12 - 3) * 4 = 36 notes -> starts from top notes reversed
    const linearDesc = [...linearAsc.sequence].reverse();
    const foursDesc = makeMinorPent('desc', 'sequenced', 'groups-of-4');
    expect(foursDesc.sequence).toHaveLength((n - 3) * 4);
    expect(foursDesc.sequence.slice(0, 8).map((x) => [x.stringNumber, x.fret])).toEqual(
      [0, 1, 2, 3, 1, 2, 3, 4].map((idx) => [linearDesc[idx].stringNumber, linearDesc[idx].fret]),
    );

    // Thirds asc-desc: (12 - 2) * 2 * 2 = 40 notes
    const thirdsBoth = makeMinorPent('asc-desc', 'sequenced', 'thirds');
    expect(thirdsBoth.sequence).toHaveLength((n - 2) * 2 * 2);
    expect(thirdsBoth.sequence.slice(0, 6).map((x) => [x.stringNumber, x.fret])).toEqual(
      [0, 2, 1, 3, 2, 4].map((idx) => [
        linearAsc.sequence[idx].stringNumber,
        linearAsc.sequence[idx].fret,
      ]),
    );
    expect(thirdsBoth.sequence.slice(20, 24).map((x) => [x.stringNumber, x.fret])).toEqual(
      [0, 2, 1, 3].map((idx) => [linearDesc[idx].stringNumber, linearDesc[idx].fret]),
    );
  });

  it('sanitizes playbackOrder and sequencePattern safely for scale and spider steps', () => {
    const cleaned = sanitizeRoutine({
      id: 'seq-sanitize',
      name: 'Sanitize Seq',
      tempoLevels: [120],
      steps: [
        {
          id: 'spider-step',
          title: 'Spider',
          category: 'spider',
          playbackOrder: 'sequenced',
          sequencePattern: 'thirds',
          direction: 'asc-desc',
          repeats: 1,
        },
        {
          id: 'scale-default',
          title: 'Scale Default',
          category: 'major-caged',
          roots: [7],
          direction: 'asc',
          repeats: 1,
        },
        {
          id: 'scale-invalid-pattern',
          title: 'Scale Fallback',
          category: 'major-3nps',
          roots: [0],
          playbackOrder: 'sequenced',
          sequencePattern: 'sevenths',
          direction: 'asc',
          repeats: 1,
        },
        {
          id: 'scale-valid',
          title: 'Scale Valid',
          category: 'minor-pentatonic',
          roots: [9],
          playbackOrder: 'sequenced',
          sequencePattern: 'thirds',
          direction: 'asc-desc',
          repeats: 1,
        },
      ],
    });

    expect(cleaned?.steps[0].playbackOrder).toBeUndefined();
    expect(cleaned?.steps[0].sequencePattern).toBeUndefined();
    expect(cleaned?.steps[1].playbackOrder).toBe('linear');
    expect(cleaned?.steps[1].sequencePattern).toBeUndefined();
    expect(cleaned?.steps[2].playbackOrder).toBe('sequenced');
    expect(cleaned?.steps[2].sequencePattern).toBe('groups-of-3');
    expect(cleaned?.steps[3].playbackOrder).toBe('sequenced');
    expect(cleaned?.steps[3].sequencePattern).toBe('thirds');
  });
});

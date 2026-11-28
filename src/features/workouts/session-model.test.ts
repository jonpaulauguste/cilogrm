import { describe, expect, it } from "vitest";

import {
  addSet,
  moveBlock,
  parseRpe,
  shapeOf,
  tick,
  toSnapshot,
  type ExerciseBlock,
} from "./session-model";

const block = (
  key: string,
  sets: [string, string][],
  over: Partial<ExerciseBlock> = {},
): ExerciseBlock => ({
  key,
  exercise_id: `00000000-0000-4000-8000-00000000000${key}`,
  name: key,
  bodyweight: false,
  previous: [],
  targetReps: 8,
  sets: sets.map(([weight, reps], i) => ({
    id: `${key}-${i}`,
    weight,
    reps,
    rpe: "",
    done: false,
  })),
  ...over,
});

describe("toSnapshot", () => {
  it("numbers positions and sets from array order, converting to kg", () => {
    const { sets, invalid } = toSnapshot(
      [
        block("1", [["100", "5"]]),
        block("2", [
          ["", "10"],
          ["", "8"],
        ]),
      ],
      "lb",
    );
    expect(invalid.size).toBe(0);
    expect(sets.map((s) => [s.position, s.set_number])).toEqual([
      [0, 1],
      [1, 1],
      [1, 2],
    ]);
    expect(sets[0].weight_kg).toBe(45.36);
    expect(sets[1].weight_kg).toBeNull();
  });

  it("leaves out rows that can't be saved, with the reason", () => {
    const b = block("1", [
      ["1200", "5"],
      ["80", "5"],
    ]);
    b.sets[1].rpe = "7.3";
    const { sets, invalid } = toSnapshot([b], "kg");
    expect(sets).toHaveLength(0);
    expect(invalid.get("1-0")).toBe("Weights go up to 1000 kg.");
    expect(invalid.get("1-1")).toBe("RPE is 6 to 10, in halves.");
  });

  it("reorders by moving blocks", () => {
    const moved = moveBlock([block("1", [["1", "1"]]), block("2", [["2", "2"]])], 1, -1);
    expect(toSnapshot(moved, "kg").sets.map((s) => s.exercise_id.at(-1))).toEqual(["2", "1"]);
    expect(moveBlock(moved, 0, -1)).toBe(moved);
  });
});

describe("set editing", () => {
  it("adds a set copying the last one, up to 20", () => {
    const b = addSet(block("1", [["60", "8"]]), "new");
    expect(b.sets.at(-1)).toEqual({ id: "new", weight: "60", reps: "8", rpe: "", done: false });
    const full = block(
      "1",
      Array.from({ length: 20 }, () => ["1", "1"] as [string, string]),
    );
    expect(addSet(full, "x")).toBe(full);
  });

  it("ticking carries the weight into later empty sets only", () => {
    const b = tick(
      block("1", [
        ["60", "8"],
        ["", "8"],
        ["70", "8"],
      ]),
      0,
      true,
    );
    expect(b.sets.map((s) => [s.weight, s.done])).toEqual([
      ["60", true],
      ["60", false],
      ["70", false],
    ]);
  });

  it("parses RPE in half steps from 6 to 10", () => {
    expect(parseRpe("")).toBeNull();
    expect(parseRpe("8.5")).toBe(8.5);
    expect(parseRpe("5")).toBeUndefined();
    expect(parseRpe("8.2")).toBeUndefined();
  });

  it("describes the routine shape: exercises, order and set counts", () => {
    const a = [block("1", [["1", "1"]]), block("2", [["1", "1"]])];
    expect(shapeOf(a)).not.toBe(shapeOf(moveBlock(a, 0, 1)));
    expect(shapeOf(a)).not.toBe(shapeOf([addSet(a[0], "x"), a[1]]));
  });
});

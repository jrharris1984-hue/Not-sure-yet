import { sortCharacters } from "./characterLibrary";

const characters = [
  { id: "older", name: "Zara", favorite: false, updated_at: "2026-01-01T00:00:00Z" },
  { id: "newer", name: "Maya 2", favorite: true, updated_at: "2026-02-01T00:00:00Z" },
  { id: "middle", name: "Maya 10", favorite: false, updated_at: "2026-01-15T00:00:00Z" },
];

test("character roster defaults to most recently updated", () => {
  expect(sortCharacters(characters).map((character) => character.id)).toEqual(["newer", "middle", "older"]);
});

test("character roster can sort names naturally", () => {
  expect(sortCharacters(characters, "name").map((character) => character.name)).toEqual(["Maya 2", "Maya 10", "Zara"]);
});

test("favorite sort keeps favorites first and does not mutate the input", () => {
  expect(sortCharacters(characters, "favorite").map((character) => character.id)).toEqual(["newer", "middle", "older"]);
  expect(characters.map((character) => character.id)).toEqual(["older", "newer", "middle"]);
});

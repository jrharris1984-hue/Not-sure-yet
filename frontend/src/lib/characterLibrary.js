const characterTimestamp = (character) => {
  for (const key of ["updated_at", "created_at", "updatedAt", "createdAt"]) {
    const value = character?.[key];
    if (value === undefined || value === null || value === "") continue;
    const parsed = typeof value === "number" ? value : Date.parse(String(value));
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
};

const characterName = (character) => String(character?.name || "Untitled").trim().toLocaleLowerCase();

export function sortCharacters(characters, sortBy = "updated") {
  const rows = Array.isArray(characters) ? [...characters] : [];
  return rows.sort((left, right) => {
    if (sortBy === "name") {
      return characterName(left).localeCompare(characterName(right), undefined, { numeric: true, sensitivity: "base" })
        || characterTimestamp(right) - characterTimestamp(left);
    }
    if (sortBy === "favorite") {
      return Number(Boolean(right?.favorite)) - Number(Boolean(left?.favorite))
        || characterTimestamp(right) - characterTimestamp(left)
        || characterName(left).localeCompare(characterName(right), undefined, { numeric: true, sensitivity: "base" });
    }
    return characterTimestamp(right) - characterTimestamp(left)
      || characterName(left).localeCompare(characterName(right), undefined, { numeric: true, sensitivity: "base" });
  });
}

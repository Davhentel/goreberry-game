/** Hungarian search keys: preserve original display text/IDs, ignore accents and case. */
export const searchKey = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLocaleLowerCase('hu')
    .trim()

export const matchesSearch = (name: string, query: string) => searchKey(name).includes(searchKey(query))

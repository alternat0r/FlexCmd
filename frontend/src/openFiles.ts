// Opening several files at once, and when to say a word first. No DOM code, so
// it can be tested alone.

export const LARGE_FILE = 10 * 1024 * 1024; // an editor may struggle past this
export const MANY_FILES = 8; // that many windows are a lot to land on the screen
export const MOST_FILES = 50; // no more are gathered

export const MOST_TO_COMPARE = 3; // side by side
export const SLOW_TO_COMPARE = 512 * 1024; // drawn line by line, so a big one is slow

// comparison says what to ask before files are shown side by side, or '' if
// nothing. A file too large for it is not asked about: it is refused.
export function comparison(names: string[], sizes: number[]): string {
    const big = names.filter((_, at) => sizes[at] > SLOW_TO_COMPARE);
    return big.length ? `${big.join(', ')} ${big.length === 1 ? 'is' : 'are'} large, and comparing may be slow. Compare anyway?` : '';
}

export const fileSize = (bytes: number) =>
    bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB`
        : bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB`
            : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// warning says what to ask before these are opened, or '' if they need no
// asking. sizes holds each file's size in bytes, or -1 for a folder.
export function warning(names: string[], sizes: number[]): string {
    const large = names.map((name, at) => ({name, size: sizes[at]})).filter(file => file.size > LARGE_FILE);
    const parts: string[] = [];
    if (names.length >= MANY_FILES) parts.push(`This opens ${names.length} items at once.`);
    if (large.length === 1) parts.push(`${large[0].name} is ${fileSize(large[0].size)}, which may be slow to open or freeze an editor.`);
    else if (large.length > 1) {
        const biggest = Math.max(...large.map(file => file.size));
        parts.push(`${large.length} of them are large (up to ${fileSize(biggest)}) and may be slow to open.`);
    }
    return parts.length ? `${parts.join(' ')} Open anyway?` : '';
}

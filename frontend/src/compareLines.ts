// Lines of two or three files, set side by side so that what they share lines
// up. No DOM code, so it can be tested alone.

export type Row = (string | undefined)[]; // a line of each file, or undefined where it has none

type Op = {kind: 'same' | 'gone' | 'new'; at: number}; // "gone" is a line of the first only; at counts in the one it is from

const MOST_CELLS = 25_000_000; // past this the middle is not worked out line by line

// changes says how to get from a to b.
function changes(a: string[], b: string[]): Op[] {
    let start = 0;
    while (start < a.length && start < b.length && a[start] === b[start]) start++;
    let endA = a.length, endB = b.length;
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
        endA--;
        endB--;
    }
    const ops: Op[] = [];
    for (let i = 0; i < start; i++) ops.push({kind: 'same', at: i});
    const n = endA - start, m = endB - start;
    if (n * m > MOST_CELLS) {
        // Too much to match up: the middle is taken as replaced.
        for (let i = start; i < endA; i++) ops.push({kind: 'gone', at: i});
        for (let j = start; j < endB; j++) ops.push({kind: 'new', at: j});
    } else {
        // The longest run of lines in common, worked out from the ends.
        const table = Array.from({length: n + 1}, () => new Uint32Array(m + 1));
        for (let i = n - 1; i >= 0; i--) {
            for (let j = m - 1; j >= 0; j--) {
                table[i][j] = a[start + i] === b[start + j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
            }
        }
        let i = 0, j = 0;
        while (i < n || j < m) {
            if (i < n && j < m && a[start + i] === b[start + j]) {
                ops.push({kind: 'same', at: start + j});
                i++;
                j++;
            } else if (j < m && (i === n || table[i][j + 1] >= table[i + 1][j])) {
                ops.push({kind: 'new', at: start + j++});
            } else {
                ops.push({kind: 'gone', at: start + i++});
            }
        }
    }
    for (let i = 0; i < a.length - endA; i++) ops.push({kind: 'same', at: endB + i});
    return ops;
}

// align sets the files in rows, each against the first. A line that one has and
// the first lacks gets a row of its own, beside blanks.
export function align(files: string[][]): Row[] {
    const [base, ...others] = files;
    const plans = others.map(other => changes(base, other));
    const next = plans.map(() => 0);
    const rows: Row[] = [];
    const insertions = () => {
        for (;;) {
            const row: Row = [undefined, ...others.map(() => undefined)];
            let any = false;
            plans.forEach((plan, k) => {
                const op = plan[next[k]];
                if (op?.kind === 'new') {
                    row[k + 1] = others[k][op.at];
                    next[k]++;
                    any = true;
                }
            });
            if (!any) return;
            rows.push(row);
        }
    };
    for (let i = 0; i < base.length; i++) {
        insertions();
        const row: Row = [base[i], ...others.map(() => undefined)];
        plans.forEach((plan, k) => {
            const op = plan[next[k]++];
            if (op?.kind === 'same') row[k + 1] = others[k][op.at];
        });
        rows.push(row);
    }
    insertions();
    return rows;
}

// differs says whether a row has lines that are not all the same.
export const differs = (row: Row) => row.some(cell => cell !== row[0]);

export function splitLines(text: string): string[] {
    const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
    if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
    return lines;
}

export type GeneratedItem = { w: string; q: string };

export type Arrangement = {
	s: number;
	data: {
		w: string;
		q: string;
		direction: number;
		column: number;
		row: number;
	}[];
};

/**
 * 1. доступный размер 30 x 30 то есть s = 30
 * 2. каждое слово пересекается как минимум с 1 другим словом
 * 3. у любой пары слов не более одной общей клетки
 *
 * Раскладка: direction 0 — горизонтально, 1 — вертикально;
 * row/column — позиция первой буквы слова, индексация с 0.
 * При невозможной раскладке функция пишет ошибку в консоль и бросает Error.
 */

const SIZE = 30;
const SEARCH_BUDGET = 200_000;

type Word = {
	w: string;
	q: string;
	letters: string[];
};

type Placement = {
	index: number;
	direction: number;
	row: number;
	column: number;
};

type Candidate = {
	direction: number;
	row: number;
	column: number;
	crossings: number;
};

export function logGenerated(items: GeneratedItem[]): Arrangement {
	try {
		const arrangement = arrange(items);
		console.log(arrangement);
		return arrangement;
	} catch (error) {
		console.error(error);
		throw error;
	}
}

function arrange(items: GeneratedItem[]): Arrangement {
	if (items.length === 0) return { s: SIZE, data: [] };

	const words: Word[] = items.map((item) => {
		const w = item.w.trim();
		const letters = [...w.toUpperCase()];
		if (letters.length === 0) throw new Error('Пустое слово не может быть размещено в кроссворде');
		if (letters.some((letter) => /\s/u.test(letter))) {
			throw new Error(`Слово "${w}" содержит пробел и не может быть размещено в кроссворде`);
		}
		if (letters.length > SIZE) {
			throw new Error(`Слово "${w}" длиной ${letters.length} не помещается в поле ${SIZE}x${SIZE}`);
		}
		return { w, q: item.q, letters };
	});

	if (words.length === 1) {
		throw new Error(
			`Невозможно разместить кроссворд: слово "${words[0].w}" не пересекается ни с одним другим словом`
		);
	}

	// Пересечение требует общей буквы, поэтому граф слов по общим буквам обязан быть связным.
	const letterSets = words.map((word) => new Set(word.letters));
	const reachable = new Set<number>([0]);
	const queue = [0];
	while (queue.length > 0) {
		const current = queue.pop() as number;
		words.forEach((_, index) => {
			if (reachable.has(index)) return;
			if ([...letterSets[index]].some((letter) => letterSets[current].has(letter))) {
				reachable.add(index);
				queue.push(index);
			}
		});
	}
	if (reachable.size !== words.length) {
		const isolated = words.find((_, index) => !reachable.has(index)) as Word;
		throw new Error(
			`Невозможно разместить кроссворд: слово "${isolated.w}" не имеет общих букв с остальными словами`
		);
	}

	const grid: (string | null)[][] = Array.from({ length: SIZE }, () =>
		Array<string | null>(SIZE).fill(null)
	);
	const horizontalMask: boolean[][] = Array.from({ length: SIZE }, () =>
		Array<boolean>(SIZE).fill(false)
	);
	const verticalMask: boolean[][] = Array.from({ length: SIZE }, () =>
		Array<boolean>(SIZE).fill(false)
	);
	const horizontalOwner: number[][] = Array.from({ length: SIZE }, () =>
		Array<number>(SIZE).fill(-1)
	);
	const verticalOwner: number[][] = Array.from({ length: SIZE }, () =>
		Array<number>(SIZE).fill(-1)
	);
	const placements = new Map<number, Placement>();

	const cellAt = (row: number, column: number, index: number, direction: number) => ({
		row: row + (direction === 1 ? index : 0),
		column: column + (direction === 0 ? index : 0)
	});

	// Возвращает число пересечений, если слово можно поставить, иначе null.
	function crossingsAt(word: Word, candidate: Candidate): number | null {
		const { direction, row, column } = candidate;
		const dr = direction === 1 ? 1 : 0;
		const dc = direction === 0 ? 1 : 0;
		const length = word.letters.length;

		let crossings = 0;
		const intersections = new Map<number, number>();
		for (let i = 0; i < length; i++) {
			const r = row + dr * i;
			const c = column + dc * i;
			if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) return null;

			const existing = grid[r][c];
			if (existing !== null && existing !== word.letters[i]) return null;

			const ownMask = direction === 0 ? horizontalMask[r][c] : verticalMask[r][c];
			if (ownMask) return null;

			const crossingMask = direction === 0 ? verticalMask[r][c] : horizontalMask[r][c];
			if (crossingMask) {
				crossings++;
				// Ограничение 3: с каждым уже стоящим словом — не более одной общей клетки.
				const crossingOwner = direction === 0 ? verticalOwner[r][c] : horizontalOwner[r][c];
				const shared = (intersections.get(crossingOwner) ?? 0) + 1;
				if (shared > 1) return null;
				intersections.set(crossingOwner, shared);
			}
		}
		return crossings;
	}

	function place(index: number, candidate: Candidate) {
		const word = words[index];
		word.letters.forEach((letter, i) => {
			const { row, column } = cellAt(candidate.row, candidate.column, i, candidate.direction);
			grid[row][column] = letter;
			if (candidate.direction === 0) {
				horizontalMask[row][column] = true;
				horizontalOwner[row][column] = index;
			} else {
				verticalMask[row][column] = true;
				verticalOwner[row][column] = index;
			}
		});
		placements.set(index, {
			index,
			direction: candidate.direction,
			row: candidate.row,
			column: candidate.column
		});
	}

	function remove(index: number) {
		const placement = placements.get(index) as Placement;
		words[index].letters.forEach((_, i) => {
			const { row, column } = cellAt(
				placement.row,
				placement.column,
				i,
				placement.direction
			);
			if (placement.direction === 0) {
				horizontalMask[row][column] = false;
				horizontalOwner[row][column] = -1;
			} else {
				verticalMask[row][column] = false;
				verticalOwner[row][column] = -1;
			}
			if (!horizontalMask[row][column] && !verticalMask[row][column]) grid[row][column] = null;
		});
		placements.delete(index);
	}

	function candidatesFor(index: number): Candidate[] {
		const word = words[index];
		const byKey = new Map<string, Candidate>();

		for (const placed of placements.values()) {
			const placedWord = words[placed.index];
			const direction = 1 - placed.direction;
			word.letters.forEach((letter, i) => {
				placedWord.letters.forEach((placedLetter, j) => {
					if (letter !== placedLetter) return;
					const cross = cellAt(placed.row, placed.column, j, placed.direction);
					const start =
						direction === 0
							? { row: cross.row, column: cross.column - i }
							: { row: cross.row - i, column: cross.column };
					const key = `${direction},${start.row},${start.column}`;
					if (byKey.has(key)) return;
					const crossings = crossingsAt(word, { ...start, direction, crossings: 0 });
					if (crossings === null || crossings === 0) return;
					byKey.set(key, { ...start, direction, crossings });
				});
			});
		}

		const middle = (placement: Candidate) => {
			const length = word.letters.length;
			return {
				row: placement.row + (placement.direction === 1 ? (length - 1) / 2 : 0),
				column: placement.column + (placement.direction === 0 ? (length - 1) / 2 : 0)
			};
		};
		return [...byKey.values()].sort((a, b) => {
			if (b.crossings !== a.crossings) return b.crossings - a.crossings;
			const ma = middle(a);
			const mb = middle(b);
			const distanceA = Math.abs(ma.row - SIZE / 2) + Math.abs(ma.column - SIZE / 2);
			const distanceB = Math.abs(mb.row - SIZE / 2) + Math.abs(mb.column - SIZE / 2);
			if (distanceA !== distanceB) return distanceA - distanceB;
			return a.direction - b.direction || a.row - b.row || a.column - b.column;
		});
	}

	function hasCrossing(placement: Placement): boolean {
		return words[placement.index].letters.some((_, i) => {
			const { row, column } = cellAt(placement.row, placement.column, i, placement.direction);
			return placement.direction === 0 ? verticalMask[row][column] : horizontalMask[row][column];
		});
	}

	let nodes = 0;
	let aborted = false;

	function search(): boolean {
		if (placements.size === words.length) {
			return [...placements.values()].every(hasCrossing);
		}
		if (++nodes > SEARCH_BUDGET) {
			aborted = true;
			return false;
		}

		// Выбираем самое ограниченное из слов, способных пересечься с уже размещёнными;
		// остальные могут подключиться позже через промежуточные слова.
		let chosenIndex = -1;
		let chosenCandidates: Candidate[] | null = null;
		for (let index = 0; index < words.length; index++) {
			if (placements.has(index)) continue;
			const candidates = candidatesFor(index);
			if (candidates.length === 0) continue;
			if (
				chosenCandidates === null ||
				candidates.length < chosenCandidates.length ||
				(candidates.length === chosenCandidates.length &&
					words[index].letters.length > words[chosenIndex].letters.length)
			) {
				chosenIndex = index;
				chosenCandidates = candidates;
			}
		}
		if (chosenCandidates === null) return false;

		for (const candidate of chosenCandidates as Candidate[]) {
			place(chosenIndex, candidate);
			if (search()) return true;
			remove(chosenIndex);
			if (aborted) return false;
		}
		return false;
	}

	const rootIndex = words.reduce(
		(best, word, index) => (word.letters.length > words[best].letters.length ? index : best),
		0
	);

	function attempt(row: number, column: number): boolean {
		nodes = 0;
		aborted = false;
		placements.clear();
		for (let r = 0; r < SIZE; r++) {
			grid[r].fill(null);
			horizontalMask[r].fill(false);
			verticalMask[r].fill(false);
			horizontalOwner[r].fill(-1);
			verticalOwner[r].fill(-1);
		}
		place(rootIndex, { direction: 0, row, column, crossings: 0 });
		return search();
	}

	// Фиксированный центр может отсекать решения, поэтому пробуем несколько стартов корневого слова.
	const rootLength = words[rootIndex].letters.length;
	const centeredColumn = Math.floor((SIZE - rootLength) / 2);
	const middleRow = Math.floor(SIZE / 2);
	const rootPositions = [
		{ row: middleRow, column: centeredColumn },
		{ row: Math.floor(SIZE / 4), column: centeredColumn },
		{ row: Math.floor((3 * SIZE) / 4), column: centeredColumn },
		{ row: 2, column: centeredColumn },
		{ row: SIZE - 3, column: centeredColumn },
		{ row: middleRow, column: 0 },
		{ row: middleRow, column: SIZE - rootLength }
	].filter(
		(position, index, positions) =>
			positions.findIndex(
				(other) => other.row === position.row && other.column === position.column
			) === index
	);

	let placedAll = false;
	let exhausted = false;
	for (const position of rootPositions) {
		if (attempt(position.row, position.column)) {
			placedAll = true;
			break;
		}
		if (!aborted) exhausted = true;
	}

	if (!placedAll) {
		if (!exhausted) {
			throw new Error('Не удалось разместить кроссворд: превышен лимит перебора вариантов');
		}
		throw new Error(
			`Не удалось разместить все слова в кроссворде ${SIZE}x${SIZE} так, чтобы каждое слово пересекалось хотя бы с одним другим`
		);
	}

	return {
		s: SIZE,
		data: words.map((word, index) => {
			const placement = placements.get(index) as Placement;
			return {
				w: word.w,
				q: word.q,
				direction: placement.direction,
				column: placement.column,
				row: placement.row
			};
		})
	};
}

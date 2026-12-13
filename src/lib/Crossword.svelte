<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import type { Arrangement } from '$lib/generate.js';

	interface Props {
		arrangement: Arrangement | null;
		cellSize?: number;
		fillViewport?: boolean;
	}

	let { arrangement, cellSize = 10, fillViewport = false }: Props = $props();

	let vw = $state(typeof window !== 'undefined' ? window.innerWidth : 0);
	let vh = $state(typeof window !== 'undefined' ? window.innerHeight : 0);

	$effect(() => {
		if (!fillViewport) return;
		const update = () => {
			vw = window.innerWidth;
			vh = window.innerHeight;
		};
		update();
		window.addEventListener('resize', update);
		return () => window.removeEventListener('resize', update);
	});

	let size = $derived(arrangement?.s ?? 30);
	let grid = $derived.by<(string | null)[][]>(() => {
		const cells: (string | null)[][] = Array.from({ length: size }, () =>
			Array<string | null>(size).fill(null)
		);
		if (arrangement) {
			for (const word of arrangement.data) {
				[...word.w.toUpperCase()].forEach((letter, i) => {
					const row = word.direction === 1 ? word.row + i : word.row;
					const column = word.direction === 0 ? word.column + i : word.column;
					if (row >= 0 && column >= 0 && row < size && column < size) {
						cells[row][column] = letter;
					}
				});
			}
		}
		return cells;
	});
	let bounds = $derived.by<{
		minRow: number;
		maxRow: number;
		minCol: number;
		maxCol: number;
	} | null>(() => {
		let minRow = Infinity;
		let maxRow = -Infinity;
		let minCol = Infinity;
		let maxCol = -Infinity;
		grid.forEach((row, r) => {
			row.forEach((cell, c) => {
				if (cell !== null && cell !== '') {
					if (r < minRow) minRow = r;
					if (r > maxRow) maxRow = r;
					if (c < minCol) minCol = c;
					if (c > maxCol) maxCol = c;
				}
			});
		});
		return minRow === Infinity ? null : { minRow, maxRow, minCol, maxCol };
	});
	let width = $derived(bounds ? bounds.maxCol - bounds.minCol + 1 : 0);
	let height = $derived(bounds ? bounds.maxRow - bounds.minRow + 1 : 0);
	let croppedGrid = $derived.by<(string | null)[][]>(() => {
		if (!bounds) return [];
		return grid
			.slice(bounds.minRow, bounds.maxRow + 1)
			.map((row) => row.slice(bounds.minCol, bounds.maxCol + 1));
	});
	let side = $derived(Math.max(width, height));
	let squareGrid = $derived.by<(string | null)[][]>(() => {
		if (!bounds) return [];
		const offsetCol = Math.floor((side - width) / 2);
		const offsetRow = Math.floor((side - height) / 2);
		const cells: (string | null)[][] = Array.from({ length: side }, () =>
			Array<string | null>(side).fill(null)
		);
		croppedGrid.forEach((row, r) => {
			row.forEach((cell, c) => {
				cells[offsetRow + r][offsetCol + c] = cell;
			});
		});
		return cells;
	});
	let startCells = $derived.by<Set<string>>(() => {
		if (!bounds || !arrangement) return new SvelteSet<string>();
		const offsetCol = Math.floor((side - width) / 2);
		const offsetRow = Math.floor((side - height) / 2);
		const cells = new SvelteSet<string>();
		for (const word of arrangement.data) {
			cells.add(
				`${word.row - bounds.minRow + offsetRow}-${word.column - bounds.minCol + offsetCol}`
			);
		}
		return cells;
	});
	let cell = $derived(
		fillViewport && side > 0
			? Math.max(1, Math.floor((Math.min(vw, vh) - 16) / side))
			: cellSize
	);
</script>

{#if bounds}
	<div
		class="grid shrink-0"
		style="width:{side * cell}px;height:{side * cell}px;grid-template-columns:repeat({side},minmax(0,1fr));grid-template-rows:repeat({side},minmax(0,1fr));background-image:radial-gradient(circle at 0 0,color-mix(in srgb,currentColor 20%,transparent) 1px,transparent 1.4px);background-size:{cell}px {cell}px;"
	>
		{#each squareGrid as row, r (r)}
			{#each row as letter, c (`${r}-${c}`)}
				<div
					class="flex items-center justify-center leading-none select-none {startCells.has(
						`${r}-${c}`
					)
						? 'bg-primary/15 font-semibold'
						: 'font-medium'}"
					style="font-size:{cell * 0.7}px"
				>
					{letter ?? ''}
				</div>
			{/each}
		{/each}
	</div>
{/if}

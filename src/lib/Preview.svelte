<script lang="ts">
	import { untrack } from 'svelte';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import X from '@lucide/svelte/icons/x';
	import Link2 from '@lucide/svelte/icons/link-2';
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import waves from '../../pics/wave.webp';
	import bunny from '../../pics/bunny.webp';
	import GuessCells from '$lib/GuessCells.svelte';
	import type { Arrangement } from '$lib/generate.js';

	type Item = Arrangement['data'][number];

	function emptyGuesses(items: Item[]): string[][] {
		return items.map((item) => Array.from({ length: item.w.length }, () => ''));
	}

	function cellKey(item: Item, pos: number): string {
		const row = item.row + (item.direction === 1 ? pos : 0);
		const column = item.column + (item.direction === 0 ? pos : 0);
		return `${row}-${column}`;
	}

	function buildIntersections(items: Item[]): Map<string, { word: number; pos: number }[]> {
		const map = new SvelteMap<string, { word: number; pos: number }[]>();
		items.forEach((item, word) => {
			for (let pos = 0; pos < item.w.length; pos++) {
				const key = cellKey(item, pos);
				const entries = map.get(key) ?? [];
				entries.push({ word, pos });
				map.set(key, entries);
			}
		});
		return map;
	}

	/**
	 * По умолчанию одно слово уже открыто: берём то, что даёт больше всего
	 * подсказок на пересечениях (при равенстве — более короткое).
	 */
	function defaultOpenIndex(items: Item[]): number {
		if (items.length === 0) return -1;
		const counts = items.map(() => 0);
		for (const entries of buildIntersections(items).values()) {
			if (entries.length < 2) continue;
			for (const entry of entries) counts[entry.word] += 1;
		}
		let best = 0;
		for (let i = 1; i < items.length; i++) {
			if (
				counts[i] > counts[best] ||
				(counts[i] === counts[best] && items[i].w.length < items[best].w.length)
			) {
				best = i;
			}
		}
		return best;
	}

	function seedOpenWord(guesses: string[][], items: Item[]): string[][] {
		if (guesses.some((row) => row.some((value) => value !== ''))) return guesses;
		const index = defaultOpenIndex(items);
		if (index < 0) return guesses;
		guesses[index] = [...items[index].w.toUpperCase()];
		return guesses;
	}

	let { arrangement }: { arrangement: Arrangement } = $props();

	let items = $derived<Item[]>(arrangement.data);
	let guesses = $state<string[][]>(
		untrack(() => seedOpenWord(emptyGuesses(arrangement.data), arrangement.data))
	);
	let activeTab = $state<'all' | 'open'>('all');

	let intersections = $derived(buildIntersections(arrangement.data));

	let wordCells = $derived.by(() => {
		const own = items.map((item, i) =>
			Array.from({ length: item.w.length }, (_, p) => guesses[i]?.[p] ?? '')
		);
		const effective = own.map((row) => [...row]);
		const lockedFrom = items.map((item) => Array.from({ length: item.w.length }, () => false));
		const answers = items.map((item) => item.w.toUpperCase());

		let changed = true;
		while (changed) {
			changed = false;
			const completeCorrect = items.map(
				(item, i) =>
					item.w.length > 0 && effective[i].every((value, p) => value === answers[i][p])
			);
			completeCorrect.forEach((isComplete, j) => {
				if (!isComplete) return;
				for (let p = 0; p < items[j].w.length; p++) {
					const entries = intersections.get(cellKey(items[j], p)) ?? [];
					for (const entry of entries) {
						if (entry.word === j) continue;
						const i = entry.word;
						const pos = entry.pos;
						if (own[i][pos] || effective[i][pos]) continue;
						effective[i][pos] = effective[j][p];
						lockedFrom[i][pos] = true;
						changed = true;
					}
				}
			});
		}

		const isCompleteCorrectFinal = items.map(
			(item, i) => item.w.length > 0 && effective[i].every((value, p) => value === answers[i][p])
		);

		return items.map((item, i) =>
			Array.from({ length: item.w.length }, (_, p) => ({
				value: effective[i][p],
				locked: isCompleteCorrectFinal[i] || (lockedFrom[i][p] && !own[i][p])
			}))
		);
	});

	let solvedWords = $derived(
		items.map(
			(item, i) =>
				item.w.length > 0 && (wordCells[i] ?? []).every((cell, p) => cell.value === item.w.toUpperCase()[p])
		)
	);

	let allCount = $derived(items.length);
	let openCount = $derived(items.filter((_, i) => !solvedWords[i]).length);

	// Соседи по пересечениям: слова, у которых общая клетка.
	let neighbours = $derived.by(() => {
		const sets: Set<number>[] = items.map(() => new Set<number>());
		for (const entries of intersections.values()) {
			if (entries.length < 2) continue;
			for (const a of entries) {
				for (const b of entries) {
					if (a.word !== b.word) sets[a.word].add(b.word);
				}
			}
		}
		return sets;
	});

	let linkedWord = $state<number | null>(null);

	let visibleWords = $derived.by(() => {
		const selected = linkedWord;
		if (selected !== null) {
			return items
				.map((_, i) => i)
				.filter((i) => i !== selected && neighbours[selected].has(i));
		}
		return items.map((_, i) => i).filter((i) => activeTab === 'all' || !solvedWords[i]);
	});

	// Позиции букв слова, которые пересекаются со словами из набора others.
	function crossPositions(wordIndex: number, others: Set<number>): Set<number> {
		const positions = new SvelteSet<number>();
		const item = items[wordIndex];
		if (!item) return positions;
		for (let p = 0; p < item.w.length; p++) {
			const entries = intersections.get(cellKey(item, p)) ?? [];
			if (entries.some((entry) => entry.word !== wordIndex && others.has(entry.word))) {
				positions.add(p);
			}
		}
		return positions;
	}

	let cardMarked = $derived.by(() => {
		if (linkedWord === null) return new Set<number>();
		return crossPositions(linkedWord, new Set(visibleWords));
	});

	function rowMarked(wordIndex: number): Set<number> | undefined {
		if (linkedWord === null) return undefined;
		return crossPositions(wordIndex, new Set([linkedWord]));
	}

	let answer = $state('');

	let listEl = $state<HTMLDivElement | null>(null);
	let hiddenAbove = $state(0);
	let hiddenBelow = $state(0);

	// Сколько строк списка скрыто над и под видимой областью.
	function updateHiddenCounts() {
		if (!listEl) return;
		const listRect = listEl.getBoundingClientRect();
		const head = listEl.querySelector<HTMLElement>('[data-list-head]');
		const foot = listEl.querySelector<HTMLElement>('[data-list-foot]');
		const top = head ? head.getBoundingClientRect().bottom : listRect.top;
		const bottom = foot ? foot.getBoundingClientRect().top : listRect.bottom;
		let above = 0;
		let below = 0;
		for (const row of listEl.querySelectorAll<HTMLElement>('[data-word-row]')) {
			const rect = row.getBoundingClientRect();
			if (rect.bottom <= top) above++;
			else if (rect.top >= bottom) below++;
		}
		hiddenAbove = above;
		hiddenBelow = below;
	}

	$effect(() => {
		void visibleWords;
		void linkedWord;
		void activeTab;
		if (!listEl) return;
		const onScroll = () => updateHiddenCounts();
		listEl.addEventListener('scroll', onScroll, { passive: true });
		const observer = new ResizeObserver(updateHiddenCounts);
		observer.observe(listEl);
		const frame = requestAnimationFrame(updateHiddenCounts);
		return () => {
			cancelAnimationFrame(frame);
			listEl?.removeEventListener('scroll', onScroll);
			observer.disconnect();
		};
	});

	function openWord(wordIndex: number) {
		answer = '';
		linkedWord = linkedWord === wordIndex ? null : wordIndex;
	}

	function revealAnswer() {
		if (linkedWord === null) return;
		guesses[linkedWord] = [...items[linkedWord].w.toUpperCase()];
		answer = '';
	}

	// Если введённое слово совпадает с ответом, оно открывается само.
	$effect(() => {
		const index = linkedWord;
		const value = answer.trim().toUpperCase();
		if (index === null || value === '') return;
		const timer = setTimeout(() => {
			if (value !== items[index]?.w.toUpperCase()) return;
			guesses[index] = [...value];
			answer = '';
		}, 500);
		return () => clearTimeout(timer);
	});
</script>

<main class="flex h-full flex-col gap-3 overflow-hidden p-4">
	<div class="flex shrink-0 flex-wrap items-center gap-2">
		{#if linkedWord === null}
			<div class="flex items-center gap-1 rounded-lg border bg-background p-1" role="tablist">
		<button
			type="button"
			role="tab"
			aria-selected={activeTab === 'all'}
			aria-controls="words-list"
			class="rounded-md px-3 py-1.5 text-xs font-medium transition-colors {activeTab === 'all'
				? 'bg-muted text-foreground'
				: 'text-muted-foreground hover:text-foreground'}"
			onclick={() => (activeTab = 'all')}
		>
			все
			<span
				class="ml-1 tabular-nums {activeTab === 'all'
					? 'text-foreground/70'
					: 'text-muted-foreground/70'}">{allCount}</span
			>
		</button>
		<button
			type="button"
			role="tab"
			aria-selected={activeTab === 'open'}
			aria-controls="words-list"
			class="rounded-md px-3 py-1.5 text-xs font-medium transition-colors {activeTab === 'open'
				? 'bg-muted text-foreground'
				: 'text-muted-foreground hover:text-foreground'}"
			onclick={() => (activeTab = 'open')}
		>
			{#if openCount === 0}
				<span class="mx-1 inline-flex items-center gap-0.5">
					{#each [0, 1, 2] as wave, index (wave)}
						<img
							src={waves}
							alt=""
							draggable="false"
							class="wave-bob h-3.5 w-3.5 object-contain [image-rendering:pixelated]"
							style="animation-delay:{index * 0.35}s"
						/>
					{/each}
				</span>
			{:else}
				осталось
				<span
					class="ml-1 tabular-nums {activeTab === 'open'
						? 'text-foreground/70'
						: 'text-muted-foreground/70'}">{openCount}</span
				>
			{/if}
		</button>
			</div>
		{/if}
	</div>

	{#if linkedWord !== null}
		<div class="flex shrink-0 flex-col gap-2 rounded-lg border p-3">
			<div class="flex items-start gap-2">
				<button
					type="button"
					onclick={revealAnswer}
					aria-label="показать ответ"
					title="показать ответ"
					class="mt-0.5 shrink-0 text-muted-foreground/50 hover:text-foreground"
				>
					<CircleQuestionMark class="size-4" />
				</button>
				<p class="min-w-0 flex-1 text-sm text-foreground">{items[linkedWord].q}</p>
				<button
					type="button"
					onclick={() => (linkedWord = null)}
					aria-label="закрыть карточку слова"
					title="закрыть"
					class="shrink-0 text-muted-foreground/50 hover:text-foreground"
				>
					<X class="size-4" />
				</button>
			</div>
			<div class="min-w-0 overflow-hidden">
				<GuessCells
					cells={wordCells[linkedWord] ?? []}
					solved={solvedWords[linkedWord]}
					marked={cardMarked}
					showBunny
				/>
			</div>
			{#if !solvedWords[linkedWord]}
				<input
					bind:value={answer}
					type="text"
					placeholder="твой ответ"
					aria-label="твой ответ"
					class="w-full rounded-md border border-input bg-background px-2 py-1.5 font-mono text-base tracking-[0.12em] uppercase placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground/50 focus-visible:outline-none"
				/>
			{/if}
		</div>
	{/if}

	{#if linkedWord !== null}
		<div class="shrink-0 px-1 text-xs text-muted-foreground/60">
			пересечений: <span class="tabular-nums">{visibleWords.length}</span>
		</div>
	{/if}

	<div
		id="words-list"
		bind:this={listEl}
		role="tabpanel"
		class="flex min-h-0 flex-1 touch-pan-y flex-col overflow-y-auto overscroll-contain rounded-lg border"
	>
		<div
			data-list-head
			class="sticky top-0 z-10 grid shrink-0 grid-cols-[auto_1fr_auto_1fr] items-center gap-2 border-b bg-background px-3 py-1.5 text-xs text-muted-foreground/60"
		>
			<span class="w-3 text-center text-[10px] leading-none tabular-nums text-muted-foreground/50"
				>#</span
			>
			<span></span>
			<span class="tabular-nums" title="слов скрыто выше"
				>{hiddenAbove > 0 ? `+${hiddenAbove}` : '—'}</span
			>
			<span class="flex items-center justify-end">
				<Link2 class="size-2.5 shrink-0" />
			</span>
		</div>
		{#each visibleWords as i, rowIndex (i)}
			<button
				type="button"
				data-word-row
				onclick={() => openWord(i)}
				aria-pressed={linkedWord === i}
				aria-label={`связанные слова: ${items[i].w}`}
				class="flex w-full shrink-0 items-center px-3 py-1.5 text-left transition-colors {i % 2 === 1
					? 'bg-muted/30'
					: ''} {linkedWord === i ? 'bg-primary/10' : 'hover:bg-muted/50'}"
			>
				<span
					class="mr-2 flex w-3 shrink-0 items-center justify-center text-[10px] leading-none tabular-nums text-muted-foreground/50"
				>
					{#if solvedWords[i]}
						<img
							src={bunny}
							alt=""
							draggable="false"
							class="h-3 w-3 object-contain [image-rendering:pixelated] bunny-hop"
						/>
					{:else}
						{rowIndex + 1}
					{/if}
				</span>
				<div class="min-w-0 flex-1 overflow-hidden">
					<GuessCells
						cells={wordCells[i] ?? []}
						solved={solvedWords[i]}
						marked={rowMarked(i)}
					/>
					<span
						class="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-muted-foreground/60"
						>{items[i].q}</span
					>
				</div>
				<span
					class="ml-1.5 flex w-3 shrink-0 justify-center text-center text-[10px] leading-none tabular-nums text-muted-foreground/50"
					title={`связей с другими словами: ${neighbours[i].size}`}
				>
					{neighbours[i].size}
				</span>
			</button>
		{/each}
		{#if visibleWords.length === 0}
			{#if activeTab === 'open'}
				<div class="flex min-h-48 items-center justify-center gap-2">
					{#each [0, 1, 2] as wave, index (wave)}
						<img
							src={waves}
							alt=""
							draggable="false"
							class="wave-bob h-8 w-8 object-contain [image-rendering:pixelated]"
							style="animation-delay:{index * 0.35}s"
						/>
					{/each}
					{#each [0, 1] as pair (pair)}
						<img
							src={bunny}
							alt=""
							draggable="false"
							class="h-8 w-8 object-contain [image-rendering:pixelated]"
						/>
					{/each}
				</div>
			{:else}
				<p class="py-6 text-center text-xs text-muted-foreground">ничего не найдено</p>
			{/if}
		{/if}
		<div
			data-list-foot
			class="sticky bottom-0 z-10 mt-auto flex shrink-0 items-center justify-center border-t bg-background px-3 py-1.5 text-xs text-muted-foreground/60"
		>
			<span class="tabular-nums" title="слов скрыто ниже"
				>{hiddenBelow > 0 ? `+${hiddenBelow}` : '—'}</span
			>
		</div>
	</div>
</main>


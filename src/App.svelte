<script lang="ts">
	import { tick } from 'svelte';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import * as Table from '$lib/components/ui/table/index.js';
	import { Textarea } from '$lib/components/ui/textarea/index.js';
	import { Button } from '$lib/components/ui/button/index.js';

	type Row = { word: string; question: string };

	const MAX_ROWS = 50;

	let rows = $state<Row[]>([{ word: '', question: '' }]);
	let output = $state<string | null>(null);
	let filledCount = $derived(
		rows.filter((row) => row.word.trim() !== '' && row.question.trim() !== '').length
	);

	function addRow() {
		if (rows.length < MAX_ROWS) rows.push({ word: '', question: '' });
	}

	function removeRow(index: number) {
		if (rows.length > 1) {
			rows.splice(index, 1);
		} else {
			rows[0] = { word: '', question: '' };
		}
	}

	async function onQuestionKeydown(event: KeyboardEvent, index: number) {
		if (event.key !== 'Enter' || event.shiftKey) return;

		event.preventDefault();

		if (rows[index].question.trim() === '') return;
		if (rows.length >= MAX_ROWS) return;

		rows.push({ word: '', question: '' });
		const nextIndex = rows.length - 1;

		await tick();
		document.querySelector<HTMLTextAreaElement>(`textarea[data-row="${nextIndex}"]`)?.focus();
	}

	function onWordKeydown(event: KeyboardEvent, index: number) {
		if (event.key !== 'Enter' || event.shiftKey) return;

		event.preventDefault();
		document.querySelector<HTMLTextAreaElement>(`textarea[data-question="${index}"]`)?.focus();
	}

	function generate() {
		output = JSON.stringify(
			rows
				.filter((row) => row.word.trim() !== '' && row.question.trim() !== '')
				.map((row) => ({ w: row.word, q: row.question })),
			null,
			2
		);
	}
</script>

<main class="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-4 overflow-hidden p-4 sm:p-8">
	<div class="h-40 shrink-0 overflow-auto rounded-lg border bg-muted/30 p-3">
		<div class="flex items-center gap-4 text-xs">
			<div class="flex items-center gap-1">
				<span class="text-muted-foreground">слов</span>
				<span class="font-medium">{filledCount}</span>
			</div>
			<div class="h-3 w-px bg-border"></div>
			<div class="text-muted-foreground">раскладка</div>
			<div class="h-3 w-px bg-border"></div>
			<div class="text-muted-foreground">экспорт</div>
		</div>
		<p class="mt-1 text-xs font-light text-muted-foreground">
			добавляйте слова и нажмите <span
				class="bg-gradient-to-r from-pink-500 to-red-600 bg-clip-text font-semibold text-transparent"
				>generate</span
			> чтобы посмотреть варианты кроссворда
		</p>
		{#if output !== null}
			<pre class="mt-2 font-mono text-xs whitespace-pre">{output}</pre>
		{/if}
	</div>

	<div class="min-h-0 flex-1 overflow-y-auto rounded-lg border [&_[data-slot=table-container]]:overflow-visible">
		<Table.Root class="table-fixed">
			<Table.Header class="sticky top-0 z-10 bg-background">
				<Table.Row>
					<Table.Head class="w-12 bg-background text-center text-muted-foreground/50">#</Table.Head>
					<Table.Head class="w-2/5 bg-background">
						word
						<span class="ml-1 font-normal text-muted-foreground">({filledCount} / {MAX_ROWS})</span>
					</Table.Head>
					<Table.Head class="bg-background">question</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each rows as row, i (i)}
					<Table.Row class="border-b border-dashed border-border/50 {i % 2 === 1 ? 'bg-muted/30' : ''}">
						<Table.Cell class="p-0 align-middle whitespace-normal">
							<div
								class="group flex h-full items-center justify-center px-2 text-center text-xs text-muted-foreground/50 tabular-nums"
							>
								<span class="group-hover:hidden">{i + 1}</span>
								<button
									type="button"
									onclick={() => removeRow(i)}
									aria-label={`удалить строку ${i + 1}`}
									class="hidden items-center justify-center text-muted-foreground hover:text-destructive group-hover:flex"
								>
									<Trash2 class="size-3.5" />
								</button>
							</div>
						</Table.Cell>
						<Table.Cell class="p-0 align-middle whitespace-normal">
							<Textarea
								class="min-h-0 resize-none rounded-none border-0 py-1.5 leading-snug shadow-none placeholder:text-muted-foreground/50 focus-visible:ring-0"
								placeholder="word"
								aria-label={`word, row ${i + 1}`}
								data-row={i}
								onkeydown={(event) => onWordKeydown(event, i)}
								bind:value={rows[i].word}
							/>
						</Table.Cell>
						<Table.Cell class="p-0 align-middle whitespace-normal">
							<Textarea
								class="min-h-0 resize-none rounded-none border-0 py-1.5 leading-snug text-muted-foreground shadow-none placeholder:text-muted-foreground/50 focus-visible:ring-0"
								placeholder="question"
								aria-label={`question, row ${i + 1}`}
								data-question={i}
								onkeydown={(event) => onQuestionKeydown(event, i)}
								bind:value={rows[i].question}
							/>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>

	<div class="flex shrink-0 items-center gap-3">
		<Button onclick={addRow} disabled={rows.length >= MAX_ROWS}>add row</Button>
		<Button
			onclick={generate}
			class="border-0 bg-gradient-to-r from-pink-500 to-red-600 text-white hover:opacity-90"
		>
			generate
		</Button>
	</div>
</main>
